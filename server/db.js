// Database layer.
// Production (Vercel): set DATABASE_URL to a PostgreSQL database (for example Neon).
// Local development: with no DATABASE_URL, an embedded PostgreSQL (PGlite) is stored in ./.data
import { schema } from './schema.js';
import { seed } from './seed.js';

let client = null;
let ready = null;

async function connect() {
  if (process.env.DATABASE_URL) {
    const { default: pg } = await import('pg');
    pg.types.setTypeParser(1082, (v) => v); // keep DATE columns as 'YYYY-MM-DD' strings
    const pool = new pg.Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.DATABASE_URL.includes('localhost') ? false : { rejectUnauthorized: false },
      max: 3,
    });
    return { query: (text, params) => pool.query(text, params), exec: (text) => pool.query(text) };
  }
  if (process.env.VERCEL) {
    throw Object.assign(new Error('DATABASE_URL is not set. Add a Postgres database in Vercel (Storage tab) and redeploy.'), { setup: true });
  }
  const { PGlite } = await import('@electric-sql/pglite');
  const { mkdirSync } = await import('node:fs');
  const dir = process.env.PGLITE_DIR || './.data/pglite';
  mkdirSync(dir, { recursive: true });
  const db = new PGlite(dir, { parsers: { 1082: (v) => v } });
  await db.waitReady;
  return { query: (text, params) => db.query(text, params), exec: (text) => db.exec(text) };
}

export async function getDb() {
  if (!ready) {
    ready = (async () => {
      client = await connect();
      await client.exec(schema);
      await seed(q);
    })().catch((e) => { ready = null; throw e; });
  }
  await ready;
  return client;
}

// q(sql, params) -> rows
export async function q(text, params = []) {
  if (!client) await getDb();
  const res = await client.query(text, params);
  return res.rows;
}

export async function one(text, params = []) {
  const rows = await q(text, params);
  return rows[0] || null;
}
