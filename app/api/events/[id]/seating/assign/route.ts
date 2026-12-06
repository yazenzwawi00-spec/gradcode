import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { assignSeat } from '@/server/services/seating';

export const POST = route<{ id: string }>({ perm: 'seating.write' }, async ({ params, json, actor }) => {
  const b = parse(z.object({ attendee_id: z.string().uuid(), seat_id: z.string().uuid() }), await json());
  return assignSeat(uuidParam(params.id), b.attendee_id, b.seat_id, actor);
});
