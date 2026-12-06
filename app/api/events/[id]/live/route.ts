import { route, uuidParam } from '@/server/http';
import { liveDashboard } from '@/server/services/events';

// Polled every few seconds by dashboards and scanners (works on serverless hosting, unlike long-lived sockets).
export const GET = route<{ id: string }>({ perm: 'event.read' }, ({ params }) => liveDashboard(uuidParam(params.id)));
