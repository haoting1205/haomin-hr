/* 好洺人資系統 — 伺服器端登入（升級計畫 G1-a，HR-002）
 * 做什麼：在 Google 伺服器上檢查帳號密碼，成功後發一張寫著身分（角色、員工編號）的通行證。
 * 為什麼：原本帳號密碼在瀏覽器裡比對，帳號表任何人都讀得到。
 * hrLogin：登入，通行證寫入角色、員工編號、門市與各系統權限。
 * hrCheck：登入後再確認帳號是否已停用、目前還有哪些權限（併自財會的 hmCheck）。
 * 依據：ai-skills-hub projects/P16/LOGIN_PLAN.md（Tim 2027-01-02 核准），全系統共用這一套，hmLogin 不部署。
 * 注意：G1-a 期間只「多發一張通行證」，舊的瀏覽器登入照常運作，不影響其他系統。
 * 部署：見 functions/README.md
 */
const { createHash } = require('crypto');
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { initializeApp } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getAuth } = require('firebase-admin/auth');
initializeApp();

/* ↓↓ 以下兩個雜湊函式逐字複製自 index.html，不可單方面修改（員工APP、ERP、財會同一份） ↓↓ */
function _hashLegacy(plain){var h=0;for(var i=0;i<plain.length;i++){var ch=plain.charCodeAt(i);h=((h<<5)-h)+ch;h=h&h}return'hm$'+Math.abs(h).toString(36)+'$'+plain.length}
/* 加鹽 + 12000 輪混合，輸出 96 位元（與員工APP 逐字元相同，不可單方面修改） */
function _hashStrong(plain,salt){
  var a=0x811c9dc5,b=0x01000193,c=0x9e3779b9,str=(salt||'')+'\u0001'+plain;
  for(var r=0;r<12000;r++){
    for(var i=0;i<str.length;i++){
      var ch=str.charCodeAt(i);
      a=((a^ch)>>>0)*16777619>>>0;
      b=(((b+ch)>>>0)^((b<<7)|(b>>>25)))>>>0;
      c=(((c^(a+b))>>>0)*2654435761)>>>0;
    }
    a=(a^r)>>>0;b=(b+r)>>>0;
  }
  function hx(n){return('00000000'+(n>>>0).toString(16)).slice(-8)}
  return'hm2$'+hx(a)+hx(b)+hx(c);
}
/* ↑↑ 複製結束 ↑↑ */

function verifyPass(plain, hashed, salt) {
  if (!hashed || typeof hashed !== 'string') return false;   // 伺服器端：空密碼一律拒絕
  if (hashed.indexOf('hm2$') === 0) return _hashStrong(plain, salt || '') === hashed;
  if (hashed.indexOf('hm$') === 0) return _hashLegacy(plain) === hashed;
  return false;                                    // 明文密碼不接受，需先由人資系統轉換
}

const MAX_FAILS = 5, LOCK_MS = 15 * 60 * 1000;
const ENVS = ['prod', 'dev'];
const SYSTEMS = ['fd', 'hr', 'erp', 'pos', 'app'];   // 財會、人資、生管、POS、員工APP

const sameUser = (a, user) => !!a && String(a.user).toLowerCase() === user.toLowerCase();
const isDisabled = a => a.role === '已停用' || a.status === '已停用';

/* 身分代碼：英數字以外都改成「_＋4 位代碼」（底線也要改），不同帳號才不會得到相同代碼。
   也用作錯誤次數的文件名稱，避免 a.b 與 a_b 共用同一個鎖定。 */
function uidOf(env, user) {
  const id = 'hr_' + env + '_' + user.toLowerCase().replace(/[^a-z0-9]/g, c => '_' + c.charCodeAt(0).toString(16).padStart(4, '0'));
  return id.length <= 128 ? id : 'hr_' + env + '_sha_' + createHash('sha256').update(user.toLowerCase()).digest('hex');
}

function checkSys(data) {
  const sys = data && data.sys;
  if (sys === undefined || sys === null || sys === '') return '';
  if (SYSTEMS.indexOf(sys) < 0) throw new HttpsError('invalid-argument', '未知的系統代碼');
  return sys;
}

async function readAccounts(db, env) {
  const doc = await db.collection(env + '_hrdata').doc('accounts').get();
  return (doc.exists && doc.data().userAccounts) || [];
}

/* 門市以員工資料為準，沒有才用帳號上的門市；讀不到時留空白，不影響登入。 */
async function storeOf(db, env, acct) {
  if (acct.empId) {
    try {
      const e = await db.collection(env + '_employees').doc(String(acct.empId)).get();
      if (e.exists && e.data().store) return e.data().store;
    } catch (err) { console.warn('讀不到員工門市', err && err.message); }
  }
  return acct.store || '';
}

