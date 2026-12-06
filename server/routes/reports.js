import { Router } from 'express';
import { q } from '../db.js';
import { isDate, wrap, httpError, requireAuth, requireAdmin, need, int, monthKey, idParam } from '../lib.js';

const r = Router();
r.param('id', idParam);
r.use(['/summary', '/reports', '/expenses', '/activity'], requireAuth, requireAdmin);

const CATS = ['utilities', 'repairs', 'staff', 'tax', 'other'];

function lastMonths(n) {
  const out = [];
  const d = new Date();
  for (let i = n - 1; i >= 0; i--) out.push(monthKey(new Date(d.getFullYear(), d.getMonth() - i, 1)));
  return out;
}

r.get('/summary', wrap(async (req, res) => {
  const month = monthKey();
  const [flats] = await q(`SELECT count(*)::int AS total,
      count(*) FILTER (WHERE tenant_id IS NOT NULL)::int AS occupied,
      count(*) FILTER (WHERE status='repair')::int AS repair FROM flats`);
  const [bills] = await q(`SELECT COALESCE(sum(total),0)::int AS billed,
      COALESCE(sum(total) FILTER (WHERE status='paid'),0)::int AS collected,
      count(*) FILTER (WHERE status<>'paid')::int AS unpaid_count,
      count(*) FILTER (WHERE status='cash_requested')::int AS cash_requests,
      count(*)::int AS bill_count FROM bills WHERE month=$1`, [month]);
  const [overdue] = await q(`SELECT count(*)::int AS n, COALESCE(sum(total),0)::int AS amount FROM bills WHERE status<>'paid' AND due_date < CURRENT_DATE`);
  const [exp] = await q(`SELECT COALESCE(sum(amount),0)::int AS spent FROM expenses WHERE to_char(spent_on,'YYYY-MM')=$1`, [month]);
  const [maint] = await q(`SELECT count(*) FILTER (WHERE status<>'done')::int AS open, count(*) FILTER (WHERE status<>'done' AND priority='urgent')::int AS urgent FROM maintenance`);
  const activity = await q(`SELECT * FROM activity ORDER BY created_at DESC LIMIT 8`);
  res.json({ month, flats, bills, overdue, expenses: exp, maintenance: maint, activity });
}));

r.get('/reports', wrap(async (req, res) => {
  const months = lastMonths(Math.min(12, int(req.query.months, 6) || 6));
  const income = await q(`SELECT b.month, COALESCE(sum(p.amount),0)::int AS amount FROM payments p JOIN bills b ON b.id=p.bill_id WHERE b.month = ANY($1) GROUP BY b.month`, [months]);
  const billed = await q(`SELECT month, COALESCE(sum(total),0)::int AS amount FROM bills WHERE month = ANY($1) GROUP BY month`, [months]);
  const spent = await q(`SELECT to_char(spent_on,'YYYY-MM') AS month, COALESCE(sum(amount),0)::int AS amount FROM expenses WHERE to_char(spent_on,'YYYY-MM') = ANY($1) GROUP BY 1`, [months]);
  const byCat = await q(`SELECT category, sum(amount)::int AS amount FROM expenses WHERE to_char(spent_on,'YYYY-MM') = ANY($1) GROUP BY category ORDER BY 2 DESC`, [months]);
  const pick = (rows, m) => rows.find((x) => x.month === m)?.amount || 0;
  res.json({
    months: months.map((m) => ({ month: m, billed: pick(billed, m), collected: pick(income, m), expenses: pick(spent, m) })),
    by_category: byCat,
  });
}));

r.get('/activity', wrap(async (req, res) => res.json(await q(`SELECT * FROM activity ORDER BY created_at DESC LIMIT 50`))));

r.get('/expenses', wrap(async (req, res) => {
  const month = /^\d{4}-\d{2}$/.test(req.query.month || '') ? req.query.month : null;
  res.json(await q(`SELECT * FROM expenses ${month ? `WHERE to_char(spent_on,'YYYY-MM')=$1` : ''} ORDER BY spent_on DESC, id DESC LIMIT 300`, month ? [month] : []));
}));

r.post('/expenses', wrap(async (req, res) => {
  need(req.body, ['title', 'amount', 'spent_on']);
  if (!isDate(req.body.spent_on)) throw httpError(400, 'Date must be a real date');
  const amount = int(req.body.amount);
  if (!amount) throw httpError(400, 'Amount must be more than 0');
  const [e] = await q(`INSERT INTO expenses (title,category,amount,spent_on,note) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [String(req.body.title).trim(), CATS.includes(req.body.category) ? req.body.category : 'other', amount, req.body.spent_on, req.body.note || null]);
  res.status(201).json(e);
}));

r.delete('/expenses/:id', wrap(async (req, res) => {
  await q(`DELETE FROM expenses WHERE id=$1`, [req.params.id]);
  res.json({ ok: true });
}));

export default r;
