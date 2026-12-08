'use client';
/**
 * The ceremony-day store: the graduation book (printed or digital) and extra guest tickets.
 * DEMO ONLY: sample items and prices from data/store.json, no real payment and no card fields.
 * Orders are kept on this device (gc-orders) so the confirmation and tickets can be shown again.
 */
import { AnimatePresence, motion } from 'motion/react';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import storeDoc from '@/data/store.json';
import { num, tx, type Lang, type Text } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';
import { sfx } from '@/lib/sound';
import { readBooking } from '../tickets/SeatPicker';
import { TICKETS, buyUntilText, canBuy } from '@/lib/tickets';
import { ticketWallet } from '../services/Services';
import { marketForSale, markListingsBought, myListings } from '@/lib/resale';

interface Item { id: string; cat: 'shop' | 'food'; icon: string; price: number; max: number; name: Text; desc: Text }
interface Order { no: string; at: string; lines: { id: string; qty: number }[]; total: number; to?: string }
const ITEMS = (storeDoc as { items: Item[] }).items;
const CUR = (storeDoc as { currency: Text }).currency;
const read = (): Order[] => { try { return JSON.parse(localStorage.getItem('gc-orders') ?? '[]'); } catch { return []; } };

/** A small QR-style square drawn from the order number (a stand-in for the real receipt code). */
function OrderCode({ value }: { value: string }) {
  const n = 21; let h = 2166136261;
  const cells: boolean[] = [];
  for (let k = 0; k < n * n; k++) { h ^= value.charCodeAt(k % value.length) + k; h = Math.imul(h, 16777619) >>> 0; cells.push((h & 7) > 3); }
  const finder = (x: number, y: number) => [[0, 0], [n - 7, 0], [0, n - 7]].some(([a, b]) => x >= a && x < a + 7 && y >= b && y < b + 7);
  const inFinder = (x: number, y: number) => { for (const [a, b] of [[0, 0], [n - 7, 0], [0, n - 7]]) { if (x >= a && x < a + 7 && y >= b && y < b + 7) { const dx = x - a, dy = y - b; return dx === 0 || dy === 0 || dx === 6 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4); } } return false; };
  return (
    <svg viewBox={`-1 -1 ${n + 2} ${n + 2}`} className="size-36" role="img" aria-label={value}>
      <rect x="-1" y="-1" width={n + 2} height={n + 2} fill="#fff" />
      {Array.from({ length: n * n }, (_, k) => { const x = k % n, y = Math.floor(k / n); const on = finder(x, y) ? inFinder(x, y) : cells[k]; return on ? <rect key={k} x={x} y={y} width="1" height="1" fill="#0b2a1c" /> : null; })}
    </svg>
  );
}

