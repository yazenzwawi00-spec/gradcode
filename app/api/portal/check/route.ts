import { z } from 'zod';
import { parse } from '@/server/http';
import { portalRoute, Role } from '@/server/portal-http';
import * as portal from '@/server/services/portal';

export const POST = portalRoute({ rate: 20 }, async ({ json }) => {
  const b = parse(z.object({ role: Role, id: z.string().max(20) }), await json());
  return portal.check(b.role, b.id);
});
