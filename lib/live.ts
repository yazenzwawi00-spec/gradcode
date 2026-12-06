/** Live ceremony state, shared by the organizer panel and every other screen. */
export type Crowd = 'quiet' | 'moderate' | 'busy';
export interface LiveState {
  broadcast: { text: string; level: 'info' | 'warn' | 'urgent'; at: string } | null;
  on_stage: string | null;           // college_code now walking, or 'FEMALE' groups
  stage_started_at: string | null;
  crowd: Record<string, Crowd>;      // place id → level (gates g1..g4, lots, zones)
  checked_in: number;                // graduates checked into the line-up
  version: number;
  updated_at: string | null;
}
export const EMPTY_LIVE: LiveState = { broadcast: null, on_stage: null, stage_started_at: null, crowd: {}, checked_in: 0, version: 0, updated_at: null };

export type LiveAction =
  | { type: 'broadcast'; text: string; level: 'info' | 'warn' | 'urgent' }
  | { type: 'clear_broadcast' }
  | { type: 'on_stage'; college: string | null }
  | { type: 'crowd'; place: string; level: Crowd }
  | { type: 'checkin'; delta: number }
  | { type: 'reset' };

/** Pure reducer used by both the server and the offline preview, so they behave the same. */
export function applyLive(s: LiveState, a: LiveAction, now = new Date()): LiveState {
  const at = now.toISOString();
  const next = (() => {
    switch (a.type) {
      case 'broadcast': return { ...s, broadcast: { text: a.text.trim().slice(0, 200), level: a.level, at } };
      case 'clear_broadcast': return { ...s, broadcast: null };
      case 'on_stage': return { ...s, on_stage: a.college, stage_started_at: a.college ? at : null };
      case 'crowd': return { ...s, crowd: { ...s.crowd, [a.place]: a.level } };
      case 'checkin': return { ...s, checked_in: Math.max(0, Math.min(10000, s.checked_in + a.delta)) };
      case 'reset': return { ...EMPTY_LIVE };
    }
  })();
  return { ...next, version: s.version + 1, updated_at: at };
}

/** Minutes a college of `count` graduates takes to cross the stage (about 4 seconds each). */
export const walkMinutes = (count: number) => Math.max(2, Math.round((count * 4) / 60));
