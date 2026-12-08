'use client';
import { rehearsalStatus } from '@/lib/rehearsal';
import { RESALE, clampPrice, listTicket, myListings, unlistTicket } from '@/lib/resale';
import StreamBox from '../live/StreamBox';
/**
 * Ceremony-day services, one tap each from the home page:
 * live stream, special request, official ticket resale (quick sale to the university or a listing at your price, lib/resale.ts), and "where did I park?".
 * Everything here is a DEMO kept on this device; nothing is sent or paid.
 */
import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { num, type Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';
import { sfx } from '@/lib/sound';
import { ticketNo } from '../ui/Ticket';
import { TICKETS, buyUntilText, canBuy, seatsOpen, seatsOpenText } from '@/lib/tickets';

export type ServiceId = 'stream' | 'request' | 'exchange' | 'parking';
const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* blocked */ } };

function Shell({ title, lang, onClose, children }: { title: string; lang: Lang; onClose: () => void; children: React.ReactNode }) {
  return (
    <motion.div role="dialog" aria-modal="true" aria-label={title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[76] flex flex-col bg-sand-50">
      <header className="flex items-center gap-3 border-b border-black/5 px-4 py-3">
        <button onClick={onClose} autoFocus className="inline-flex min-h-11 shrink-0 items-center gap-1 rounded-2xl bg-card px-3 text-sm font-bold shadow-sm ring-1 ring-black/5"><span aria-hidden>{lang === 'ar' ? '→' : '←'}</span>{lang === 'ar' ? 'رجوع' : 'Back'}</button>
        <div className="min-w-0 flex-1">
          <nav aria-label={lang === 'ar' ? 'أنت هنا' : 'You are here'} className="truncate text-xs text-ink-600">{lang === 'ar' ? 'الرئيسية › الخدمات ›' : 'Home › Services ›'}</nav>
          <h1 className="truncate text-lg font-extrabold leading-tight">{title}</h1>
        </div>
        <span className="rounded-full bg-gold-100 px-2.5 py-1 text-xs font-bold text-ink-900">{lang === 'ar' ? 'تجريبي' : 'Demo'}</span>
      </header>
      <div className="mx-auto w-full max-w-lg flex-1 overflow-y-auto overscroll-contain px-4 pb-10 pt-4">{children}</div>
    </motion.div>
  );
}
const input = 'mt-1 min-h-11 w-full rounded-xl bg-card px-3 text-sm ring-1 ring-black/10 focus:ring-2 focus:ring-brand-600';
const primary = 'mt-4 min-h-13 w-full rounded-2xl bg-brand-700 py-3 text-base font-extrabold text-white disabled:opacity-40';

export default function Service({ id, grad, lang, now, ceremony, onClose }: { id: ServiceId; grad: Grad; lang: Lang; now: Date; ceremony: string; onClose: () => void }) {
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  if (id === 'stream') return <Shell title={L('البث المباشر', 'Live stream')} lang={lang} onClose={onClose}><Stream L={L} lang={lang} now={now} ceremony={ceremony} /></Shell>;
  if (id === 'request') return <Shell title={L('طلب خاص', 'Special request')} lang={lang} onClose={onClose}><Request L={L} lang={lang} grad={grad} /></Shell>;
  if (id === 'exchange') return <Shell title={L('تذاكري: بيع وشراء', 'My tickets: buy and sell')} lang={lang} onClose={onClose}><Exchange L={L} lang={lang} grad={grad} now={now} /></Shell>;
  return <Shell title={L('أين أوقفت سيارتي؟', 'Where did I park?')} lang={lang} onClose={onClose}><Parking L={L} lang={lang} /></Shell>;
}
type LFn = (a: string, e: string) => string;

function Stream({ L, lang, now, ceremony }: { L: LFn; lang: Lang; now: Date; ceremony: string }) {
  return (<>
    <StreamBox lang={lang} now={now} start={ceremony} />
    <p className="mt-3 text-base leading-relaxed text-ink-600">{L('لمن تعذّر حضوره أو جلس بعيدًا عن المنصة. يظهر البث الرسمي هنا أثناء الحفل، وتعرض كاميرا المسيرة كليتكم عند مرورها.', 'For family who could not come or sit far from the stage. The official stream shows here during the ceremony, with a march camera so you see your college pass.')}</p>
  </>);
}

function Request({ L, lang, grad }: { L: LFn; lang: Lang; grad: Grad }) {
  const kinds = [L('مساعدة لكبير سن أو ذوي إعاقة', 'Help for an elderly or disabled guest'), L('كرسي متحرك أو عربة', 'Wheelchair or cart'), L('تغيير موعد استلام الزي', 'Change my gown pickup'), L('مفقودات', 'Lost and found'), L('أخرى', 'Something else')];
  const [kind, setKind] = useState(0);
  const [text, setText] = useState('');
  const [sent, setSent] = useState<{ no: string; kind: string }[]>([]);
  useEffect(() => { setSent(read('gc-requests', [])); }, []);
  const send = () => { const r = { no: `RQ-${String(Date.now()).slice(-6)}`, kind: kinds[kind] }; const all = [r, ...sent].slice(0, 10); setSent(all); write('gc-requests', all); setText(''); sfx.done(); };
  return (<>
    <p className="text-sm text-ink-600">{L('اكتب هنا أي احتياج يوم الحفل أو قبله، وسيصل إلى اللجنة.', 'Anything you need on or before the day: write it here and it reaches the committee.')}</p>
    <p className="mt-4 text-sm font-bold">{L('نوع الطلب', 'Type')}</p>
    <div className="mt-2 flex flex-wrap gap-2">{kinds.map((k, i) => <button key={k} onClick={() => setKind(i)} aria-pressed={kind === i} className={`min-h-10 rounded-full px-3 text-sm font-semibold ring-1 ${kind === i ? 'bg-brand-700 text-white ring-brand-700' : 'bg-card ring-black/10'}`}>{k}</button>)}</div>
    <label className="mt-4 block"><span className="text-sm font-bold">{L('التفاصيل', 'Details')}</span>
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 300))} rows={4} className={`${input} py-2`} placeholder={L('مثال: جدتي تحتاج إلى كرسي متحرك من الموقف ٥٩ إلى البوابة ١', 'e.g. My grandmother needs a wheelchair from lot 59 to gate 1')} /></label>
    <button disabled={!text.trim()} onClick={send} className={primary}>{L('أرسل الطلب', 'Send request')}</button>
    {sent.length > 0 && <ul className="mt-5 space-y-2">{sent.map((r) => <li key={r.no} className="flex items-center gap-2 rounded-2xl bg-card p-3 text-sm ring-1 ring-black/5"><span aria-hidden>📨</span><span className="flex-1">{r.kind}</span><span className="font-mono text-xs" dir="ltr">{r.no}</span><span className="text-xs font-bold text-emerald-800">{L('وصل', 'Received')}</span></li>)}</ul>}
    <p className="mt-4 text-xs text-ink-400">{L(`يصلك الرد في «الرسائل» على ${grad.student_id}.`, `Replies arrive in Messages for ${grad.student_id}.`)}</p>
  </>);
}

