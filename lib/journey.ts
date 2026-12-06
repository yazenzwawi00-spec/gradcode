import type { Text } from './i18n';

// Journey engine: pure functions, no DB, no DOM. Shared by server and browser, unit tested.

export type PathCode = 'graduate' | 'honors' | 'guest' | (string & {});
export type Phase = 'empty' | 'not-started' | 'active' | 'between' | 'finished';

export interface Station {
  id: string; code: string; grp: string; sort: number;
  title: string; title_ar: string; what: string; what_ar: string;
  when_text: string; when_text_ar: string; where_text: string; where_text_ar: string;
  starts_at: string; ends_at: string;
  action: string; action_label: string | null; action_label_ar: string | null; action_payload: Record<string, unknown>;
  tips: { en: string; ar: string }[];
  paths: string[];
  location?: { code: string; kind: string; name: string; name_ar: string; x: number | null; y: number | null; map_query: string | null } | null;
}
export type StationStatus = 'done' | 'current' | 'upcoming';

export function stationsForPath<T extends Pick<Station, 'paths' | 'starts_at' | 'sort'>>(all: T[], path: PathCode): T[] {
  return all.filter((s) => s.paths.includes(path))
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at) || a.sort - b.sort);
}

/**
 * Decide where the visitor is in their journey at `now`.
 * - now inside a station's window → that station is current ("active")
 * - between windows → the next upcoming station is current ("between")
 * - before the first → first station ("not-started"); after the last → last station ("finished")
 */
export function resolveJourney<T extends Pick<Station, 'starts_at' | 'ends_at'>>(stations: T[], now: Date) {
  if (!stations.length) return { currentIndex: -1, phase: 'empty' as Phase, stations: [] as (T & { status: StationStatus })[] };
  const t = now.getTime();
  const inside = stations.map((s) => Date.parse(s.starts_at) <= t && t <= Date.parse(s.ends_at));
  // If several overlap, the most recently started one wins.
  let currentIndex = inside.lastIndexOf(true);
  let phase: Phase = 'active';
  if (currentIndex === -1) {
    currentIndex = stations.findIndex((s) => Date.parse(s.starts_at) > t);
    phase = currentIndex === -1 ? 'finished' : currentIndex === 0 ? 'not-started' : 'between';
    if (currentIndex === -1) currentIndex = stations.length - 1;
  }
  return {
    currentIndex, phase,
    stations: stations.map((s, i) => ({ ...s, status: (i < currentIndex ? 'done' : i === currentIndex ? 'current' : 'upcoming') as StationStatus })),
  };
}

/** Whole calendar days from now until a date, in the event's time zone. */
export function daysUntil(target: string, now: Date, timeZone = 'Asia/Riyadh') {
  const day = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  return Math.round((Date.parse(day(new Date(target))) - Date.parse(day(now))) / 86_400_000);
}

/** Pick the journey path for a ticket holder. */
export function pathForAttendee(kind: 'STUDENT' | 'GUEST', honors: boolean): PathCode {
  return kind === 'GUEST' ? 'guest' : honors ? 'honors' : 'graduate';
}

/** RFC 5545 calendar file for the ceremony. */
export function buildICS(o: { uid: string; title: string; location: string; start: Date; end: Date; description?: string; url?: string }) {
  const f = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GradCode//Ceremony//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${o.uid}@gradcode`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(o.start)}`, `DTEND:${f(o.end)}`,
    `SUMMARY:${esc(o.title)}`, `LOCATION:${esc(o.location)}`,
    ...(o.description ? [`DESCRIPTION:${esc(o.description)}`] : []), ...(o.url ? [`URL:${o.url}`] : []),
    'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:Reminder', 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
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
