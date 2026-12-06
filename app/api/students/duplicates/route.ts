import { route } from '@/server/http';
import { duplicates } from '@/server/services/students';

export const GET = route({ perm: 'student.read' }, () => duplicates());
