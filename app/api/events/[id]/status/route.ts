import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { setEventStatus, EVENT_STATUS } from '@/server/services/events';

export const POST = route<{ id: string }>({ perm: 'event.write' }, async ({ params, json, actor }) =>
  setEventStatus(uuidParam(params.id), parse(z.object({ status: z.enum(EVENT_STATUS) }), await json()).status, actor));
