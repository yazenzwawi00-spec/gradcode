import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { tx } from '@/server/db';
import { replaceGuest } from '@/server/services/tickets';
import { GuestInput } from '@/server/services/attendees';

export const POST = route<{ id: string }>({ perm: 'registration.write' }, async ({ params, json, actor }) => {
  const b = parse(z.object({ reason: z.string().trim().min(3).max(300), guest: GuestInput }), await json());
  return tx(async (c) => {
    const r = await replaceGuest(c, uuidParam(params.id), b.guest, b.reason, actor);
    return { attendee_id: r.attendee.id, ticket_no: r.ticket.ticket_no, ticket_url: r.ticket.url };
  });
});
