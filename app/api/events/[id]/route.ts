import { route, parse, uuidParam } from '@/server/http';
import { getEvent, updateEvent, EventInput } from '@/server/services/events';

export const GET = route<{ id: string }>({ perm: 'event.read' }, ({ params }) => getEvent(uuidParam(params.id)));
export const PUT = route<{ id: string }>({ perm: 'event.write' }, async ({ params, json, actor }) => updateEvent(uuidParam(params.id), parse(EventInput, await json()), actor));
