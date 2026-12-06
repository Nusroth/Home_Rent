// End-to-end API tests. Run with: npm test
// Each run uses a fresh temporary database, so it never touches your real data.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const dir = mkdtempSync(path.join(tmpdir(), 'hrms-test-'));
if (!process.env.DATABASE_URL) process.env.PGLITE_DIR = dir;
process.env.ADMIN_SIGNUP_KEY = 'test-key';

let server;
let base;
const tokens = {};

async function call(method, url, { token, body, raw } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(base + url, { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });
  if (raw) return res;
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data };
}
const as = (who) => ({
  get: (u) => call('GET', u, { token: tokens[who] }),
  post: (u, body) => call('POST', u, { token: tokens[who], body }),
  put: (u, body) => call('PUT', u, { token: tokens[who], body }),
  patch: (u, body) => call('PATCH', u, { token: tokens[who], body }),
  del: (u) => call('DELETE', u, { token: tokens[who] }),
});
const admin = as('admin');
const tenant = as('tenant');
const png = () => {
  // 1x1 PNG
  const b64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  return { name: 'photo.png', mime: 'image/png', data: `data:image/png;base64,${b64}` };
};
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
const nextMonth = () => { const d = new Date(); const n = new Date(d.getFullYear(), d.getMonth() + 1, 1); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`; };

before(async () => {
  const { default: app } = await import('../server/app.js');
  await new Promise((r) => { server = app.listen(0, r); });
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(() => { server?.close(); rmSync(dir, { recursive: true, force: true }); });

test('health check works', async () => {
  const r = await call('GET', '/health');
  assert.equal(r.status, 200);
  assert.equal(r.data.ok, true);
  assert.equal(r.data.counts.flats, 12);
});

test('admin login: wrong password is refused, right password works', async () => {
  let r = await call('POST', '/auth/login', { body: { email: 'admin@hrms.com', password: 'wrong' } });
  assert.equal(r.status, 401);
  r = await call('POST', '/auth/login', { body: { email: 'ADMIN@hrms.com ', password: 'admin123' } });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(r.data.token);
  assert.equal(r.data.user.role, 'admin');
  assert.equal(r.data.user.password_hash, undefined, 'password hash must never be sent');
  tokens.admin = r.data.token;
});

test('missing fields and bad JSON give clear 400 errors, not crashes', async () => {
  let r = await call('POST', '/auth/login', { body: {} });
  assert.equal(r.status, 400);
  r = await call('POST', '/auth/login', { body: '{not json' });
  assert.equal(r.status, 400);
  r = await call('POST', '/auth/tenant-login');
  assert.equal(r.status, 400);
});

test('tenant login with code', async () => {
  let r = await call('POST', '/auth/tenant-login', { body: { code: '000000' } });
  assert.equal(r.status, 401);
  r = await call('POST', '/auth/tenant-login', { body: { code: '123456' } });
  assert.equal(r.status, 200);
  tokens.tenant = r.data.token;
  r = await tenant.get('/me');
  assert.equal(r.data.user.name, 'Sabbir Hossain');
  assert.equal(r.data.flat.name, '1A');
});

test('pages need a valid login', async () => {
  assert.equal((await call('GET', '/flats')).status, 401);
  assert.equal((await call('GET', '/flats', { token: 'garbage' })).status, 401);
});

test('tenants cannot use manager routes', async () => {
  for (const u of ['/flats', '/tenants', '/bills', '/payments', '/summary', '/reports', '/expenses']) {
    assert.equal((await tenant.get(u)).status, 403, u);
  }
  assert.equal((await tenant.post('/notifications', { title: 'x', message: 'y' })).status, 403);
  assert.equal((await tenant.post('/bills/generate', {})).status, 403);
});

test('managers cannot use tenant-only routes', async () => {
  assert.equal((await admin.get('/my/bills')).status, 403);
  assert.equal((await admin.post('/maintenance', { title: 'a', description: 'b' })).status, 403);
});

test('ids that are not numbers return 404 instead of a server error', async () => {
  for (const [m, u] of [['get', '/tenants/abc'], ['del', '/flats/abc'], ['del', '/notifications/abc'], ['get', '/receipts/abc'], ['get', '/files/abc'], ['del', '/expenses/abc']]) {
    const r = await admin[m](u);
    assert.equal(r.status, 404, `${m} ${u} -> ${r.status} ${JSON.stringify(r.data)}`);
  }
});

test('unknown API route is a 404 JSON error', async () => {
  const r = await admin.get('/nope');
  assert.equal(r.status, 404);
  assert.equal(typeof r.data.error, 'string');
});

test('dashboard summary adds up', async () => {
  const r = await admin.get('/summary');
  assert.equal(r.status, 200);
  assert.equal(r.data.flats.total, 12);
  assert.equal(r.data.flats.occupied, 9);
  assert.ok(r.data.bills.billed >= r.data.bills.collected);
});

let flat;
test('add, edit and validate a flat', async () => {
  let r = await admin.post('/flats', { name: '7A', number: '701', floor: 7, rent: 30000, service: 500, elevator: '-5' });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  flat = r.data;
  assert.equal(flat.elevator, 0, 'negative charges become 0');
  r = await admin.post('/flats', { name: '7B', number: '701' });
  assert.equal(r.status, 409, 'duplicate flat number is refused');
  r = await admin.post('/flats', { name: '', number: '702' });
  assert.equal(r.status, 400);
  r = await admin.put(`/flats/${flat.id}`, { ...flat, rent: 31000 });
  assert.equal(r.status, 200);
  assert.equal(r.data.rent, 31000);
  r = await admin.put('/flats/99999', { ...flat });
  assert.equal(r.status, 404);
});

let newTenant;
test('assign a tenant, log in with the new code, regenerate the code', async () => {
  let r = await admin.post(`/flats/${flat.id}/tenant`, { name: 'Test Person', phone: '+880 1700 111222', email: 'test@example.com' });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.match(r.data.login_code, /^\d{6}$/);
  newTenant = r.data;
  r = await admin.post(`/flats/${flat.id}/tenant`, { name: 'Second', phone: '1' });
  assert.equal(r.status, 400, 'a flat cannot get two tenants');
  r = await call('POST', '/auth/tenant-login', { body: { code: newTenant.login_code } });
  assert.equal(r.status, 200);
  tokens.t2 = r.data.token;
  r = await admin.post(`/tenants/${newTenant.id}/code`);
  assert.equal(r.status, 200);
  assert.notEqual(r.data.login_code, newTenant.login_code);
  assert.equal((await call('POST', '/auth/tenant-login', { body: { code: newTenant.login_code } })).status, 401, 'old code stops working');
  newTenant.login_code = r.data.login_code;
});

test('flat with a tenant cannot be deleted or set to vacant', async () => {
  assert.equal((await admin.del(`/flats/${flat.id}`)).status, 400);
  assert.equal((await admin.put(`/flats/${flat.id}`, { ...flat, status: 'available' })).status, 400);
});

test('generate bills: only missing ones are created, the tenant is told', async () => {
  let r = await admin.post('/bills/generate', { month: thisMonth() });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.created, 1, 'only the new flat lacked a bill');
  r = await admin.post('/bills/generate', { month: thisMonth() });
  assert.equal(r.data.created, 0, 'running it again creates nothing');
  r = await admin.post('/bills/generate', { month: '2026-13' });
  assert.equal(r.status, 400);
  r = await as('t2').get('/notifications');
  assert.ok(r.data.some((n) => n.type === 'bill' && n.title.includes('bill is ready')));
  // other tenants did not get the flat-specific notice
  r = await tenant.get('/notifications');
  assert.ok(!r.data.some((n) => n.flat_id === flat.id));
});

test('generating with an empty body uses this month (no crash)', async () => {
  const r = await call('POST', '/bills/generate', { token: tokens.admin });
  assert.equal(r.status, 200, JSON.stringify(r.data));
});

test('next month bills include every occupied flat', async () => {
  const r = await admin.post('/bills/generate', { month: nextMonth() });
  assert.equal(r.data.created, 10);
  const list = await admin.get(`/bills?month=${nextMonth()}`);
  assert.equal(list.data.bills.length, 10);
  assert.ok(list.data.bills.every((b) => b.due_date === `${nextMonth()}-10`), 'due date is the 10th, with no timezone shift');
});

test('tenant pays online once; a second payment is refused', async () => {
  const t2 = as('t2');
  let r = await t2.get('/my/bills');
  const bill = r.data.find((b) => b.month === thisMonth());
  assert.equal(bill.total, 31500);
  r = await t2.post(`/my/bills/${bill.id}/pay`, { method: 'online' });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.status, 'paid');
  assert.match(r.data.payment.receipt_no, /^HR-\d+$/);
  r = await t2.post(`/my/bills/${bill.id}/pay`, { method: 'online' });
  assert.equal(r.status, 400);
  r = await admin.post(`/bills/${bill.id}/receive`, { method: 'cash' });
  assert.equal(r.status, 400, 'manager cannot record it again either');
});

test('two payments at the same moment create only one receipt', async () => {
  const t2 = as('t2');
  const bill = (await t2.get('/my/bills')).data.find((b) => b.month === nextMonth());
  const results = await Promise.all([
    t2.post(`/my/bills/${bill.id}/pay`, { method: 'online' }),
    t2.post(`/my/bills/${bill.id}/pay`, { method: 'online' }),
    admin.post(`/bills/${bill.id}/receive`, { method: 'cash' }),
  ]);
  const ok = results.filter((r) => r.status === 200);
  assert.equal(ok.length, 1, `statuses: ${results.map((r) => r.status)}`);
  assert.ok(results.every((r) => r.status < 500), `no server errors: ${results.map((r) => r.status)}`);
  const pays = (await admin.get('/payments')).data.filter((p) => p.bill_id === bill.id);
  assert.equal(pays.length, 1);
});

test('receipt numbers stay unique when many bills are paid together', async () => {
  const unpaid = (await admin.get(`/bills?month=${nextMonth()}`)).data.bills.filter((b) => b.status !== 'paid');
  const res = await Promise.all(unpaid.map((b) => admin.post(`/bills/${b.id}/receive`, { method: 'bkash', reference: 'X1' })));
  assert.ok(res.every((r) => r.status === 200), res.map((r) => `${r.status}:${r.data.error || ''}`).join(' '));
  const nos = res.map((r) => r.data.receipt_no);
  assert.equal(new Set(nos).size, nos.length);
});

test('cash request, then manager records it', async () => {
  const t = (await tenant.get('/my/bills')).data.find((b) => b.status === 'unpaid');
  assert.ok(t, 'seed tenant has an unpaid bill');
  let r = await tenant.post(`/my/bills/${t.id}/pay`, { method: 'cash' });
  assert.equal(r.data.status, 'cash_requested');
  r = await admin.post(`/bills/${t.id}/receive`, { method: 'cash' });
  assert.equal(r.status, 200);
});

test('receipts: owner and manager can see it, other tenants cannot', async () => {
  const bill = (await as('t2').get('/my/bills')).data.find((b) => b.payment_id);
  let r = await as('t2').get(`/receipts/${bill.payment_id}`);
  assert.equal(r.status, 200);
  assert.equal(r.data.amount, bill.total);
  assert.ok(Array.isArray(r.data.items));
  assert.equal((await admin.get(`/receipts/${bill.payment_id}`)).status, 200);
  assert.equal((await tenant.get(`/receipts/${bill.payment_id}`)).status, 404);
});

test('payments CSV export', async () => {
  const res = await call('GET', '/payments?format=csv', { token: tokens.admin, raw: true });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/csv/);
  const text = await res.text();
  assert.match(text.split('\n')[0], /Receipt/);
  assert.ok(text.split('\n').length > 5);
});

let docId;
test('documents: upload, type and size limits, privacy, delete', async () => {
  const t2 = as('t2');
  let r = await t2.post('/my/documents', png());
  assert.equal(r.status, 201, JSON.stringify(r.data));
  docId = r.data.id;
  r = await t2.post('/my/documents', { name: 'x.svg', mime: 'image/svg+xml', data: 'PHN2Zz4=' });
  assert.equal(r.status, 400, 'svg is refused');
  r = await t2.post('/my/documents', { name: 'x.pdf', mime: 'application/pdf', data: '' });
  assert.equal(r.status, 400, 'empty file is refused');
  const big = Buffer.alloc(2 * 1024 * 1024 + 10, 1).toString('base64');
  r = await t2.post('/my/documents', { name: 'big.pdf', mime: 'application/pdf', data: big });
  assert.equal(r.status, 413);
  const file = await call('GET', `/files/${docId}`, { token: tokens.t2, raw: true });
  assert.equal(file.status, 200);
  assert.equal(file.headers.get('content-type'), 'image/png');
  assert.equal((await call('GET', `/files/${docId}`, { token: tokens.admin, raw: true })).status, 200);
  assert.equal((await tenant.get(`/files/${docId}`)).status, 404, 'another tenant cannot open it');
  assert.equal((await tenant.del(`/my/documents/${docId}`)).status, 404, 'another tenant cannot delete it');
  r = await admin.get(`/tenants/${newTenant.id}`);
  assert.equal(r.data.documents.length, 1);
  assert.equal((await t2.del(`/my/documents/${docId}`)).status, 200);
});

let reqId;
test('repair request with photo, manager updates it, tenant is notified', async () => {
  const t2 = as('t2');
  let r = await t2.post('/maintenance', { title: 'Tap leaking', description: 'Kitchen tap', priority: 'urgent', image: png() });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  reqId = r.data.id;
  assert.ok(r.data.image_id);
  r = await t2.post('/maintenance', { title: '', description: '' });
  assert.equal(r.status, 400);
  r = await admin.get('/maintenance');
  assert.equal(r.data[0].priority, 'urgent', 'urgent requests are listed first');
  r = await admin.patch(`/maintenance/${reqId}`, { status: 'in_progress', admin_note: 'Plumber on Saturday' });
  assert.equal(r.status, 200);
  r = await t2.get('/maintenance');
  assert.equal(r.data.find((m) => m.id === reqId).status, 'in_progress');
  r = await t2.get('/notifications');
  assert.ok(r.data.some((n) => n.type === 'maintenance' && n.message.includes('Plumber')));
  assert.ok(!(await tenant.get('/maintenance')).data.some((m) => m.id === reqId), 'other tenants do not see it');
});

test('notices: all tenants or one flat, read tracking', async () => {
  let r = await admin.post('/notifications', { title: 'Lift service', message: 'Lift off on Sunday', type: 'notice' });
  assert.equal(r.status, 201);
  const all = r.data.id;
  r = await admin.post('/notifications', { title: 'Only 7A', message: 'Hi', flat_id: flat.id });
  const only = r.data.id;
  r = await admin.post('/notifications', { title: 'x', message: 'y', flat_id: 99999 });
  assert.equal(r.status, 400);
  const seen = (await tenant.get('/notifications')).data.map((n) => n.id);
  assert.ok(seen.includes(all) && !seen.includes(only));
  assert.equal((await tenant.post('/notifications/read', { ids: [all] })).status, 200);
  assert.equal((await call('POST', '/notifications/read', { token: tokens.tenant })).status, 200, 'empty body does not crash');
  const n = (await tenant.get('/notifications')).data.find((x) => x.id === all);
  assert.equal(n.read, true);
  r = await admin.get('/notifications');
  assert.equal(r.data.find((x) => x.id === all).reads, 1);
});

test('expenses and reports', async () => {
  let r = await admin.post('/expenses', { title: 'Paint', amount: 5000, spent_on: `${thisMonth()}-01`, category: 'repairs' });
  assert.equal(r.status, 201);
  r = await admin.post('/expenses', { title: 'Zero', amount: 0, spent_on: '2026-01-01' });
  assert.equal(r.status, 400);
  r = await admin.post('/expenses', { title: 'Bad date', amount: 10, spent_on: '2026-02-31' });
  assert.equal(r.status, 400, 'invalid date is a 400, not a server error');
  r = await admin.get('/reports?months=6');
  assert.equal(r.data.months.length, 6);
  const cur = r.data.months.find((m) => m.month === thisMonth());
  assert.ok(cur.expenses >= 5000 && cur.collected > 0);
});

test('profile update and password change', async () => {
  let r = await admin.put('/me', { name: 'Nusroth', email: 'admin@hrms.com', phone: '017' });
  assert.equal(r.status, 200);
  r = await admin.put('/me/password', { current: 'nope', next: 'newpass123' });
  assert.equal(r.status, 400);
  r = await admin.put('/me/password', { current: 'admin123', next: 'short' });
  assert.equal(r.status, 400);
  r = await admin.put('/me/password', { current: 'admin123', next: 'newpass123' });
  assert.equal(r.status, 200);
  assert.equal((await call('POST', '/auth/login', { body: { email: 'admin@hrms.com', password: 'newpass123' } })).status, 200);
  r = await tenant.put('/me', { name: 'Sabbir H', phone: '0171' });
  assert.equal(r.status, 200);
  assert.equal((await tenant.put('/me/password', { current: 'a', next: 'bbbbbbbb' })).status, 400);
  r = await tenant.put('/me', { name: 'Sabbir', email: 'ADMIN@hrms.com' });
  assert.equal(r.status, 409, 'a tenant cannot take the manager\'s email');
});

test('register a manager needs the signup key', async () => {
  let r = await call('POST', '/auth/register', { body: { name: 'B', email: 'b@x.com', password: 'longpass1', signup_key: 'wrong' } });
  assert.equal(r.status, 403);
  r = await call('POST', '/auth/register', { body: { name: 'B', email: 'b@x.com', password: 'longpass1', signup_key: 'test-key' } });
  assert.equal(r.status, 201);
  r = await call('POST', '/auth/register', { body: { name: 'B', email: 'B@x.com', password: 'longpass1', signup_key: 'test-key' } });
  assert.equal(r.status, 409);
});

test('move out: code stops working, flat is free, email can be reused', async () => {
  let r = await admin.del(`/flats/${flat.id}/tenant`);
  assert.equal(r.status, 200);
  assert.equal((await call('POST', '/auth/tenant-login', { body: { code: newTenant.login_code } })).status, 401);
  assert.equal((await as('t2').get('/me')).status, 401, 'old session stops working');
  r = await admin.get('/flats');
  const f = r.data.find((x) => x.id === flat.id);
  assert.equal(f.tenant_id, null);
  assert.equal(f.status, 'available');
  // the same person moves back in later with the same email
  r = await admin.post(`/flats/${flat.id}/tenant`, { name: 'Test Person', phone: '+880 1700 111222', email: 'test@example.com' });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  // the new tenant does not see the old tenant's flat notices
  const login = await call('POST', '/auth/tenant-login', { body: { code: r.data.login_code } });
  const notes = (await call('GET', '/notifications', { token: login.data.token })).data;
  assert.ok(!notes.some((n) => n.title === 'Only 7A'), 'previous tenant\'s private notices are hidden');
  // history is kept
  const bills = await admin.get(`/bills?month=${thisMonth()}`);
  assert.ok(bills.data.bills.some((b) => b.flat_id === flat.id && b.status === 'paid'));
});

test('flat without tenant can be deleted', async () => {
  const r = await admin.post('/flats', { name: '8A', number: '801', floor: 8, rent: 1000 });
  assert.equal((await admin.del(`/flats/${r.data.id}`)).status, 200);
  assert.equal((await admin.del(`/flats/${r.data.id}`)).status, 404);
});

test('too many wrong login codes are blocked for a while', async () => {
  let last;
  for (let i = 0; i < 20; i++) last = await call('POST', '/auth/tenant-login', { body: { code: String(100000 + i) } });
  assert.equal(last.status, 429);
});
