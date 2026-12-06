import { z } from 'zod';
import { parse } from '@/server/http';
import { portalRoute, Role } from '@/server/portal-http';
import * as portal from '@/server/services/portal';

export const POST = portalRoute({ rate: 10 }, async ({ json }) => {
  const b = parse(z.object({
    role: Role, student_id: z.string().max(20), phone: z.string().max(20),
    first_name: z.string().trim().min(1).max(40), last_name: z.string().trim().min(1).max(40),
    password: z.string().min(8).max(200), team_id: z.string().max(20).nullish(),
  }), await json());
  await portal.signup(b);
  return { ok: true };
});