/** Ticket rules (organizers, 7 Dec): 2 free + 1 for attending the rehearsal + up to 3 bought = 6 at most.
 * Buying needs identity verification (Nafath / Absher, mocked here). Unwanted tickets are sold back to the university only,
 * which resells them to the waiting list. So there is no black market and no copied tickets at the gate. */
export const TICKET_PRICE = TICKETS.price; // SAMPLE price, data/tickets.json
export const MAX_BUY = TICKETS.max_buy;
export function ticketWallet(grad: Grad) {
  // The rehearsal ticket appears once the organizers have recorded the graduate's attendance (lib/rehearsal.ts).
  const rehearsal = rehearsalStatus(grad) === 'attended';
  const bought = Math.min(MAX_BUY, read<number>('gc-bought', 0));
  const sold = read<string[]>('gc-sold', []);
  const all = [
    { no: ticketNo(grad.graduate_id, 0), kind: 'free' as const }, { no: ticketNo(grad.graduate_id, 1), kind: 'free' as const },
    ...(rehearsal ? [{ no: `${grad.graduate_id}-R1`, kind: 'rehearsal' as const }] : []),
    ...Array.from({ length: bought }, (_, k) => ({ no: `${grad.graduate_id}-B${k + 1}`, kind: 'bought' as const })),
  ];
  const listed = myListings();
  return { rehearsal, bought, sold, listed, active: all.filter((t) => !sold.includes(t.no) && !listed.some((l) => l.no === t.no)), all };
}

