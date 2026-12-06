import { route } from '@/server/http';
import { publicInvite } from '@/server/services/public';

export const GET = route<{ token: string }>({ public: true, rate: { max: 60 } }, ({ params }) => publicInvite(params.token));
