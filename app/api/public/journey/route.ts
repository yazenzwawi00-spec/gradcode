import { route } from '@/server/http';
import { journeyContent, publicEventId } from '@/server/services/journey';

export const GET = route({ public: true, rate: { max: 120 } }, async () => journeyContent(await publicEventId()));
