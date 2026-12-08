'use client';
import { ceremonyPhase } from '@/lib/ceremony';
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
import FastMatrix from '../ui/FastMatrix';
import { UniWordmark } from './GradId';
import { Confetti } from './TodayCard';

export const BATCH_TOTAL = 2986;

/** Entry year from the student number (KFUPM numbers start with the year you joined); a sensible guess if it doesn't look like one. */
export function yearsOf(g: Grad) {
  const grad = new Date(g.ceremony_date).getFullYear() || 2027;
  const fromId = Number(String(g.student_id).slice(0, 4));
  const post = /ماجستير|دكتوراه|master|phd|doctor/i.test(`${g.degree} ${g.degree_en ?? ''}`);
  const start = fromId > 1990 && fromId < grad ? fromId : grad - (post ? 2 : 5);
  // KFUPM's fall term starts in late August; use the data's join date if the organizers add one.
  const joined = (g as { join_date?: string }).join_date ? new Date(`${(g as { join_date?: string }).join_date}T12:00:00+03:00`) : new Date(`${start}-08-25T12:00:00+03:00`);
  return { start, grad, years: grad - start, joined, ceremony: new Date(g.ceremony_date), guessed: !(g as { join_date?: string }).join_date };
}

const monthYear = (d: Date, lang: Lang) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { month: 'long', year: 'numeric' }).format(d);
const dayMonthYear = (d: Date, lang: Lang) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Riyadh' }).format(d);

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
  const { start, grad: end, years, joined, ceremony, guessed } = yearsOf(grad);
  const days = Math.round((ceremony.getTime() - joined.getTime()) / 86_400_000);
  const [y, setY] = useState(start);
  useEffect(() => {
    if (reduce) { setY(end); } else {
      let k = start; const t = setInterval(() => { k += 1; setY(k); if (k >= end) clearInterval(t); }, 1100 / Math.max(1, years));
      const s = setTimeout(() => { clearInterval(t); setY(end); }, 2000);
      return () => { clearInterval(t); clearTimeout(s); };
    }
  }, [start, end, years, reduce]);
  useEffect(() => { const t = setTimeout(onDone, reduce ? 3200 : 5200); return () => clearTimeout(t); }, [onDone, reduce]);
  const first = nameIn(grad.name, lang).split(' ')[0];
  return (
    <motion.div role="dialog" aria-modal="true" aria-label={L('رحلتك في الجامعة', 'Your journey at the university')} onClick={onDone}
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 1.04 }} transition={{ duration: 0.4 }}
      className="fixed inset-0 z-[95] flex cursor-pointer flex-col items-center justify-center bg-brand-900 px-6 text-center text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(70% 45% at 50% 0%, #177782 0%, transparent 70%)' }} />
      <UniWordmark className="relative h-9 opacity-90" />
      <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="relative mt-8 text-lg text-white/80">
        {L(`${first}، رحلتك في الجامعة`, `${first}, your journey at the university`)}
      </motion.p>
      <div className="relative mt-3 flex items-center gap-4 text-5xl font-extrabold tabular-nums sm:text-6xl">
        <span className="text-white/70">{num(start, lang)}</span>
        <span className="text-gold-400" aria-hidden>{lang === 'ar' ? '←' : '→'}</span>
        <motion.span key={y} initial={reduce ? false : { y: 10, opacity: 0.4 }} animate={{ y: 0, opacity: 1 }} className="text-gold-400">{num(y, lang)}</motion.span>
      </div>
      {/* The exact span: the month you joined → the ceremony day */}
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 1.2 }} className="relative mt-5 w-full max-w-sm">
        <div className="flex items-start justify-between gap-3 text-sm">
          <div className="text-start"><p className="text-xs text-white/55">{L('دخلت الجامعة', 'You joined')}</p><p className="font-bold">{monthYear(joined, lang)}</p></div>
          <div className="text-end"><p className="text-xs text-white/55">{L('تتخرج', 'You graduate')}</p><p className="font-bold text-gold-400">{dayMonthYear(ceremony, lang)}</p></div>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/15"><motion.div className="h-full rounded-full bg-gold-400" initial={{ width: reduce ? '100%' : '0%' }} animate={{ width: '100%' }} transition={{ duration: reduce ? 0 : 1.6, delay: reduce ? 0 : 1.2, ease: 'easeOut' }} /></div>
        <p className="mt-1.5 text-xs text-white/55">{L(`${num(days, lang)} يوم${guessed ? ' · شهر الدخول تقديري من رقمك الجامعي' : ''}`, `${days.toLocaleString('en')} days${guessed ? ' · join month estimated from your student ID' : ''}`)}</p>
      </motion.div>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduce ? 0 : 2.4 }} className="relative mt-5 max-w-xs text-xl font-bold leading-relaxed">
        {L(`${num(years, lang)} ${yearsWord(years, true)} وصلت فيها لهنا 🎓`, `${years} ${yearsWord(years, false)} to get here 🎓`)}
      </motion.p>
      <p className="absolute bottom-8 text-xs text-white/45">{L('اضغط في أي مكان للتخطي', 'Tap anywhere to skip')}</p>
    </motion.div>
  );
}

