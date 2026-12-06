import { route, parse } from '@/server/http';
import { listUsers, createUser, NewUser } from '@/server/services/users';

export const GET = route({ perm: 'user.manage' }, () => listUsers());
export const POST = route({ perm: 'user.manage' }, async ({ json, actor }) => createUser(parse(NewUser, await json()), actor));
