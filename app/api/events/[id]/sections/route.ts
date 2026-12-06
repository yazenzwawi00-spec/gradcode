import { route, parse, uuidParam } from '@/server/http';
import { addSection, SectionInput } from '@/server/services/seating';

export const POST = route<{ id: string }>({ perm: 'venue.write' }, async ({ params, json, actor }) => addSection(uuidParam(params.id), parse(SectionInput, await json()), actor));
