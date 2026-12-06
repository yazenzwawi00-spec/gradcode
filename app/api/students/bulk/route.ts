import { route, parse } from '@/server/http';
import { bulkUpdate, BulkInput } from '@/server/services/students';

export const POST = route({ perm: 'student.write' }, async ({ json, actor }) => bulkUpdate(parse(BulkInput, await json()), actor));
