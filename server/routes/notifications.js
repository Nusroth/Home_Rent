import { Router } from 'express';
import { q, one } from '../db.js';
import { wrap, httpError, requireAuth, requireAdmin, need, idParam } from '../lib.js';

const r = Router();
r.param('id', idParam);
const TYPES = ['notice', 'bill', 'maintenance', 'custom'];

r.get('/notifications', requireAuth, wrap(async (req, res) => {
  if (req.user.role === 'admin') {
    return res.json(await q(`SELECT n.*, f.name AS flat_name,
      (SELECT count(*)::int FROM notification_reads r WHERE r.notification_id=n.id) AS reads
      FROM notifications n LEFT JOIN flats f ON f.id=n.flat_id ORDER BY n.created_at DESC LIMIT 200`));
  }
  res.json(await q(`SELECT n.*, (r.user_id IS NOT NULL) AS read FROM notifications n
    LEFT JOIN notification_reads r ON r.notification_id=n.id AND r.user_id=$1
    CROSS JOIN (SELECT created_at FROM users WHERE id=$1) me
    WHERE (n.flat_id IS NULL AND n.created_at >= me.created_at - interval '60 days')
       OR (n.flat_id = $2 AND n.created_at >= me.created_at)
    ORDER BY n.created_at DESC LIMIT 100`, [req.user.id, req.user.flat_id]));
}));

r.post('/notifications', requireAuth, requireAdmin, wrap(async (req, res) => {
  need(req.body, ['title', 'message']);
  const type = TYPES.includes(req.body.type) ? req.body.type : 'notice';
  let flatId = null;
  if (req.body.flat_id) {
    const f = await one(`SELECT id FROM flats WHERE id=$1`, [req.body.flat_id]);
    if (!f) throw httpError(400, 'Choose a valid flat');
    flatId = f.id;
  }
  const [n] = await q(`INSERT INTO notifications (title,message,type,flat_id,created_by) VALUES ($1,$2,$3,$4,$5) RETURNING *`,
    [String(req.body.title).trim(), String(req.body.message).trim(), type, flatId, req.user.id]);
  res.status(201).json(n);
}));

r.post('/notifications/read', requireAuth, wrap(async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0 && n < 1e9).slice(0, 200) : [];
  for (const id of ids) {
    await q(`INSERT INTO notification_reads (notification_id,user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING`, [id, req.user.id]);
  }
  res.json({ ok: true });
}));

r.delete('/notifications/:id', requireAuth, requireAdmin, wrap(async (req, res) => {
  await q(`DELETE FROM notifications WHERE id=$1`, [req.params.id]);
  res.json({ ok: true });
}));

export default r;