function Exchange({ L, lang, grad, now }: { L: LFn; lang: Lang; grad: Grad; now: Date }) {
  const [, bump] = useState(0);
  const refresh = () => { bump((v) => v + 1); window.dispatchEvent(new Event('gc-tickets')); };
  const [mounted, setMounted] = useState(false);
  const [picking, setPicking] = useState<string | null>(null);
  const [price, setPrice] = useState(TICKET_PRICE);
  useEffect(() => { setMounted(true); const f = () => bump((v) => v + 1); window.addEventListener('gc-tickets', f); return () => window.removeEventListener('gc-tickets', f); }, []);
  if (!mounted) return null;
  const w = ticketWallet(grad);
  const left = Math.max(0, MAX_BUY - w.bought);
  const kindName = (k: string) => (k === 'free' ? L('مجانية من الجامعة', 'Free from the university') : k === 'rehearsal' ? L('مكافأة حضور البروفة', 'Rehearsal bonus') : L('مشتراة من المتجر', 'Bought in the store'));
  const quickSell = (no: string) => { write('gc-sold', [...w.sold, no]); setPicking(null); sfx.done(); refresh(); };
  const list = (no: string) => { listTicket(no, price); setPicking(null); sfx.done(); refresh(); };
  const open = seatsOpen(now);
  const money = (v: number) => L(`${num(v, lang)} ر.س`, `SAR ${v}`);
  return (<>
    <div className="rounded-3xl bg-brand-800 p-4 text-white shadow-md">
      <p className="text-xs text-white/75">{L('تذاكرك الحالية (دعوة لكل تذكرة)', 'Your tickets now (one invitation each)')}</p>
      <p className="text-4xl font-extrabold">{num(w.active.length, lang)}</p>
    </div>

    <h3 className="mt-4 text-base font-extrabold">{L('بِع تذكرة لا تحتاج إليها', 'Sell a ticket you do not need')}</h3>
    <p className="mt-0.5 text-sm text-ink-600">{L(`بيع سريع للجامعة بمبلغ ${num(RESALE.quick_price, lang)} ر.س فورًا، أو اعرضها في سوق إعادة البيع بسعرك (من ${num(RESALE.min_price, lang)} إلى ${num(RESALE.max_price, lang)} ر.س). يتوقف رمز التذكرة القديم، ويحصل المشتري على تذكرة جديدة باسمه عبر نفاذ.`, `Quick sale to the university for SAR ${RESALE.quick_price} now, or list it in the resale market at your price (SAR ${RESALE.min_price}–${RESALE.max_price}). The old code stops working and the buyer gets a new ticket in their name via Nafath.`)}</p>
    <ul className="mt-3 space-y-2">
      {w.active.map((t) => (
        <li key={t.no} className="rounded-2xl bg-card p-3 ring-1 ring-black/5">
          <div className="flex items-center gap-3">
            <span className="text-2xl" aria-hidden>{t.kind === 'free' ? '🎁' : t.kind === 'rehearsal' ? '🎟️' : '🛒'}</span>
            <span className="min-w-0 flex-1"><span className="block font-mono text-sm" dir="ltr">{t.no}</span><span className="block text-xs text-ink-600">{kindName(t.kind)}</span></span>
            <button onClick={() => { setPicking(picking === t.no ? null : t.no); setPrice(TICKET_PRICE); }} aria-expanded={picking === t.no} className="min-h-10 shrink-0 rounded-xl px-3 text-sm font-bold text-brand-700 ring-1 ring-brand-700/30">{L('بِع', 'Sell')}</button>
          </div>
          {picking === t.no && (
            <div className="mt-3 space-y-2 border-t border-black/5 pt-3">
              <button onClick={() => quickSell(t.no)} className="flex min-h-12 w-full items-center justify-between rounded-xl bg-brand-700 px-3 text-sm font-bold text-white">
                <span>⚡ {L('بيع سريع للجامعة', 'Quick sale to the university')}</span><span>{money(RESALE.quick_price)}</span></button>
              <div className="rounded-xl bg-sand-50 p-3 ring-1 ring-black/10">
                <label className="block text-sm font-bold" htmlFor={`price-${t.no}`}>{L('أو اعرضها في السوق بسعرك', 'Or list it in the market at your price')}</label>
                <div className="mt-2 flex items-center gap-2">
                  <input id={`price-${t.no}`} type="number" inputMode="numeric" min={RESALE.min_price} max={RESALE.max_price} step={10} value={price}
                    onChange={(e) => setPrice(Number(e.target.value))} onBlur={() => setPrice(clampPrice(price))}
                    className="min-h-11 w-28 rounded-xl bg-card px-3 text-base font-bold ring-1 ring-black/10 focus:ring-2 focus:ring-brand-600" />
                  <span className="text-sm text-ink-600">{L('ر.س', 'SAR')}</span>
                  <button onClick={() => list(t.no)} className="ms-auto min-h-11 rounded-xl bg-gold-500 px-3 text-sm font-bold text-brand-900">{L('اعرضها', 'List it')}</button>
                </div>
                <p className="mt-1 text-xs text-ink-600">{L(`بين ${num(RESALE.min_price, lang)} و${num(RESALE.max_price, lang)} ر.س. تبقى معروضة حتى تُباع أو تلغي العرض.`, `Between SAR ${RESALE.min_price} and ${RESALE.max_price}. Listed until sold or you cancel.`)}</p>
              </div>
            </div>
          )}
        </li>
      ))}
    </ul>
    {w.listed.length > 0 && (
      <div className="mt-3 rounded-2xl bg-gold-100 p-3 ring-1 ring-gold-500/40">
        <p className="text-sm font-bold">{L('معروضة في سوق إعادة البيع', 'Listed in the resale market')}</p>
        <ul className="mt-1 space-y-1">{w.listed.map((l) => (
          <li key={l.no} className="flex items-center gap-2 text-sm"><span className="flex-1"><span className="font-mono" dir="ltr">{l.no}</span> · {money(l.price)}</span>
            <button onClick={() => { unlistTicket(l.no); refresh(); }} className="min-h-9 rounded-lg px-2.5 text-xs font-bold text-ink-900 ring-1 ring-black/15">{L('إلغاء العرض', 'Cancel listing')}</button></li>))}</ul>
      </div>
    )}
    {w.sold.length > 0 && <p className="mt-2 text-xs text-ink-600">↩️ {L(`بعت ${num(w.sold.length, lang)} للجامعة بمبلغ ${num(RESALE.quick_price, lang)} ر.س لكل تذكرة، وستُعرض في المتجر.`, `You sold ${w.sold.length} to the university for SAR ${RESALE.quick_price} each; they go back on sale in the store.`)}</p>}

    {canBuy(now) && left > 0
      ? <button onClick={() => window.dispatchEvent(new CustomEvent('gc-open-store', { detail: 'ticket' }))} className="mt-4 min-h-12 w-full rounded-2xl bg-brand-700 text-base font-extrabold text-white">🛒 {L(`تحتاج إلى المزيد؟ اشترِ من المتجر (بحد أقصى ${num(MAX_BUY, lang)})`, `Need more? Buy in the store (max ${MAX_BUY})`)}</button>
      : <p className="mt-4 rounded-2xl bg-card p-3 text-sm ring-1 ring-black/5">{left === 0 ? L('اشتريت الحد الأقصى من التذاكر.', 'You bought the maximum.') : L(`انتهى وقت شراء التذاكر (${buyUntilText(lang)}).`, `Ticket sales ended (${buyUntilText(lang)}).`)}</p>}

    <button onClick={() => window.dispatchEvent(new Event('gc-open-seats'))} className={`mt-3 min-h-12 w-full rounded-2xl text-base font-extrabold ${open ? 'bg-gold-500 text-brand-900' : 'bg-card text-ink-600 ring-1 ring-black/10'}`}>
      🏟️ {open ? L(`احجز ${num(w.active.length, lang)} مقاعد متجاورة`, `Book ${w.active.length} seats together`) : L(`يبدأ حجز المقاعد ${seatsOpenText(lang)}`, `Seat booking opens ${seatsOpenText(lang)}`)}
    </button>
  </>);
}

