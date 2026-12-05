import express from 'express';
import { getDb } from './db.js';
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

// make sure the schema exists before any route runs
app.use(async (req, res, next) => {
  try { await getDb(); next(); } catch (e) { next(e); }
});

app.get('/api/health', (req, res) => res.json({ ok: true, db: process.env.DATABASE_URL ? 'postgres' : 'pglite' }));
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
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server. Try again.' : err.message });
});

export default app;
