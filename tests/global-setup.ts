// Fresh schema for every test run.
export default async function setup() {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? 'postgres://grad:grad@localhost:5432/gradcode_test';
  const { pool } = await import('../server/db');
  const { migrate } = await import('../server/migrate');
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await migrate(() => {});
  await pool.end();
}
