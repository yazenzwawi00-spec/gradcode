import { NextResponse } from 'next/server';
import { z } from 'zod';
import { route, type Ctx } from './http';
import { AppError } from './lib/errors';
import { accountFromToken, PORTAL_COOKIE, type Account } from './services/portal';
import { config } from './config';

export const Role = z.enum(['GRAD', 'ORGANIZER']);

/** Portal routes: public wrapper (CSRF + rate limit) plus the portal session cookie. */
export function portalRoute(opts: { auth?: boolean; rate?: number }, fn: (ctx: Ctx & { account: Account | null }) => Promise<unknown>) {
  return route({ public: true, rate: { max: opts.rate ?? 60 } }, async (ctx) => {
    const account = await accountFromToken(ctx.req.cookies.get(PORTAL_COOKIE)?.value);
    if (opts.auth && !account) throw new AppError(401, 'UNAUTHENTICATED', 'Please log in');
    return fn({ ...ctx, account });
  });
}

export function withSession(body: unknown, token: string, maxAge: number) {
  const res = NextResponse.json(body);
  res.cookies.set(PORTAL_COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: config.COOKIE_SECURE === 'true', path: '/', maxAge });
  return res;
}
