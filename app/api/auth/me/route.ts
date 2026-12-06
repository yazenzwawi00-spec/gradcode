import { route } from '@/server/http';
import { permissionsOf } from '@/server/lib/rbac';

export const GET = route({}, async ({ user }) => ({ user, permissions: permissionsOf(user!.role) }));
