/* 不連線、不需 Firebase：用假的資料庫測 hrLogin 的判斷邏輯 */
const assert = require('assert');
const { handleLogin, _hashLegacy, _hashStrong } = require('./index.js')._test;
function fakeDb(accounts) {
  const store = {}, logs = [];
  const doc = (col, id) => ({
    get: async () => col.endsWith('_hrdata') && id === 'accounts'
      ? { exists: true, data: () => ({ userAccounts: accounts }) }
      : { exists: !!store[col + '/' + id], data: () => store[col + '/' + id] },
    set: async v => { store[col + '/' + id] = v; },
  });
  return { logs, store, collection: col => ({ doc: id => doc(col, id), add: async v => logs.push(v) }) };
}
const auth = { createCustomToken: async (uid, claims) => 'TOKEN:' + uid + ':' + JSON.stringify(claims) };
const accts = [
  { user: 'boss', pass: _hashStrong('Boss5678', 'boss'), role: '老闆', empId: '' },
  { user: 'amy', pass: _hashLegacy('Amy12345'), role: '店長', empId: 'e1' },
  { user: 'old', pass: _hashStrong('Old12345', 'old'), role: '已停用', empId: 'e9' },
  { user: 'plain', pass: 'Plain123', role: '員工', empId: 'e3' },
];
const err = async (p) => { try { await p; return 'NO_ERROR'; } catch (e) { return e.code; } };
(async () => {
  let db = fakeDb(accts);
  const r1 = await handleLogin({ user: 'boss', pass: 'Boss5678' }, { db, auth });
  assert(r1.token.includes('"hrRole":"老闆"') && r1.role === '老闆'); console.log('✓ hm2$ 正確密碼 → 發通行證（老闆）');
  const r2 = await handleLogin({ user: 'AMY', pass: 'Amy12345' }, { db, auth });
  assert(r2.token.includes('"empId":"e1"')); console.log('✓ hm$ 舊雜湊、帳號大小寫不同 → 通過');
  assert.equal(await err(handleLogin({ user: 'boss', pass: 'wrong' }, { db, auth })), 'unauthenticated'); console.log('✓ 密碼錯誤 → 拒絕');
  assert.equal(await err(handleLogin({ user: 'old', pass: 'Old12345' }, { db, auth })), 'unauthenticated'); console.log('✓ 已停用帳號 → 拒絕');
  assert.equal(await err(handleLogin({ user: 'plain', pass: 'Plain123' }, { db, auth })), 'unauthenticated'); console.log('✓ 明文密碼帳號 → 拒絕');
  assert.equal(await err(handleLogin({ user: 'nobody', pass: 'x' }, { db, auth })), 'unauthenticated'); console.log('✓ 不存在的帳號 → 拒絕');
  assert.equal(await err(handleLogin({ user: '', pass: '' }, { db, auth })), 'invalid-argument'); console.log('✓ 空白 → 拒絕');
  db = fakeDb(accts); const t0 = 1e12;
  for (let i = 0; i < 5; i++) await err(handleLogin({ user: 'boss', pass: 'bad' + i }, { db, auth, now: t0 }));
  assert.equal(await err(handleLogin({ user: 'boss', pass: 'Boss5678' }, { db, auth, now: t0 + 1000 })), 'resource-exhausted'); console.log('✓ 連錯 5 次 → 鎖定，正確密碼也進不去');
  const r3 = await handleLogin({ user: 'boss', pass: 'Boss5678' }, { db, auth, now: t0 + 16 * 60 * 1000 });
  assert(r3.token); console.log('✓ 15 分鐘後 → 解鎖');
  assert(db.logs.some(l => l.ok === false && l.reason === 'locked') && db.logs.some(l => l.ok === true)); console.log('✓ 登入紀錄有寫入');
  const r4 = await handleLogin({ user: 'boss', pass: 'Boss5678', env: 'evil' }, { db, auth });
  assert(r4.token.includes('"env":"prod"')); console.log('✓ 不合法的 env 參數 → 當作 prod');
  console.log('\n全部通過');
})().catch(e => { console.error('✗ 失敗', e); process.exit(1); });
