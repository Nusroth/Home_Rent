import jwt from 'jsonwebtoken';
import { q } from './db.js';

const SECRET = () => {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.VERCEL) throw Object.assign(new Error('JWT_SECRET is not set'), { setup: true });
  return 'dev-only-secret-change-me';
};

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, SECRET(), { expiresIn: '7d' });
}

export const requireAuth = wrap(async (req, res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) throw httpError(401, 'Please log in');
  let payload;
  try { payload = jwt.verify(token, SECRET()); } catch { throw httpError(401, 'Your session expired. Log in again.'); }
  const [user] = await q(`SELECT id, role, name, email, phone, flat_id, move_in, active FROM users WHERE id=$1`, [payload.sub]);
  if (!user || !user.active) throw httpError(401, 'Account not found');
  req.user = user;
  next();
});

export const requireAdmin = (req, res, next) => (req.user?.role === 'admin' ? next() : next(httpError(403, 'Admins only')));
export const requireTenant = (req, res, next) => (req.user?.role === 'tenant' ? next() : next(httpError(403, 'Tenants only')));

export const logActivity = (kind, text) => q(`INSERT INTO activity (kind,text) VALUES ($1,$2)`, [kind, text]);

export function need(body, fields) {
  for (const f of fields) {
    if (body[f] === undefined || body[f] === null || String(body[f]).trim() === '') throw httpError(400, `${f.replace('_', ' ')} is required`);
  }
}

export const int = (v, d = 0) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n >= 0 ? n : d;
};

export async function newLoginCode() {
  for (;;) {
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const [hit] = await q(`SELECT 1 FROM users WHERE login_code=$1`, [code]);
    if (!hit) return code;
  }
}

// Use with router.param('id', idParam): ids that are not whole numbers get a 404 instead of a database error.
export const idParam = (req, res, next, id) => (/^\d{1,9}$/.test(id) ? next() : next(httpError(404, 'Not found')));

export function isDate(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
