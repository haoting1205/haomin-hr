// hrLogin、hrCheck 測試：只連本機模擬器，帳號、門市皆為虛構，密碼於執行時隨機產生。
// 合併自人資 functions/test.js（11 項）與財會 login-compare/fd/test/login.test.mjs（19 項），並補測新格式密碼（hm2$）。
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import admin from 'firebase-admin';
import { initializeApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, signInWithCustomToken, signInAnonymously, signOut } from 'firebase/auth';
import { getFunctions, connectFunctionsEmulator, httpsCallable } from 'firebase/functions';

const PROJECT = 'demo-hr-login';
if (!process.env.FIRESTORE_EMULATOR_HOST || !process.env.FIREBASE_AUTH_EMULATOR_HOST) {
  console.error('未偵測到模擬器，停止執行，避免連到正式資料。請使用 npm test。');
  process.exit(2);
}
let bad = 0, n = 0;
const chk = (ok, label, got) => { n++; if (!ok) bad++; console.log((ok ? '✅ ' : '❌ ') + label + (ok || got === undefined ? '' : '  實際：' + JSON.stringify(got))); };
const section = t => console.log('\n── ' + t);

// 測試用的密碼雜湊取自 index.html（瀏覽器實際使用的版本），不使用函式自己的版本，才驗得出兩邊是否一致
const grab = (src, name) => {
  const i = src.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('找不到 ' + name);
  for (let d = 0, j = src.indexOf('{', i); j < src.length; j++) {
    if (src[j] === '{') d++;
    if (src[j] === '}' && --d === 0) return src.slice(i, j + 1);
  }
};
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const server = readFileSync(new URL('../functions/index.js', import.meta.url), 'utf8');
const old = new Function(grab(html, '_hashLegacy') + ';return _hashLegacy')();      // hm$
const strong = new Function(grab(html, '_hashStrong') + ';return _hashStrong')();   // hm2$

admin.initializeApp({ projectId: PROJECT });
const db = admin.firestore();
const app = initializeApp({ apiKey: 'x', projectId: PROJECT, authDomain: 'x' });
const auth = getAuth(app); connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
const fns = getFunctions(app, 'asia-east1'); connectFunctionsEmulator(fns, '127.0.0.1', 5001);
const call = async (name, data) => {
  try { return { ok: true, d: (await httpsCallable(fns, name)(data)).data }; }
  catch (e) { return { ok: false, code: String(e.code).replace('functions/', ''), msg: String(e.message).replace(/\s*\[\d+\]$/, '') }; }
};
const login = (user, pass, extra) => call('hrLogin', { user, pass, ...extra });
const check = sys => call('hrCheck', sys === undefined ? {} : { sys });
const signIn = async r => (await signInWithCustomToken(auth, r.d.token)).user;
const setAccounts = (list, env = 'prod') => db.doc(env + '_hrdata/accounts').set({ userAccounts: list });
const locks = async () => (await db.collection('auth_lockouts').get()).docs;
const clearLocks = async () => { for (const d of await locks()) await d.ref.delete(); };
const logs = async reason => (await db.collection('auth_log').where('reason', '==', reason).get()).size;

const P = Object.fromEntries(['boss', 'mgr', 'cost', 'staff', 'off', 'off2', 'plain', 'lock', 'race', 'dev'].map(k => [k, 'T' + randomBytes(6).toString('hex')]));
const acc = {
  boss: { user: 'boss', pass: strong(P.boss, 'boss'), role: '老闆' },
  mgr: { user: 'T101', pass: strong(P.mgr, 'T101'), role: '店長', empId: 'E1', store: '帳號上的門市', access: { fd: true, erp: true } },
  cost: { user: 't102', pass: old(P.cost), role: '店長', store: '虛構二店', access: { fd: true, fdCost: true, hr: true, pos: true } },
  staff: { user: 't103', pass: strong(P.staff, 't103'), role: '員工', empId: '不存在' },
  off: { user: 't104', pass: strong(P.off, 't104'), role: '已停用', access: { fd: true, fdCost: true, hr: true } },
  off2: { user: 't105', pass: old(P.off2), role: '店長', status: '已停用', access: { fd: true } },
  plain: { user: 't106', pass: P.plain, role: '員工' },
  lock: { user: 't107', pass: strong(P.lock, 't107'), role: '員工' },
  race: { user: 't108', pass: strong(P.race, 't108'), role: '員工' },
  copied: { user: 't109', pass: strong(P.staff, 't103'), role: '員工' },
  empty: { user: 't110', pass: '', role: '員工' },
};
await setAccounts(Object.values(acc));
await setAccounts([{ user: 'devboss', pass: strong(P.dev, 'devboss'), role: '老闆' }], 'dev');
await db.doc('prod_employees/E1').set({ store: '虛構一店' });
let r, c;

