import { portalRoute } from '@/server/portal-http';
import * as portal from '@/server/services/portal';

// 200 with account: null when signed out, so the home page check is not an error.
export const GET = portalRoute({}, async ({ account }) => (account ? portal.profile(account) : { account: null, graduate: null }));
