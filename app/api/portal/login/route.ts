import { z } from 'zod';
import { parse } from '@/server/http';
import { portalRoute, Role, withSession } from '@/server/portal-http';
import * as portal from '@/server/services/portal';

export const POST = portalRoute({ rate: 10 }, async ({ json }) => {
  const b = parse(z.object({ role: Role, id: z.string().max(20), password: z.string().min(1).max(200) }), await json());
  const { token, account, maxAge } = await portal.login(b.role, b.id, b.password);
  return withSession(portal.profile(account), token, maxAge);
});