section('密碼格式');
chk(['_hashLegacy', '_hashStrong', '_twToday', '_hasLeft'].every(f => grab(html, f) === grab(server, f)), '函式的雜湊與離職日程式與 index.html 完全相同');
r = await login('boss', P.boss); chk(r.ok, '新格式（hm2$）正確密碼可登入', r);
chk(r.ok && !('pass' in r.d) && !JSON.stringify(r.d).includes('hm2$'), '回傳內容不含密碼');
r = await login('boss', P.boss + 'x'); chk(r.code === 'unauthenticated', '新格式密碼錯誤被拒', r);
r = await login('t101', P.mgr); chk(r.ok, '新格式、帳號大小寫不同可登入（加鹽用原本的帳號寫法）', r);
r = await login('t109', P.staff); chk(r.code === 'unauthenticated', '別人的新格式密碼值複製過來不能用', r);
r = await login('boss', acc.boss.pass); chk(r.code === 'unauthenticated', '直接輸入新格式儲存值被拒', r);
r = await login('T102', P.cost); chk(r.ok, '舊格式（hm$）可登入、帳號不分大小寫', r);
r = await login('t102', acc.cost.pass); chk(r.code === 'unauthenticated', '直接輸入舊格式儲存值被拒', r);
await setAccounts(Object.values({ ...acc, cost: { ...acc.cost, pass: strong(P.cost, 't102') } }));
r = await login('t102', P.cost); chk(r.ok, '舊格式升級為新格式後，同一組密碼仍可登入', r);
await setAccounts(Object.values(acc));
r = await login('t106', P.plain); chk(r.code === 'unauthenticated', '未雜湊的帳號被拒', r);
r = await login('t110', 'x'); chk(r.code === 'unauthenticated', '沒有設定密碼的帳號被拒', r);

section('拒絕登入');
r = await login('boss', 'wrong'); const r2 = await login('nobody', 'wrong');
chk(r.code === 'unauthenticated' && r.code === r2.code && r.msg === r2.msg, '密碼錯誤與帳號不存在的訊息相同', [r, r2]);
r = await login('t104', P.off); chk(r.code === 'unauthenticated', '已停用（角色）被拒，權限全開也一樣', r);
r = await login('t105', P.off2); chk(r.code === 'unauthenticated', '已停用（狀態欄）被拒', r);
r = await login('', ''); chk(r.code === 'invalid-argument', '空白帳密被拒', r);
r = await login('a'.repeat(65), 'x'); chk(r.code === 'invalid-argument', '過長的帳號被拒', r);
r = await login('a/b', 'x'); chk(r.code === 'unauthenticated', '帳號含斜線回一般錯誤訊息', r);
r = await login('__x__', 'x'); chk(r.code === 'unauthenticated', '帳號為資料庫保留寫法時回一般錯誤訊息', r);
r = await login('boss', P.boss, { sys: 'hack' }); chk(r.code === 'invalid-argument', '未知系統代碼被拒', r);

