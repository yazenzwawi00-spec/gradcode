import { z } from 'zod';
import { parse } from '@/server/http';
import { portalRoute, Role, withSession } from '@/server/portal-http';
import * as portal from '@/server/services/portal';

// Demo mode: fictional demo accounts only, no phone or password. Turn off with DEMO_MODE=off.
export const POST = portalRoute({ rate: 10 }, async ({ json }) => {
  const b = parse(z.object({ role: Role, id: z.string().max(20).optional() }), await json());
  const { token, account, maxAge } = await portal.demoLogin(b.role, b.id);
  return withSession(portal.profile(account), token, maxAge);
});
