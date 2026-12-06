import { Router } from 'express';
import { q, one } from '../db.js';
import { billItems } from '../seed.js';
import { wrap, httpError, requireAuth, requireAdmin, requireTenant, logActivity, monthKey, idParam } from '../lib.js';

const r = Router();
r.param('id', idParam);
const validMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '');

// Marks the bill paid and creates the payment in one statement, so two clicks
// at the same moment can never pay a bill twice or share a receipt number.
async function recordPayment(bill, { method, reference, receivedBy }) {
  const [p] = await q(`
    WITH b AS (UPDATE bills SET status='paid', paid_at=now() WHERE id=$1 AND status<>'paid' RETURNING id, tenant_id, total)
    INSERT INTO payments (receipt_no,bill_id,tenant_id,amount,method,reference,received_by)
    SELECT 'HR-' || nextval('receipt_seq'), id, tenant_id, total, $2, $3, $4 FROM b
    RETURNING *`, [bill.id, method, reference ? String(reference).slice(0, 60) : null, receivedBy || null]);
  if (!p) throw httpError(400, 'This bill is already paid');
  return p;
}

// ---------- admin ----------
r.post('/bills/generate', requireAuth, requireAdmin, wrap(async (req, res) => {
  const month = req.body.month || monthKey();
  if (!validMonth(month)) throw httpError(400, 'Month must look like 2026-12');
  const flats = await q(`SELECT * FROM flats WHERE tenant_id IS NOT NULL`);
  const [y, m] = month.split('-').map(Number);
  const due = `${month}-${String(Math.min(28, parseInt(req.body.due_day || 10, 10) || 10)).padStart(2, '0')}`;
  const createdFlats = [];
  for (const f of flats) {
    const items = billItems(f);
    const total = items.reduce((s, x) => s + x.amount, 0);
    const rows = await q(`INSERT INTO bills (flat_id,tenant_id,month,items,total,due_date) VALUES ($1,$2,$3,$4,$5,$6)
      ON CONFLICT (flat_id,month) DO NOTHING RETURNING id`, [f.id, f.tenant_id, month, JSON.stringify(items), total, due]);
    if (rows.length) createdFlats.push(f.id);
  }
  const created = createdFlats.length;
  if (created) {
    const label = new Date(y, m - 1, 1).toLocaleString('en-GB', { month: 'long', year: 'numeric' });
    const msg = [`${label} bill is ready`, `Your bill for ${label} is in the Bills page. Please pay by ${due}.`];
    // one notice for everyone when every flat got a bill, otherwise only the flats that did
    for (const fid of created === flats.length ? [null] : createdFlats) {
      await q(`INSERT INTO notifications (title,message,type,flat_id,created_by) VALUES ($1,$2,'bill',$3,$4)`, [...msg, fid, req.user.id]);
    }
    await logActivity('bill', `${created} bills generated for ${label}`);
  }
  res.json({ created, skipped: flats.length - created });
}));

r.get('/bills', requireAuth, requireAdmin, wrap(async (req, res) => {
  const month = validMonth(req.query.month) ? req.query.month : monthKey();
  const rows = await q(`SELECT b.*, f.name AS flat_name, u.name AS tenant_name, u.phone AS tenant_phone, p.id AS payment_id, p.receipt_no, p.method
    FROM bills b JOIN flats f ON f.id=b.flat_id LEFT JOIN users u ON u.id=b.tenant_id LEFT JOIN payments p ON p.bill_id=b.id
    WHERE b.month=$1 ORDER BY f.floor, f.name`, [month]);
  res.json({ month, bills: rows });
}));

