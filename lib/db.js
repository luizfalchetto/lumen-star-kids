import pg from 'pg';
import { SCHEMA_SQL } from './schema.js';

const g = globalThis;

function makePool() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!url) throw new Error('DATABASE_URL não configurada');
  const local = /localhost|127\.0\.0\.1/.test(url);
  return new pg.Pool({ connectionString: url, max: 5, ssl: local ? false : { rejectUnauthorized: false } });
}

export function pool() {
  if (!g.__eskPool) g.__eskPool = makePool();
  return g.__eskPool;
}

/** Creates the tables once per server instance (idempotent), so a fresh database works without a manual step. */
function ready() {
  if (!g.__eskReady) g.__eskReady = pool().query(SCHEMA_SQL).catch((e) => { g.__eskReady = null; throw e; });
  return g.__eskReady;
}

export async function q(text, params = []) {
  await ready();
  const r = await pool().query(text, params);
  return r.rows;
}
export async function one(text, params = []) {
  const rows = await q(text, params);
  return rows[0] || null;
}
export async function tx(fn) {
  await ready();
  const c = await pool().connect();
  try {
    await c.query('BEGIN');
    const out = await fn((t, p = []) => c.query(t, p).then((r) => r.rows));
    await c.query('COMMIT');
    return out;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
