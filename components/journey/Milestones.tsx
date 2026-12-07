'use client';
/**
 * Moments that make the journey feel personal:
 * - YearsIntro: "your journey at the university", entry year → graduation year, once per graduate.
 * - TowerCountdown: the university emblem (the KFUPM tower) fills green as the ceremony gets closer.
 * - CapToss: after the last step, swipe the cap up to throw it; applause, then ThankYou.
 * - ThankYou: "Thank you KFUPM", the batch size and the graduate's college, and a button for the graduation card.
 */
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useState } from 'react';
import collegesDoc from '@/data/colleges.json';
import { EMBLEM_WHITE } from '@/lib/brand';
import { en, nameIn } from '@/lib/en';
import { num, type Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';
import { sfx } from '@/lib/sound';
import { Cap } from '../ui/GradLoader';
import { UniWordmark } from './GradId';
import { Confetti } from './TodayCard';

export const BATCH_TOTAL = 2986;

/** Entry year from the student number (KFUPM numbers start with the year you joined); a sensible guess if it doesn't look like one. */
export function yearsOf(g: Grad) {
  const grad = new Date(g.ceremony_date).getFullYear() || 2027;
  const fromId = Number(String(g.student_id).slice(0, 4));
  const post = /ماجستير|دكتوراه|master|phd|doctor/i.test(`${g.degree} ${g.degree_en ?? ''}`);
  const start = fromId > 1990 && fromId < grad ? fromId : grad - (post ? 2 : 5);
  return { start, grad, years: grad - start };
}

/** How many graduates share your college in this batch (from the organizers' colleges file). */
export function collegeCount(g: Grad) {
  const c = (collegesDoc as { colleges: { code: string; counts: Record<string, number> }[] }).colleges.find((x) => x.code === g.college_code);
  return c ? Object.values(c.counts).reduce((a, b) => a + b, 0) : null;
}

const yearsWord = (n: number, ar: boolean) => (ar ? (n >= 3 && n <= 10 ? 'سنين' : 'سنة') : n === 1 ? 'year' : 'years');

/** ~3 seconds, full screen, once per graduate (tap to skip). */
export function YearsIntro({ grad, lang, onDone }: { grad: Grad; lang: Lang; onDone: () => void }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const reduce = useReducedMotion();
  const { start, grad: end, years } = yearsOf(grad);
  const [y, setY] = useState(start);
  useEffect(() => {
    if (reduce) { setY(end); } else {
      let k = start; const t = setInterval(() => { k += 1; setY(k); if (k >= end) clearInterval(t); }, 1100 / Math.max(1, years));
      const s = setTimeout(() => clearInterval(t), 2000);
      return () => { clearInterval(t); clearTimeout(s); };
    }
  }, [start, end, years, reduce]);
  useEffect(() => { const t = setTimeout(onDone, reduce ? 2600 : 3600); return () => clearTimeout(t); }, [onDone, reduce]);
  const first = nameIn(grad.name, lang).split(' ')[0];
  return (
    <motion.div role="dialog" aria-modal="true" aria-label={L('رحلتك في الجامعة', 'Your journey at the university')} onClick={onDone}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: 0.4 }}
      className="fixed inset-0 z-[95] flex cursor-pointer flex-col items-center justify-center bg-brand-900 px-6 text-center text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(70% 45% at 50% 0%, #0a7a43 0%, transparent 70%)' }} />
      <UniWordmark className="relative h-9 opacity-90" />
      <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="relative mt-8 text-lg text-white/80">
        {L(`${first}، رحلتك في الجامعة`, `${first}, your journey at the university`)}
      </motion.p>
      <div className="relative mt-3 flex items-center gap-4 text-5xl font-extrabold tabular-nums sm:text-6xl" dir="ltr">
        <span className="text-white/70">{num(start, lang)}</span>
        <span className="text-gold-400" aria-hidden>→</span>
        <motion.span key={y} initial={reduce ? false : { y: 10, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} className="text-gold-400">{num(y, lang)}</motion.span>
      </div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 1.5 }} className="relative mt-5 max-w-xs text-xl font-bold leading-relaxed">
        {L(`${num(years, lang)} ${yearsWord(years, true)} وصلت فيها لهنا 🎓`, `${years} ${yearsWord(years, false)} to get here 🎓`)}
      </motion.p>
      <p className="absolute bottom-8 text-xs text-white/45">{L('اضغط في أي مكان للتخطي', 'Tap anywhere to skip')}</p>
    </motion.div>
  );
}

