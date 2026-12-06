import { route, uuidParam } from '@/server/http';
import { listNotifications } from '@/server/services/users';

export const GET = route<{ id: string }>({ perm: 'notification.read' }, ({ params }) => listNotifications(uuidParam(params.id)));
