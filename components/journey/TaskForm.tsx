'use client';
import ShareSheet, { type ShareMsg } from '../ui/ShareSheet';
import Ticket, { ticketNo } from '../ui/Ticket';
import { ticketWallet } from '../services/Services';
import { readBooking, type Booking } from '../tickets/SeatPicker';
/**
 * Small in-app forms for tasks that have no real university page yet (sample, saved on the phone only):
 * - record: your graduate record (we already found you on the list)
 * - size: gown size survey
 * - guests: your guests' names
 * - invite: send each guest their own link
 * - photo: book a graduation photo slot
 * Finishing a form ticks its task.
 */
import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { en, nameIn } from '@/lib/en';
import { num, type Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';

const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* blocked */ } };

export default function TaskForm({ kind, grad, lang, onDone }: { kind: 'record' | 'size' | 'guests' | 'invite' | 'photo'; grad: Grad; lang: Lang; onDone: () => void }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const box = 'mt-4 rounded-xl bg-sand-50 p-4 ring-1 ring-black/5';
  const sample = <p className="mt-3 text-xs text-ink-600">{L('نموذج تجريبي يُحفظ على جهازك، ويرتبط في النسخة الرسمية بنظام الجامعة.', 'Sample form saved on your phone. The official version links to the university system.')}</p>;
  const btn = 'mt-3 min-h-11 w-full rounded-xl bg-brand-700 text-sm font-extrabold text-white disabled:bg-ink-400/25 disabled:text-ink-600';

  if (kind === 'record') {
    const rows: [string, string][] = [
      [L('الاسم', 'Name'), nameIn(grad.name, lang)], [L('الرقم الجامعي', 'Student ID'), grad.student_id],
      [L('الكلية', 'College'), en(grad.college, lang)], [L('التخصص', 'Major'), ar ? grad.major : grad.major_en ?? grad.major],
    ];
    return (
      <div className={box}>
        <p className="text-sm font-extrabold text-emerald-800">✓ {L('اسمك موجود في قائمة خريجي الدفعة ٥٧', 'You are on the batch 57 graduates list')}</p>
        <ul className="mt-3 space-y-2 text-sm">{rows.map(([k, v]) => <li key={k} className="flex gap-2"><span className="text-ink-600">{k}</span><b className="ms-auto text-end">{v}</b></li>)}</ul>
        <p className="mt-3 text-xs text-ink-600">{L('إن وجدت خطأ في بياناتك، فتواصل مع عمادة القبول والتسجيل.', 'If anything is wrong, contact the Deanship of Registration.')}</p>
        <button onClick={onDone} className={btn}>{L('بياناتي صحيحة ✓', 'My details are correct ✓')}</button>
      </div>
    );
  }

  if (kind === 'photo') return <PhotoForm L={L} box={box} btn={btn} sample={sample} onDone={onDone} lang={lang} female={grad.female} />;
  if (kind === 'size') return <SizeForm L={L} box={box} btn={btn} sample={sample} onDone={onDone} lang={lang} />;
  if (kind === 'guests') return <GuestsForm L={L} box={box} btn={btn} sample={sample} onDone={onDone} count={grad.guest_tickets || 2} lang={lang} />;
  return <InviteForm L={L} box={box} btn={btn} onDone={onDone} grad={grad} lang={lang} />;
}

type Common = { L: (a: string, e: string) => string; box: string; btn: string; onDone: () => void; lang: Lang };

function SizeForm({ L, box, btn, sample, onDone, lang }: Common & { sample: React.ReactNode }) {
  const [v, setV] = useState(() => read('gc-form-size', { height: '', size: '' }));
  const heights = ['150-160', '160-170', '170-180', '180-190', '190+'];
  const sizes = ['S', 'M', 'L', 'XL', 'XXL'];
  const chip = (on: boolean) => `min-h-10 rounded-xl px-3 text-sm font-bold ring-1 ${on ? 'bg-brand-700 text-white ring-brand-700' : 'bg-card ring-black/10'}`;
  return (
    <div className={box}>
      <p className="text-sm font-bold">{L('طولك (سم)', 'Your height (cm)')}</p>
      <div className="mt-2 flex flex-wrap gap-2">{heights.map((h) => <button key={h} aria-pressed={v.height === h} onClick={() => setV({ ...v, height: h })} className={chip(v.height === h)}>{lang === 'ar' ? num(h, lang) : h}</button>)}</div>
      <p className="mt-4 text-sm font-bold">{L('مقاسك', 'Your size')}</p>
      <div className="mt-2 flex flex-wrap gap-2">{sizes.map((s) => <button key={s} aria-pressed={v.size === s} onClick={() => setV({ ...v, size: s })} className={chip(v.size === s)}>{s}</button>)}</div>
      <button disabled={!v.height || !v.size} onClick={() => { write('gc-form-size', v); onDone(); }} className={btn}>{L('أرسل المقاس', 'Send my size')}</button>
      {sample}
    </div>
  );
}

