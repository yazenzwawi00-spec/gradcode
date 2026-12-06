import { route, parse, csvResponse } from '@/server/http';
import { exportStudents, StudentFilter } from '@/server/services/students';

export const GET = route({ perm: 'report.export' }, async ({ query, actor }) => csvResponse('students.csv', await exportStudents(parse(StudentFilter, query), actor)));
