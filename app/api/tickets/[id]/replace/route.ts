import { z } from 'zod';
import { route, parse, uuidParam } from '@/server/http';
import { tx } from '@/server/db';
import { replaceTicket } from '@/server/services/tickets';

export const POST = route<{ id: string }>({ perm: 'ticket.replace' }, async ({ params, json, actor }) => {
  const b = parse(z.object({ reason: z.string().trim().min(3).max(300) }), await json());
  return tx(async (c) => { const t = await replaceTicket(c, uuidParam(params.id), b.reason, actor); return { ticket_no: t.ticket_no, ticket_url: t.url }; });
});
