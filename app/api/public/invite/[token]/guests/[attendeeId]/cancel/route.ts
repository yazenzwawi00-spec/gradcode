import { route, uuidParam } from '@/server/http';
import { publicCancelGuest } from '@/server/services/public';

export const POST = route<{ token: string; attendeeId: string }>({ public: true, rate: { max: 20 } }, ({ params, ip }) => publicCancelGuest(params.token, uuidParam(params.attendeeId), ip));
