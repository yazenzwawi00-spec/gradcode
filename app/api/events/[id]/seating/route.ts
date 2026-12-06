import { route, uuidParam } from '@/server/http';
import { floorPlan } from '@/server/services/seating';

export const GET = route<{ id: string }>({ perm: 'seating.read' }, ({ params }) => floorPlan(uuidParam(params.id), true));
