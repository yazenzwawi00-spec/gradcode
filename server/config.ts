import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().default('postgres://grad:grad@localhost:5432/gradcode'),
  // 32-byte key (hex) used to encrypt QR/invite tokens at rest. MUST be set in production.
  TOKEN_KEY: z.string().regex(/^[0-9a-f]{64}$/i).default('0'.repeat(64)),
  PUBLIC_URL: z.string().url().default('http://localhost:3000'),
  COOKIE_SECURE: z.enum(['true', 'false']).default('false'),
  SESSION_HOURS: z.coerce.number().default(12),
});

export const config = Env.parse(process.env);

if (config.NODE_ENV === 'production' && /^0+$/.test(config.TOKEN_KEY)) {
  throw new Error('TOKEN_KEY must be set to a random 64-char hex string in production');
}
