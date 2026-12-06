// Vercel serverless function: every /api/* request is routed here (see vercel.json).
import app from '../server/app.js';

export default function handler(req, res) {
  // Vercel keeps the original path on rewrites; this guard keeps routing working if it ever doesn't.
  if (!req.url.startsWith('/api')) req.url = `/api${req.url.startsWith('/') ? '' : '/'}${req.url}`;
  return app(req, res);
}
