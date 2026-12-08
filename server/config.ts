import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  // Vercel + Neon sets DATABASE_URL and POSTGRES_URL. With neither, the app runs on a built-in in-memory Postgres (PGlite).
  DATABASE_URL: z.string().optional(),
  POSTGRES_URL: z.string().optional(),
  SESSION_SECRET: z.string().optional(),
  COOKIE_SECURE: z.enum(['true', 'false']).default(process.env.VERCEL ? 'true' : 'false'),
});

const env = Env.parse(process.env);
export const config = { ...env, DATABASE_URL: env.DATABASE_URL || env.POSTGRES_URL || '' };
/** True when a real Postgres is configured; false means the in-memory fallback (demo data, lost on restart). */
export const HAS_DB = !!config.DATABASE_URL;
