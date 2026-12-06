import { route, parse, uuidParam } from '@/server/http';
import { getStudent, updateStudent, deleteStudent, StudentInput } from '@/server/services/students';

export const GET = route<{ id: string }>({ perm: 'student.read' }, ({ params }) => getStudent(uuidParam(params.id)));
export const PUT = route<{ id: string }>({ perm: 'student.write' }, async ({ params, json, actor }) => updateStudent(uuidParam(params.id), parse(StudentInput, await json()), actor));
export const DELETE = route<{ id: string }>({ perm: 'student.write' }, ({ params, actor }) => deleteStudent(uuidParam(params.id), actor));
