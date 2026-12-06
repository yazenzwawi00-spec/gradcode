import { route, uuidParam } from '@/server/http';
import { ticketLink } from '@/server/services/attendees';
import { audit } from '@/server/lib/audit';
import { pool } from '@/server/db';

export const GET = route<{ id: string }>({ perm: 'ticket.resend' }, async ({ params, actor }) => {
  const id = uuidParam(params.id);
  await audit(pool, actor, 'ticket.view_link', 'ticket', id); // viewing a live ticket link is sensitive
  return ticketLink(id);
});
