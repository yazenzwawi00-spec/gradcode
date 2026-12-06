import { route, parse } from '@/server/http';
import { publicAddGuest } from '@/server/services/public';
import { GuestInput } from '@/server/services/attendees';

export const POST = route<{ token: string }>({ public: true, rate: { max: 20 } }, async ({ params, json, ip }) => publicAddGuest(params.token, parse(GuestInput, await json()), ip));
