import { portalRoute } from '@/server/portal-http';
import * as portal from '@/server/services/portal';

export const GET = portalRoute({ auth: true }, async ({ account }) => portal.teamSpace(account!));
