import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { releaseSeat } from '@/server/services/seating';

export const POST = route<{ id: string }>({ perm: 'seating.write' }, async ({ params, json, actor }) =>
  releaseSeat(uuidParam(params.id), parse(z.object({ attendee_id: z.string().uuid() }), await json()).attendee_id, actor));
