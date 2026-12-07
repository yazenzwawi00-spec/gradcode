import { z } from 'zod';
import { NextResponse } from 'next/server';
import { parse } from '@/server/http';
import { portalRoute } from '@/server/portal-http';
import { AppError } from '@/server/lib/errors';
import { getLive, updateLive } from '@/server/services/live';

// Every screen polls this every few seconds; it is one tiny row.
export const GET = portalRoute({ rate: 240 }, async () => {
  const res = NextResponse.json(await getLive());
  res.headers.set('cache-control', 'no-store');
  return res;
});

const Level = z.enum(['quiet', 'moderate', 'busy']);
const Action = z.discriminatedUnion('type', [
  z.object({ type: z.literal('broadcast'), text: z.string().trim().min(1).max(200), level: z.enum(['info', 'warn', 'urgent']) }),
  z.object({ type: z.literal('clear_broadcast') }),
  z.object({ type: z.literal('on_stage'), college: z.string().max(10).nullable() }),
  z.object({ type: z.literal('crowd'), place: z.string().max(20), level: Level }),
  z.object({ type: z.literal('checkin'), delta: z.number().int().min(-50).max(50) }),
  z.object({ type: z.literal('exit_wave'), n: z.number().int().min(0).max(5) }),
  z.object({ type: z.literal('set_dates'), station: z.string().regex(/^[a-z-]{2,30}$/), opens_at: z.string().datetime({ offset: true }), closes_at: z.string().datetime({ offset: true }) }),
  z.object({ type: z.literal('reset_dates'), station: z.string().regex(/^[a-z-]{2,30}$/) }),
  z.object({ type: z.literal('add_faq'), q: z.string().trim().min(5).max(160), a: z.string().trim().min(5).max(600) }),
  z.object({ type: z.literal('add_news'), title: z.string().trim().min(5).max(120), body: z.string().trim().min(5).max(400) }),
  z.object({ type: z.literal('remove_content'), kind: z.enum(['faq', 'news']), at: z.string().max(40) }),
  z.object({ type: z.literal('reset') }),
]);

export const POST = portalRoute({ auth: true, rate: 120 }, async ({ account, json }) => {
  if (account!.role !== 'ORGANIZER') throw new AppError(403, 'FORBIDDEN', 'Organizers only');
  const action = parse(Action, await json());
  if (action.type === 'set_dates' && Date.parse(action.opens_at) >= Date.parse(action.closes_at)) throw new AppError(400, 'VALIDATION', 'The step must open before it closes');
  return updateLive(account!, action);
});