section('通行證內容');
await clearLocks();
r = await login('T101', P.mgr);
let u = await signIn(r), t = (await u.getIdTokenResult()).claims;
chk(u.uid === 'hr_prod_t101' && t.user === 't101' && t.hrRole === '店長' && t.role === '店長' && t.empId === 'E1' && t.env === 'prod', '店長：身分、角色、員工編號', [u.uid, t]);
chk(t.store === '虛構一店', '門市以員工資料為準', t.store);
chk(t.fd === true && t.erp === true && t.fdCost === false && t.hr === false && t.pos === false && t.app === true, '只有已開通的系統為 true', t);
await signOut(auth);
r = await login('boss', P.boss); chk(r.ok && ['fd', 'fdCost', 'hr', 'erp', 'pos', 'app'].every(k => r.d[k] === true), '老闆所有系統皆可進入', r);
r = await login('t102', P.cost); chk(r.ok && r.d.store === '虛構二店' && r.d.fdCost, '沒有員工資料時用帳號上的門市；成本權限可另外開通', r);
r = await login('t103', P.staff); chk(r.ok && r.d.store === '' && r.d.app && !r.d.fd && !r.d.hr, '員工只能使用員工APP；找不到員工資料仍可登入', r);
r = await login('t103', P.staff, { sys: 'app' }); chk(r.ok, '員工指定員工APP可登入', r);
for (let i = 0; i < 6; i++) r = await login('t103', P.staff, { sys: 'fd' });
chk(r.code === 'permission-denied', '員工指定財會被拒', r);
r = await login('t103', P.staff); chk(r.ok, '沒有權限不算密碼錯誤，不會鎖定', r);
r = await login('boss', P.boss, { env: 'evil' }); chk(r.ok && r.d.env === 'prod', '不合法的環境參數當作 prod', r);
r = await login('devboss', P.dev); chk(r.code === 'unauthenticated', '測試區帳號不能登入正式區', r);
r = await login('devboss', P.dev, { env: 'dev' }); chk(r.ok && r.d.env === 'dev', '測試區帳號的通行證標示為 dev', r);
const look = ['x-1', 'x_1', 'x_002d1', 'x.1', '甲'.repeat(40), '甲'.repeat(41)];
await setAccounts(look.map(user => ({ user, pass: strong(P.staff, user), role: '員工' })));
const uids = [];
for (const user of look) uids.push((await signIn(await login(user, P.staff))).uid);
await signOut(auth);
chk(new Set(uids).size === look.length && uids.every(x => x.length <= 128), '相似或很長的帳號，身分代碼都不同', uids);
await setAccounts(Object.values(acc));

section('錯誤 5 次鎖定 15 分鐘');
await clearLocks();
for (let i = 0; i < 4; i++) await login('t107', 'bad');
r = await login('t107', P.lock); chk(r.ok, '錯 4 次後輸入正確密碼可登入', r);
for (let i = 0; i < 4; i++) await login('t107', 'bad');
r = await login('t107', 'bad'); chk(r.code === 'unauthenticated', '成功登入後重新計次，第 5 次錯誤仍回密碼錯誤', r);
r = await login('T107', P.lock); chk(r.code === 'resource-exhausted', '錯 5 次後，正確密碼也被鎖定', r);
const lockDoc = (await locks()).find(d => d.id === 'hr_prod_t107'), left = lockDoc ? lockDoc.data().until - Date.now() : 0;
chk(left > 14 * 60e3 && left <= 15 * 60e3, '鎖定時間為 15 分鐘', left);
r = await login('t103', P.staff); chk(r.ok, '其他帳號不受影響', r);
if (lockDoc) await lockDoc.ref.update({ until: Date.now() - 1 });
r = await login('t107', P.lock); chk(r.ok, '鎖定時間過後可登入', r);
await Promise.all(Array.from({ length: 4 }, () => login('t108', 'bad')));
await login('t108', P.race);
const many = await Promise.all(Array.from({ length: 20 }, () => login('t108', 'bad')));
const count = code => many.filter(x => x.code === code).length;
chk(count('unauthenticated') === 5 && count('resource-exhausted') === 15, '同時送出 20 次錯誤密碼，只有 5 次被比對，其餘被鎖定', many.map(x => x.code));
chk(await logs('locked') > 0 && await logs('bad_credentials') > 0 && await logs('disabled') > 0 && await logs('no_access') > 0
  && !(await db.collection('auth_log').where('ok', '==', true).limit(1).get()).empty, '成功與各種失敗都有登入紀錄');

section('離職日');
const hasLeft = new Function(grab(server, '_twToday') + grab(server, '_hasLeft') + ';return _hasLeft')();
const T = '2027-03-10';
chk([['', false], [undefined, false], ['2027-03-09', true], [T, false], ['2027-03-11', false], ['2027/3/9', true], ['2027/3/10', false], ['116-03-09', true], ['116/03/11', false], ['已離職', true]]
  .every(([d, want]) => hasLeft(d, T) === want), '各種日期寫法：前一天已離職，當天與未來未離職，看不懂視為已離職');
