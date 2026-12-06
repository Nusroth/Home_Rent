import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { q, one } from '../db.js';
import { wrap, httpError, signToken, requireAuth, need } from '../lib.js';

const r = Router();

// Small in-memory limiter so 6-digit tenant codes cannot be guessed quickly.
// Only failed attempts count. On Vercel each server instance keeps its own count.
const failures = new Map();
const WINDOW = 10 * 60 * 1000;
const ipOf = (req) => req.headers['x-forwarded-for']?.split(',')[0].trim() || req.socket.remoteAddress || 'x';
function limit(req) {
  const now = Date.now();
  const list = (failures.get(ipOf(req)) || []).filter((t) => now - t < WINDOW);
  failures.set(ipOf(req), list);
  if (list.length >= 10) throw httpError(429, 'Too many wrong attempts. Wait 10 minutes and try again.');
}
function failed(req, message) {
  const list = failures.get(ipOf(req)) || [];
  list.push(Date.now());
  failures.set(ipOf(req), list);
  if (failures.size > 5000) failures.clear(); // keep memory bounded
  return httpError(401, message);
}

const publicUser = (u) => ({ id: u.id, role: u.role, name: u.name, email: u.email, phone: u.phone, flat_id: u.flat_id });

r.post('/auth/login', wrap(async (req, res) => {
  limit(req);
  need(req.body, ['email', 'password']);
  const u = await one(`SELECT * FROM users WHERE email=$1 AND role='admin' AND active`, [String(req.body.email).trim().toLowerCase()]);
  if (!u || !(await bcrypt.compare(String(req.body.password), u.password_hash || ''))) throw failed(req, 'Email or password is wrong');
  res.json({ token: signToken(u), user: publicUser(u) });
}));

r.post('/auth/tenant-login', wrap(async (req, res) => {
  limit(req);
  need(req.body, ['code']);
  const u = await one(`SELECT * FROM users WHERE login_code=$1 AND role='tenant' AND active`, [String(req.body.code).trim()]);
  if (!u) throw failed(req, 'That login code is not valid. Check the code from your property manager.');
  res.json({ token: signToken(u), user: publicUser(u) });
}));

// Registering a new admin needs the signup key set in the server's environment (ADMIN_SIGNUP_KEY).
r.post('/auth/register', wrap(async (req, res) => {
  need(req.body, ['name', 'email', 'password', 'signup_key']);
  if (!process.env.ADMIN_SIGNUP_KEY && process.env.VERCEL) throw httpError(403, 'Admin registration is turned off on this server');
  if (req.body.signup_key !== (process.env.ADMIN_SIGNUP_KEY || 'hrms-dev')) throw httpError(403, 'The signup key is wrong');
  if (String(req.body.password).length < 8) throw httpError(400, 'Use at least 8 characters for the password');
  const email = String(req.body.email).trim().toLowerCase();
  if (await one(`SELECT 1 FROM users WHERE email=$1 AND active`, [email])) throw httpError(409, 'That email is already registered');
  const hash = await bcrypt.hash(String(req.body.password), 10);
  const [u] = await q(`INSERT INTO users (role,name,email,phone,password_hash) VALUES ('admin',$1,$2,$3,$4) RETURNING *`,
    [req.body.name.trim(), email, req.body.phone || null, hash]);
  res.status(201).json({ token: signToken(u), user: publicUser(u) });
}));

r.get('/me', requireAuth, wrap(async (req, res) => {
  let flat = null;
  if (req.user.flat_id) flat = await one(`SELECT * FROM flats WHERE id=$1`, [req.user.flat_id]);
  res.json({ user: req.user, flat });
}));

r.put('/me', requireAuth, wrap(async (req, res) => {
  need(req.body, ['name']);
  const email = req.body.email ? String(req.body.email).trim().toLowerCase() : null;
  if (req.user.role === 'admin' && !email) throw httpError(400, 'email is required');
  if (email && await one(`SELECT 1 FROM users WHERE email=$1 AND id<>$2 AND active`, [email, req.user.id])) throw httpError(409, 'That email is already in use');
  const [u] = await q(`UPDATE users SET name=$1, email=$2, phone=$3 WHERE id=$4 RETURNING id, role, name, email, phone, flat_id`,
    [req.body.name.trim(), email, req.body.phone || null, req.user.id]);
  res.json({ user: u });
}));

r.put('/me/password', requireAuth, wrap(async (req, res) => {
  if (req.user.role !== 'admin') throw httpError(400, 'Tenants sign in with a login code. Ask your property manager for a new code.');
  need(req.body, ['current', 'next']);
  if (String(req.body.next).length < 8) throw httpError(400, 'Use at least 8 characters for the new password');
  const u = await one(`SELECT password_hash FROM users WHERE id=$1`, [req.user.id]);
  if (!(await bcrypt.compare(String(req.body.current), u.password_hash))) throw httpError(400, 'Current password is wrong');
  await q(`UPDATE users SET password_hash=$1 WHERE id=$2`, [await bcrypt.hash(String(req.body.next), 10), req.user.id]);
  res.json({ ok: true });
}));

export default r;
