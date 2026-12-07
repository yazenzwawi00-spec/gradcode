'use client';
/**
 * Ceremony-day services, one tap each from the home page:
 * live stream, special request, official ticket exchange (face value, no black market), and "where did I park?".
 * Everything here is a DEMO kept on this device; nothing is sent or paid.
 */
import { motion } from 'motion/react';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { num, type Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';
import { sfx } from '@/lib/sound';
import { ticketNo } from '../ui/Ticket';

export type ServiceId = 'stream' | 'request' | 'exchange' | 'parking';
const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* blocked */ } };

function Shell({ title, lang, onClose, children }: { title: string; lang: Lang; onClose: () => void; children: React.ReactNode }) {
  return (
    <motion.div role="dialog" aria-modal="true" aria-label={title} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[76] flex flex-col bg-sand-50">
      <header className="flex items-center gap-2 border-b border-black/5 px-4 py-3">
        <p className="flex-1 text-lg font-extrabold">{title}</p>
        <span className="rounded-full bg-gold-100 px-2.5 py-1 text-[11px] font-bold text-ink-900">{lang === 'ar' ? 'تجريبي' : 'Demo'}</span>
        <button onClick={onClose} aria-label={lang === 'ar' ? 'إغلاق' : 'Close'} className="grid size-10 place-items-center rounded-full bg-card ring-1 ring-black/5"><X className="size-5" /></button>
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
  if (id === 'exchange') return <Shell title={L('تذاكري', 'My tickets')} lang={lang} onClose={onClose}><Exchange L={L} lang={lang} grad={grad} /></Shell>;
  return <Shell title={L('وين وقفت سيارتي؟', 'Where did I park?')} lang={lang} onClose={onClose}><Parking L={L} lang={lang} /></Shell>;
}
type LFn = (a: string, e: string) => string;

function Stream({ L, lang, now, ceremony }: { L: LFn; lang: Lang; now: Date; ceremony: string }) {
  const live = now.getTime() >= Date.parse(ceremony) && now.getTime() < Date.parse(ceremony) + 3 * 3_600_000;
  const mins = Math.max(0, Math.ceil((Date.parse(ceremony) - now.getTime()) / 60_000));
  return (<>
    <div className="relative grid aspect-video place-items-center overflow-hidden rounded-3xl bg-brand-900 text-center text-white shadow-lg">
      <div aria-hidden className="absolute inset-0" style={{ background: 'radial-gradient(60% 50% at 50% 0%, #0a7a43 0%, transparent 70%)' }} />
      <div className="relative px-6">
        {live ? <p className="inline-flex items-center gap-2 rounded-full bg-[#c81e1e] px-3 py-1 text-sm font-bold"><span className="size-2 animate-pulse rounded-full bg-white" />{L('مباشر الحين', 'Live now')}</p>
          : <p className="text-sm text-white/75">{mins > 1440 ? L(`البث يبدأ بعد ${num(Math.ceil(mins / 1440), lang)} يوم`, `Starts in ${Math.ceil(mins / 1440)} days`) : L(`البث يبدأ بعد ${num(mins, lang)} دقيقة`, `Starts in ${mins} minutes`)}</p>}
        <p className="mt-2 text-xl font-extrabold">{L('حفل تخرج الدفعة ٥٧', 'Class of 57 ceremony')}</p>
        <p className="text-sm text-white/75">{L('الخميس ١٥ أبريل · ٨:٠٠ م', 'Thu 15 April · 8:00 PM')}</p>
      </div>
    </div>
    <p className="mt-3 text-sm leading-relaxed text-ink-600">{L('للي ما قدر يحضر، أو اللي قاعد بعيد عن المنصة. البث الرسمي ينعرض هنا وقت الحفل، وكاميرا المسيرة تبين لكم كليتكم وهي تمر.', 'For family who could not come or sit far from the stage. The official stream shows here during the ceremony, with a march camera so you see your college pass.')}</p>
  </>);
}

function Request({ L, lang, grad }: { L: LFn; lang: Lang; grad: Grad }) {
  const kinds = [L('مساعدة لكبير سن أو ذوي إعاقة', 'Help for an elderly or disabled guest'), L('كرسي متحرك أو عربة', 'Wheelchair or cart'), L('تغيير موعد استلام الزي', 'Change my gown pickup'), L('مفقودات', 'Lost and found'), L('شي ثاني', 'Something else')];
  const [kind, setKind] = useState(0);
  const [text, setText] = useState('');
  const [sent, setSent] = useState<{ no: string; kind: string }[]>([]);
  useEffect(() => { setSent(read('gc-requests', [])); }, []);
  const send = () => { const r = { no: `RQ-${String(Date.now()).slice(-6)}`, kind: kinds[kind] }; const all = [r, ...sent].slice(0, 10); setSent(all); write('gc-requests', all); setText(''); sfx.done(); };
  return (<>
    <p className="text-sm text-ink-600">{L('أي شي تحتاجه يوم الحفل أو قبله، اكتبه هنا ويوصل للجنة.', 'Anything you need on or before the day: write it here and it reaches the committee.')}</p>
    <p className="mt-4 text-sm font-bold">{L('نوع الطلب', 'Type')}</p>
    <div className="mt-2 flex flex-wrap gap-2">{kinds.map((k, i) => <button key={k} onClick={() => setKind(i)} aria-pressed={kind === i} className={`min-h-10 rounded-full px-3 text-sm font-semibold ring-1 ${kind === i ? 'bg-brand-700 text-white ring-brand-700' : 'bg-card ring-black/10'}`}>{k}</button>)}</div>
    <label className="mt-4 block"><span className="text-sm font-bold">{L('التفاصيل', 'Details')}</span>
      <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 300))} rows={4} className={`${input} py-2`} placeholder={L('مثال: جدتي تحتاج كرسي متحرك من موقف ٥٩ للبوابة ١', 'e.g. My grandmother needs a wheelchair from lot 59 to gate 1')} /></label>
    <button disabled={!text.trim()} onClick={send} className={primary}>{L('أرسل الطلب', 'Send request')}</button>
    {sent.length > 0 && <ul className="mt-5 space-y-2">{sent.map((r) => <li key={r.no} className="flex items-center gap-2 rounded-2xl bg-card p-3 text-sm ring-1 ring-black/5"><span aria-hidden>📨</span><span className="flex-1">{r.kind}</span><span className="font-mono text-xs" dir="ltr">{r.no}</span><span className="text-xs font-bold text-emerald-800">{L('وصل', 'Received')}</span></li>)}</ul>}
    <p className="mt-4 text-xs text-ink-400">{L(`الرد يوصلك في «الرسائل» على ${grad.student_id}.`, `Replies arrive in Messages for ${grad.student_id}.`)}</p>
  </>);
}

