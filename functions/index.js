/* 好洺人資系統 — 伺服器端登入（升級計畫 G1-a，HR-002）
 * 做什麼：在 Google 伺服器上檢查帳號密碼，成功後發一張寫著身分（角色、員工編號）的通行證。
 * 為什麼：原本帳號密碼在瀏覽器裡比對，帳號表任何人都讀得到。
 * 注意：G1-a 期間只「多發一張通行證」，舊的瀏覽器登入照常運作，不影響其他系統。
 * 部署：見 functions/README.md
 */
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
  if (!hashed) return false;                       // 伺服器端：空密碼一律拒絕
  if (hashed.indexOf('hm2$') === 0) return _hashStrong(plain, salt || '') === hashed;
  if (hashed.indexOf('hm$') === 0) return _hashLegacy(plain) === hashed;
  return false;                                    // 明文密碼不接受，需先由人資系統轉換
}

const MAX_FAILS = 5, LOCK_MS = 15 * 60 * 1000;
const ENVS = ['prod', 'dev'];

async function handleLogin(data, deps) {
  const db = deps.db, auth = deps.auth, now = deps.now || Date.now();
  const user = String((data && data.user) || '').trim();
  const pass = String((data && data.pass) || '');
  const env = ENVS.indexOf(data && data.env) >= 0 ? data.env : 'prod';
  if (!user || !pass || user.length > 64 || pass.length > 64) throw new HttpsError('invalid-argument', '帳號或密碼錯誤');
  const key = (env + '__' + user.toLowerCase()).replace(/[\/.#$\[\]]/g, '_');
  const lockRef = db.collection('auth_lockouts').doc(key);
  const logRef = db.collection('auth_log');
  const lock = (await lockRef.get()).data() || {};
  if (lock.until && lock.until > now) {
    await logRef.add({ ts: new Date(now).toISOString(), env, user, ok: false, reason: 'locked' });
    throw new HttpsError('resource-exhausted', '密碼錯誤次數過多，請 15 分鐘後再試');
  }
  const accDoc = await db.collection(env + '_hrdata').doc('accounts').get();
  const list = (accDoc.exists && accDoc.data().userAccounts) || [];
  const acct = list.find(a => a && String(a.user).toLowerCase() === user.toLowerCase());
  const ok = !!acct && acct.role !== '已停用' && verifyPass(pass, acct.pass, acct.user);
  if (!ok) {
    const fails = (lock.fails || 0) + 1;
    await lockRef.set({ fails: fails >= MAX_FAILS ? 0 : fails, until: fails >= MAX_FAILS ? now + LOCK_MS : 0 });
    await logRef.add({ ts: new Date(now).toISOString(), env, user, ok: false, reason: acct && acct.role === '已停用' ? 'disabled' : 'bad_credentials' });
    throw new HttpsError('unauthenticated', '帳號或密碼錯誤');
  }
  if (lock.fails || lock.until) await lockRef.set({ fails: 0, until: 0 });
  const claims = { hrRole: acct.role || '員工', empId: acct.empId || '', env };
  const uid = ('hr_' + env + '_' + acct.user).replace(/[^A-Za-z0-9_\-]/g, c => '_' + c.charCodeAt(0).toString(16));
  const token = await auth.createCustomToken(uid.slice(0, 128), claims);
  await logRef.add({ ts: new Date(now).toISOString(), env, user: acct.user, ok: true, role: claims.hrRole });
  return { token, role: claims.hrRole };
}

exports.hrLogin = onCall({ region: 'asia-east1', maxInstances: 5 }, req =>
  handleLogin(req.data, { db: getFirestore(), auth: getAuth() }));

exports._test = { handleLogin, verifyPass, _hashLegacy, _hashStrong };
