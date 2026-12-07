import type { Lang } from './i18n';

/** Ceremony phases, all in Riyadh time. Nothing says "live" before the ceremony actually starts. */
export type Phase = 'upcoming' | 'doors' | 'live' | 'ended';

export const DOORS_BEFORE_MS = 4 * 3_600_000; // gates open 4:00 PM for an 8:00 PM start (visitors.json agenda)
export const LENGTH_MS = 2.5 * 3_600_000; // ends about 10:30 PM

export function ceremonyPhase(now: Date | number, startIso: string): Phase {
  const t = typeof now === 'number' ? now : now.getTime();
  const start = Date.parse(startIso);
  if (t < start - DOORS_BEFORE_MS) return 'upcoming';
  if (t < start) return 'doors';
  if (t < start + LENGTH_MS) return 'live';
  return 'ended';
}

export const PHASE_TEXT: Record<Phase, { ar: string; en: string }> = {
  upcoming: { ar: 'الحفل لم يبدأ بعد', en: 'Ceremony not started yet' },
  doors: { ar: 'البوابات مفتوحة · الحفل يبدأ ٨:٠٠ م', en: 'Gates open · starts 8:00 PM' },
  live: { ar: 'الحفل جارٍ الآن', en: 'Ceremony in progress' },
  ended: { ar: 'انتهى الحفل', en: 'Ceremony ended' },
};

/** "8:05 م" in Riyadh time, whatever the device's time zone. */
export function riyadhTime(at: Date | number | string, lang: Lang) {
  return new Date(at).toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'en-GB', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' });
}
export function riyadhDay(at: Date | number | string, lang: Lang) {
  return new Date(at).toLocaleDateString(lang === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' });
}

import stationsDoc from '@/data/stations.json';
/** Ceremony start from the organizers' stations file (the march step opens at the start). */
export const CEREMONY_START: string = (() => {
  const st = (stationsDoc as { stations: { view?: string; opens_at: string }[] }).stations;
  return st.find((x) => x.view === 'stadium-march')?.opens_at ?? st[st.length - 1].opens_at;
})();
