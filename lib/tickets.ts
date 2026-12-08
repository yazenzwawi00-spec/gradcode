/**
 * Ticket and seat timeline (data/tickets.json):
 * 1) everyone gets their free invitations, 2) extra tickets can be bought in the store until `buy_until`,
 * 3) seat booking opens at `seats_open`, a batch of stands at a time (closest to the stage first), one batch per `wave_gap_min`.
 */
import doc from '@/data/tickets.json';

export const TICKETS = doc as { price: number; max_buy: number; buy_until: string; seats_open: string; waves: number; wave_gap_min: number };
export const canBuy = (now: Date) => now.getTime() <= Date.parse(TICKETS.buy_until);
export const seatsOpen = (now: Date) => now.getTime() >= Date.parse(TICKETS.seats_open);
/** When batch k (0-based) of stands opens. */
export const waveAt = (k: number) => new Date(Date.parse(TICKETS.seats_open) + k * TICKETS.wave_gap_min * 60_000);
/** How many batches are open now (0 before seat booking starts). */
export const openWaves = (now: Date) => (seatsOpen(now) ? Math.min(TICKETS.waves, 1 + Math.floor((now.getTime() - Date.parse(TICKETS.seats_open)) / (TICKETS.wave_gap_min * 60_000))) : 0);

const fmt = (iso: string | Date, lang: 'ar' | 'en', time = false) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', ...(time ? { hour: 'numeric', minute: '2-digit' } : {}), timeZone: 'Asia/Riyadh' }).format(new Date(iso));
export const buyUntilText = (lang: 'ar' | 'en') => fmt(TICKETS.buy_until, lang);
export const seatsOpenText = (lang: 'ar' | 'en') => fmt(TICKETS.seats_open, lang, true);
export const clockText = (d: Date, lang: 'ar' | 'en') => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' }).format(d);