r.post('/bills/:id/receive', requireAuth, requireAdmin, wrap(async (req, res) => {
  const bill = await one(`SELECT b.*, u.name AS tenant_name FROM bills b LEFT JOIN users u ON u.id=b.tenant_id WHERE b.id=$1`, [req.params.id]);
  if (!bill) throw httpError(404, 'Bill not found');
  if (bill.status === 'paid') throw httpError(400, 'This bill is already paid');
  const method = ['cash', 'bank', 'bkash', 'online'].includes(req.body.method) ? req.body.method : 'cash';
  const p = await recordPayment(bill, { method, reference: req.body.reference, receivedBy: req.user.id });
  await logActivity('payment', `${bill.tenant_name} paid ৳${bill.total.toLocaleString('en-IN')} (${method})`);
  res.json(p);
}));

r.get('/payments', requireAuth, requireAdmin, wrap(async (req, res) => {
  const rows = await q(`SELECT p.*, b.month, f.name AS flat_name, u.name AS tenant_name FROM payments p
    JOIN bills b ON b.id=p.bill_id JOIN flats f ON f.id=b.flat_id LEFT JOIN users u ON u.id=p.tenant_id
    ORDER BY p.created_at DESC LIMIT 500`);
  if (req.query.format === 'csv') {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['Receipt', 'Date', 'Month', 'Flat', 'Tenant', 'Method', 'Reference', 'Amount (BDT)'].join(',')];
    for (const p of rows) lines.push([p.receipt_no, new Date(p.created_at).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' }), p.month, p.flat_name, p.tenant_name, p.method, p.reference, p.amount].map(esc).join(','));
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="payments.csv"');
    return res.send('﻿' + lines.join('\n'));
  }
  res.json(rows);
}));

// ---------- tenant ----------
r.get('/my/bills', requireAuth, requireTenant, wrap(async (req, res) => {
  const bills = await q(`SELECT b.*, p.id AS payment_id, p.receipt_no, p.method, p.created_at AS paid_on FROM bills b
    LEFT JOIN payments p ON p.bill_id=b.id WHERE b.tenant_id=$1 ORDER BY b.month DESC`, [req.user.id]);
  res.json(bills);
}));

r.post('/my/bills/:id/pay', requireAuth, requireTenant, wrap(async (req, res) => {
  const bill = await one(`SELECT * FROM bills WHERE id=$1 AND tenant_id=$2`, [req.params.id, req.user.id]);
  if (!bill) throw httpError(404, 'Bill not found');
  if (bill.status === 'paid') throw httpError(400, 'This bill is already paid');
  if (req.body.method === 'cash') {
    const rows = await q(`UPDATE bills SET status='cash_requested' WHERE id=$1 AND status='unpaid' RETURNING id`, [bill.id]);
    if (!rows.length) throw httpError(400, 'You already asked to pay this bill in cash');
    await logActivity('payment', `${req.user.name} asked to pay ৳${bill.total.toLocaleString('en-IN')} in cash`);
    return res.json({ status: 'cash_requested' });
  }
  // Online payment: this is a demo checkout. Connect a real gateway (SSLCommerz, bKash) here before going live.
  const method = req.body.method === 'bkash' ? 'bkash' : 'online';
  const p = await recordPayment(bill, { method, reference: `DEMO-${Date.now().toString().slice(-8)}` });
  await logActivity('payment', `${req.user.name} paid ৳${bill.total.toLocaleString('en-IN')} online`);
  res.json({ status: 'paid', payment: p });
}));

// ---------- shared ----------
r.get('/receipts/:id', requireAuth, wrap(async (req, res) => {
  const p = await one(`SELECT p.*, b.month, b.items, b.due_date, f.name AS flat_name, f.number AS flat_number, u.name AS tenant_name, u.phone AS tenant_phone,
      a.name AS received_by_name
    FROM payments p JOIN bills b ON b.id=p.bill_id JOIN flats f ON f.id=b.flat_id LEFT JOIN users u ON u.id=p.tenant_id LEFT JOIN users a ON a.id=p.received_by
    WHERE p.id=$1`, [req.params.id]);
  if (!p || (req.user.role === 'tenant' && p.tenant_id !== req.user.id)) throw httpError(404, 'Receipt not found');
  res.json(p);
}));

export default r;