function GuestsForm({ L, box, btn, sample, onDone, count, lang }: Common & { sample: React.ReactNode; count: number }) {
  const [names, setNames] = useState<string[]>(() => { const s = read<string[]>('gc-guests', []); return Array.from({ length: count }, (_, k) => s[k] ?? ''); });
  return (
    <div className={box}>
      <p className="text-sm font-bold">{L(`لديك ${num(count, lang)} دعوات. اكتب اسم كل ضيف:`, `You have ${count} invitations. Write each guest’s name:`)}</p>
      <div className="mt-3 space-y-2">
        {names.map((n, k) => (
          <input key={k} value={n} onChange={(e) => setNames(names.map((x, j) => (j === k ? e.target.value.slice(0, 40) : x)))} placeholder={L(`الضيف ${num(k + 1, lang)} (مثال: أمي)`, `Guest ${k + 1} (e.g. Mum)`)}
            aria-label={L(`اسم الضيف ${num(k + 1, lang)}`, `Guest ${k + 1} name`)} className="min-h-11 w-full rounded-xl bg-card px-3 text-sm ring-1 ring-black/10 focus:ring-2 focus:ring-brand-600" />
        ))}
      </div>
      <button disabled={!names.some((x) => x.trim())} onClick={() => { write('gc-guests', names.map((x) => x.trim())); onDone(); }} className={btn}>{L('احفظ الأسماء', 'Save names')}</button>
      {sample}
    </div>
  );
}

