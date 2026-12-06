import { route, parse, uuidParam } from '@/server/http';
import { moveSection, deleteSection, Geometry } from '@/server/services/seating';

export const PATCH = route<{ id: string }>({ perm: 'venue.write' }, async ({ params, json, actor }) => moveSection(uuidParam(params.id), parse(Geometry, await json()), actor));
export const DELETE = route<{ id: string }>({ perm: 'venue.write' }, ({ params, actor }) => deleteSection(uuidParam(params.id), actor));
