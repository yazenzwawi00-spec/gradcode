import { route, uuidParam } from '@/server/http';
import { attendeeProfile } from '@/server/services/attendees';

export const GET = route<{ id: string }>({ perm: 'seating.read' }, ({ params }) => attendeeProfile(uuidParam(params.id)));
