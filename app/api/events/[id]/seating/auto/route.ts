import { route, uuidParam } from '@/server/http';
import { autoAssign } from '@/server/services/seating';

export const POST = route<{ id: string }>({ perm: 'seating.write' }, ({ params, actor }) => autoAssign(uuidParam(params.id), actor));
