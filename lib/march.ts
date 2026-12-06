import type { CollegesDoc } from './stadium';
import type { LiveState } from './live';
import { walkMinutes } from './live';

export interface QueueItem { key: string; group: string; college: string; count: number }

/** Stage order: male graduates, then female bachelor's, then female postgraduates; largest college first in each. */
export function marchQueue(c: CollegesDoc): QueueItem[] {
  const out: QueueItem[] = [];
  for (const mg of c.march_groups) {
    const items = c.colleges.map((col) => ({ key: `${mg.id}:${col.code}`, group: mg.id, college: col.code, count: mg.groups.reduce((n: number, g: string) => n + ((col.counts as Record<string, number>)?.[g] ?? 0), 0) }))
      .filter((x) => x.count > 0).sort((a, b) => b.count - a.count);
    out.push(...items);
  }
  return out;
}

export const groupOfZone = (seatZone: string) => { const s = seatZone.split('-').pop() ?? ''; return s.startsWith('M') ? 'M' : s; };

/** Where a graduate stands in the stage queue right now. */
export function myTurn(queue: QueueItem[], live: LiveState, seatZone: string, college: string, now = new Date()) {
  const mine = queue.findIndex((q) => q.key === `${groupOfZone(seatZone)}:${college}`);
  const cur = live.on_stage ? queue.findIndex((q) => q.key === live.on_stage) : -1;
  if (mine < 0) return { state: 'unknown' as const, minutes: 0, ahead: 0, mine, cur };
  if (cur < 0) return { state: 'waiting' as const, minutes: 0, ahead: mine, mine, cur };
  if (cur === mine) return { state: 'now' as const, minutes: 0, ahead: 0, mine, cur };
  if (cur > mine) return { state: 'done' as const, minutes: 0, ahead: 0, mine, cur };
  const elapsed = live.stage_started_at ? (now.getTime() - new Date(live.stage_started_at).getTime()) / 60000 : 0;
  let m = Math.max(0, walkMinutes(queue[cur].count) - elapsed);
  for (let i = cur + 1; i < mine; i++) m += walkMinutes(queue[i].count);
  return { state: 'soon' as const, minutes: Math.max(1, Math.round(m)), ahead: mine - cur, mine, cur };
}