function InviteForm({ L, box, btn, onDone, grad, lang }: Common & { grad: Grad }) {
  // One invitation per guest ticket the graduate holds: 2 free, +1 once the rehearsal attendance is recorded, + the ones
  // bought in the store, minus any sold back (ticketWallet, organizers' rules). Each guest gets their own barcode ticket.
  const [tickets, setTickets] = useState(() => ticketWallet(grad));
  useEffect(() => { const r = () => setTickets(ticketWallet(grad)); r(); window.addEventListener('gc-tickets', r); return () => window.removeEventListener('gc-tickets', r); }, [grad]);
  const mine = tickets.active;
  const FREE = mine.length;
  const noOf = (k: number) => mine[k]?.no ?? ticketNo(grad.graduate_id, k);
  const [guests, setGuests] = useState<{ name: string; phone: string }[]>(() => Array.from({ length: 2 }, () => ({ name: '', phone: '' })));
  const [sent, setSent] = useState<string[]>([]);
  const [booking, setBooking] = useState<Booking | null>(null);
  useEffect(() => { const r = () => setBooking(readBooking()); r(); window.addEventListener('gc-seats', r); return () => window.removeEventListener('gc-seats', r); }, []);
  const seatOf = (k: number) => (booking ? { block: booking.section, row: booking.row, seat: booking.seats[k] ?? booking.seats[0], gate: booking.gate, wave: booking.exit_wave } : undefined);
  useEffect(() => {
    const saved = read<{ name: string; phone: string }[]>('gc-guests2', []);
    const old = read<string[]>('gc-guests', []);
    setGuests(Array.from({ length: FREE }, (_, k) => saved[k] ?? { name: old[k] ?? '', phone: '' }));
    setSent(read<string[]>('gc-invited2', []));
  }, [FREE]);
  const edit = (k: number, f: 'name' | 'phone', v: string) => { const g = guests.map((x, j) => (j === k ? { ...x, [f]: f === 'phone' ? v.replace(/[^\d+ ]/g, '').slice(0, 15) : v.slice(0, 40) } : x)); setGuests(g); write('gc-guests2', g); };
  const [msg, setMsg] = useState<{ no: string; m: ShareMsg } | null>(null);
  const send = (k: number) => {
    const g = guests[k]; const no = noOf(k);
    const url = new URL(window.location.href.split('#')[0].split('?')[0]); url.searchParams.set('g', grad.graduate_id); url.searchParams.set('t', `${k + 1}`); url.searchParams.set('n', g.name.trim());
    const st = seatOf(k); if (st) url.searchParams.set('s', `${st.block}.${st.row}.${st.seat}.${st.gate}.${st.wave ?? ''}`);
    const text = L(`${g.name.trim()}، أدعوك لحفل تخرجي 🎓 الخميس ١٥ أبريل ٨:٠٠ م في استاد الجامعة. ${seatOf(k) ? `كرسيك: مربع ${seatOf(k)!.block}، صف ${seatOf(k)!.row}، كرسي ${seatOf(k)!.seat}، وتدخل من البوابة ${seatOf(k)!.gate}. بعد الحفل نتلاقى عند الحرف «${booking!.meeting}». ` : ''}دعوتك لشخص واحد، ورقم تذكرتك \u2066${no}\u2069. افتح الرابط لتظهر لك التذكرة مع رمز الدخول، ويبدأ الدخول الساعة ٤:٠٠ م:`,
      `${g.name.trim()}, you are invited to my graduation 🎓 Thu 15 April, 8:00 PM at the university stadium. Your invitation is for one person, ticket ${no}. Open the link for your barcode ticket; doors open at 4:00 PM:`);
    setMsg({ no, m: { title: L(`دعوة ${g.name.trim()}`, `Invite ${g.name.trim()}`), text, url: url.toString() } });
  };
  const markSent = (no: string) => { const next = [...new Set([...read<string[]>('gc-invited2', []), no])]; setSent(next); write('gc-invited2', next); };
  const named = guests.filter((g) => g.name.trim());
  const all = named.length > 0 && guests.every((g, k) => !g.name.trim() || sent.includes(noOf(k)));
  return (
    <div className={box}>
      <p className="text-sm font-bold">{L(`لك ${num(FREE, lang)} ${FREE === 2 ? 'دعوتان' : FREE <= 10 ? 'دعوات' : 'دعوة'} 🎁`, `You have ${FREE} invitations 🎁`)}</p>
      <p className="mt-0.5 text-sm text-ink-600">{[
        L('٢ مجانيتان', '2 free'),
        tickets.rehearsal ? L('١ لحضور البروفة', '1 for the rehearsal') : '',
        tickets.bought ? L(`${num(tickets.bought, lang)} مشتراة من المتجر`, `${tickets.bought} bought`) : '',
        tickets.sold.length ? L(`ناقص ${num(tickets.sold.length, lang)} أُعيدت للجامعة`, `minus ${tickets.sold.length} sold back`) : '',
      ].filter(Boolean).join(L('، و', ', '))}</p>
      <div className={`mt-2 rounded-2xl p-3 ring-1 ${booking ? 'bg-brand-50 ring-brand-100' : 'bg-gold-100 ring-gold-500/40'}`}>
        <p className="text-sm font-bold">{L('١. احجز لهم مقاعد متجاورة', '1. Book their seats together')}</p>
        <p className="mt-0.5 text-xs text-ink-600">{booking
          ? L(`محجوز: مربع ${booking.section} · صف ${num(Number(booking.row), lang)} · مقاعد ${booking.seats.map((x) => num(x, lang)).join('، ')} · بوابة ${num(Number(booking.gate), lang)} · بعد الحفل الدفعة ${num(booking.exit_wave, lang)} وحرف اللقاء «${booking.meeting}»`, `Booked: block ${booking.section} · row ${booking.row} · seats ${booking.seats.join(', ')} · gate ${booking.gate}`)
          : L('على غرار حجز مقاعد المباريات: تختار المربع والصف، فلا يبحث ضيوفك عن مقاعد يوم الحفل.', 'Like booking a match: pick the block and row, so they don’t hunt for seats on the day.')}</p>
        <button onClick={() => window.dispatchEvent(new Event('gc-open-seats'))} className="mt-2 min-h-10 w-full rounded-xl bg-brand-700 text-sm font-bold text-white">{booking ? L('تغيير المقاعد', 'Change seats') : L('🏟️ اختر المقاعد', '🏟️ Pick the seats')}</button>
      </div>
      <p className="mt-3 text-sm font-bold">{L('٢. اكتب اسم كل ضيف ورقمه، ثم أرسل إليه تذكرته:', '2. Type each guest’s name and number, and send their ticket:')}</p>
      <ul className="mt-3 space-y-3">
        {guests.map((g, k) => {
          const no = noOf(k); const done = sent.includes(no);
          return (
            <li key={k} className="rounded-2xl bg-card p-3 ring-1 ring-black/5">
              <p className="text-xs font-bold text-ink-600">{L(`الدعوة ${num(k + 1, lang)}`, `Invitation ${k + 1}`)} · {mine[k]?.kind === 'bought' ? L('مشتراة', 'bought') : mine[k]?.kind === 'rehearsal' ? L('البروفة', 'rehearsal') : L('مجانية', 'free')}</p>
              {done ? <div className="mt-2"><Ticket name={g.name} no={no} lang={lang} seat={seatOf(k)} /><p className="mt-2 text-xs font-bold text-emerald-800">✓ {L('انرسلت', 'Sent')}</p></div> : (<>
                <input value={g.name} onChange={(e) => edit(k, 'name', e.target.value)} placeholder={L('الاسم (مثال: أمي)', 'Name (e.g. Mum)')} aria-label={L(`اسم الضيف ${num(k + 1, lang)}`, `Guest ${k + 1} name`)}
                  className="mt-2 min-h-11 w-full rounded-xl bg-sand-50 px-3 text-sm ring-1 ring-black/10 focus:ring-2 focus:ring-brand-600" />
                <input value={g.phone} onChange={(e) => edit(k, 'phone', e.target.value)} inputMode="tel" dir="ltr" placeholder="05xxxxxxxx" aria-label={L(`جوال الضيف ${num(k + 1, lang)} (اختياري)`, `Guest ${k + 1} mobile (optional)`)}
                  className="mt-2 min-h-11 w-full rounded-xl bg-sand-50 px-3 text-sm ring-1 ring-black/10 focus:ring-2 focus:ring-brand-600" />
                <button disabled={!g.name.trim()} onClick={() => send(k)} className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-brand-700 text-sm font-bold text-white disabled:opacity-40"><Send className="size-4 rtl:-scale-x-100" />{L('أرسل التذكرة', 'Send the ticket')}</button>
              </>)}
            </li>
          );
        })}
      </ul>
      <button onClick={() => window.dispatchEvent(new CustomEvent('gc-open-service', { detail: 'exchange' }))} className="mt-3 w-full rounded-xl py-2 text-sm font-bold text-brand-700 underline underline-offset-4">
        {L('تحتاج إلى أكثر من ضيفين؟ تذكرة إضافية لحضور البروفة، ويمكن شراء تذكرتين من المتجر 🎟️', 'Need more? “My tickets”: +1 for the rehearsal, +3 to buy 🎟️')}
      </button>
      <ShareSheet msg={msg?.m ?? null} lang={lang} onClose={() => setMsg(null)} onSent={() => msg && markSent(msg.no)} />
      <button disabled={!all} onClick={onDone} className={btn}>{all ? L('أرسلت الدعوات ✓', 'Invitations sent ✓') : L('أرسل الدعوات أول', 'Send the invitations first')}</button>
    </div>
  );
}

