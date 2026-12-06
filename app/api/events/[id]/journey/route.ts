import { route, uuidParam } from '@/server/http';
import { journeyContent } from '@/server/services/journey';

export const GET = route<{ id: string }>({ perm: 'event.read' }, ({ params }) => journeyContent(uuidParam(params.id)));
