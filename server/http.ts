import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { pool, one } from './db';
import { sha256 } from './lib/crypto';
import { AppError, forbidden, fromPg } from './lib/errors';
import { can, type Permission, type Role } from './lib/rbac';
import type { Actor } from './lib/audit';

export interface SessionUser { id: string; email: string; full_name: string; role: Role }
export const SESSION_COOKIE = 'gc_session';

export interface Ctx<P = Record<string, string>> {
  req: NextRequest;
  params: P;
  user: SessionUser | null;
  actor: Actor;
  ip: string;
  json: () => Promise<unknown>;
  query: Record<string, string>;
}

export async function userFromToken(tok: string | undefined): Promise<SessionUser | null> {
  if (!tok) return null;
  return (await one<SessionUser>(pool,
    `SELECT u.id, u.email, u.full_name, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active`, [sha256(tok)])) ?? null;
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
 * Wraps every API route: auth, RBAC, CSRF origin check, rate limit, consistent error shape.
 * Route files stay thin: validate → call a service → return.
 */
export function route<P = Record<string, string>>(
  opts: { perm?: Permission; rate?: { max: number; windowMs?: number }; public?: boolean },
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
      const user = await userFromToken(req.cookies.get(SESSION_COOKIE)?.value);
      if (!opts.public) {
        if (!user) throw new AppError(401, 'UNAUTHENTICATED', 'Please sign in');
        if (opts.perm && !can(user.role, opts.perm)) throw forbidden();
      }
      const out = await fn({
        req, user, ip,
        params: (await segment?.params) ?? ({} as P),
        actor: { id: user?.id ?? null, ip },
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
export const Uuid = z.string().uuid();
export const uuidParam = (v: string) => parse(Uuid, v);

export function csvResponse(filename: string, rows: Record<string, unknown>[]) {
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const cell = (v: unknown) => {
    let s = v == null ? '' : v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v);
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // spreadsheet formula-injection guard
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const body = '﻿' + [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\n');
  return new Response(body, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${filename}"` } });
}