/** Ticket rules (organizers, 7 Dec): 2 free + 1 for attending the rehearsal + up to 3 bought = 6 at most.
 * Buying needs identity verification (Nafath / Absher, mocked here). Unwanted tickets are sold back to the university only,
 * which resells them to the waiting list. So there is no black market and no copied tickets at the gate. */
export const TICKET_PRICE = 50; // SAMPLE price
export const MAX_BUY = 3;
export function ticketWallet(grad: Grad) {
  const rehearsal = (() => { try { return JSON.parse(localStorage.getItem('gc-steps-rehearsal') ?? '[]').length >= 3; } catch { return false; } })();
  const bought = read<number>('gc-bought', 0);
  const sold = read<string[]>('gc-sold', []);
  const all = [
    { no: ticketNo(grad.graduate_id, 0), kind: 'free' as const }, { no: ticketNo(grad.graduate_id, 1), kind: 'free' as const },
    ...(rehearsal ? [{ no: `${grad.graduate_id}-R1`, kind: 'rehearsal' as const }] : []),
    ...Array.from({ length: bought }, (_, k) => ({ no: `${grad.graduate_id}-B${k + 1}`, kind: 'bought' as const })),
  ];
  return { rehearsal, bought, sold, active: all.filter((t) => !sold.includes(t.no)), all };
}

