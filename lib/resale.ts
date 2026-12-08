/**
 * Ticket resale, FIFA-style and only inside the site (data/tickets.json `resale`, SAMPLE values):
 * - Quick sale: the university buys the ticket back at once for `quick_price` and sells it again in the store.
 * - Your price: the graduate lists it in the store's resale market between `min_price` and `max_price`.
 * Either way the old barcode stops working and the buyer gets a new ticket tied to their own ID (Nafath),
 * so there is no copied ticket and no outside black market. Kept on this device for the demo.
 */
import doc from '@/data/tickets.json';

export const RESALE = (doc as unknown as { resale: { quick_price: number; min_price: number; max_price: number } }).resale;

export interface Listing { no: string; price: number; at: string }
/** Fictional listings by other graduates, so the market is not empty in the demo. */
export const SAMPLE_LISTINGS: (Listing & { seller: { ar: string; en: string } })[] = [
  { no: '202190117-T2', price: 190, at: '2027-04-02T10:00:00+03:00', seller: { ar: 'خريج من كلية الهندسة', en: 'An engineering graduate' } },
  { no: '202184563-B1', price: 220, at: '2027-04-03T18:30:00+03:00', seller: { ar: 'خريج من كلية الحوسبة', en: 'A computing graduate' } },
  { no: '202176290-T1', price: 250, at: '2027-04-05T09:15:00+03:00', seller: { ar: 'خريجة من كلية العلوم', en: 'A science graduate' } },
];

const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* blocked */ } window.dispatchEvent(new Event('gc-tickets')); };

/** My tickets listed in the market. */
export const myListings = () => read<Listing[]>('gc-listed', []);
export const listTicket = (no: string, price: number) => write('gc-listed', [...myListings().filter((l) => l.no !== no), { no, price: clampPrice(price), at: new Date().toISOString() }]);
export const unlistTicket = (no: string) => write('gc-listed', myListings().filter((l) => l.no !== no));
export const clampPrice = (p: number) => Math.round(Math.min(RESALE.max_price, Math.max(RESALE.min_price, p || RESALE.min_price)));

/** Market listings I bought (they leave the market). */
export const boughtListings = () => read<string[]>('gc-market-bought', []);
export const marketForSale = () => SAMPLE_LISTINGS.filter((l) => !boughtListings().includes(l.no));
export const markListingsBought = (nos: string[]) => write('gc-market-bought', [...new Set([...boughtListings(), ...nos])]);
