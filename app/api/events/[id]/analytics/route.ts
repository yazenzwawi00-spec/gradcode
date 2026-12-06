import { route, uuidParam } from '@/server/http';
import { analytics } from '@/server/services/events';

export const GET = route<{ id: string }>({ perm: 'dashboard.read' }, ({ params }) => analytics(uuidParam(params.id)));
