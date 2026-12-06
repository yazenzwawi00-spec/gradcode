import { route, uuidParam } from '@/server/http';
import { tx } from '@/server/db';
import { resendTicket } from '@/server/services/tickets';

export const POST = route<{ id: string }>({ perm: 'ticket.resend' }, ({ params, actor }) => tx((c) => resendTicket(c, uuidParam(params.id), actor)));
