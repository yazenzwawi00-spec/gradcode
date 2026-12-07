'use client';
/**
 * Top of the graduate checklist:
 * - TodayCard: "what do I do today?" in one sentence, time left to its deadline, and three shortcuts
 *   (start, remind me of every date, share with my family).
 * - CeremonyHero: on ceremony day the top becomes one big screen: countdown, where you should be now, and "where do I go now?".
 * - Confetti: a short burst in KFUPM green and gold when a whole section is finished.
 */
import { motion } from 'motion/react';
import { BellRing, ChevronLeft, ChevronRight, MapPin, Share2 } from 'lucide-react';
import { useMemo } from 'react';
import { en } from '@/lib/en';
import { num, tx, type Lang } from '@/lib/i18n';
import type { JStation } from '@/lib/journey';
import type { Grad } from '@/lib/personalize';

const DAY = 86_400_000;
const riyadhDate = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Riyadh' }).format(d);

/** "in 3 days" / "in 5 hours" / "in 20 minutes", in plain words. */
export function timeLeft(ms: number, lang: Lang) {
  const ar = lang === 'ar';
  if (ms <= 0) return ar ? 'الحين' : 'now';
  const m = Math.ceil(ms / 60_000), h = Math.floor(ms / 3_600_000), d = Math.floor(ms / DAY);
  if (d >= 1) return ar ? (d === 1 ? 'يوم واحد' : d === 2 ? 'يومين' : `${num(d, lang)} ${d <= 10 ? 'أيام' : 'يوم'}`) : `${d} day${d > 1 ? 's' : ''}`;
  if (h >= 1) return ar ? (h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : `${num(h, lang)} ${h <= 10 ? 'ساعات' : 'ساعة'}`) : `${h} hour${h > 1 ? 's' : ''}`;
  return ar ? `${num(m, lang)} دقيقة` : `${m} min`;
}

export const isCeremonyDay = (now: Date, ceremonyAt: string) => riyadhDate(now) === riyadhDate(new Date(ceremonyAt));

export function TodayCard({ s, open, now, lang, onStart, onRemind, onShare }: {
  s: JStation; open: boolean; now: Date; lang: Lang; onStart: () => void; onRemind: () => void; onShare: () => void;
}) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const left = open ? Date.parse(s.closes_at) - now.getTime() : Date.parse(s.opens_at) - now.getTime();
  const urgent = open && left < 2 * DAY;
  return (
    <section aria-label={L('خطوتك الجاية', 'Your next step')} className="mb-5 overflow-hidden rounded-3xl bg-brand-800 text-white shadow-md">
      <div className="p-4">
        <p className="text-xs font-bold text-gold-400">{L('خطوتك الجاية', 'Your next step')}</p>
        <p className="mt-1 flex items-start gap-2 text-xl font-extrabold leading-snug"><span aria-hidden>{s.icon}</span>{tx(s.label ?? s.title, lang)}</p>
        <p className="mt-1 text-sm leading-relaxed text-white/85">{tx(s.short ?? s.summary, lang)}</p>
        <p className={`mt-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold ${urgent ? 'bg-gold-500 text-brand-900' : 'bg-white/12 text-white'}`}>
          ⏳ {open ? L(`باقي ${timeLeft(left, lang)} على آخر موعد`, `${timeLeft(left, lang)} left until the deadline`) : L(`موعدها يبدأ بعد ${timeLeft(left, lang)}، وتقدر تجهّز لها من الحين`, `Starts in ${timeLeft(left, lang)}; you can get ready now`)}
        </p>
      </div>
      <div className="grid grid-cols-3 border-t border-white/10 text-xs font-bold">
        <button onClick={onStart} className="flex min-h-12 flex-col items-center justify-center gap-0.5 hover:bg-white/5">
          {ar ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />}{L('ابدأ الخطوة', 'Start this step')}
        </button>
        <button onClick={onRemind} className="flex min-h-12 flex-col items-center justify-center gap-0.5 border-x border-white/10 hover:bg-white/5">
          <BellRing className="size-4" />{L('ذكّرني بالمواعيد', 'Remind me')}
        </button>
        <button onClick={onShare} className="flex min-h-12 flex-col items-center justify-center gap-0.5 hover:bg-white/5">
          <Share2 className="size-4" />{L('شارك أهلك', 'Share with family')}
        </button>
      </div>
    </section>
  );
}