const realNow = Date.now, twAt = iso => { Date.now = () => Date.parse(iso); try { return hasLeft(T); } finally { Date.now = realNow; } };
chk(!twAt('2027-03-10T15:59:59Z') && twAt('2027-03-10T16:00:00Z'), '以台灣午夜換日，不看伺服器時區');
const day = n => new Date(Date.now() + 288e5 + n * 864e5).toISOString().slice(0, 10);
const setLeave = (id, leave_date) => db.doc('prod_employees/' + id).set({ store: '虛構一店', leave_date });
const leaver = { user: 't201', pass: strong(P.staff, 't201'), role: '店長', empId: 'L1', access: { fd: true } };
await setAccounts([{ ...acc.boss, empId: 'L1' }, leaver, { ...leaver, user: 't202', pass: strong(P.staff, 't202'), empId: 'a/b' }]);
await clearLocks();
await setLeave('L1', day(-1));
r = await login('t201', P.staff); chk(r.code === 'unauthenticated' && r.msg === '帳號或密碼錯誤', '離職日已過、帳號未停用：被拒，不透露原因', r);
chk(await logs('left') === 1, '登入紀錄註明離職');
r = await login('boss', P.boss); chk(r.ok, 'boss 主帳號不受離職日影響', r);
r = await login('t202', P.staff); chk(r.ok && r.d.store === '', '員工編號不合法時視為未綁定，不會出錯', r);
await setLeave('L1', day(0)); r = await login('t201', P.staff); chk(r.ok, '離職日當天仍可登入', r);
await setLeave('L1', day(1)); r = await login('t201', P.staff); chk(r.ok && r.d.store === '虛構一店', '離職日在未來仍可登入', r);
let lu = await signIn(r);
c = await check('fd'); chk(c.ok && c.d.active, '登入中、離職日未到：有效', c);
await new Promise(s => setTimeout(s, 1100));
await setLeave('L1', day(-1));
c = await check('fd'); chk(c.ok && !c.d.active && c.d.reason === 'disabled', '登入中、離職日已過：hrCheck 回覆已停用', c);
chk(await admin.auth().verifyIdToken(await lu.getIdToken(), true).then(() => false, e => e.code === 'auth/id-token-revoked'), '並撤銷登入');
await new Promise(s => setTimeout(s, 1100));
await setLeave('L1', ''); r = await login('t201', P.staff); chk(r.ok, '離職日清空後恢復登入', r);
await setAccounts(Object.values(acc));

section('hrCheck：登入後確認帳號狀態');
await signOut(auth);
c = await check('fd'); chk(c.code === 'unauthenticated', '未登入被拒', c);
await signInAnonymously(auth);
c = await check('fd'); chk(c.code === 'unauthenticated', '匿名登入被拒', c);
u = await signIn(await login('t102', P.cost));
c = await check('fd'); chk(c.ok && c.d.active && c.d.fdCost && c.d.store === '虛構二店' && !('pass' in c.d), '回傳目前權限與門市，不含密碼', c);
c = await check(); chk(c.ok && c.d.active, '未指定系統時只確認帳號是否有效', c);
c = await check('hack'); chk(c.code === 'invalid-argument', '未知系統代碼被拒', c);
await setAccounts([acc.boss, { ...acc.cost, store: '虛構三店', access: { fd: true } }]);
c = await check('fd'); chk(c.ok && c.d.active && !c.d.fdCost && c.d.store === '虛構三店', '收回權限或調店後，下一次確認就更新', c);
c = await check('hr'); chk(c.ok && !c.d.active && c.d.reason === 'no_access', '沒有該系統權限：回覆無權限', c);
// 模擬器更新通行證時不檢查撤銷狀態，改由伺服器端驗證通行證是否已被撤銷
const valid = async () => admin.auth().verifyIdToken(await u.getIdToken(), true).then(() => true, e => { if (e.code !== 'auth/id-token-revoked') throw e; return false; });
chk(await valid(), '無權限不會撤銷登入，其他系統照常使用');
await setAccounts([]);
c = await check('fd'); chk(c.code === 'failed-precondition' && await valid(), '帳號資料為空時回報錯誤，不當成停用', c);
await new Promise(s => setTimeout(s, 1100));   // 撤銷時間以秒計，需晚於登入時間
await setAccounts([acc.boss, { ...acc.cost, role: '已停用' }]);
c = await check('app'); chk(c.ok && !c.d.active && c.d.reason === 'disabled', '帳號停用：回覆已停用', c);
chk(!(await valid()), '停用後登入已撤銷');
await signOut(auth).catch(() => {});
await new Promise(s => setTimeout(s, 1100));
await setAccounts([acc.boss, acc.cost]);
u = await signIn(await login('t102', P.cost));
c = await check('fd'); chk(c.ok && c.d.active && await valid(), '重新啟用後可再登入', c);
await setAccounts([acc.boss]);
c = await check('app'); chk(c.ok && !c.d.active && c.d.reason === 'disabled', '帳號被刪除：視同停用', c);

console.log('\n' + (bad ? `❌ ${n} 項中有 ${bad} 項失敗` : `🟢 ${n} 項全部通過`));
process.exit(bad ? 1 : 0);
