/** Live ceremony state, shared by the organizer panel and every other screen. */
export type Crowd = 'quiet' | 'moderate' | 'busy';
export interface LiveState {
  broadcast: { text: string; level: 'info' | 'warn' | 'urgent'; at: string } | null;
  /** Every announcement sent, newest first (last 30), for the graduates' messages panel. */
  messages: { id: string; text: string; level: 'info' | 'warn' | 'urgent'; at: string }[];
  on_stage: string | null;           // college_code now walking, or 'FEMALE' groups
  stage_started_at: string | null;
  crowd: Record<string, Crowd>;      // place id → level (gates g1..g4, lots, zones)
  checked_in: number;                // graduates checked into the line-up
  /** After the ceremony: which exit wave is leaving now (0 = not started, 1..5, see EXIT_WAVES). */
  exit_wave?: number;
  version: number;
  updated_at: string | null;
}
export const EMPTY_LIVE: LiveState = { broadcast: null, messages: [], on_stage: null, stage_started_at: null, crowd: {}, checked_in: 0, exit_wave: 0, version: 0, updated_at: null };

export type LiveAction =
  | { type: 'broadcast'; text: string; level: 'info' | 'warn' | 'urgent' }
  | { type: 'clear_broadcast' }
  | { type: 'on_stage'; college: string | null }
  | { type: 'crowd'; place: string; level: Crowd }
  | { type: 'checkin'; delta: number }
  | { type: 'exit_wave'; n: number }
  | { type: 'reset' };

/** Pure reducer used by both the server and the offline preview, so they behave the same. */
export function applyLive(s: LiveState, a: LiveAction, now = new Date()): LiveState {
  const at = now.toISOString();
  const next = (() => {
    switch (a.type) {
      case 'broadcast': {
        const text = a.text.trim().slice(0, 200);
        return { ...s, broadcast: { text, level: a.level, at }, messages: [{ id: `b${s.version + 1}`, text, level: a.level, at }, ...(s.messages ?? [])].slice(0, 30) };
      }
      case 'clear_broadcast': return { ...s, broadcast: null };
      case 'on_stage': return { ...s, on_stage: a.college, stage_started_at: a.college ? at : null };
      case 'crowd': return { ...s, crowd: { ...s.crowd, [a.place]: a.level } };
      case 'checkin': return { ...s, checked_in: Math.max(0, Math.min(10000, s.checked_in + a.delta)) };
      case 'exit_wave': {
        const n = Math.max(0, Math.min(EXIT_WAVES.length, Math.round(a.n)));
        const w = EXIT_WAVES[n - 1];
        if (!w) return { ...s, exit_wave: n };
        const text = `🚌 بعد الحفل: الموجة ${n} تطلع الحين (${w.who}). اللي في الموجة هذي يتوجه لساحة اللقاء، والباقي ينتظر في مكانه.`;
        return { ...s, exit_wave: n, messages: [{ id: `w${s.version + 1}`, text, level: 'info' as const, at }, ...(s.messages ?? [])].slice(0, 30) };
      }
      case 'reset': return { ...EMPTY_LIVE };
    }
  })();
  return { ...next, version: s.version + 1, updated_at: at };
}

/** The exit waves after the ceremony, in order (same as the stadium map's after-ceremony mode). */
export const EXIT_WAVES: { who: string; whoEn: string; colleges: string[] }[] = [
  { who: 'الهندسة والفيزياء', whoEn: 'Engineering & Physics', colleges: ['cep'] },
  { who: 'الحوسبة والرياضيات', whoEn: 'Computing & Math', colleges: ['ccs'] },
  { who: 'إدارة الأعمال', whoEn: 'Business', colleges: ['cbs'] },
  { who: 'التصميم، الكيمياء، البترول', whoEn: 'Design, Chemistry, Petroleum', colleges: ['cdb', 'ccm', 'cpg'] },
  { who: 'الخريجات', whoEn: 'Female graduates', colleges: ['ffb', 'ffg'] },
];

/** Minutes a college of `count` graduates takes to cross the stage (about 4 seconds each). */
export const walkMinutes = (count: number) => Math.max(2, Math.round((count * 4) / 60));
