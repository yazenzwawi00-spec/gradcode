'use client';
import { CheckCircle2, Lock } from 'lucide-react';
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
export default function StagesPanel({ stations, now, lang, current, todayIndex, onPick }: {
  stations: JStation[]; now: Date; lang: Lang; current: number; todayIndex: number; onPick: (i: number) => void;
}) {
  const ar = lang === 'ar';
  const date = (iso: string) => new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { timeZone: 'Asia/Riyadh', day: 'numeric', month: 'short' }).format(new Date(iso));
  return (
    <div>
      <p className="text-base font-bold">{ar ? 'كل المراحل باختصار' : 'All steps at a glance'}</p>
      <p className="mb-3 text-xs text-ink-400">{ar ? 'كل مرحلة تنفتح في وقتها' : 'Each step opens on its date'}</p>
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
                  <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${st === 'done' ? 'bg-brand-100 text-brand-700' : st === 'open' ? 'bg-gold-500 text-brand-900' : 'bg-black/5 text-ink-400'}`}>
                    {locked ? <Lock className="size-3" /> : st === 'done' ? '✓' : num(i + 1, lang)}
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
