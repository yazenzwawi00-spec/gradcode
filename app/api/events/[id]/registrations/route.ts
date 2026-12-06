import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { tx } from '@/server/db';
import { registerStudent } from '@/server/services/tickets';

export const POST = route<{ id: string }>({ perm: 'registration.write' }, async ({ params, json, actor }) => {
  const b = parse(z.object({ student_id: z.string().uuid(), guest_allowance: z.number().int().min(0).max(20).optional() }), await json());
  return tx((c) => registerStudent(c, uuidParam(params.id), b.student_id, actor, b.guest_allowance));
});
