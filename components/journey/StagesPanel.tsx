'use client';
import { CalendarPlus, CheckCircle2, Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { en } from '@/lib/en';
import type { Grad } from '@/lib/personalize';
import { stationState, type JStation } from '@/lib/journey';
import { num, tx, type Lang } from '@/lib/i18n';

/** Days until a station opens, rounded up (0 when it is open or past). */
export const daysUntil = (s: JStation, now: Date) => Math.max(0, Math.ceil((Date.parse(s.opens_at) - now.getTime()) / 86_400_000));

/** "Opens in 3 days" / "Opens today at 3:00 PM": the label on a locked step. */
export function opensLabel(s: JStation, now: Date, lang: Lang) {
  const d = daysUntil(s, now);
  if (d <= 1) {
    const at = new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { timeZone: 'Asia/Riyadh', hour: 'numeric', minute: '2-digit' }).format(new Date(s.opens_at));
    const sameDay = new Date(s.opens_at).toDateString() === now.toDateString();
    return lang === 'ar' ? `تفتح ${sameDay ? 'اليوم' : 'بكرة'} الساعة ${at}` : `Opens ${sameDay ? 'today' : 'tomorrow'} at ${at}`;
  }
  return lang === 'ar' ? `تفتح بعد ${num(d, lang)} ${d <= 10 ? 'أيام' : 'يوم'}` : `Opens in ${d} days`;
}

/**
 * The simple overview: every step in one short list (what you do, its date, and a note to confirm it is done).
 * Locked steps are shown but cannot be opened until their date.
 */
/** Steps the graduate finished: every tick done, or (for a step with nothing to tick) its window has passed. */
export function useFinished(stations: JStation[], now: Date) {
  const [ticks, setTicks] = useState<Record<string, number>>({});
  useEffect(() => {
    const read = () => { const o: Record<string, number> = {}; for (const s of stations) { try { o[s.id] = JSON.parse(localStorage.getItem(`gc-steps-${s.id}`) ?? '[]').length; } catch { o[s.id] = 0; } } setTicks(o); };
    read(); window.addEventListener('gc-steps', read); window.addEventListener('storage', read);
    return () => { window.removeEventListener('gc-steps', read); window.removeEventListener('storage', read); };
  }, [stations]);
  return (s: JStation) => (s.steps.length ? (ticks[s.id] ?? 0) >= s.steps.length : stationState(s, now) === 'done');
}

export default function StagesPanel({ stations, now, lang, current, todayIndex, onPick, grad, onCalendar }: {
  stations: JStation[]; now: Date; lang: Lang; current: number; todayIndex: number; onPick: (i: number) => void; grad?: Grad | null; onCalendar?: () => void;
}) {
  const ar = lang === 'ar';
  const finished = useFinished(stations, now);
  const doneCount = stations.filter(finished).length;
  const date = (iso: string) => new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { timeZone: 'Asia/Riyadh', day: 'numeric', month: 'short' }).format(new Date(iso));
  return (
    <div>
      <p className="text-base font-bold">{ar ? 'كل المراحل باختصار' : 'All steps at a glance'}</p>
      {/* Progress: what you have finished so far */}
      <div className="mt-2" role="progressbar" aria-valuemin={0} aria-valuemax={stations.length} aria-valuenow={doneCount} aria-label={ar ? 'تقدّمك' : 'Your progress'}>
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-semibold text-ink-900">{ar ? `أنجزت ${num(doneCount, lang)} من ${num(stations.length, lang)}` : `${doneCount} of ${stations.length} done`}</span>
          <span className="text-ink-400">{ar ? 'كل مرحلة تنفتح في وقتها' : 'Each step opens on its date'}</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-black/5"><div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(doneCount / Math.max(stations.length, 1)) * 100}%` }} /></div>
      </div>
      {onCalendar && (
        <button onClick={onCalendar} className="mt-3 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-card text-xs font-bold text-brand-700 ring-1 ring-black/5">
          <CalendarPlus className="size-4" />{ar ? 'أضف كل المواعيد لتقويمك (مع تذكير قبلها بيوم)' : 'Add every date to your calendar (reminder a day before)'}
        </button>
      )}
      {grad && <DayCard grad={grad} lang={lang} />}
      <div className="mb-3" />
      <ol className="space-y-1.5">
        {stations.map((s, i) => {
          const st = stationState(s, now);
          const locked = st === 'upcoming' && i > todayIndex;
          const cur = i === current;
          return (
            <li key={s.id}>
              <button onClick={() => onPick(i)} aria-disabled={locked} aria-current={cur ? 'step' : undefined}
                className={`w-full rounded-2xl p-2.5 text-start transition ${cur ? 'bg-card shadow-sm ring-1 ring-brand-600/40' : 'hover:bg-card/70'} ${locked ? 'opacity-60' : ''}`}>
                <span className="flex items-center gap-2">
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${finished(s) ? 'bg-brand-600 text-white' : st === 'open' ? 'bg-gold-500 text-brand-900' : st === 'done' ? 'bg-brand-100 text-brand-700' : 'bg-black/5 text-ink-400'}`}>
                    {locked ? <Lock className="size-3" /> : finished(s) ? '✓' : num(i + 1, lang)}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{tx(s.title, lang)}</span>
                  <span className="shrink-0 text-[11px] text-ink-400">{date(s.opens_at)}</span>
                </span>
                {s.short && <span className="mt-1 block ps-8 text-xs leading-snug text-ink-600">{tx(s.short, lang)}</span>}
                {locked
                  ? <span className="mt-1 block ps-8 text-[11px] font-semibold text-ink-400">{opensLabel(s, now, lang)}</span>
                  : s.check && <span className="mt-1 flex items-start gap-1 ps-8 text-[11px] leading-snug text-emerald-800"><CheckCircle2 className="mt-px size-3 shrink-0" />{tx(s.check, lang)}</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The ceremony day on one small card: where to be, when, your seat and what to bring. */
function DayCard({ grad, lang }: { grad: Grad; lang: Lang }) {
  const ar = lang === 'ar';
  const rows: [string, string, string][] = [
    ['🕔', ar ? 'تجمّع قبل ٥:٠٠ م' : 'Gather before 5:00 PM', en(grad.gathering_point, lang)],
    ['🚪', ar ? 'ادخل من' : 'Enter by', en(grad.stadium_gate, lang)],
    ['💺', ar ? 'مقعدك' : 'Your seat', ar ? `${grad.seat_zone} · صف ${num(grad.seat_row, lang)} · مقعد ${num(grad.seat_number, lang)}` : `${grad.seat_zone} · row ${grad.seat_row} · seat ${grad.seat_number}`],
    ['🎓', ar ? 'الحفل' : 'Ceremony', ar ? 'الخميس ١٥ أبريل · ٨:٠٠ م' : 'Thu 15 April · 8:00 PM'],
    ['🎒', ar ? 'معك' : 'Bring', ar ? 'الروب والقبعة، البطاقة الجامعية، جوال مشحون' : 'Gown and cap, university ID, a charged phone'],
  ];
  return (
    <div className="mt-3 rounded-2xl bg-brand-900 p-3 text-white">
      <p className="mb-2 text-xs font-bold text-gold-400">{ar ? 'يوم الحفل باختصار' : 'Ceremony day in short'}</p>
      <dl className="space-y-1.5 text-xs">
        {rows.map(([i, k, v]) => (
          <div key={k} className="flex gap-2"><dt className="shrink-0">{i}</dt><dd className="min-w-0"><span className="text-white/70">{k}: </span><span className="font-semibold">{v}</span></dd></div>
        ))}
      </dl>
    </div>
  );
}
