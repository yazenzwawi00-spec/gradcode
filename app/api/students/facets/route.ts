import { route } from '@/server/http';
import { facets } from '@/server/services/students';

export const GET = route({ perm: 'student.read' }, () => facets());
