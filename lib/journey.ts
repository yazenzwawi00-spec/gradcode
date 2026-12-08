import type { Text } from './i18n';

// Journey engine: pure functions, no DB, no DOM. Shared by server and browser, unit tested.

export type Phase = 'empty' | 'not-started' | 'active' | 'between' | 'finished';

export interface CalEvent { uid: string; title: string; location: string; start: Date; end: Date; description?: string; url?: string; alarms?: string[] }

/**
 * RFC 5545 calendar file. One event or many (e.g. every journey step at once).
 * `alarms` are ISO durations before the start, e.g. ['-P1D', '-PT2H'] = a day before and two hours before.
 */
export function buildICS(input: CalEvent | CalEvent[]) {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  const now = f(new Date());
  const ev = (o: CalEvent) => [
    'BEGIN:VEVENT', `UID:${o.uid}@gradcode`, `DTSTAMP:${now}`, `DTSTART:${f(o.start)}`, `DTEND:${f(o.end)}`,
    `SUMMARY:${esc(o.title)}`, `LOCATION:${esc(o.location)}`,
    ...(o.description ? [`DESCRIPTION:${esc(o.description)}`] : []), ...(o.url ? [`URL:${o.url}`] : []),
    ...(o.alarms ?? ['-PT2H']).flatMap((a) => ['BEGIN:VALARM', `TRIGGER:${a}`, 'ACTION:DISPLAY', `DESCRIPTION:${esc(o.title)}`, 'END:VALARM']),
    'END:VEVENT',
  ];
  // RFC 5545: lines longer than 75 bytes are folded (CRLF + space), never splitting an Arabic letter.
  const fold = (line: string) => {
    const enc = new TextEncoder(); const out: string[] = []; let cur = ''; let bytes = 0;
    for (const ch of line) { const n = enc.encode(ch).length; if (bytes + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; } cur += ch; bytes += n; }
    out.push(cur); return out.join('\r\n ');
  };
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GradCode//Ceremony//EN', 'CALSCALE:GREGORIAN', ...(Array.isArray(input) ? input : [input]).flatMap(ev), 'END:VCALENDAR'].map(fold).join('\r\n');
}

// ───────── Organizer-format journey (stations.json) ─────────

export interface JStation {
  id: string; order: number; phase: Text;
  title: Text; question: Text;
  opens_at: string; closes_at: string;
  summary: Text; steps: Text[];
  male?: Text; female?: Text;
  bring?: Text[]; next_deadline?: Text;
  source?: string; view?: string;
  /** One line for the overview panel: what you do here, and a note to confirm it is done. */
  short?: Text; check?: Text;
  /** The simple guide: one yes/no question, and what to tell the graduate for each answer. */
  /** Checklist: a short action-verb label, an emoji, before/during/after the ceremony, and (if the step can be skipped) the skip button text. */
  /** Checklist tasks (same order as steps): text with the tappable word in [brackets], a one-line how-to, and what the word does. */
  /** When the organizers last changed this step (YYYY-MM-DD), shown with `source` for trust. */
  updated_at?: string;
  /** Key facts shown big on the step page: when, where (or gendered where_m / where_f), and what happens next. */
  when?: Text; where?: Text; where_m?: Text; where_f?: Text; happens?: Text;
  tasks?: { text: Text; how?: Text; act?: { type: 'link' | 'map' | 'detail' | 'calendar' | 'form' | 'inbox' | 'image' | 'route' | 'video' | 'dress' | 'photo'; url?: string; place?: string; form?: 'record' | 'size' | 'guests' | 'invite' | 'photo' } }[];
  /** Guidance rows shown in the top card (not checklist items): label, value, and an optional tap that opens more. */
  info?: { k: Text; v: Text; act?: { type: 'map' | 'detail' | 'image' | 'route' | 'video' | 'dress' | 'calendar'; url?: string; place?: string } }[];
  label?: Text; icon?: string; stage?: 'before' | 'during' | 'after'; optional?: Text;
  ask?: { q: Text; yes: Text; no: Text; how?: { type: 'link' | 'map' | 'detail' | 'calendar'; label: Text; url?: string }[] };
}

/**
 * Today's station for the organizers' rule: "the journey opens on the station whose open/close window contains today (Riyadh)".
 * Windows may overlap; then the most recently opened station wins (ties → later in order).
 * Outside every window: the next station to open; after the last one: the last station.
 */
export function todaysStation(stations: JStation[], now: Date) {
  const list = [...stations].sort((a, b) => a.order - b.order);
  if (!list.length) return { index: -1, phase: 'empty' as Phase };
  const t = now.getTime();
  let best = -1;
  list.forEach((s, i) => {
    if (Date.parse(s.opens_at) <= t && t <= Date.parse(s.closes_at)) {
      if (best === -1 || Date.parse(s.opens_at) >= Date.parse(list[best].opens_at)) best = i;
    }
  });
  if (best !== -1) return { index: best, phase: 'active' as Phase };
  const upcoming = list.map((s, i) => ({ i, o: Date.parse(s.opens_at) })).filter((x) => x.o > t).sort((a, b) => a.o - b.o)[0];
  if (upcoming) {
    const anyOpened = list.some((s) => Date.parse(s.opens_at) <= t);
    return { index: upcoming.i, phase: (anyOpened ? 'between' : 'not-started') as Phase };
  }
  return { index: list.length - 1, phase: 'finished' as Phase };
}

export function stationState(s: JStation, now: Date): 'done' | 'open' | 'upcoming' {
  const t = now.getTime();
  if (t > Date.parse(s.closes_at)) return 'done';
  if (t >= Date.parse(s.opens_at)) return 'open';
  return 'upcoming';
}
