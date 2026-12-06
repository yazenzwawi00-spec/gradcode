import { route } from '@/server/http';
import { publicTicket } from '@/server/services/public';
import { buildICS } from '@/lib/journey';

export const GET = route<{ token: string }>({ public: true, rate: { max: 30 } }, async ({ params }) => {
  const t = await publicTicket(params.token);
  const start = new Date(t.event.entrance_opens_at), end = new Date(new Date(t.event.starts_at).getTime() + 2.5 * 3600_000);
  const where = [t.event.venue_name, t.ticket.gate_name && `Gate ${t.ticket.gate_code}`, t.ticket.section && `Section ${t.ticket.section} Row ${t.ticket.row} Seat ${t.ticket.seat}`].filter(Boolean).join(' · ');
  const body = buildICS({ uid: t.ticket.ticket_no, title: t.event.name, location: where, start, end, description: `Ticket ${t.ticket.ticket_no}. Open your ticket: ${t.ticket.url}`, url: t.ticket.url });
  return new Response(body, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'attachment; filename="graduation.ics"' } });
});
