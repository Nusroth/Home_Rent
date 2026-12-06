import { Router } from 'express';
import { q, one } from '../db.js';
import { saveFile } from './files.js';
import { wrap, httpError, requireAuth, requireAdmin, requireTenant, need, logActivity, idParam } from '../lib.js';

const r = Router();
r.param('id', idParam);
const STATUS = ['received', 'in_progress', 'done'];

r.get('/maintenance', requireAuth, wrap(async (req, res) => {
  const mine = req.user.role === 'tenant';
  const rows = await q(`SELECT m.*, f.name AS flat_name, u.name AS tenant_name, u.phone AS tenant_phone FROM maintenance m
    LEFT JOIN flats f ON f.id=m.flat_id LEFT JOIN users u ON u.id=m.tenant_id
    ${mine ? 'WHERE m.tenant_id=$1' : ''} ORDER BY CASE m.priority WHEN 'urgent' THEN 0 WHEN 'normal' THEN 1 ELSE 2 END, m.created_at DESC`,
  mine ? [req.user.id] : []);
  res.json(rows);
}));

r.post('/maintenance', requireAuth, requireTenant, wrap(async (req, res) => {
  need(req.body, ['title', 'description']);
  if (!req.user.flat_id) throw httpError(400, 'You are not linked to a flat');
  let imageId = null;
  if (req.body.image) imageId = (await saveFile(req.user.id, 'maintenance', req.body.image)).id;
  const priority = ['low', 'normal', 'urgent'].includes(req.body.priority) ? req.body.priority : 'normal';
  const [m] = await q(`INSERT INTO maintenance (tenant_id,flat_id,title,description,priority,image_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [req.user.id, req.user.flat_id, String(req.body.title).trim(), String(req.body.description).trim(), priority, imageId]);
  const f = await one(`SELECT name FROM flats WHERE id=$1`, [req.user.flat_id]);
  await logActivity('maintenance', `New request: ${m.title} in flat ${f?.name}`);
  res.status(201).json(m);
}));

r.patch('/maintenance/:id', requireAuth, requireAdmin, wrap(async (req, res) => {
  const cur = await one(`SELECT * FROM maintenance WHERE id=$1`, [req.params.id]);
  if (!cur) throw httpError(404, 'Request not found');
  const status = STATUS.includes(req.body.status) ? req.body.status : cur.status;
  const note = req.body.admin_note !== undefined ? String(req.body.admin_note).trim() || null : cur.admin_note;
  const [m] = await q(`UPDATE maintenance SET status=$1, admin_note=$2, updated_at=now() WHERE id=$3 RETURNING *`, [status, note, cur.id]);
  if (status !== cur.status) {
    const label = { received: 'received', in_progress: 'in progress', done: 'done' }[status];
    await q(`INSERT INTO notifications (title,message,type,flat_id,created_by) VALUES ($1,$2,'maintenance',$3,$4)`,
      [`Request update: ${cur.title}`, `Your request is now ${label}.${note ? ` Note: ${note}` : ''}`, cur.flat_id, req.user.id]);
  }
  res.json(m);
}));

export default r;
