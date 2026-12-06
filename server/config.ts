import { z } from 'zod';

const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().default('postgres://grad:grad@localhost:5432/gradcode'),
  COOKIE_SECURE: z.enum(['true', 'false']).default('false'),
});

export const config = Env.parse(process.env);

