import { route } from '@/server/http';
import { publicTicket } from '@/server/services/public';

export const GET = route<{ token: string }>({ public: true, rate: { max: 60 } }, ({ params }) => publicTicket(params.token));