/** Ceremony day: one big screen. */
export function CeremonyHero({ s, grad, now, lang, ceremonyAt, onGo, onShare }: {
  s: JStation; grad: Grad; now: Date; lang: Lang; ceremonyAt: string; onGo: () => void; onShare: () => void;
}) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const start = new Date(`${riyadhDate(new Date(ceremonyAt))}T20:00:00+03:00`).getTime();
  const ms = start - now.getTime();
  const hh = Math.max(0, Math.floor(ms / 3_600_000)), mm = Math.max(0, Math.floor((ms % 3_600_000) / 60_000));
  const rows = useMemo(() => [
    ['🕔', L('تجمّع قبل ٥:٠٠ م', 'Gather before 5:00 PM'), en(grad.gathering_point, lang)],
    ['🚪', L('بوابتك', 'Your gate'), en(grad.stadium_gate, lang)],
    ['💺', L('مقعدك', 'Your seat'), ar ? `${grad.seat_zone} · صف ${num(grad.seat_row, lang)} · مقعد ${num(grad.seat_number, lang)}` : `${grad.seat_zone} · row ${grad.seat_row} · seat ${grad.seat_number}`],
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [grad, lang]);
  return (
    <section aria-label={L('يوم الحفل', 'Ceremony day')} className="mb-5 flex min-h-[64dvh] flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-b from-brand-700 to-brand-900 p-5 text-white shadow-lg">
      <div>
        <p className="text-sm font-bold text-gold-400">🎓 {L('اليوم حفلك!', 'Today is your ceremony!')}</p>
        {ms > 0 ? (
          <p className="mt-2 text-5xl font-extrabold tabular-nums" aria-live="polite">
            {num(String(hh).padStart(2, '0'), lang)}:{num(String(mm).padStart(2, '0'), lang)}
            <span className="ms-2 align-middle text-sm font-bold text-white/80">{L('على بداية الحفل', 'until it starts')}</span>
          </p>
        ) : <p className="mt-2 text-3xl font-extrabold">{L('الحفل بدأ 🎉', 'The ceremony has started 🎉')}</p>}
      </div>
      <div className="my-5 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
        <p className="text-xs font-bold text-gold-400">{L('الحين لازم تكون:', 'Right now:')}</p>
        <p className="mt-1 flex items-start gap-2 text-2xl font-extrabold leading-snug"><span aria-hidden>{s.icon}</span>{tx(s.label ?? s.title, lang)}</p>
        <p className="mt-1 text-sm leading-relaxed text-white/85">{tx(s.short ?? s.summary, lang)}</p>
      </div>
      <ul className="space-y-1.5 text-sm">
        {rows.map(([i, k, v]) => <li key={k} className="flex items-center gap-2"><span aria-hidden>{i}</span><span className="text-white/75">{k}</span><b className="ms-auto text-end">{v}</b></li>)}
      </ul>
      <div className="mt-5 grid gap-2">
        <motion.button whileTap={{ scale: 0.97 }} onClick={onGo} className="flex min-h-14 items-center justify-center gap-2 rounded-2xl bg-gold-500 text-lg font-extrabold text-brand-900 shadow-md">
          <MapPin className="size-5" />{L('وين أروح الحين؟', 'Where do I go now?')}
        </motion.button>
        <button onClick={onShare} className="flex min-h-11 items-center justify-center gap-2 rounded-xl text-sm font-bold text-white ring-1 ring-white/25"><Share2 className="size-4" />{L('خلّ أهلك يتابعونك مباشرة', 'Let your family follow live')}</button>
      </div>
    </section>
  );
}

/** A short burst of green and gold pieces. */
export function Confetti({ reduce }: { reduce: boolean }) {
  if (reduce) return null;
  const colors = ['#00843d', '#d4af37', '#e0c25e', '#00703a', '#ffffff'];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[80] overflow-hidden">
      {Array.from({ length: 48 }, (_, k) => {
        const x = (k * 37) % 100, drift = ((k * 53) % 40) - 20, rot = (k * 97) % 720, delay = (k % 8) * 0.04;
        return (
          <motion.span key={k} className="absolute top-0 block h-3 w-2 rounded-sm" style={{ left: `${x}%`, background: colors[k % colors.length] }}
            initial={{ y: -20, x: 0, rotate: 0, opacity: 1 }} animate={{ y: '105vh', x: drift * 6, rotate: rot, opacity: [1, 1, 0] }}
            transition={{ duration: 1.8 + (k % 5) * 0.2, delay, ease: 'easeIn' }} />
        );
      })}
    </div>
  );
}
