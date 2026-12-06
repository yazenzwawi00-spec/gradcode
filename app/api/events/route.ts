import { route, parse } from '@/server/http';
import { listEvents, createEvent, EventInput } from '@/server/services/events';

export const GET = route({ perm: 'event.read' }, () => listEvents());
export const POST = route({ perm: 'event.write' }, async ({ json, actor }) => createEvent(parse(EventInput, await json()), actor));
