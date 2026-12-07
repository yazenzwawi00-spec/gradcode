'use client';
import { AnimatePresence, motion } from 'motion/react';
import { tx, type Lang } from '@/lib/i18n';
import type { LiveState } from '@/lib/live';
import { ceremonyPhase, PHASE_TEXT, riyadhTime } from '@/lib/ceremony';
import type { LiveHealth } from './useLive';
import type { CollegesDoc } from '@/lib/stadium';

const TONE = { info: 'bg-brand-600 text-white', warn: 'bg-gold-500 text-brand-900', urgent: 'bg-red-600 text-white' } as const;

/** Organizer broadcast, shown at the top of every screen the moment it is sent. */
export function LiveBanner({ live, lang }: { live: LiveState; lang: Lang }) {
  const b = live.broadcast;
  return (
    <AnimatePresence>
      {b && (
        <motion.div key={b.at} role="alert" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
          className={`overflow-hidden ${TONE[b.level]}`}>
          <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2.5 text-sm font-semibold">
            <span className="relative flex size-2.5 shrink-0"><span className="absolute inline-flex size-full animate-ping rounded-full bg-current opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-current" /></span>
            <span className="flex-1">{b.level === 'urgent' ? '🚨 ' : b.level === 'warn' ? '⚠️ ' : '📢 '}{b.text}</span>
            <span className="text-xs font-normal opacity-80">{new Date(b.at).toLocaleTimeString(lang === 'ar' ? 'ar-SA' : 'en-GB', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' })}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** One-line ceremony status for the landing hero. Says "in progress" only during the ceremony (Riyadh time). */
export function LiveStatus({ live, lang, colleges, now, start }: { live: LiveState; lang: Lang; colleges: CollegesDoc; now: Date; start: string }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const phase = ceremonyPhase(now, start);
  const onStage = phase === 'live' && live.on_stage ? live.on_stage.split(':') : null;
  const col = onStage ? colleges.colleges.find((c) => c.code === onStage[1]) : null;
  const grp = onStage ? colleges.march_groups.find((g) => g.id === onStage[0]) : null;
  const dot = phase === 'live' ? 'bg-emerald-400' : phase === 'doors' ? 'bg-gold-400' : 'bg-white/50';
  return (
    <div className="inline-flex flex-col items-center gap-1" aria-live="polite">
      <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm ring-1 ring-white/20 backdrop-blur">
        <span className="relative flex size-2.5">{phase === 'live' && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-70" />}<span className={`relative inline-flex size-2.5 rounded-full ${dot}`} /></span>
        {col && grp ? <span>{t('على المنصة الآن', 'On stage now')}: <b>{tx(col.name, lang)}</b> · {tx(grp.name, lang)}</span>
          : <span>{tx(PHASE_TEXT[phase], lang)}</span>}
      </div>
      <span className="text-xs text-white/70">{phase === 'upcoming' || !live.updated_at
        ? t(`بتوقيت الرياض · ${riyadhTime(now, 'ar')}`, `Riyadh time · ${riyadhTime(now, 'en')}`)
        : t(`آخر تحديث ${riyadhTime(live.updated_at, 'ar')} بتوقيت الرياض`, `Updated ${riyadhTime(live.updated_at, 'en')} Riyadh time`)}</span>
    </div>
  );
}

/** Says plainly when live info may be old (offline or server not answering), with the time of the last good update and a retry. */
export function LiveHealthBar({ health, lastOk, retry, lang }: { health: LiveHealth; lastOk: number | null; retry: () => void; lang: Lang }) {
  if (health !== 'offline' && health !== 'stale') return null;
  const ar = lang === 'ar';
  const when = lastOk ? riyadhTime(lastOk, lang) : null;
  return (
    <div role="status" className="bg-ink-900 text-white">
      <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-2 text-sm">
        <span className="flex-1">{health === 'offline' ? (ar ? 'ما فيه اتصال بالإنترنت.' : 'You are offline.') : (ar ? 'ما قدرنا نحدّث المعلومات المباشرة.' : 'Could not refresh live info.')}{' '}
          {when ? (ar ? `المعروض من آخر تحديث ${when}.` : `Showing the last update from ${when}.`) : ''}</span>
        <button onClick={retry} className="min-h-10 shrink-0 rounded-xl bg-white px-3 text-sm font-bold text-ink-900">{ar ? 'حاول مرة ثانية' : 'Try again'}</button>
      </div>
    </div>
  );
}
