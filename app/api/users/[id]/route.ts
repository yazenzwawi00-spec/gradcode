import { route, parse, uuidParam } from '@/server/http';
import { updateUser, UserPatch } from '@/server/services/users';

export const PATCH = route<{ id: string }>({ perm: 'user.manage' }, async ({ params, json, actor }) => updateUser(uuidParam(params.id), parse(UserPatch, await json()), actor));
