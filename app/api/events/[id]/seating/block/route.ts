import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { setSeatBlocked } from '@/server/services/seating';

export const POST = route<{ id: string }>({ perm: 'seating.write' }, async ({ params, json, actor }) => {
  const b = parse(z.object({ seat_id: z.string().uuid(), blocked: z.boolean() }), await json());
  return setSeatBlocked(uuidParam(params.id), b.seat_id, b.blocked, actor);
});
