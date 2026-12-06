import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { tx } from '@/server/db';
import { cancelAttendee } from '@/server/services/tickets';

export const POST = route<{ id: string }>({ perm: 'registration.write' }, async ({ params, json, actor }) => {
  const b = parse(z.object({ reason: z.string().trim().min(3).max(300) }), await json());
  return tx(async (c) => { await cancelAttendee(c, uuidParam(params.id), b.reason, actor); return { ok: true }; });
});