function Exchange({ L, lang, grad }: { L: LFn; lang: Lang; grad: Grad }) {
  const [, bump] = useState(0);
  const refresh = () => { bump((v) => v + 1); window.dispatchEvent(new Event('gc-tickets')); };
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [verified, setVerified] = useState(false);
  const [nid, setNid] = useState('');
  const [step, setStep] = useState<'idle' | 'code' | 'ok'>('idle');
  const [buyN, setBuyN] = useState(1);
  useEffect(() => { setVerified(read('gc-nafath', false)); }, []);
  if (!mounted) return null;
  const w = ticketWallet(grad);
  const canBuy = Math.max(0, MAX_BUY - w.bought);
  const money = (v: number) => L(`${num(v, lang)} ريال`, `${v} SAR`);
  const kindName = (k: string) => (k === 'free' ? L('مجانية من الجامعة', 'Free from the university') : k === 'rehearsal' ? L('مكافأة حضور البروفة', 'Rehearsal bonus') : L('مشتراة', 'Bought'));
  const verify = () => { setStep('code'); setTimeout(() => { setStep('ok'); setVerified(true); write('gc-nafath', true); sfx.done(); }, 2600); };
  const buy = () => { write('gc-bought', w.bought + buyN); sfx.done(); setBuyN(1); refresh(); };
  const sell = (no: string) => { write('gc-sold', [...w.sold, no]); sfx.tick(); refresh(); };
  return (<>
    <div className="rounded-3xl bg-brand-800 p-4 text-white shadow-md">
      <p className="text-xs text-white/75">{L('تذاكرك الحين', 'Your tickets now')}</p>
      <p className="text-4xl font-extrabold">{num(w.active.length, lang)} <span className="text-base font-semibold text-white/75">{L('من ٦ كحد أقصى', 'of 6 max')}</span></p>
      <ul className="mt-2 grid grid-cols-3 gap-2 text-center text-[11px]">
        <li className="rounded-xl bg-white/10 p-2">🎁 {L('٢ مجانية', '2 free')}</li>
        <li className={`rounded-xl p-2 ${w.rehearsal ? 'bg-gold-500 text-brand-900' : 'bg-white/10 opacity-70'}`}>🎟️ {L('+١ لو حضرت البروفة', '+1 for rehearsal')}</li>
        <li className="rounded-xl bg-white/10 p-2">🛒 {L(`+${num(MAX_BUY, lang)} للشراء`, `+${MAX_BUY} to buy`)}</li>
      </ul>
    </div>

    <h3 className="mt-5 font-extrabold">{L('تذاكري', 'My tickets')}</h3>
    <ul className="mt-2 space-y-2">
      {w.active.map((t) => (
        <li key={t.no} className="flex items-center gap-3 rounded-2xl bg-card p-3 ring-1 ring-black/5">
          <span className="text-2xl" aria-hidden>{t.kind === 'free' ? '🎁' : t.kind === 'rehearsal' ? '🎟️' : '🛒'}</span>
          <span className="min-w-0 flex-1"><span className="block font-mono text-sm" dir="ltr">{t.no}</span><span className="block text-xs text-ink-600">{kindName(t.kind)}</span></span>
          <button onClick={() => sell(t.no)} className="min-h-9 shrink-0 rounded-lg px-2.5 text-xs font-bold text-[#a3261b] ring-1 ring-[#a3261b]/30">{L('رجّعها للجامعة', 'Sell back')}</button>
        </li>
      ))}
    </ul>
    {!w.rehearsal && <p className="mt-2 text-xs text-ink-600">💡 {L('احضر البروفة وخلّص خطوتها، وتنضاف لك تذكرة ثالثة مجانًا.', 'Attend the rehearsal and finish its step to get a third ticket free.')}</p>}
    {w.sold.length > 0 && <p className="mt-2 text-xs text-ink-600">↩️ {L(`رجّعت ${num(w.sold.length, lang)} للجامعة. انلغى باركودها، والجامعة تبيعها للي في قائمة الانتظار.`, `You sold ${w.sold.length} back. Their barcodes are cancelled and the university resells them to the waiting list.`)}</p>}

    <h3 className="mt-6 font-extrabold">{L('اشترِ تذاكر زيادة', 'Buy extra tickets')}</h3>
    <p className="mt-1 text-sm text-ink-600">{L(`من الجامعة بس، بسعرها الرسمي ${money(TICKET_PRICE)} للتذكرة، وحد أقصى ${num(MAX_BUY, lang)}.`, `From the university only, at the official ${money(TICKET_PRICE)} each, up to ${MAX_BUY}.`)}</p>
    {!verified ? (
      <div className="mt-3 rounded-2xl bg-card p-4 ring-1 ring-black/5">
        <p className="text-sm font-bold">{L('١. تحقق من هويتك بنفاذ', '1. Verify your identity with Nafath')}</p>
        <p className="mt-1 text-xs text-ink-600">{L('الشراء مربوط بهويتك الوطنية، عشان ما أحد يشتري ويبيع في السوق السوداء.', 'Buying is tied to your national ID, so nobody can resell on the black market.')}</p>
        {step === 'idle' && (<>
          <input value={nid} onChange={(e) => setNid(e.target.value.replace(/\D/g, '').slice(0, 10))} inputMode="numeric" dir="ltr" placeholder={L('رقم الهوية (١٠ أرقام)', 'National ID (10 digits)')} aria-label={L('رقم الهوية', 'National ID')} className={input} />
          <button disabled={!/^[12]\d{9}$/.test(nid)} onClick={verify} className={primary}>{L('تحقق عن طريق نفاذ', 'Verify with Nafath')}</button>
          <p className="mt-2 text-[11px] text-ink-400">{L('تجريبي: أي رقم يبدأ بـ ١ أو ٢ ومن ١٠ أرقام. ما نرسل الرقم لأي مكان.', 'Demo: any 10-digit number starting with 1 or 2. Nothing is sent anywhere.')}</p>
        </>)}
        {step === 'code' && <div className="mt-3 text-center"><p className="text-sm">{L('افتح تطبيق نفاذ واختر الرقم', 'Open the Nafath app and choose')}</p><p className="mt-1 text-5xl font-extrabold text-brand-700">{num(47, lang)}</p><p className="mt-1 animate-pulse text-xs text-ink-600">{L('ننتظر تأكيدك…', 'Waiting for your confirmation…')}</p></div>}
      </div>
    ) : canBuy > 0 ? (
      <div className="mt-3 rounded-2xl bg-card p-4 ring-1 ring-black/5">
        <p className="text-sm font-bold text-emerald-800">✓ {L('هويتك متحققة بنفاذ', 'Identity verified with Nafath')}</p>
        <div className="mt-3 flex items-center justify-between">
          <span className="text-sm font-semibold">{L('كم تذكرة؟', 'How many?')}</span>
          <div className="flex items-center gap-2">
            {Array.from({ length: canBuy }, (_, k) => k + 1).map((n) => <button key={n} onClick={() => setBuyN(n)} aria-pressed={buyN === n} className={`size-11 rounded-xl text-lg font-extrabold ring-1 ${buyN === n ? 'bg-brand-700 text-white ring-brand-700' : 'bg-sand-50 ring-black/10'}`}>{num(n, lang)}</button>)}
          </div>
        </div>
        <button onClick={buy} className={primary}>{L(`اشترِ ${num(buyN, lang)} · ${money(buyN * TICKET_PRICE)} (دفع تجريبي)`, `Buy ${buyN} · ${money(buyN * TICKET_PRICE)} (demo payment)`)}</button>
      </div>
    ) : <p className="mt-3 rounded-2xl bg-card p-3 text-sm ring-1 ring-black/5">{L('وصلت الحد الأقصى للشراء.', 'You reached the purchase limit.')}</p>}

    <button onClick={() => window.dispatchEvent(new Event('gc-open-seats'))} className="mt-6 min-h-12 w-full rounded-2xl bg-gold-500 text-base font-extrabold text-brand-900">{L(`🏟️ احجز كراسي لـ${num(w.active.length, lang)} جنب بعض`, `🏟️ Book ${w.active.length} seats together`)}</button>
  </>);
}