/** Parking lots and bus lines from the approved map. */
export const LOTS: { id: string; who: string; whoEn: string; line: string; lineEn: string; stop: number; color: string }[] = [
  ...['10', '42', '48', '58', '59', '72', '73', '81'].map((id) => ({ id, who: 'العوائل', whoEn: 'Families', line: 'الخط الأزرق', lineEn: 'Blue line', stop: 1, color: '#2f6fd6' })),
  ...['14', '18', '19', '20', '23', '25', '63', '64', '71', '77'].map((id) => ({ id, who: 'الطلاب', whoEn: 'Male students', line: 'الخط الأخضر', lineEn: 'Green line', stop: 1, color: '#2e9d4f' })),
  { id: 'المدارس', who: 'الطالبات', whoEn: 'Female students', line: 'الخط الوردي', lineEn: 'Pink line', stop: 2, color: '#d23f86' },
  { id: 'القنصلية', who: 'العوائل', whoEn: 'Families', line: 'الخط البنفسجي', lineEn: 'Purple line', stop: 2, color: '#7b4fd0' },
  { id: '303', who: 'الطلاب (محطة ٣٠٣)', whoEn: 'Students (station 303)', line: 'الخط البني', lineEn: 'Brown line', stop: 2, color: '#8a5a2b' },
];

