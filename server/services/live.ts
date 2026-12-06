import { pool, one, tx } from '../db';
import { AppError } from '../lib/errors';
import { applyLive, EMPTY_LIVE, type LiveAction, type LiveState } from '@/lib/live';
import type { Account } from './portal';

export async function getLive(): Promise<LiveState> {
  const r = await one<{ state: Partial<LiveState>; version: number; updated_at: string }>(pool, `SELECT state, version, updated_at FROM live_state WHERE id=1`);
  return { ...EMPTY_LIVE, ...(r?.state ?? {}), version: r?.version ?? 0, updated_at: r?.updated_at ?? null };
}

/** Row lock so two organizers pressing buttons at once never lose an update. */
export async function updateLive(a: Account, action: LiveAction): Promise<LiveState> {
  if (a.role !== 'ORGANIZER') throw new AppError(403, 'FORBIDDEN', 'Organizers only');
  return tx(async (c) => {
    const { rows: [r] } = await c.query(`SELECT state, version FROM live_state WHERE id=1 FOR UPDATE`);
    const cur: LiveState = { ...EMPTY_LIVE, ...r.state, version: r.version };
    const next = applyLive(cur, action);
    const { version, updated_at: _u, ...state } = next;
    await c.query(`UPDATE live_state SET state=$1, version=$2, updated_by=$3, updated_at=now() WHERE id=1`, [state, version, a.id]);
    return next;
  });
}