/** The university emblem filling up green as the ceremony gets closer (full on the day). */
export function TowerCountdown({ now, ceremony, lang, onTry, onLive }: { now: Date; ceremony: string; lang: Lang; onTry?: () => void; onLive?: () => void }) {
  const ar = lang === 'ar';
  // The tower fills over the final year before the ceremony.
  const end = new Date(ceremony).getTime(), start = end - 365 * 86_400_000;
  const days = Math.max(0, Math.ceil((end - now.getTime()) / 86_400_000));
  const pct = Math.round(100 * Math.min(1, Math.max(0.04, (now.getTime() - start) / Math.max(1, end - start))));
  const mask = { WebkitMaskImage: `url(${EMBLEM_WHITE})`, maskImage: `url(${EMBLEM_WHITE})`, WebkitMaskSize: 'contain', maskSize: 'contain', WebkitMaskRepeat: 'no-repeat', maskRepeat: 'no-repeat', WebkitMaskPosition: 'center', maskPosition: 'center' } as React.CSSProperties;
  const left = Math.max(0, end - now.getTime());
  const parts: [number, string, string][] = [[Math.floor(left / 86_400_000), 'يوم', 'days'], [Math.floor(left / 3_600_000) % 24, 'ساعة', 'hours'], [Math.floor(left / 60_000) % 60, 'دقيقة', 'min']];
  return (
    <div className="overflow-hidden rounded-3xl bg-brand-900 p-4 text-white shadow-md" role="region"
      aria-label={ar ? `باقي ${num(days, lang)} يوم على الحفل، البرج تعبّى ${num(pct, lang)}٪` : `${days} days to the ceremony, the tower is ${pct}% full`}>
      <div className="flex flex-wrap items-center gap-3.5">
        <div className="relative h-20 w-16 shrink-0" style={mask} aria-hidden>
          <div className="absolute inset-0 bg-white/15" />
          <motion.div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-brand-500 to-[#3fb6c2]" initial={{ height: 0 }} animate={{ height: `${pct}%` }} transition={{ duration: 1.4, ease: 'easeOut' }} />
          <motion.div className="absolute inset-x-0 h-0.5 bg-gold-400" initial={{ bottom: 0 }} animate={{ bottom: `${pct}%` }} transition={{ duration: 1.4, ease: 'easeOut' }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold text-white/70">{ar ? 'العدّ التنازلي لحفل الدفعة ٥٧' : 'Countdown to the Class of 57 ceremony'}</p>
          {days === 0 ? <p className="mt-1 text-2xl font-extrabold">{ar ? 'اليوم يومك! 🎉' : 'Today is the day! 🎉'}</p> : (
            <div className="mt-1 flex flex-wrap gap-2" dir={ar ? 'rtl' : 'ltr'}>
              {parts.map(([v, a, e]) => <div key={e} className="min-w-14 rounded-xl bg-white/10 px-2 py-1 text-center"><p className="text-2xl font-extrabold tabular-nums leading-tight text-gold-400">{num(v, lang)}</p><p className="text-xs text-white/70">{ar ? a : e}</p></div>)}
            </div>
          )}
          <p className="mt-1.5 text-xs text-white/60">{ar ? `برج الجامعة يتعبّى كل ما قرّب الحفل (${num(pct, lang)}٪)` : `The tower fills as the day gets closer (${pct}%)`}</p>
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        {onLive && (ceremonyPhase(now, ceremony) === 'live'
          ? <button onClick={onLive} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#c43c3c] text-sm font-extrabold text-white"><span className="size-2 animate-pulse rounded-full bg-white" aria-hidden />{ar ? 'الحفل بدأ · شاهد البث' : 'On now · watch'}</button>
          : <button onClick={onLive} className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-white/15 text-sm font-extrabold text-white ring-1 ring-white/25">{ar ? 'البث · يبدأ وقت الحفل' : 'Stream · starts at the ceremony'}</button>)}
        {onTry && <button onClick={onTry} className="min-h-11 flex-1 rounded-xl bg-white/15 text-sm font-extrabold text-white">{ar ? '🎬 جرّب يوم الحفل' : '🎬 Preview the day'}</button>}
      </div>
    </div>
  );
}

/** Batch numbers from the organizers' colleges file: totals, per college, guests. */
export function Stats({ lang, college }: { lang: Lang; college?: string }) {
  const ar = lang === 'ar';
  const cols = (collegesDoc as { colleges: { code: string; name: { ar: string; en: string }; color: string; counts: Record<string, number> }[] }).colleges
    .map((c) => ({ ...c, n: Object.values(c.counts).reduce((a, b) => a + b, 0), f: (c.counts.FB ?? 0) + (c.counts.FG ?? 0) })).sort((a, b) => b.n - a.n);
  const max = Math.max(...cols.map((c) => c.n));
  const women = cols.reduce((a, c) => a + c.f, 0);
  const tiles: [number, string, string][] = [[BATCH_TOTAL, 'خريج وخريجة', 'graduates'], [BATCH_TOTAL * 2, 'دعوة مجانية للأهل', 'free family invitations'], [cols.length, 'كليات', 'colleges']];
  return (
    <section id="stats" aria-labelledby="stats-h" className="mt-8 scroll-mt-28">
      <h2 id="stats-h" className="text-lg font-extrabold">{ar ? 'الدفعة ٥٧ بالأرقام' : 'Class of 57 in numbers'}</h2>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {tiles.map(([v, a, e]) => <div key={e} className="rounded-2xl bg-card p-3 text-center shadow-sm ring-1 ring-black/5"><p className="text-xl font-extrabold text-brand-700 tabular-nums">{num(v, lang)}</p><p className="text-xs leading-tight text-ink-600">{ar ? a : e}</p></div>)}
      </div>
      <ul className="mt-3 space-y-2 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-black/5">
        {cols.map((c) => (
          <li key={c.code}>
            <div className="flex justify-between text-xs"><span className={c.code === college ? 'font-extrabold text-brand-700' : 'font-semibold'}>{ar ? c.name.ar : c.name.en}{c.code === college ? (ar ? ' · كليتك' : ' · your college') : ''}</span><span className="tabular-nums text-ink-600">{num(c.n, lang)}</span></div>
            <div className="mt-1 h-2 overflow-hidden rounded-full bg-black/5"><motion.div className="h-full rounded-full" style={{ background: c.color, opacity: !college || c.code === college ? 1 : 0.55 }} initial={{ width: 0 }} whileInView={{ width: `${(100 * c.n) / max}%` }} viewport={{ once: true }} transition={{ duration: 0.8 }} /></div>
          </li>
        ))}
        <li className="pt-1 text-xs text-ink-600">{ar ? `منهم ${num(women, lang)} خريجة · ألوان الكليات الرسمية · الأرقام من ملف المنظمين (تقريبية)` : `${women.toLocaleString('en')} of them women · official college colours · numbers from the organizers' file (approximate)`}</li>
      </ul>
    </section>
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
      <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(70% 45% at 50% 0%, #177782 0%, transparent 70%), radial-gradient(50% 30% at 50% 105%, #f0ba4f30 0%, transparent 70%)' }} />
      <button onClick={onClose} className="absolute end-4 top-4 z-10 min-h-10 rounded-full px-3 text-sm text-white/70 hover:bg-white/10">{L('إغلاق', 'Close')}</button>
      <AnimatePresence mode="wait">
        {phase !== 'thanks' ? (
          <motion.div key="toss" exit={{ opacity: 0 }} className="relative flex flex-1 flex-col items-center justify-end pb-16 text-center">
            <motion.h2 animate={{ opacity: phase === 'ready' ? 1 : 0 }} className="absolute top-[16%] px-6 text-3xl font-extrabold leading-snug">
              {L('أكملت جميع الخطوات!', 'You finished every step!')}<br /><span className="text-gold-400">{L('ارمِ قبعتك 🎓', 'Throw your cap 🎓')}</span>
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
      <FastMatrix cols={30} rows={1} fill={1} className="mt-5 h-6 w-48" seed={3} />
      <h2 className="mt-6 text-4xl font-extrabold">{L('شكرًا KFUPM 💚', 'Thank you, KFUPM 💚')}</h2>
      <p className="mt-3 text-white/80">{L(`${num(years, lang)} ${yearsWord(years, true)}، وهذه النهاية التي تستحقها يا ${nameIn(grad.name, lang).split(' ')[0]}.`, `${years} ${yearsWord(years, false)}, and this is the ending you earned, ${nameIn(grad.name, lang).split(' ')[0]}.`)}</p>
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
      <button onClick={onCard} className="mt-8 min-h-14 w-full rounded-2xl bg-gold-500 text-lg font-extrabold text-brand-900 shadow-xl">{L('🎓 بطاقة تخرجك ومشاركتها', '🎓 Your graduation card, share it')}</button>
    </motion.div>
  );
}
