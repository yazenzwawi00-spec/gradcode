// Drops and recreates the schema. Development only.
import { rawPool as pool } from '../server/db';
import { migrate } from '../server/migrate';
if (process.env.NODE_ENV === 'production') throw new Error('refusing to reset in production');
await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
await migrate();
await pool.end();
