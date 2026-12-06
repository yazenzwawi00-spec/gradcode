import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { tx } from '@/server/db';
import { getRegistration } from '@/server/services/attendees';
import { setAllowance } from '@/server/services/tickets';

export const GET = route<{ id: string }>({ perm: 'student.read' }, ({ params }) => getRegistration(uuidParam(params.id)));
export const PATCH = route<{ id: string }>({ perm: 'registration.write' }, async ({ params, json, actor }) => {
  const b = parse(z.object({ guest_allowance: z.number().int().min(0).max(20) }), await json());
  return tx((c) => setAllowance(c, uuidParam(params.id), b.guest_allowance, actor));
});
