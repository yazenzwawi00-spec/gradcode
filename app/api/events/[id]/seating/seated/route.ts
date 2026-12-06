import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { markSeated } from '@/server/services/seating';

export const POST = route<{ id: string }>({ perm: 'seating.markSeated' }, async ({ params, json, actor }) =>
  markSeated(uuidParam(params.id), parse(z.object({ attendee_id: z.string().uuid() }), await json()).attendee_id, actor));