/** Save the lot you parked in (from the approved map), so you and the bus driver know where to go back to. */
function Parking({ L, lang }: { L: LFn; lang: Lang }) {
  const LOTS: { id: string; who: string; whoEn: string; line: string; lineEn: string; stop: number; color: string }[] = [
    ...['10', '42', '48', '58', '59', '72', '73', '81'].map((id) => ({ id, who: 'العوائل', whoEn: 'Families', line: 'الخط الأزرق', lineEn: 'Blue line', stop: 1, color: '#2f6fd6' })),
    ...['14', '18', '19', '20', '23', '25', '63', '64', '71', '77'].map((id) => ({ id, who: 'الطلاب', whoEn: 'Male students', line: 'الخط الأخضر', lineEn: 'Green line', stop: 1, color: '#2e9d4f' })),
    { id: 'المدارس', who: 'الطالبات', whoEn: 'Female students', line: 'الخط الوردي', lineEn: 'Pink line', stop: 2, color: '#d23f86' },
    { id: 'القنصلية', who: 'العوائل', whoEn: 'Families', line: 'الخط البنفسجي', lineEn: 'Purple line', stop: 2, color: '#7b4fd0' },
    { id: '303', who: 'الطلاب (محطة ٣٠٣)', whoEn: 'Students (station 303)', line: 'الخط البني', lineEn: 'Brown line', stop: 2, color: '#8a5a2b' },
  ];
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
        <p className="mt-1"><b>{L('قل للسواق', 'Tell the driver')}:</b> {L(`«نازل عند موقف ${lot.id}»`, `“Lot ${lot.id}, please”`)}</p>
      </div>
      <a href="official/parking-buses.jpg" target="_blank" rel="noopener noreferrer" className="mt-4 block overflow-hidden rounded-2xl ring-1 ring-black/10"><img src="official/parking-buses.jpg" alt={L('خريطة المواقف والحافلات المعتمدة', 'Approved parking and bus map')} className="w-full" loading="lazy" /></a>
      <button onClick={() => { setSaved(null); write('gc-parked', null); }} className="mt-4 min-h-11 w-full rounded-2xl text-sm font-bold text-brand-700 ring-1 ring-black/10">{L('غيّر الموقف', 'Change lot')}</button>
    </div>
  );
  return (<>
    <p className="text-sm text-ink-600">{L('أول ما توقف، اختر رقم الموقف (مكتوب على اللوحة عند المدخل). بعد الحفل يطلع لك هنا وين سيارتك وأي حافلة ترجعك لها.', 'When you park, pick the lot number (on the sign at its entrance). After the ceremony this shows where your car is and which bus takes you back.')}</p>
    <div className="mt-4 grid grid-cols-4 gap-2">
      {LOTS.map((l) => (
        <button key={l.id} onClick={() => setPick(l.id)} aria-pressed={pick === l.id} className={`min-h-12 rounded-xl text-sm font-extrabold ring-1 ${pick === l.id ? 'text-white ring-transparent' : 'bg-card ring-black/10'}`} style={pick === l.id ? { background: l.color } : { color: l.color }}>{l.id}</button>
      ))}
    </div>
    {lot && <p className="mt-3 text-sm">{L(`${lot.who} · ${lot.line} · نقطة الملعب ${num(lot.stop, lang)}`, `${lot.whoEn} · ${lot.lineEn} · stadium stop ${lot.stop}`)}</p>}
    <label className="mt-3 block"><span className="text-sm font-bold">{L('ملاحظة تساعدك (اختياري)', 'A note to help you (optional)')}</span>
      <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 60))} placeholder={L('مثال: الصف الثالث جنب العمود', 'e.g. third row by the pillar')} className={input} /></label>
    <button disabled={!pick} onClick={save} className={primary}>{L('احفظ موقفي', 'Save my lot')}</button>
  </>);
}
