import { route, parse } from '@/server/http';
import { listStudents, createStudent, StudentFilter, StudentInput } from '@/server/services/students';

export const GET = route({ perm: 'student.read' }, ({ query }) => listStudents(parse(StudentFilter, query)));
export const POST = route({ perm: 'student.write' }, async ({ json, actor }) => createStudent(parse(StudentInput, await json()), actor));
