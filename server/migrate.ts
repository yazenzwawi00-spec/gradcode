import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { Pool } from './db';

const migrationsDir = path.resolve(process.cwd(), 'db/migrations');

/**
 * Applies every db/migrations/*.sql file once, in name order, each in its own transaction.
 * Runs automatically on the first database call; an advisory lock stops two server instances doing it at once.
 */
export async function migrate(log: (s: string) => void = console.log, db?: Pool) {
  const pool = db ?? (await import('./db')).rawPool;
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
  const c = await pool.connect();
  try {
    await c.query('SELECT pg_advisory_lock(57057)');
    await c.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    const done = new Set((await c.query('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    for (const f of files) {
      if (done.has(f)) continue;
      const sql = await readFile(path.join(migrationsDir, f), 'utf8');
      try {
        await c.query('BEGIN');
        await c.query(sql);
        await c.query('INSERT INTO schema_migrations(name) VALUES ($1)', [f]);
        await c.query('COMMIT');
        log(`applied ${f}`);
      } catch (e) {
        await c.query('ROLLBACK');
        throw e;
      }
    }
  } finally {
    await c.query('SELECT pg_advisory_unlock(57057)').catch(() => {});
    c.release();
  }
}
