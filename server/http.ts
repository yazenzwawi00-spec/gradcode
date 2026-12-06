import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { AppError, fromPg } from './lib/errors';

export interface Ctx<P = Record<string, string>> {
  req: NextRequest;
  params: P;
  ip: string;
  json: () => Promise<unknown>;
  query: Record<string, string>;
}
// Simple fixed-window rate limiter (per server instance). Good enough for a single region;
// a multi-instance deployment should move this to Redis or the database.
const buckets = new Map<string, { n: number; reset: number }>();
function rateLimit(key: string, max: number, windowMs: number) {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) { buckets.set(key, { n: 1, reset: now + windowMs }); return; }
  if (++b.n > max) throw new AppError(429, 'RATE_LIMITED', 'Too many requests, please wait a moment');
}

export function errorResponse(e: unknown) {
  const err = e instanceof AppError ? e : fromPg(e);
  if (err) return NextResponse.json({ error: { code: err.code, message: err.message, details: err.details } }, { status: err.status });
  console.error(e);
  return NextResponse.json({ error: { code: 'INTERNAL', message: 'Something went wrong' } }, { status: 500 });
}

/**
 * Wraps every API route: CSRF origin check, rate limit, consistent error shape.
 * Route files stay thin: validate → call a service → return.
 */
export function route<P = Record<string, string>>(
  opts: { rate?: { max: number; windowMs?: number }; public?: boolean },
  fn: (ctx: Ctx<P>) => Promise<unknown>,
) {
  return async (req: NextRequest, segment: { params: Promise<P> }) => {
    try {
      const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'local';
      // CSRF: cookies are SameSite=Strict, and state-changing requests must come from our own origin.
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        const origin = req.headers.get('origin');
        if (origin && origin !== req.nextUrl.origin) throw new AppError(403, 'BAD_ORIGIN', 'Cross-site request blocked');
      }
      if (opts.rate) rateLimit(`${req.nextUrl.pathname.split('/').slice(0, 4).join('/')}:${ip}`, opts.rate.max, opts.rate.windowMs ?? 60_000);
      const out = await fn({
        req, ip,
        params: (await segment?.params) ?? ({} as P),
        json: () => req.json().catch(() => { throw new AppError(400, 'BAD_JSON', 'Invalid JSON body'); }),
        query: Object.fromEntries(req.nextUrl.searchParams),
      });
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

export function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data);
  if (!r.success) throw new AppError(400, 'VALIDATION', 'Invalid input', r.error.flatten());
  return r.data;
}
