'use client';
/**
 * First visit to the graduation path: a short animated overview of all 11 steps as places on one road,
 * grouped before / on the day / after, ending at the stage. Shown once (gc-path-intro), skippable,
 * and can be replayed from the path tab. With reduced motion everything appears at once.
 */
import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef } from 'react';
import { num, tx, type Lang } from '@/lib/i18n';
import type { JStation } from '@/lib/journey';
import { StepIcon } from './RouteMedia';

const STAGE_NAME: Record<string, { ar: string; en: string }> = {
  before: { ar: 'قبل الحفل', en: 'Before the ceremony' },
  during: { ar: 'يوم الحفل', en: 'Ceremony day' },
  after: { ar: 'بعد الحفل', en: 'After the ceremony' },
};

export default function PathPreview({ stations, lang, onClose }: { stations: JStation[]; lang: Lang; onClose: () => void }) {
  const reduce = useReducedMotion();
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const step = reduce ? 0 : 0.28;
  const endAt = 0.4 + stations.length * step;
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc);
  }, [onClose]);
  // Follow the road as it draws, so the later stops scroll into view by themselves.
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (reduce) return;
    let k = 0;
    const id = setInterval(() => {
      const items = list.current?.querySelectorAll('li'); if (!items || k >= items.length) { clearInterval(id); return; }
      items[k].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); k++;
    }, step * 1000);
    return () => clearInterval(id);
  }, [reduce, step]);
  // Only the road scrolls: the page behind stays still (no second scrollbar).
  useEffect(() => { const b = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = b; }; }, []);
  let lastStage = '';
  return (
    <motion.div role="dialog" aria-modal="true" aria-labelledby="pp-title" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[65] flex flex-col bg-brand-900 text-white">
      <div className="mx-auto flex w-full max-w-md items-start gap-3 px-5 pb-2 pt-5">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gold-400">{L('قبل ما تبدأ', 'Before you start')}</p>
          <h2 id="pp-title" className="text-2xl font-bold leading-tight">{L(`طريقك للتخرج: ${num(stations.length, lang)} خطوة`, `Your road to graduation: ${stations.length} steps`)}</h2>
          <p className="mt-1 text-base text-white/80">{L('هذي الأماكن والأشياء اللي بتمر عليها لين توقف على المنصة.', 'These are the places and tasks you pass through until you stand on the stage.')}</p>
        </div>
        <button autoFocus onClick={onClose} className="min-h-11 shrink-0 rounded-full px-4 text-sm font-bold ring-1 ring-white/30">{L('تخطَّ', 'Skip')}</button>
      </div>
      <ol ref={list} tabIndex={0} aria-label={L("الخطوات", "Steps")} className="relative mx-auto min-h-0 w-full max-w-md flex-1 overflow-y-auto overscroll-contain px-5 pb-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* the road draws itself from top to bottom */}
        <motion.span aria-hidden className="absolute start-[38px] top-2 w-1.5 origin-top rounded-full bg-gold-500/80" style={{ bottom: 16 }}
          initial={{ scaleY: reduce ? 1 : 0 }} animate={{ scaleY: 1 }} transition={{ duration: reduce ? 0 : endAt, ease: 'linear' }} />
        {stations.map((s, i) => {
          const stg = s.stage ?? 'before';
          const head = stg !== lastStage; lastStage = stg;
          return (
            <li key={s.id}>
              {head && (
                <motion.p initial={{ opacity: reduce ? 1 : 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 + i * step }}
                  className="relative mb-2 mt-4 ms-14 text-sm font-bold uppercase tracking-wide text-gold-400">{tx(STAGE_NAME[stg] ?? STAGE_NAME.before, lang)}</motion.p>
              )}
              <motion.div initial={reduce ? false : { opacity: 0, x: ar ? -16 : 16 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * step, type: 'spring', stiffness: 220, damping: 20 }}
                className="relative mb-2 flex items-center gap-3">
                <span className="relative z-10 grid size-12 shrink-0 place-items-center rounded-2xl bg-white shadow-md"><StepIcon id={s.id} emoji={s.icon} /></span>
                <span className="min-w-0 flex-1 rounded-2xl bg-white/[.08] px-3 py-2.5 ring-1 ring-white/10">
                  <span className="block text-sm text-white/85">{L(`الخطوة ${num(i + 1, lang)}`, `Step ${i + 1}`)}</span>
                  <span className="block text-base font-semibold leading-snug">{tx(s.label ?? s.title, lang)}</span>
                </span>
              </motion.div>
            </li>
          );
        })}
        <motion.li initial={{ opacity: reduce ? 1 : 0, scale: reduce ? 1 : 0.8 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: endAt }}
          className="relative mt-3 flex items-center gap-3">
          <span className="relative z-10 grid size-12 shrink-0 place-items-center rounded-2xl bg-gold-500 text-2xl" aria-hidden>🎓</span>
          <span className="text-lg font-bold text-gold-400">{L('المنصة: مبروك التخرج!', 'The stage: congratulations!')}</span>
        </motion.li>
      </ol>
      <div className="mx-auto w-full max-w-md px-5 pb-6 pt-2">
        <button onClick={onClose} className="min-h-13 w-full rounded-2xl bg-gold-500 py-3 text-lg font-bold text-brand-900">{L('يلا نبدأ أول خطوة', "Let's start the first step")}</button>
      </div>
    </motion.div>
  );
}
