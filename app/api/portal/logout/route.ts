import { NextResponse } from 'next/server';
import { portalRoute } from '@/server/portal-http';
import * as portal from '@/server/services/portal';

export const POST = portalRoute({}, async ({ req }) => {
  await portal.logout(req.cookies.get(portal.PORTAL_COOKIE)?.value);
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(portal.PORTAL_COOKIE);
  return res;
});
