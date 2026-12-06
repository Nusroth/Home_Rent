import express from 'express';
import { getDb, q } from './db.js';
import auth from './routes/auth.js';
import flats from './routes/flats.js';
import billing from './routes/billing.js';
import maintenance from './routes/maintenance.js';
import notifications from './routes/notifications.js';
import files from './routes/files.js';
import reports from './routes/reports.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '4mb' }));
// Express 5 leaves req.body undefined when a request has no body
app.use((req, res, next) => { if (req.body === undefined || req.body === null || typeof req.body !== 'object') req.body = {}; next(); });

// Open /api/health in a browser to check that the server and database are set up.
app.get('/api/health', async (req, res) => {
  const problems = [];
  if (process.env.VERCEL && !process.env.JWT_SECRET) problems.push('JWT_SECRET is not set in Vercel environment variables');
  let counts = null;
  try {
    await getDb();
    const [c] = await q(`SELECT (SELECT count(*) FROM flats)::int AS flats, (SELECT count(*) FROM users WHERE role='tenant' AND active)::int AS tenants,
      (SELECT count(*) FROM bills)::int AS bills, (SELECT count(*) FROM payments)::int AS payments`);
    counts = c;
  } catch (e) {
    problems.push(`Database error: ${e.message}`);
  }
  res.status(problems.length ? 500 : 200).json({
    ok: problems.length === 0, database: process.env.DATABASE_URL ? 'postgres' : 'local (pglite)', counts, problems, time: new Date().toISOString(),
  });
});

// make sure the schema exists before any other route runs
app.use(async (req, res, next) => {
  try { await getDb(); next(); } catch (e) { next(e); }
});
app.use('/api', auth);
app.use('/api', flats);
app.use('/api', billing);
app.use('/api', maintenance);
app.use('/api', notifications);
app.use('/api', files);
app.use('/api', reports);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  let status = err.status || err.statusCode || 500;
  if (err.type === 'entity.parse.failed') { status = 400; err.message = 'The request body is not valid JSON'; }
  if (err.type === 'entity.too.large') { status = 413; err.message = 'The upload is too large. Files must be 2 MB or smaller.'; }
  // a missing setting on the server: say exactly what to fix instead of a generic error
  if (err.setup) return res.status(503).json({ error: `The server is not set up yet. ${err.message.replace(/\.?$/, '.')} Open /api/health for details.` });
  if (/connect|ECONNREFUSED|ENOTFOUND|password authentication/i.test(err.message || '') && status >= 500) {
    console.error(err);
    return res.status(503).json({ error: 'The server cannot reach the database. Check DATABASE_URL in Vercel, then open /api/health.' });
  }
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server. Try again.' : err.message });
});

export default app;
