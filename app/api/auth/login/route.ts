import { NextResponse } from 'next/server';
import { z } from 'zod';
import { route, parse, SESSION_COOKIE } from '@/server/http';
import { login } from '@/server/services/users';
import { permissionsOf } from '@/server/lib/rbac';
import { config } from '@/server/config';

export const POST = route({ public: true, rate: { max: 10 } }, async ({ json, ip, req }) => {
  const b = parse(z.object({ email: z.string().trim().email(), password: z.string().min(1).max(200) }), await json());
  const { token, user } = await login(b.email, b.password, { ip, ua: req.headers.get('user-agent') });
  const res = NextResponse.json({ user, permissions: permissionsOf(user.role) });
  res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: config.COOKIE_SECURE === 'true', path: '/', maxAge: config.SESSION_HOURS * 3600 });
  return res;
});
