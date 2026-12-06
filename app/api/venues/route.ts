import { route } from '@/server/http';
import { q, pool } from '@/server/db';

export const GET = route({ perm: 'event.read' }, () => q(pool, 'SELECT id, name, name_ar, address FROM venues ORDER BY name'));
