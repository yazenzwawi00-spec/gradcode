import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { tx } from '@/server/db';
import { addGuest } from '@/server/services/tickets';
import { GuestInput } from '@/server/services/attendees';

// Accepts one guest, or { guests: [...] } for bulk (all-or-nothing in one transaction).
export const POST = route<{ id: string }>({ perm: 'registration.write' }, async ({ params, json, actor }) => {
  const regId = uuidParam(params.id);
  const body = await json();
  const list = parse(z.union([z.object({ guests: z.array(GuestInput).min(1).max(20) }), GuestInput]), body);
  const guests = 'guests' in list ? list.guests : [list];
  return tx(async (c) => {
    const out = [];
    for (const g of guests) {
      const r = await addGuest(c, regId, g, actor, { enforceDeadline: false });
      out.push({ attendee_id: r.attendee.id, full_name: r.attendee.full_name, ticket_no: r.ticket.ticket_no, ticket_url: r.ticket.url });
    }
    return { added: out };
  });
});
