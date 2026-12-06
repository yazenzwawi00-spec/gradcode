import { NextResponse } from 'next/server';
import { route, SESSION_COOKIE } from '@/server/http';
import { logout } from '@/server/services/users';

export const POST = route({ public: true }, async ({ req }) => {
  const tok = req.cookies.get(SESSION_COOKIE)?.value;
  if (tok) await logout(tok);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
});
