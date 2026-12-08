'use client';
/**
 * "My ticket": everything a graduate shows or needs at the gate on one screen.
 * Entry barcode, gate, seat, gathering time, family tickets and seats, the saved parking lot and its bus line.
 * Kept on this device (works without internet once opened). Demo data only.
 */
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { en, nameIn } from '@/lib/en';
import { num, type Lang } from '@/lib/i18n';
import { seatZoneName, type Grad } from '@/lib/personalize';
import { TICKETS, canBuy, seatsOpen, seatsOpenText } from '@/lib/tickets';
import { Barcode } from '../ui/Ticket';
import { LOTS, ticketWallet } from '../services/Services';
import { readBooking, type Booking } from '../tickets/SeatPicker';

export default function MyTicket({ grad, lang, now, onTickets, onSeats, onParking, onStore }: {
  grad: Grad; lang: Lang; now: Date; onTickets: () => void; onSeats: () => void; onParking: () => void; onStore: () => void;
}) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [, bump] = useState(0);
  const [mounted, setMounted] = useState(false);
  const [front, setFront] = useState(-1); // -1 = all cards collapsed
  useEffect(() => {
    setMounted(true);
    const f = () => bump((v) => v + 1);
    ['gc-seats', 'gc-tickets', 'storage'].forEach((e) => window.addEventListener(e, f));
    return () => ['gc-seats', 'gc-tickets', 'storage'].forEach((e) => window.removeEventListener(e, f));
  }, []);
  if (!mounted) return null;

  const wallet = ticketWallet(grad);
  const booking: Booking | null = readBooking();
  const parked = (() => { try { return JSON.parse(localStorage.getItem('gc-parked') ?? 'null') as { id: string } | null; } catch { return null; } })();
  const lot = parked ? LOTS.find((l) => l.id === parked.id) : undefined;
  const Chev = ar ? ChevronLeft : ChevronRight;

  const rows: [string, string, string][] = [
    ['🚪', L('بوابة الدخول', 'Your gate'), en(grad.stadium_gate, lang)],
    ['💺', L('مكان الجلوس', 'Seating'), seatZoneName(grad, lang)],
    ['🕔', L('التجمّع قبل ٥:٠٠ م', 'Gather before 5:00 PM'), en(grad.gathering_point, lang)],
  ];

  // Wallet: the passes are stacked like cards in a phone wallet; tap one to bring it to the front, tap it again to collapse all.
  const guests = (() => { try { return JSON.parse(localStorage.getItem('gc-guests2') ?? '[]') as { name: string }[]; } catch { return []; } })();
  const passes = [
    { key: 'grad', tone: 'bg-brand-800 text-white', title: L('تذكرة دخول خريج', 'Graduate entry'), name: nameIn(grad.name, lang), code: grad.graduate_id,
      rows: rows },
    ...wallet.active.map((t, k) => ({
      key: t.no, tone: t.kind === 'bought' ? 'bg-[#7a5a14] text-white' : 'bg-[#0e4f6b] text-white',
      title: t.kind === 'bought' ? L('تذكرة ضيف مشتراة', 'Bought guest ticket') : t.kind === 'rehearsal' ? L('تذكرة ضيف (البروفة)', 'Guest ticket (rehearsal)') : L('تذكرة ضيف مجانية', 'Free guest ticket'),
      name: guests[k]?.name?.trim() || L(`ضيف ${num(k + 1, lang)}`, `Guest ${k + 1}`), code: t.no,
      rows: [
        ['🚪', L('بوابة الدخول', 'Gate'), booking ? L(`بوابة الاستاد ${num(Number(booking.gate), lang)}`, `Stadium gate ${booking.gate}`) : L('بوابة الاستاد ١ (العائلات)', 'Stadium gate 1 (families)')],
        ['💺', L('المقعد', 'Seat'), booking && booking.seats[k] !== undefined ? L(`مربع ${booking.section} · صف ${num(Number(booking.row), lang)} · مقعد ${num(booking.seats[k], lang)}`, `Block ${booking.section} · row ${booking.row} · seat ${booking.seats[k]}`) : seatsOpen(now) ? L('لم يُحجز بعد', 'Not booked yet') : L(`يُحجز من ${seatsOpenText(lang)}`, `Booking opens ${seatsOpenText(lang)}`)],
        ['🚶', L('منطقة الانصراف', 'Exit zone'), booking?.zone ? L(`المنطقة ${booking.zone}`, `Zone ${booking.zone}`) : L('تُحدد مع حجز المقعد', 'Set when the seat is booked')],
      ] as [string, string, string][],
    })),
  ];
  return (
    <section aria-labelledby="tk-h">
      <h2 id="tk-h" className="text-xl font-extrabold">{L('تذاكري', 'My tickets')} <span className="text-base font-bold text-ink-600">({num(passes.length, lang)})</span></h2>

      <ol className="mt-3" aria-label={L('محفظة التذاكر', 'Ticket wallet')}>
        {passes.map((p, k) => {
          const open = k === front;
          return (
            <motion.li key={p.key} layout transition={{ type: 'spring', stiffness: 380, damping: 34 }} className={`relative overflow-hidden rounded-2xl bg-card shadow-md ring-1 ring-black/10 ${k ? '-mt-3' : ''}`} style={{ zIndex: open ? 20 : k }}>
              <button onClick={() => setFront(open ? -1 : k)} aria-expanded={open} className={`flex w-full items-center justify-between gap-2 px-4 py-3 text-start ${p.tone}`}>
                <span className="min-w-0"><span className="block text-xs opacity-80">{p.title} · {L('الدفعة ٥٧', 'Class of 57')}</span><span className="block truncate text-base font-extrabold">{p.name}</span></span>
                <span className="shrink-0 text-xs opacity-80">{L('الخميس ١٥ أبريل', 'Thu 15 April')}</span>
              </button>
              {open && (
                <div className="px-4 pb-3 pt-2.5">
                  <Barcode value={p.code} className="h-14 w-full text-ink-900" />
                  <p className="mt-1 text-center font-mono text-sm tracking-widest" dir="ltr">{p.code}</p>
                  <dl className="mt-2 divide-y divide-black/5">
                    {p.rows.map(([i, kk, v]) => (
                      <div key={kk} className="flex items-baseline gap-2 py-2">
                        <dt className="flex shrink-0 items-center gap-1.5 text-sm text-ink-600"><span aria-hidden>{i}</span>{kk}</dt>
                        <dd className="flex-1 text-end text-sm font-bold">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </motion.li>
          );
        })}
      </ol>

      {/* Family and the way home */}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <button onClick={onTickets} className="flex min-h-[76px] flex-col items-start justify-between rounded-2xl bg-card p-3 text-start shadow-sm ring-1 ring-black/5 hover:ring-brand-600">
          <span className="text-xs font-bold text-ink-600">🎟️ {L('تذاكر الضيوف', 'Guest tickets')}</span>
          <span className="flex w-full items-center justify-between text-base font-extrabold">{L(`${num(wallet.active.length, lang)} ${wallet.active.length === 2 ? 'تذكرتان' : 'تذاكر'}`, `${wallet.active.length} tickets`)}<Chev className="size-4 text-ink-400" aria-hidden /></span>
        </button>
        <button onClick={onSeats} className="flex min-h-[76px] flex-col items-start justify-between rounded-2xl bg-card p-3 text-start shadow-sm ring-1 ring-black/5 hover:ring-brand-600">
          <span className="text-xs font-bold text-ink-600">🏟️ {L('مقاعد الضيوف', 'Guest seats')}</span>
          <span className="flex w-full items-center justify-between text-base font-extrabold">
            {booking ? L(`مربع ${booking.section} · صف ${booking.row}`, `Block ${booking.section} · row ${booking.row}`) : seatsOpen(now) ? L('احجز الآن', 'Book now') : L('يُفتح لاحقًا', 'Opens later')}
            <Chev className="size-4 text-ink-400" aria-hidden />
          </span>
        </button>
        <button onClick={onParking} className="col-span-2 flex min-h-[64px] items-center justify-between gap-3 rounded-2xl bg-card p-3 text-start shadow-sm ring-1 ring-black/5 hover:ring-brand-600">
          <span>
            <span className="block text-xs font-bold text-ink-600">🚗 {L('الموقف والحافلة', 'Parking and bus')}</span>
            <span className="block text-base font-extrabold">
              {lot ? <>{L(`موقف ${lot.id}`, `Lot ${lot.id}`)} · <span style={{ color: lot.color }}>{L(lot.line, lot.lineEn)}</span></> : L('سجّل موقفك عند الوصول', 'Save your lot when you park')}
            </span>
          </span>
          <Chev className="size-4 shrink-0 text-ink-400" aria-hidden />
        </button>
      </div>
      {canBuy(now) && wallet.bought < TICKETS.max_buy && (
        <button onClick={onStore} className="mt-2.5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 text-base font-bold text-white">🛒 {L(`شراء تذاكر إضافية من المتجر (بحد أقصى ${num(TICKETS.max_buy, lang)})`, `Buy extra tickets in the store (max ${TICKETS.max_buy})`)}</button>
      )}
      {!seatsOpen(now) && <p className="mt-2 text-sm text-ink-600">{L(`حجز مقاعد الضيوف يبدأ ${seatsOpenText(lang)}، بعد انتهاء فترة شراء التذاكر.`, `Guest seat booking opens ${seatsOpenText(lang)}, after ticket sales close.`)}</p>}
      {booking && <p className="mt-2 text-sm text-ink-600">{L(`يدخل ضيوفك من البوابة ${booking.gate}، ويلتقون بك بعد الحفل عند ${booking.meeting}.`, `Your family enters at ${booking.gate} and meets you after at ${booking.meeting}.`)}</p>}
      <p className="mt-3 text-xs text-ink-400">{L('معاينة تجريبية: الرمز والبيانات وهمية.', 'Demo preview: barcode and data are fictional.')}</p>
    </section>
  );
}