/** Graduation photo slot (sample days and times until the organizers publish the real schedule). */
function PhotoForm({ L, box, btn, sample, onDone, lang, female }: Common & { sample: React.ReactNode; female: boolean }) {
  const days = ['2027-04-05', '2027-04-06', '2027-04-07', '2027-04-08'];
  const times = ['٩:٠٠ ص', '١٠:٣٠ ص', '١٢:٠٠ م', '١:٣٠ م'];
  const timesEn = ['9:00 AM', '10:30 AM', '12:00 PM', '1:30 PM'];
  const [v, setV] = useState(() => read('gc-form-photo', { day: '', t: -1 }));
  const fmt = (d: string) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(d + 'T12:00:00+03:00'));
  const chip = (on: boolean) => `min-h-11 rounded-xl px-3 text-sm font-bold ring-1 ${on ? 'bg-brand-700 text-white ring-brand-700' : 'bg-card ring-black/10'}`;
  const ok = !!v.day && v.t >= 0;
  return (
    <div className={box}>
      <p className="text-sm text-ink-600">{female ? L('استوديو الخريجات: مبنى ٦٠', 'Women’s studio: Building 60') : L('استوديو الخريجين: مبنى ٥٤', 'Men’s studio: Building 54')} · {L('بالرداء والقبعة', 'in gown and cap')}</p>
      <p className="mt-3 text-sm font-bold">{L('اختر اليوم', 'Pick a day')}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">{days.map((d) => <button key={d} aria-pressed={v.day === d} onClick={() => setV({ ...v, day: d })} className={chip(v.day === d)}>{fmt(d)}</button>)}</div>
      <p className="mt-4 text-sm font-bold">{L('اختر الوقت', 'Pick a time')}</p>
      <div className="mt-2 grid grid-cols-2 gap-2">{times.map((t, k) => <button key={t} aria-pressed={v.t === k} onClick={() => setV({ ...v, t: k })} className={chip(v.t === k)}>{lang === 'ar' ? t : timesEn[k]}</button>)}</div>
      <button disabled={!ok} onClick={() => { write('gc-form-photo', v); onDone(); }} className={btn}>
        {ok ? L(`احجز ${fmt(v.day)} · ${times[v.t]}`, `Book ${fmt(v.day)} · ${timesEn[v.t]}`) : L('اختر اليوم والوقت', 'Pick a day and time')}
      </button>
      {sample}
    </div>
  );
}
