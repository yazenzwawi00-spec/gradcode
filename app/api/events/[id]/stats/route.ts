import { route, uuidParam } from '@/server/http';
import { eventStats } from '@/server/services/events';

export const GET = route<{ id: string }>({ perm: 'event.read' }, ({ params }) => eventStats(uuidParam(params.id)));
