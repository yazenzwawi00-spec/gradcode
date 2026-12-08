import pg from 'pg';
import { config, HAS_DB } from './config';

// Return timestamps as ISO strings and bigints/counts as numbers.
pg.types.setTypeParser(20, (v) => Number(v));
pg.types.setTypeParser(1700, (v) => Number(v));

/** The part of pg.Pool / pg.PoolClient the app uses, so the in-memory fallback can stand in for it. */
export interface Client { query(text: string, params?: unknown[]): Promise<{ rows: any[] }>; release(): void }
export interface Pool { query(text: string, params?: unknown[]): Promise<{ rows: any[] }>; connect(): Promise<Client>; end(): Promise<void> }
export type Db = Pool | Client;

const local = (u: string) => /@(localhost|127\.0\.0\.1)(:|\/)/.test(u);

function realPool(): Pool {
  // Hosted Postgres (Neon, Supabase…) needs TLS; a local one does not.
  const p = new pg.Pool({ connectionString: config.DATABASE_URL, max: 5, ssl: local(config.DATABASE_URL) ? undefined : { rejectUnauthorized: false } });
  return p as unknown as Pool;
}

/**
 * No database configured (e.g. a fresh Vercel deploy): a real Postgres compiled to WebAssembly, in memory.
 * It is one connection, so a lock keeps each transaction to itself. Data lasts while the server instance lives.
 */
function memoryPool(): Pool {
  let dbP: Promise<any> | null = null;
  const get = () => (dbP ??= import('@electric-sql/pglite').then(({ PGlite }) =>
    new PGlite({ parsers: { 20: (v: string) => Number(v), 1700: (v: string) => Number(v) } })));
  let chain: Promise<unknown> = Promise.resolve();
  const lock = () => { let free!: () => void; const held = new Promise<void>((r) => { free = r; }); const wait = chain; chain = chain.then(() => held); return wait.then(() => free); };
  const run = async (text: string, params?: unknown[]) => {
    const db = await get();
    // A statement with several commands (migrations) cannot take parameters: use exec for it.
    if (!params?.length && text.includes(';') && text.trim().replace(/;\s*$/, '').includes(';')) { const r = await db.exec(text); return { rows: r.at(-1)?.rows ?? [] }; }
    const r = await db.query(text, params as any[]);
    return { rows: r.rows };
  };
  return {
    async query(text, params) { const free = await lock(); try { return await run(text, params); } finally { free(); } },
    async connect() { const free = await lock(); let done = false; return { query: run, release: () => { if (!done) { done = true; free(); } } }; },
    async end() { /* nothing to close */ },
  };
}

const base: Pool = HAS_DB ? realPool() : memoryPool();

// Tables are created on first use (both for a fresh Neon database and for the in-memory one), so nothing is run by hand.
let ready: Promise<void> | null = null;
const ensure = () => (ready ??= import('./migrate').then((m) => m.migrate(() => {}, base)).catch((e) => { ready = null; throw e; }));

export const pool: Pool = {
  async query(text, params) { await ensure(); return base.query(text, params); },
  async connect() { await ensure(); return base.connect(); },
  end: () => base.end(),
};
export const rawPool = base;

export async function q<T = any>(db: Db, text: string, params: unknown[] = []): Promise<T[]> {
  const r = await db.query(text, params);
  return r.rows as T[];
}

export async function one<T = any>(db: Db, text: string, params: unknown[] = []): Promise<T | undefined> {
  return (await q<T>(db, text, params))[0];
}

/** Run fn inside a transaction. Rolls back on any error. */
export async function tx<T>(fn: (c: Client) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    const out = await fn(c);
    await c.query('COMMIT');
    return out;
  } catch (e) {
    await c.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