/** `cat`: 'shop' (pre-order and pay, pick up with no queue) or 'food' (delivered to your seat in the stands). */
export default function Store({ grad, lang, onClose, focus, cat = 'shop', now = new Date() }: { grad: Grad; lang: Lang; onClose: () => void; focus?: string; cat?: 'shop' | 'food'; now?: Date }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [qty, setQty] = useState<Record<string, number>>(() => (focus ? { [focus]: 1 } : {}));
  const [step, setStep] = useState<'shop' | 'check' | 'done'>('shop');
  const [order, setOrder] = useState<Order | null>(null);
  const [past, setPast] = useState<Order[]>([]);
  useEffect(() => { setPast(read()); }, []);
  // Escape closes the store, like the X button.
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [onClose]);
  // Extra guest tickets: sold only here, up to max_buy per graduate, until buy_until (data/tickets.json).
  const [bought, setBought] = useState(0);
  useEffect(() => { setBought(ticketWallet(grad).bought); }, [grad]);
  const ticketLeft = Math.max(0, TICKETS.max_buy - bought);
  const ticketOpen = canBuy(now) && ticketLeft > 0;
  const TICKET: Item = { id: 'ticket', cat: 'shop', icon: '🎟️', price: TICKETS.price, max: ticketOpen ? ticketLeft : 0,
    name: { ar: 'تذكرة ضيف إضافية', en: 'Extra guest ticket' },
    desc: { ar: `من الجامعة: جديدة، أو أعادها خريج بالبيع السريع. الحد الأقصى تذكرتان لكل خريج، مرتبطتان بهويته. آخر موعد للشراء: ${buyUntilText('ar')}.`, en: `From the university: new, or sold back by a graduate. Up to 2 per graduate, tied to their ID. Last day to buy: ${buyUntilText('en')}.` } };
  // Resale market (FIFA-style, lib/resale.ts): tickets other graduates listed at their own price. They count toward the
  // same per-graduate limit; the buyer gets a new ticket in their own name.
  const [market, setMarket] = useState<ReturnType<typeof marketForSale>>([]);
  const [mine, setMine] = useState(0);
  useEffect(() => { setMarket(marketForSale()); setMine(myListings().length); }, [step]);
  const ticketQty = (q: Record<string, number>) => Object.entries(q).reduce((a, [k, v]) => a + (k === 'ticket' || k.startsWith('m:') ? v : 0), 0);
  const room = ticketOpen ? ticketLeft - ticketQty(qty) : 0;
  const MARKET: Item[] = market.map((m) => ({ id: `m:${m.no}`, cat: 'shop', icon: '🔁', price: m.price, max: (qty[`m:${m.no}`] ?? 0) > 0 || room > 0 ? 1 : 0,
    name: { ar: 'تذكرة من سوق إعادة البيع', en: 'Resale market ticket' },
    desc: { ar: `عرضها ${m.seller.ar} بسعره (مثال). تصلك تذكرة جديدة باسمك، ويتوقف رمز البائع.`, en: `Listed by ${m.seller.en} at their price (sample). You get a new ticket in your name; the seller's code stops working.` } }));
  TICKET.max = ticketOpen ? (qty.ticket ?? 0) + Math.max(0, room) : 0;
  const items = cat === 'shop' ? [TICKET, ...(ticketOpen ? MARKET : []), ...ITEMS.filter((i) => i.cat === cat)] : ITEMS.filter((i) => i.cat === cat);
  const food = cat === 'food';
  const [to, setTo] = useState('');
  useEffect(() => { const b = readBooking(); if (b) setTo(ar ? `مربع ${b.section} · صف ${b.row} · مقعد ${b.seats[0]}` : `Block ${b.section} · Row ${b.row} · Seat ${b.seats[0]}`); }, [ar]);
  const lines = items.filter((i) => (qty[i.id] ?? 0) > 0);
  const total = lines.reduce((a, i) => a + i.price * qty[i.id], 0);
  const count = lines.reduce((a, i) => a + qty[i.id], 0);
  const money = (v: number) => `${num(v, lang)} ${tx(CUR, lang)}`;
  const set = (id: string, v: number, max: number) => { sfx.tick(); setQty({ ...qty, [id]: Math.max(0, Math.min(max, v)) }); };
  const place = () => {
    const o: Order = { no: `GC57-${grad.graduate_id.replace(/\D/g, '').slice(-4)}-${String(Date.now()).slice(-5)}`, at: new Date().toISOString(), lines: lines.map((i) => ({ id: i.id, qty: qty[i.id] })), total, to: food ? to.trim() : undefined };
    try { localStorage.setItem('gc-orders', JSON.stringify([o, ...read()].slice(0, 10))); } catch { /* blocked */ }
    const t = ticketQty(qty);
    markListingsBought(Object.keys(qty).filter((k) => k.startsWith('m:') && qty[k] > 0).map((k) => k.slice(2)));
    if (t > 0) { try { localStorage.setItem('gc-bought', JSON.stringify(Math.min(TICKETS.max_buy, bought + t))); } catch { /* blocked */ } setBought(Math.min(TICKETS.max_buy, bought + t)); window.dispatchEvent(new Event('gc-tickets')); }
    setOrder(o); setPast(read()); setStep('done'); sfx.done();
  };

  return (
    <motion.div role="dialog" aria-modal="true" aria-label={L('متجر الحفل', 'Ceremony store')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[75] flex flex-col bg-sand-50">
      <header className="flex items-center gap-2 border-b border-black/5 px-4 py-3">
        <ShoppingBag className="size-5 text-brand-700" />
        <p className="flex-1 text-lg font-extrabold">{food ? L('طلب الطعام إلى المقعد', 'Food to your seat') : L('متجر الحفل', 'Ceremony store')}</p>
        <span className="rounded-full bg-gold-100 px-2.5 py-1 text-xs font-bold text-ink-900">{L('تجريبي · أسعار مثال', 'Demo · sample prices')}</span>
        <button onClick={onClose} aria-label={L('إغلاق', 'Close')} className="grid size-10 place-items-center rounded-full bg-card ring-1 ring-black/5"><X className="size-5" /></button>
      </header>
      <div className="mx-auto w-full max-w-lg flex-1 overflow-y-auto overscroll-contain px-4 pb-32 pt-4">
        <AnimatePresence mode="wait">
          {step === 'shop' && (
            <motion.div key="shop" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
              <p className="text-sm text-ink-600">{food ? L('اطلب وأنت في مقعدك، ويصلك الطلب في المدرج أثناء الحفل.', 'Order from your seat; it is brought to you in the stands during the ceremony.') : L('ادفع الآن، واستلم طلبك يوم الحفل دون انتظار.', 'Pay now; on the day you just pick it up, no queue.')}</p>
              {!food && mine > 0 && <p className="rounded-2xl bg-gold-100 p-3 text-sm ring-1 ring-gold-500/40">{L(`لك ${num(mine, lang)} ${mine === 1 ? 'تذكرة معروضة' : 'تذاكر معروضة'} في سوق إعادة البيع. تُدار من «بِع تذاكري».`, `You have ${mine} ticket(s) listed for resale. Manage them in “Sell my tickets”.`)}</p>}
              {items.map((i) => {
                const q = qty[i.id] ?? 0;
                return (
                  <article key={i.id} className={`rounded-3xl bg-card p-4 shadow-sm ring-1 ${q ? 'ring-2 ring-brand-600' : 'ring-black/5'}`}>
                    <div className="flex gap-3">
                      <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gold-100 text-3xl" aria-hidden>{i.icon}</span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-extrabold leading-snug">{tx(i.name, lang)}</h3>
                        <p className="mt-0.5 text-xs leading-relaxed text-ink-600">{tx(i.desc, lang)}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <p className="text-lg font-extrabold text-brand-700">{money(i.price)}</p>
                      <div className="flex items-center gap-2" role="group" aria-label={tx(i.name, lang)}>
                        <button onClick={() => set(i.id, q - 1, i.max)} disabled={!q} aria-label={L('أنقص', 'Less')} className="grid size-10 place-items-center rounded-xl bg-sand-100 ring-1 ring-black/10 disabled:opacity-35"><Minus className="size-4" /></button>
                        <span className="w-8 text-center text-lg font-bold tabular-nums" aria-live="polite">{num(q, lang)}</span>
                        <button onClick={() => set(i.id, q + 1, i.max)} disabled={q >= i.max} aria-label={L('زِد', 'More')} className="grid size-10 place-items-center rounded-xl bg-brand-700 text-white disabled:opacity-35"><Plus className="size-4" /></button>
                      </div>
                    </div>
                    {i.id === 'ticket' && !ticketOpen && <p className="mt-1 text-xs font-semibold text-ink-600">{ticketLeft === 0 ? L('اشتريت الحد الأقصى (تذكرتان).', 'You bought the maximum (2).') : L('انتهت فترة شراء التذاكر.', 'Ticket sales have ended.')}</p>}
                    {q >= i.max && i.max > 0 && !i.id.startsWith('m:') && <p className="mt-1 text-xs text-ink-600">{L(`الحد ${num(i.max, lang)} لكل خريج`, `Limit ${i.max} per graduate`)}</p>}
                  </article>
                );
              })}
              {past.length > 0 && (
                <details className="rounded-2xl bg-card p-3 text-sm ring-1 ring-black/5">
                  <summary className="cursor-pointer font-bold">{L(`طلباتك السابقة (${num(past.length, lang)})`, `Your past orders (${past.length})`)}</summary>
                  <ul className="mt-2 space-y-1 text-ink-600">{past.map((o) => <li key={o.no} dir="ltr" className="text-end">{o.no} · {money(o.total)}</li>)}</ul>
                </details>
              )}
            </motion.div>
          )}
          {step === 'check' && (
            <motion.div key="check" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3">
              <h2 className="text-xl font-extrabold">{L('راجع طلبك', 'Review your order')}</h2>
              <ul className="divide-y divide-black/5 rounded-3xl bg-card px-4 ring-1 ring-black/5">
                {lines.map((i) => <li key={i.id} className="flex items-center gap-3 py-3"><span aria-hidden>{i.icon}</span><span className="flex-1 text-sm font-semibold">{tx(i.name, lang)} × {num(qty[i.id], lang)}</span><b>{money(i.price * qty[i.id])}</b></li>)}
                <li className="flex items-center py-3 text-lg"><span className="flex-1 font-extrabold">{L('المجموع', 'Total')}</span><b className="text-brand-700">{money(total)}</b></li>
              </ul>
              <div className="rounded-2xl bg-gold-100 p-3.5 text-sm leading-relaxed">
                <b>{L('هذا متجر تجريبي.', 'This is a demo store.')}</b> {L('لا يوجد دفع حقيقي ولا نطلب بيانات البطاقة. في النسخة الرسمية يتم الدفع عبر بوابة الجامعة.', 'No real payment and no card details. In the real version payment goes through the university’s official gateway.')}
              </div>
              {food && (
                <label className="block">
                  <span className="text-sm font-bold">{L('التوصيل إلى', 'Deliver to')}</span>
                  <input value={to} onChange={(e) => setTo(e.target.value.slice(0, 60))} placeholder={L('مثال: مربع S1 · صف 3 · مقعد 2', 'e.g. Block S1 · Row 3 · Seat 2')}
                    className="mt-1 min-h-11 w-full rounded-xl bg-card px-3 text-sm ring-1 ring-black/10 focus:ring-2 focus:ring-brand-600" />
                  <span className="text-xs text-ink-600">{L('يُعبّأ تلقائيًا من حجز المقاعد إن وُجد.', 'Filled from your seat booking if you made one.')}</span>
                </label>
              )}
              {ticketQty(qty) > 0 && <p className="rounded-2xl bg-card p-3 text-sm ring-1 ring-black/5">🪪 {L('تُربط التذاكر بهويتك الوطنية عبر نفاذ (تجريبي)، وتظهر في «تذاكري» فور الشراء.', 'Tickets are tied to your national ID via Nafath (demo) and appear in “My tickets” right away.')}</p>}
              <p className="text-xs text-ink-600">{L(`الطلب باسم ${grad.name} · ${grad.student_id}`, `Order for ${grad.name} · ${grad.student_id}`)}</p>
            </motion.div>
          )}
          {step === 'done' && order && (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="flex flex-col items-center text-center">
              <p className="text-4xl" aria-hidden>✅</p>
              <h2 className="mt-2 text-2xl font-extrabold">{L('تم طلبك!', 'Order placed!')}</h2>
              <p className="mt-1 text-sm text-ink-600">{order.to ? L(`يصل إلى ${order.to} خلال ٢٠ دقيقة تقريبًا (تجريبي).`, `On its way to ${order.to} in about 20 minutes (demo).`) : L('اعرض هذا الرمز عند نقطة الاستلام يوم الحفل لتستلم طلبك دون انتظار.', 'Show this code at the pickup point on the day and collect it straight away.')}</p>
              <div className="mt-4 rounded-3xl bg-white p-3 shadow-sm ring-1 ring-black/10"><OrderCode value={order.no} /></div>
              <p className="mt-2 font-mono text-sm tracking-wider" dir="ltr">{order.no}</p>
              <p className="text-xs text-ink-400">{L('رمز تجريبي', 'Demo code')} · {money(order.total)}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <div className="fixed inset-x-0 bottom-0 border-t border-black/5 bg-sand-50/95 px-4 pb-6 pt-3 backdrop-blur">
        <div className="mx-auto max-w-lg">
          {step === 'shop' && <button disabled={!count} onClick={() => setStep('check')} className="flex min-h-14 w-full items-center justify-between rounded-2xl bg-brand-700 px-5 text-base font-extrabold text-white disabled:opacity-40">
            <span>{count ? L(`متابعة الطلب (${num(count, lang)})`, `Check out (${count})`) : L('اختر منتجًا من القائمة', 'Pick something above')}</span><span>{money(total)}</span></button>}
          {step === 'check' && <div className="flex gap-2">
            <button onClick={() => setStep('shop')} className="min-h-14 rounded-2xl px-5 text-sm font-bold ring-1 ring-black/10">{L('رجوع', 'Back')}</button>
            <button onClick={place} disabled={food && !to.trim()} className="min-h-14 flex-1 disabled:opacity-40 rounded-2xl bg-brand-700 text-base font-extrabold text-white">{L(`تأكيد الطلب التجريبي · ${money(total)}`, `Confirm demo order · ${money(total)}`)}</button>
          </div>}
          {step === 'done' && <button onClick={onClose} className="min-h-14 w-full rounded-2xl bg-brand-700 text-base font-extrabold text-white">{L('تم، العودة إلى الرئيسية', 'Done, back home')}</button>}
        </div>
      </div>
    </motion.div>
  );
}
