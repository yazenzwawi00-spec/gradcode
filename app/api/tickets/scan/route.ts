import { z } from 'zod';
import { parse } from '@/server/http';
import { portalRoute } from '@/server/portal-http';
import { scanTicket } from '@/server/services/tickets';

// Organizers only; the role is checked on the server, never trusted from the page.
export const POST = portalRoute({ auth: true, rate: 600 }, async ({ account, json }) => {
  const b = parse(z.object({ ticket: z.string().max(30) }), await json());
  return scanTicket(account!, b.ticket);
});
