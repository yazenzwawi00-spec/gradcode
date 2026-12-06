'use client';
import { AnimatePresence, motion } from 'motion/react';
import { tx, type Lang } from '@/lib/i18n';
import type { LiveState } from '@/lib/live';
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

/** One-line live status for the landing hero. */
export function LiveStatus({ live, lang, colleges }: { live: LiveState; lang: Lang; colleges: CollegesDoc }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const onStage = live.on_stage ? live.on_stage.split(':') : null;
  const col = onStage ? colleges.colleges.find((c) => c.code === onStage[1]) : null;
  const grp = onStage ? colleges.march_groups.find((g) => g.id === onStage[0]) : null;
  return (
    <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm ring-1 ring-white/20 backdrop-blur" aria-live="polite">
      <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-70" /><span className="relative inline-flex size-2.5 rounded-full bg-emerald-400" /></span>
      {col && grp ? <span>{t('على المنصة الآن', 'On stage now')}: <b>{tx(col.name, lang)}</b> · {tx(grp.name, lang)}</span>
        : live.broadcast ? <span>{live.broadcast.text}</span>
        : <span>{t('مباشر · الحفل يسير حسب الجدول', 'Live · ceremony on schedule')}</span>}
    </div>
  );
}
