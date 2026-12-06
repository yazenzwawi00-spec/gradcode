import { z } from 'zod';
import { parse } from '@/server/http';
import { portalRoute, Role } from '@/server/portal-http';
import * as portal from '@/server/services/portal';

export const POST = portalRoute({ rate: 5 }, async ({ json }) => {
  const b = parse(z.object({ role: Role, id: z.string().max(20), phone: z.string().max(20), password: z.string().min(8).max(200) }), await json());
  return portal.resetPassword(b.role, b.id, b.phone, b.password);
});
