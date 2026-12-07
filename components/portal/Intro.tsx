'use client';
import LangButton from '@/components/ui/LangButton';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { UniWordmark } from '../journey/GradId';
import Aurora from '../ui/Aurora';
import { sfx } from '@/lib/sound';
import { ChevronLeft, ChevronRight, BadgeCheck, Bus, CalendarCheck, DoorOpen, Flag, Footprints, GraduationCap, HeartHandshake, Mail, Mic, Shirt, Share2, Users, type LucideIcon } from 'lucide-react';
import { num, tx, type Lang, type Text } from '@/lib/i18n';

export interface FlowDoc { phases: { id: string; name: Text; color: string; steps: { icon: string; when: string; title: Text; sub: Text }[] }[] }
const ICONS: Record<string, LucideIcon> = { check: BadgeCheck, gown: Shirt, ticket: Mail, rehearsal: CalendarCheck, gate: DoorOpen, gather: Users, enter: Footprints, start: Mic, march: GraduationCap, meet: HeartHandshake, bus: Bus, card: Share2 };

/**
 * "How the ceremony runs", told one screen at a time so it feels interactive:
 * a welcome screen → before the ceremony → ceremony day → after the ceremony → into the site.
 */
export default function Intro({ lang, setLang, onDone, doc }: { lang: Lang; setLang: (l: Lang) => void; onDone: () => void; doc: FlowDoc }) {
  const reduce = useReducedMotion();
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [i, setI] = useState(0); // 0 = welcome, 1..n = phases
  const n = doc.phases.length;
  const ph = i > 0 ? doc.phases[i - 1] : null;
  const last = i === n;
  // The button wakes up after a short read time (longer on screens with more steps), so nobody taps through unread.
  const wait = i === 0 ? 1500 : 1200 + (ph?.steps.length ?? 0) * 450;
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(false); const t = setTimeout(() => setReady(true), wait); return () => clearTimeout(t); }, [i, wait]);
  const [returning, setReturning] = useState(false);
  useEffect(() => { try { setReturning(!!localStorage.getItem('gc-intro')); } catch { /* blocked */ } }, []);
  const next = () => { if (!ready) return; sfx.tick(); if (last) onDone(); else { setDir(1); setI(i + 1); } };
  const back = () => { setDir(-1); setI(Math.max(0, i - 1)); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === (ar ? 'ArrowLeft' : 'ArrowRight')) next();
      if (e.key === (ar ? 'ArrowRight' : 'ArrowLeft')) back();
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  const fmt = (iso: string, withTime: boolean) => new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { timeZone: 'Asia/Riyadh', ...(withTime ? { hour: 'numeric', minute: '2-digit' } : { day: 'numeric', month: 'short' }) }).format(new Date(iso));
  // Moving between screens feels like scrolling: forward slides up, back slides down, with a soft blur.
  const [dir, setDir] = useState(1);
  const slide = reduce ? {} : {
    initial: { opacity: 0, y: 70 * dir, filter: 'blur(6px)' }, animate: { opacity: 1, y: 0, filter: 'blur(0px)' },
    exit: { opacity: 0, y: -70 * dir, filter: 'blur(6px)' }, transition: { type: 'spring' as const, stiffness: 120, damping: 20, mass: 0.9 },
  };
  // Scroll or swipe up = next (only once the button is ready), down = back. Content that is taller than the screen scrolls first.
  const box = useRef<HTMLDivElement>(null);
  const touchY = useRef<number | null>(null);
  const lock = useRef(0);
  const atEnd = (d: number) => { const b = box.current; if (!b) return true; return d > 0 ? b.scrollTop + b.clientHeight >= b.scrollHeight - 4 : b.scrollTop <= 4; };
  const gesture = (d: number) => {
    if (Date.now() < lock.current || !atEnd(d)) return;
    lock.current = Date.now() + 700;
    if (d > 0) next(); else if (i > 0) back();
  };

  return (
    <motion.div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-brand-900 text-white" exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="flow-title">
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60" style={{ background: 'radial-gradient(60% 40% at 50% 0%, #00843d 0%, transparent 70%), radial-gradient(40% 30% at 90% 100%, #d4af3755 0%, transparent 70%)' }} />
      <Aurora opacity={0.85} />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-brand-900/20 to-brand-900/75" />
      <div className="relative mx-auto flex w-full max-w-md items-center justify-between px-5 pt-4">
        {i > 0 ? <button onClick={back} className="min-h-10 rounded-full px-3 text-sm font-semibold text-white/80 hover:bg-white/10">{ar ? '→ رجوع' : '← Back'}</button> : <span />}
        <div className="flex items-center gap-2">
          {(returning || i === n) && <button onClick={onDone} className="min-h-10 rounded-full px-3 text-sm text-white/60 hover:bg-white/10">{L('تخطَّ', 'Skip')}</button>}
          <LangButton lang={lang} setLang={setLang} onDark />
        </div>
      </div>

      <div ref={box} className="relative mx-auto flex w-full max-w-md flex-1 flex-col overflow-y-auto overscroll-contain px-5"
        onWheel={(e) => { if (Math.abs(e.deltaY) > 25) gesture(Math.sign(e.deltaY)); }}
        onTouchStart={(e) => { touchY.current = e.touches[0].clientY; }}
        onTouchEnd={(e) => { const y0 = touchY.current; touchY.current = null; if (y0 === null) return; const dy = y0 - e.changedTouches[0].clientY; if (Math.abs(dy) > 60) gesture(Math.sign(dy)); }}>
        <AnimatePresence mode="wait">
          {!ph ? (
            <motion.div key="welcome" {...slide} className="flex flex-1 flex-col items-center justify-center pb-10 text-center">
              <motion.div initial={reduce ? false : { scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 140, damping: 14 }}>
                <UniWordmark className="h-12" />
              </motion.div>
              <p className="mt-5 text-sm text-gold-400">{L('جامعة الملك فهد للبترول والمعادن', 'King Fahd University of Petroleum & Minerals')}</p>
              <h1 id="flow-title" className="mt-2 text-4xl font-extrabold leading-tight">{L('حفل تخرج الدفعة ٥٧', 'Class of 57 Graduation')}</h1>
              <p className="mt-3 text-white/75">{L('الخميس ١٥ أبريل ٢٠٢٧ · ٨:٠٠ مساءً', 'Thursday 15 April 2027 · 8:00 PM')}</p>
              <p className="mt-8 max-w-xs text-sm leading-relaxed text-white/70">{L('خلّنا نوريك كيف يمشي الحفل، خطوة بخطوة.', 'Let us show you how the ceremony goes, step by step.')}</p>
            </motion.div>
          ) : (
            <motion.section key={ph.id} {...slide} className="pb-8 pt-6">
              <p className="text-sm font-semibold text-white/60">{L(`${num(i, lang)} من ${num(n, lang)}`, `${i} of ${n}`)}</p>
              <h1 id="flow-title" className="mt-1 inline-flex items-center gap-2 text-3xl font-extrabold">
                <span className="grid size-10 place-items-center rounded-2xl" style={{ background: ph.color, color: ph.id === 'during' ? '#053d22' : '#fff' }}><Flag className="size-5" /></span>
                {tx(ph.name, lang)}
              </h1>
              <ol className="relative mt-6 space-y-3 border-s-2 ps-5" style={{ borderColor: `${ph.color}88` }}>
                {ph.steps.map((st, k) => {
                  const Icon = ICONS[st.icon] ?? Flag;
                  return (
                    <motion.li key={st.icon} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.15 + k * 0.12 }} className="relative">
                      <span className="absolute -start-[31px] top-4 grid size-5 place-items-center rounded-full ring-4 ring-brand-900" style={{ background: ph.color }} />
                      <div className="flex items-center gap-3 rounded-2xl bg-white/[.08] p-3.5 ring-1 ring-white/10">
                        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10"><Icon className="size-5" /></span>
                        <span className="min-w-0 flex-1"><span className="block font-semibold leading-snug">{tx(st.title, lang)}</span><span className="mt-0.5 block text-xs text-white/65">{tx(st.sub, lang)}</span></span>
                        <span className="shrink-0 rounded-lg bg-white/10 px-2 py-1 text-xs font-semibold text-gold-400">{fmt(st.when, ph.id !== 'before')}</span>
                      </div>
                    </motion.li>
                  );
                })}
              </ol>
            </motion.section>
          )}
        </AnimatePresence>
      </div>

      <div className="relative mx-auto w-full max-w-md px-5 pb-7 pt-3">
        {/* progress dots: welcome + one per phase */}
        <div className="mb-4 flex justify-center gap-2" aria-hidden>
          {Array.from({ length: n + 1 }, (_, k) => <span key={k} className={`h-2 rounded-full transition-all ${k === i ? 'w-7 bg-gold-400' : k < i ? 'w-2 bg-gold-400/60' : 'w-2 bg-white/25'}`} />)}
        </div>
        <p aria-hidden className={`mb-2 flex items-center justify-center gap-1 text-xs text-white/55 transition-opacity duration-500 ${ready ? 'opacity-100' : 'opacity-0'}`}>
          <motion.span animate={reduce ? undefined : { y: [0, -4, 0] }} transition={{ repeat: Infinity, duration: 1.6 }}>↑</motion.span>{L('اسحب لفوق أو اضغط الزر', 'Swipe up or tap the button')}
        </p>
        <motion.button onClick={next} whileTap={ready ? { scale: 0.97 } : undefined} autoFocus aria-disabled={!ready}
          className={`relative flex h-14 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl text-lg font-extrabold shadow-xl transition-colors ${ready ? 'bg-gold-500 text-brand-900' : 'bg-white/15 text-white/70'}`}>
          {/* fills up while you read, then the button lights up */}
          {!ready && <motion.span key={i} aria-hidden className="absolute inset-y-0 start-0 bg-gold-500/45" initial={{ width: '0%' }} animate={{ width: '100%' }} transition={{ duration: wait / 1000, ease: 'linear' }} />}
          <span className="relative flex items-center gap-2">
          {i === 0 ? L('ابدأ', 'Start') : last ? L('يلا ندخل', "Let's go") : L(`التالي: ${tx(doc.phases[i].name, lang)}`, `Next: ${tx(doc.phases[i].name, lang)}`)}
          {ar ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
          </span>
        </motion.button>
      </div>
    </motion.div>
  );
}