/** The university emblem filling up green as the ceremony gets closer (full on the day). */
export function TowerCountdown({ now, ceremony, lang, onTry }: { now: Date; ceremony: string; lang: Lang; onTry?: () => void }) {
  const ar = lang === 'ar';
  // The tower fills over the final year before the ceremony.
  const end = new Date(ceremony).getTime(), start = end - 365 * 86_400_000;
  const days = Math.max(0, Math.ceil((end - now.getTime()) / 86_400_000));
  const pct = Math.round(100 * Math.min(1, Math.max(0.04, (now.getTime() - start) / Math.max(1, end - start))));
  const mask = { WebkitMaskImage: `url(${EMBLEM_WHITE})`, maskImage: `url(${EMBLEM_WHITE})`, WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center' } as React.CSSProperties;
  return (
    <div className="flex items-center gap-3.5 rounded-3xl bg-card p-3.5 shadow-sm ring-1 ring-black/5" role="img"
      aria-label={ar ? `باقي ${num(days, lang)} يوم على الحفل، البرج تعبّى ${num(pct, lang)}٪` : `${days} days to the ceremony, the tower is ${pct}% full`}>
      <div className="relative h-16 w-14 shrink-0" style={mask} aria-hidden>
        <div className="absolute inset-0 bg-brand-700/15" />
        <motion.div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-700 to-brand-500" initial={{ height: 0 }} animate={{ height: `${pct}%` }} transition={{ duration: 1.4, ease: 'easeOut' }} />
        <motion.div className="absolute inset-x-0 h-0.5 bg-gold-400" initial={{ bottom: 0 }} animate={{ bottom: `${pct}%` }} transition={{ duration: 1.4, ease: 'easeOut' }} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-ink-600">{ar ? 'العدّ التنازلي للحفل' : 'Countdown to the ceremony'}</p>
        <p className="text-2xl font-extrabold leading-tight">{days === 0 ? (ar ? 'اليوم يومك! 🎉' : 'Today is the day! 🎉') : ar ? `باقي ${num(days, lang)} يوم` : `${days} days to go`}</p>
        <p className="text-xs text-ink-600">{ar ? `برج الجامعة يتعبّى كل ما قرّب الحفل (${num(pct, lang)}٪)` : `The tower fills as the day gets closer (${pct}%)`}</p>
      </div>
      {onTry && <button onClick={onTry} className="min-h-10 shrink-0 self-center rounded-full bg-brand-700 px-3.5 text-xs font-extrabold text-white">{ar ? '🎬 جرّب يومه' : '🎬 Preview'}</button>}
    </div>
  );
}

/** After the last step: swipe the cap up (or tap the button) to throw it. */
export function CapToss({ grad, lang, onClose, onCard }: { grad: Grad; lang: Lang; onClose: () => void; onCard: () => void }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const reduce = !!useReducedMotion();
  const [phase, setPhase] = useState<'ready' | 'flying' | 'thanks'>('ready');
  const toss = () => {
    if (phase !== 'ready') return;
    setPhase('flying'); sfx.applause(); sfx.graduate();
    setTimeout(() => setPhase('thanks'), reduce ? 300 : 1900);
  };
  return (
    <motion.div role="dialog" aria-modal="true" aria-label={L('ارمِ قبعتك', 'Throw your cap')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      className="fixed inset-0 z-[85] flex flex-col overflow-hidden bg-brand-900 text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(70% 45% at 50% 0%, #0a7a43 0%, transparent 70%), radial-gradient(50% 30% at 50% 105%, #d4af3730 0%, transparent 70%)' }} />
      <button onClick={onClose} className="absolute end-4 top-4 z-10 min-h-10 rounded-full px-3 text-sm text-white/70 hover:bg-white/10">{L('إغلاق', 'Close')}</button>
      <AnimatePresence mode="wait">
        {phase !== 'thanks' ? (
          <motion.div key="toss" exit={{ opacity: 0 }} className="relative flex flex-1 flex-col items-center justify-end pb-16 text-center">
            <motion.h2 animate={{ opacity: phase === 'ready' ? 1 : 0 }} className="absolute top-[16%] px-6 text-3xl font-extrabold leading-snug">
              {L('خلّصت كل الخطوات!', 'You finished every step!')}<br /><span className="text-gold-400">{L('ارمِ قبعتك 🎓', 'Throw your cap 🎓')}</span>
            </motion.h2>
            <motion.div drag={phase === 'ready' ? 'y' : false} dragConstraints={{ top: -260, bottom: 0 }} dragElastic={0.25} dragSnapToOrigin
              onDragEnd={(_, info) => { if (info.offset.y < -70 || info.velocity.y < -500) toss(); }}
              animate={phase === 'flying' && !reduce ? { y: '-120vh', rotate: 720, scale: 0.7 } : { y: 0 }}
              transition={phase === 'flying' ? { duration: 1.6, ease: [0.2, 0.7, 0.3, 1] } : { type: 'spring' }}
              className="cursor-grab touch-none active:cursor-grabbing" aria-hidden>
              <motion.div animate={phase === 'ready' && !reduce ? { y: [0, -10, 0] } : undefined} transition={{ repeat: Infinity, duration: 1.4 }}>
                <Cap className="size-36 drop-shadow-2xl" light />
              </motion.div>
            </motion.div>
            <p className="mt-6 text-sm text-white/70">{L('اسحب القبعة لفوق بإصبعك', 'Swipe the cap up with your finger')}</p>
            <button onClick={toss} className="mt-3 min-h-11 rounded-full bg-white/10 px-5 text-sm font-bold ring-1 ring-white/20">{L('أو اضغط هنا وارمها', 'or tap here to throw it')}</button>
          </motion.div>
        ) : (
          <ThankYou key="thanks" grad={grad} lang={lang} onCard={onCard} />
        )}
      </AnimatePresence>
      {phase === 'flying' && <Confetti reduce={reduce} />}
    </motion.div>
  );
}

/** "Thank you KFUPM": you're one of 2,986, and one of N from your college. */
export function ThankYou({ grad, lang, onCard }: { grad: Grad; lang: Lang; onCard: () => void }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const inCollege = collegeCount(grad);
  const { years } = yearsOf(grad);
  return (
    <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ type: 'spring', stiffness: 110, damping: 18 }}
      className="relative mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6 text-center">
      <UniWordmark className="h-10" />
      <h2 className="mt-6 text-4xl font-extrabold">{L('شكرًا KFUPM 💚', 'Thank you, KFUPM 💚')}</h2>
      <p className="mt-3 text-white/80">{L(`${num(years, lang)} ${yearsWord(years, true)}، وهذي النهاية اللي تستاهلها يا ${nameIn(grad.name, lang).split(' ')[0]}.`, `${years} ${yearsWord(years, false)}, and this is the ending you earned, ${nameIn(grad.name, lang).split(' ')[0]}.`)}</p>
      <div className="mt-7 grid w-full grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
          <p className="text-3xl font-extrabold text-gold-400">{num(BATCH_TOTAL, lang)}</p>
          <p className="mt-1 text-xs text-white/75">{L('خريج وخريجة في الدفعة ٥٧، وأنت منهم', 'graduates in the Class of 57, and you are one')}</p>
        </div>
        <div className="rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
          <p className="text-3xl font-extrabold text-gold-400">{inCollege ? num(inCollege, lang) : '🎓'}</p>
          <p className="mt-1 text-xs text-white/75">{L(`من ${en(grad.college, 'ar')}`, `from the ${en(grad.college, 'en')}`)}</p>
        </div>
      </div>
      <button onClick={onCard} className="mt-8 min-h-14 w-full rounded-2xl bg-gold-500 text-lg font-extrabold text-brand-900 shadow-xl">{L('🎓 بطاقة تخرجك، وشاركها', '🎓 Your graduation card, share it')}</button>
    </motion.div>
  );
}