/* 權限只看人資帳號的 access；沒有明確開通就是 false。老闆一律開通，已停用一律關閉。 */
function claimsOf(acct, store, env) {
  const off = isDisabled(acct), boss = acct.role === '老闆', access = acct.access || {};
  const can = k => !off && (boss || !!access[k]);
  const role = acct.role || '員工';
  return {
    hrRole: role, role, empId: acct.empId || '', env,
    user: String(acct.user).toLowerCase(), store,
    fd: can('fd'), fdCost: can('fdCost'), hr: can('hr'), erp: can('erp'), pos: can('pos'), app: !off,
  };
}

async function handleLogin(data, deps) {
  const db = deps.db, auth = deps.auth;
  const user = String((data && data.user) || '').trim();
  const pass = String((data && data.pass) || '');
  const env = ENVS.indexOf(data && data.env) >= 0 ? data.env : 'prod';
  if (!user || !pass || user.length > 64 || pass.length > 64) throw new HttpsError('invalid-argument', '帳號或密碼錯誤');
  const sys = checkSys(data);
  const lockRef = db.collection('auth_lockouts').doc(uidOf(env, user));
  const log = entry => db.collection('auth_log').add(Object.assign({ ts: new Date().toISOString(), env, user }, entry));
  const isLocked = d => !!(d && d.until && d.until > Date.now());
  const refuseLocked = async () => {
    await log({ ok: false, reason: 'locked' });
    throw new HttpsError('resource-exhausted', '密碼錯誤次數過多，請 15 分鐘後再試');
  };
  if (isLocked((await lockRef.get()).data())) return refuseLocked();   // 先擋掉，省去密碼運算

  const acct = (await readAccounts(db, env)).find(a => sameUser(a, user));
  const ok = !!acct && !isDisabled(acct) && verifyPass(pass, acct.pass, acct.user);

  /* 計次與鎖定判斷在同一個交易內完成：同時送出多次時會逐一排隊，
     鎖定後的嘗試一律回「已鎖定」，不透露那次密碼是否正確。 */
  const locked = await db.runTransaction(async tx => {
    const d = (await tx.get(lockRef)).data() || {};
    if (isLocked(d)) return true;
    if (ok) {
      if (d.fails || d.until) tx.set(lockRef, { fails: 0, until: 0 });
      return false;
    }
    const fails = (d.fails || 0) + 1;
    tx.set(lockRef, fails >= MAX_FAILS ? { fails: 0, until: Date.now() + LOCK_MS } : { fails, until: 0 });
    return false;
  }, { maxAttempts: 10 });
  if (locked) return refuseLocked();
  if (!ok) {
    await log({ ok: false, reason: acct && isDisabled(acct) ? 'disabled' : 'bad_credentials' });
    throw new HttpsError('unauthenticated', '帳號或密碼錯誤');
  }

  const claims = claimsOf(acct, await storeOf(db, env, acct), env);
  if (sys && !claims[sys]) {   // 密碼正確但沒有該系統權限：不計入錯誤次數
    await log({ ok: false, reason: 'no_access', sys });
    throw new HttpsError('permission-denied', '此帳號無該系統權限，請洽管理者');
  }
  const token = await auth.createCustomToken(uidOf(env, acct.user), claims);
  await log({ user: acct.user, ok: true, role: claims.role, sys });
  return Object.assign({ token }, claims);
}

/* 已登入者確認目前狀態。只回傳本人的權限，不回傳密碼。
   reason：disabled＝帳號停用或已刪除（同時撤銷登入）；no_access＝帳號正常但沒有該系統權限（不影響其他系統）。 */
async function handleCheck(data, caller, deps) {
  const db = deps.db, auth = deps.auth, t = caller && caller.token;
  if (!t || !t.user || ENVS.indexOf(t.env) < 0) throw new HttpsError('unauthenticated', '請先登入');
  const sys = checkSys(data);
  const list = await readAccounts(db, t.env);
  // 帳號資料是空的屬於設定問題，不當成停用，避免所有人同時被登出
  if (!list.length) throw new HttpsError('failed-precondition', '帳號資料是空的，無法確認權限');
  const acct = list.find(a => sameUser(a, t.user));
  if (!acct || isDisabled(acct)) {
    await auth.revokeRefreshTokens(caller.uid);
    await db.collection('auth_log').add({ ts: new Date().toISOString(), env: t.env, user: t.user, ok: false, reason: 'revoked' });
    return { active: false, reason: 'disabled', user: t.user };
  }
  const claims = claimsOf(acct, await storeOf(db, t.env, acct), t.env);
  if (sys && !claims[sys]) return { active: false, reason: 'no_access', user: t.user };
  return Object.assign({ active: true }, claims);
}

const OPTS = { region: 'asia-east1', maxInstances: 5 };
const deps = () => ({ db: getFirestore(), auth: getAuth() });
exports.hrLogin = onCall(OPTS, req => handleLogin(req.data, deps()));
exports.hrCheck = onCall(OPTS, req => handleCheck(req.data, req.auth, deps()));
