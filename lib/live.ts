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
  /** Organizer edits made in the site (content editor): step dates, extra FAQ and news. Overrides the JSON files without a code change. */
  content?: LiveContent;
  version: number;
  updated_at: string | null;
}
export const EMPTY_LIVE: LiveState = { broadcast: null, messages: [], on_stage: null, stage_started_at: null, crowd: {}, checked_in: 0, exit_wave: 0, version: 0, updated_at: null };

export interface LiveContent {
  dates: Record<string, { opens_at: string; closes_at: string; at?: string }>;
  faq: { q: string; a: string; at: string }[];
  news: { title: string; body: string; at: string }[];
}
export const EMPTY_CONTENT: LiveContent = { dates: {}, faq: [], news: [] };

/** Merge the organizers' date edits into the stations from the JSON file. */
export function withDates<T extends { id: string; opens_at: string; closes_at: string; updated_at?: string }>(stations: T[], c?: LiveContent): T[] {
  if (!c?.dates || !Object.keys(c.dates).length) return stations;
  return stations.map((s) => { const d = c.dates[s.id]; return d ? { ...s, opens_at: d.opens_at, closes_at: d.closes_at, updated_at: d.at?.slice(0, 10) ?? s.updated_at } : s; });
}

export type LiveAction =
  | { type: 'broadcast'; text: string; level: 'info' | 'warn' | 'urgent' }
  | { type: 'clear_broadcast' }
  | { type: 'on_stage'; college: string | null }
  | { type: 'crowd'; place: string; level: Crowd }
  | { type: 'checkin'; delta: number }
  | { type: 'exit_wave'; n: number }
  | { type: 'set_dates'; station: string; opens_at: string; closes_at: string }
  | { type: 'reset_dates'; station: string }
  | { type: 'add_faq'; q: string; a: string }
  | { type: 'add_news'; title: string; body: string }
  | { type: 'remove_content'; kind: 'faq' | 'news'; at: string }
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
      case 'set_dates': {
        const o = Date.parse(a.opens_at), c = Date.parse(a.closes_at);
        if (!Number.isFinite(o) || !Number.isFinite(c) || o >= c) return s; // invalid: the API rejects it first; ignore here too
        const cur = s.content ?? EMPTY_CONTENT;
        return { ...s, content: { ...cur, dates: { ...cur.dates, [a.station]: { opens_at: new Date(o).toISOString(), closes_at: new Date(c).toISOString(), at } } } };
      }
      case 'reset_dates': { const cur = s.content ?? EMPTY_CONTENT; const { [a.station]: _gone, ...dates } = cur.dates; return { ...s, content: { ...cur, dates } }; }
      case 'add_faq': { const cur = s.content ?? EMPTY_CONTENT; return { ...s, content: { ...cur, faq: [{ q: a.q.trim().slice(0, 160), a: a.a.trim().slice(0, 600), at }, ...cur.faq].slice(0, 40) } }; }
      case 'add_news': {
        const cur = s.content ?? EMPTY_CONTENT;
        return { ...s, content: { ...cur, news: [{ title: a.title.trim().slice(0, 120), body: a.body.trim().slice(0, 400), at }, ...cur.news].slice(0, 20) } };
      }
      case 'remove_content': { const cur = s.content ?? EMPTY_CONTENT; return { ...s, content: { ...cur, [a.kind]: (cur[a.kind] as { at: string }[]).filter((x) => x.at !== a.at) } }; }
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
