import { Router } from 'express';
import { q, one } from '../db.js';
import { wrap, httpError, requireAuth, requireTenant, need, idParam } from '../lib.js';

const r = Router();
r.param('id', idParam);
const MAX = 2 * 1024 * 1024; // 2 MB per file keeps requests under Vercel's body limit
const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];

export async function saveFile(ownerId, kind, { name, mime, data }) {
  if (!ALLOWED.includes(mime)) throw httpError(400, 'Upload a PDF, JPG, PNG or WebP file');
  const buf = Buffer.from(String(data).split(',').pop(), 'base64');
  if (!buf.length) throw httpError(400, 'The file is empty');
  if (buf.length > MAX) throw httpError(413, 'Files must be 2 MB or smaller');
  const safe = String(name || 'file').replace(/[^\w.\- ]+/g, '_').slice(0, 120);
  const [f] = await q(`INSERT INTO files (owner_id,kind,name,mime,size,data) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id,name,mime,size,created_at`,
    [ownerId, kind, safe, mime, buf.length, buf]);
  return f;
}

r.get('/my/documents', requireAuth, requireTenant, wrap(async (req, res) => {
  res.json(await q(`SELECT id,name,mime,size,created_at FROM files WHERE owner_id=$1 AND kind='document' ORDER BY created_at DESC`, [req.user.id]));
}));

r.post('/my/documents', requireAuth, requireTenant, wrap(async (req, res) => {
  need(req.body, ['name', 'mime', 'data']);
  const [{ n }] = await q(`SELECT count(*)::int AS n FROM files WHERE owner_id=$1 AND kind='document'`, [req.user.id]);
  if (n >= 20) throw httpError(400, 'You can keep up to 20 documents. Delete one to upload another.');
  res.status(201).json(await saveFile(req.user.id, 'document', req.body));
}));

r.delete('/my/documents/:id', requireAuth, requireTenant, wrap(async (req, res) => {
  const rows = await q(`DELETE FROM files WHERE id=$1 AND owner_id=$2 AND kind='document' RETURNING id`, [req.params.id, req.user.id]);
  if (!rows.length) throw httpError(404, 'Document not found');
  res.json({ ok: true });
}));

r.get('/files/:id', requireAuth, wrap(async (req, res) => {
  const f = await one(`SELECT * FROM files WHERE id=$1`, [req.params.id]);
  if (!f || (req.user.role !== 'admin' && f.owner_id !== req.user.id)) throw httpError(404, 'File not found');
  res.setHeader('Content-Type', f.mime);
  res.setHeader('Content-Disposition', `inline; filename="${f.name}"`);
  res.setHeader('Cache-Control', 'private, max-age=300');
  res.send(Buffer.from(f.data));
}));

export default r;
