import { z } from 'zod';
import { parse } from '@/server/http';
import { portalRoute } from '@/server/portal-http';
import * as portal from '@/server/services/portal';

export const POST = portalRoute({ auth: true, rate: 60 }, async ({ account, json }) => {
  const b = parse(z.object({ task_id: z.string().max(20), done: z.boolean() }), await json());
  await portal.setTask(account!, b.task_id, b.done);
  return { ok: true };
});
