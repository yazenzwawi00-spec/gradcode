import { z } from 'zod';
import { parse } from '@/server/http';
import { portalRoute } from '@/server/portal-http';
import * as portal from '@/server/services/portal';

export const GET = portalRoute({ auth: true, rate: 120 }, async ({ account, query }) => portal.messages(account!, Number(query.after) || 0));
export const POST = portalRoute({ auth: true, rate: 30 }, async ({ account, json }) => {
  const b = parse(z.object({ body: z.string().min(1).max(500) }), await json());
  await portal.postMessage(account!, b.body);
  return { ok: true };
});
