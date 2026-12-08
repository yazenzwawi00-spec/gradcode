// Fresh schema for every test run. With TEST_DATABASE_URL the tests use that Postgres; without it each test
// process gets the built-in in-memory database, which starts empty and migrates itself.
export default async function setup() {
  if (!process.env.TEST_DATABASE_URL) { delete process.env.DATABASE_URL; delete process.env.POSTGRES_URL; return; }
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
  const { rawPool: pool } = await import('../server/db');
  const { migrate } = await import('../server/migrate');
  await pool.query('DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;');
  await migrate(() => {});
  await pool.end();
}
