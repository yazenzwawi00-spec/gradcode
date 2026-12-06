import { route, parse, uuidParam } from '@/server/http';
import { updateStation, StationText } from '@/server/services/journey';

export const PUT = route<{ id: string }>({ perm: 'event.write' }, async ({ params, json, actor }) => updateStation(uuidParam(params.id), parse(StationText, await json()), actor));
