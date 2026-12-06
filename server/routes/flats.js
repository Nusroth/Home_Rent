import { Router } from 'express';
import { q, one } from '../db.js';
import { isDate, wrap, httpError, requireAuth, requireAdmin, need, int, newLoginCode, logActivity, monthKey, idParam } from '../lib.js';

const r = Router();
r.param('id', idParam);
r.use(['/flats', '/tenants'], requireAuth, requireAdmin);

const CHARGES = ['rent', 'maintenance', 'service', 'elevator', 'security', 'society'];

r.get('/flats', wrap(async (req, res) => {
  const rows = await q(`
    SELECT f.*, u.name AS tenant_name, u.phone AS tenant_phone, u.login_code,
           b.status AS bill_status, b.total AS bill_total, b.due_date,
           (SELECT count(*)::int FROM bills ob WHERE ob.flat_id=f.id AND ob.status<>'paid' AND ob.due_date < CURRENT_DATE) AS overdue_count
    FROM flats f
    LEFT JOIN users u ON u.id = f.tenant_id
    LEFT JOIN bills b ON b.flat_id = f.id AND b.month = $1
    ORDER BY f.floor DESC, f.name`, [monthKey()]);
  res.json(rows);
}));

function flatValues(b) {
  need(b, ['name', 'number']);
  const status = ['available', 'booked', 'repair'].includes(b.status) ? b.status : 'available';
  return [String(b.name).trim(), String(b.number).trim(), int(b.floor, 1), b.area ? int(b.area) : null, b.bedrooms ? int(b.bedrooms) : null, status,
    ...CHARGES.map((c) => int(b[c]))];
}

r.post('/flats', wrap(async (req, res) => {
  const v = flatValues(req.body);
  if (await one(`SELECT 1 FROM flats WHERE number=$1`, [v[1]])) throw httpError(409, `Flat number ${v[1]} already exists`);
  const [f] = await q(`INSERT INTO flats (name,number,floor,area,bedrooms,status,${CHARGES.join(',')})
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`, v);
  await logActivity('flat', `Flat ${f.name} added`);
  res.status(201).json(f);
}));

r.put('/flats/:id', wrap(async (req, res) => {
  const v = flatValues(req.body);
  const cur = await one(`SELECT * FROM flats WHERE id=$1`, [req.params.id]);
  if (!cur) throw httpError(404, 'Flat not found');
  if (cur.tenant_id && v[5] !== 'booked') throw httpError(400, 'Move the tenant out before changing this flat\'s status');
  if (await one(`SELECT 1 FROM flats WHERE number=$1 AND id<>$2`, [v[1], req.params.id])) throw httpError(409, `Flat number ${v[1]} already exists`);
  const [f] = await q(`UPDATE flats SET name=$1,number=$2,floor=$3,area=$4,bedrooms=$5,status=$6,
    rent=$7,maintenance=$8,service=$9,elevator=$10,security=$11,society=$12 WHERE id=$13 RETURNING *`, [...v, req.params.id]);
  res.json(f);
}));

r.delete('/flats/:id', wrap(async (req, res) => {
  const f = await one(`SELECT * FROM flats WHERE id=$1`, [req.params.id]);
  if (!f) throw httpError(404, 'Flat not found');
  if (f.tenant_id) throw httpError(400, 'Move the tenant out before deleting this flat');
  await q(`DELETE FROM flats WHERE id=$1`, [f.id]);
  await logActivity('flat', `Flat ${f.name} deleted`);
  res.json({ ok: true });
}));

// assign a new tenant to a flat; returns the tenant's login code
r.post('/flats/:id/tenant', wrap(async (req, res) => {
  need(req.body, ['name', 'phone']);
  const f = await one(`SELECT * FROM flats WHERE id=$1`, [req.params.id]);
  if (!f) throw httpError(404, 'Flat not found');
  if (f.tenant_id) throw httpError(400, `Flat ${f.name} already has a tenant`);
  if (f.status === 'repair') throw httpError(400, `Flat ${f.name} is under repair`);
  const email = req.body.email ? String(req.body.email).trim().toLowerCase() : null;
  if (email && await one(`SELECT 1 FROM users WHERE email=$1 AND active`, [email])) throw httpError(409, 'That email is already in use');
  if (req.body.move_in && !isDate(req.body.move_in)) throw httpError(400, 'Move-in date must be a real date');
  const code = await newLoginCode();
  const [u] = await q(`INSERT INTO users (role,name,email,phone,login_code,flat_id,move_in) VALUES ('tenant',$1,$2,$3,$4,$5,$6) RETURNING id,name,login_code`,
    [req.body.name.trim(), email, req.body.phone.trim(), code, f.id, req.body.move_in || new Date().toLocaleDateString('en-CA')]);
  await q(`UPDATE flats SET tenant_id=$1, status='booked' WHERE id=$2`, [u.id, f.id]);
  await logActivity('tenant', `${u.name} moved into flat ${f.name}`);
  res.status(201).json(u);
}));

r.delete('/flats/:id/tenant', wrap(async (req, res) => {
  const f = await one(`SELECT f.*, u.name AS tenant_name FROM flats f LEFT JOIN users u ON u.id=f.tenant_id WHERE f.id=$1`, [req.params.id]);
  if (!f?.tenant_id) throw httpError(400, 'This flat has no tenant');
  await q(`UPDATE users SET active=false, login_code=NULL, flat_id=NULL WHERE id=$1`, [f.tenant_id]);
  await q(`UPDATE flats SET tenant_id=NULL, status='available' WHERE id=$1`, [f.id]);
  await logActivity('tenant', `${f.tenant_name} moved out of flat ${f.name}`);
  res.json({ ok: true });
}));

r.post('/tenants/:id/code', wrap(async (req, res) => {
  const u = await one(`SELECT id FROM users WHERE id=$1 AND role='tenant' AND active`, [req.params.id]);
  if (!u) throw httpError(404, 'Tenant not found');
  const code = await newLoginCode();
  await q(`UPDATE users SET login_code=$1 WHERE id=$2`, [code, u.id]);
  res.json({ login_code: code });
}));

r.get('/tenants', wrap(async (req, res) => {
  const rows = await q(`
    SELECT u.id, u.name, u.email, u.phone, u.login_code, u.move_in, f.id AS flat_id, f.name AS flat_name, f.number AS flat_number,
      (SELECT COALESCE(sum(total),0)::int FROM bills b WHERE b.tenant_id=u.id AND b.status<>'paid') AS due
    FROM users u LEFT JOIN flats f ON f.tenant_id=u.id
    WHERE u.role='tenant' AND u.active ORDER BY f.floor, f.name`);
  res.json(rows);
}));

r.get('/tenants/:id', wrap(async (req, res) => {
  const t = await one(`SELECT u.id,u.name,u.email,u.phone,u.login_code,u.move_in,u.active,f.name AS flat_name,f.id AS flat_id
    FROM users u LEFT JOIN flats f ON f.tenant_id=u.id WHERE u.id=$1 AND u.role='tenant'`, [req.params.id]);
  if (!t) throw httpError(404, 'Tenant not found');
  const bills = await q(`SELECT b.id,b.month,b.total,b.status,b.due_date,p.receipt_no,p.id AS payment_id FROM bills b
    LEFT JOIN payments p ON p.bill_id=b.id WHERE b.tenant_id=$1 ORDER BY b.month DESC`, [t.id]);
  const documents = await q(`SELECT id,name,mime,size,created_at FROM files WHERE owner_id=$1 AND kind='document' ORDER BY created_at DESC`, [t.id]);
  res.json({ tenant: t, bills, documents });
}));

export default r;
