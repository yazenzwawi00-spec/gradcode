'use client';
/**
 * "My ticket": everything a graduate shows or needs at the gate on one screen.
 * Entry barcode, gate, seat, gathering time, family tickets and seats, the saved parking lot and its bus line.
 * Kept on this device (works without internet once opened). Demo data only.
 */
import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { en, nameIn } from '@/lib/en';
import { num, type Lang } from '@/lib/i18n';
import { seatLine, type Grad } from '@/lib/personalize';
import { Barcode } from '../ui/Ticket';
import { LOTS, ticketWallet } from '../services/Services';
import { readBooking, type Booking } from '../tickets/SeatPicker';

export default function MyTicket({ grad, lang, onTickets, onSeats, onParking }: {
  grad: Grad; lang: Lang; onTickets: () => void; onSeats: () => void; onParking: () => void;
}) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [, bump] = useState(0);
  const [mounted, setMounted] = useState(false);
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
    ['🚪', L('بوابتك', 'Your gate'), en(grad.stadium_gate, lang)],
    ['💺', L('مقعدك', 'Your seat'), seatLine(grad, lang)],
    ['🕔', L('تجمّع قبل ٥:٠٠ م', 'Gather before 5:00 PM'), en(grad.gathering_point, lang)],
  ];

  return (
    <section aria-labelledby="tk-h">
      <h2 id="tk-h" className="text-xl font-extrabold">{L('تذكرتي', 'My ticket')}</h2>
      <p className="mt-0.5 text-sm text-ink-600">{L('اعرضها عند البوابة. محفوظة في جوالك وتفتح بدون نت.', 'Show it at the gate. Saved on your phone and opens offline.')}</p>

      {/* The graduate's own entry pass */}
      <div className="mt-3 overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-black/10">
        <div className="flex items-center justify-between bg-brand-800 px-4 py-2 text-white">
          <span className="text-sm font-bold">{L('دخول خريج · الدفعة ٥٧', 'Graduate entry · Class of 57')}</span>
          <span className="text-xs text-white/80">{L('الخميس ١٥ أبريل', 'Thu 15 April')}</span>
        </div>
        <div className="px-4 pb-3 pt-2.5">
          <p className="text-lg font-extrabold">{nameIn(grad.name, lang)}</p>
          <Barcode value={grad.graduate_id} className="mt-2 h-14 w-full text-ink-900" />
          <p className="mt-1 text-center font-mono text-sm tracking-widest" dir="ltr">{grad.graduate_id}</p>
          <dl className="mt-3 divide-y divide-black/5">
            {rows.map(([i, k, v]) => (
              <div key={k} className="flex items-baseline gap-2 py-2">
                <dt className="flex shrink-0 items-center gap-1.5 text-sm text-ink-600"><span aria-hidden>{i}</span>{k}</dt>
                <dd className="flex-1 text-end text-sm font-bold">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {/* Family and the way home */}
      <div className="mt-3 grid grid-cols-2 gap-2.5">
        <button onClick={onTickets} className="flex min-h-[76px] flex-col items-start justify-between rounded-2xl bg-card p-3 text-start shadow-sm ring-1 ring-black/5 hover:ring-brand-600">
          <span className="text-xs font-bold text-ink-600">🎟️ {L('تذاكر أهلي', 'Family tickets')}</span>
          <span className="flex w-full items-center justify-between text-base font-extrabold">{L(`${num(wallet.active.length, lang)} تذاكر`, `${wallet.active.length} tickets`)}<Chev className="size-4 text-ink-400" aria-hidden /></span>
        </button>
        <button onClick={onSeats} className="flex min-h-[76px] flex-col items-start justify-between rounded-2xl bg-card p-3 text-start shadow-sm ring-1 ring-black/5 hover:ring-brand-600">
          <span className="text-xs font-bold text-ink-600">🏟️ {L('كراسي أهلي', 'Family seats')}</span>
          <span className="flex w-full items-center justify-between text-base font-extrabold">
            {booking ? L(`مربع ${booking.section} · صف ${booking.row}`, `Block ${booking.section} · row ${booking.row}`) : L('احجزها', 'Book them')}
            <Chev className="size-4 text-ink-400" aria-hidden />
          </span>
        </button>
        <button onClick={onParking} className="col-span-2 flex min-h-[64px] items-center justify-between gap-3 rounded-2xl bg-card p-3 text-start shadow-sm ring-1 ring-black/5 hover:ring-brand-600">
          <span>
            <span className="block text-xs font-bold text-ink-600">🚗 {L('موقفي والباص', 'My lot and bus')}</span>
            <span className="block text-base font-extrabold">
              {lot ? <>{L(`موقف ${lot.id}`, `Lot ${lot.id}`)} · <span style={{ color: lot.color }}>{L(lot.line, lot.lineEn)}</span></> : L('احفظ موقفك أول ما توقف', 'Save your lot when you park')}
            </span>
          </span>
          <Chev className="size-4 shrink-0 text-ink-400" aria-hidden />
        </button>
      </div>
      {booking && <p className="mt-2 text-sm text-ink-600">{L(`أهلك يدخلون من ${booking.gate}، ويلقونك بعد الحفل عند ${booking.meeting}.`, `Your family enters at ${booking.gate} and meets you after at ${booking.meeting}.`)}</p>}
      <p className="mt-3 text-xs text-ink-400">{L('معاينة تجريبية: الباركود والبيانات وهمية.', 'Demo preview: barcode and data are fictional.')}</p>
    </section>
  );
}