/** Save the lot you parked in (from the approved map), so you and the bus driver know where to go back to. */
function Parking({ L, lang }: { L: LFn; lang: Lang }) {
  const [saved, setSaved] = useState<{ id: string; note: string; at: string } | null>(null);
  const [pick, setPick] = useState('');
  const [note, setNote] = useState('');
  useEffect(() => { setSaved(read('gc-parked', null)); }, []);
  const lot = LOTS.find((l) => l.id === (saved?.id ?? pick));
  const save = () => { const v = { id: pick, note: note.trim(), at: new Date().toISOString() }; setSaved(v); write('gc-parked', v); sfx.done(); };
  if (saved && lot) return (
    <div className="text-center">
      <p className="text-sm text-ink-600">{L('سيارتك في', 'Your car is in')}</p>
      <p className="mt-1 text-5xl font-extrabold" style={{ color: lot.color }}>{/\d/.test(lot.id) ? L(`موقف ${lot.id}`, `Lot ${lot.id}`) : L(`مواقف ${lot.id}`, `${lot.id} lots`)}</p>
      {saved.note && <p className="mt-2 text-base font-semibold">📝 {saved.note}</p>}
      <div className="mt-5 rounded-3xl bg-card p-4 text-start text-sm leading-relaxed shadow-sm ring-1 ring-black/5">
        <p><b>{L('ترجع بـ', 'Go back by')}:</b> <span className="font-bold" style={{ color: lot.color }}>{L(lot.line, lot.lineEn)}</span> {L(`من نقطة الملعب ${num(lot.stop, lang)}`, `from stadium stop ${lot.stop}`)}</p>
        <p className="mt-1"><b>{L('أخبر السائق', 'Tell the driver')}:</b> {L(`«نازل عند موقف ${lot.id}»`, `“Lot ${lot.id}, please”`)}</p>
      </div>
      <a href="official/parking-buses.jpg" target="_blank" rel="noopener noreferrer" className="mt-4 block overflow-hidden rounded-2xl ring-1 ring-black/10"><img src="official/parking-buses.jpg" alt={L('خريطة المواقف والحافلات المعتمدة', 'Approved parking and bus map')} className="w-full" loading="lazy" /></a>
      <button onClick={() => { setSaved(null); write('gc-parked', null); }} className="mt-4 min-h-11 w-full rounded-2xl text-sm font-bold text-brand-700 ring-1 ring-black/10">{L('غيّر الموقف', 'Change lot')}</button>
    </div>
  );
  return (<>
    <p className="text-sm text-ink-600">{L('عند وصولك اختر رقم الموقف (المكتوب على اللوحة عند المدخل)، وبعد الحفل يظهر لك هنا مكان سيارتك والحافلة التي تعيدك إليها.', 'When you park, pick the lot number (on the sign at its entrance). After the ceremony this shows where your car is and which bus takes you back.')}</p>
    <div className="mt-4 grid grid-cols-4 gap-2">
      {LOTS.map((l) => (
        <button key={l.id} onClick={() => setPick(l.id)} aria-pressed={pick === l.id} className={`min-h-12 rounded-xl text-sm font-extrabold ring-1 ${pick === l.id ? 'text-white ring-transparent' : 'bg-card ring-black/10'}`} style={pick === l.id ? { background: l.color } : { color: l.color }}>{l.id}</button>
      ))}
    </div>
    {lot && <p className="mt-3 text-sm">{L(`${lot.who} · ${lot.line} · نقطة الملعب ${num(lot.stop, lang)}`, `${lot.whoEn} · ${lot.lineEn} · stadium stop ${lot.stop}`)}</p>}
    <label className="mt-3 block"><span className="text-sm font-bold">{L('ملاحظة تساعدك (اختياري)', 'A note to help you (optional)')}</span>
      <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 60))} placeholder={L('مثال: الصف الثالث بجانب العمود', 'e.g. third row by the pillar')} className={input} /></label>
    <button disabled={!pick} onClick={save} className={primary}>{L('احفظ موقفي', 'Save my lot')}</button>
  </>);
}
