'use client';
import LangButton from '@/components/ui/LangButton';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { UniWordmark } from '../journey/GradId';
import GradSky from '../ui/GradSky';
import { sfx } from '@/lib/sound';
import { CalendarCheck, Camera, ChevronLeft, ChevronRight, GraduationCap, HeartHandshake, Map as MapIcon, Megaphone, Radio, ShoppingBag, Ticket, type LucideIcon } from 'lucide-react';
import { tx, type Lang, type Text } from '@/lib/i18n';

export interface FlowDoc { phases: { id: string; name: Text; color: string; steps: { icon: string; when: string; title: Text; sub: Text }[] }[] }

/** Slide 1: the three phases orbit the cap in the centre. */
const PHASES: { Icon: LucideIcon; t: Text; s: Text }[] = [
  { Icon: CalendarCheck, t: { ar: 'قبل الحفل', en: 'Before' }, s: { ar: '٦ خطوات', en: '6 steps' } },
  { Icon: GraduationCap, t: { ar: 'يوم الحفل', en: 'On the day' }, s: { ar: '٥ خطوات', en: '5 steps' } },
  { Icon: HeartHandshake, t: { ar: 'بعد الحفل', en: 'After' }, s: { ar: 'خطوة واحدة', en: '1 step' } },
];
/** Slide 2: the services, as tiles that fly out from the centre. */
const TILES: { Icon: LucideIcon; t: Text }[] = [
  { Icon: Ticket, t: { ar: 'تذاكري', en: 'My tickets' } },
  { Icon: MapIcon, t: { ar: 'الخرائط', en: 'Maps' } },
  { Icon: Radio, t: { ar: 'البث المباشر', en: 'Live stream' } },
  { Icon: Camera, t: { ar: 'صوري', en: 'My photos' } },
  { Icon: Megaphone, t: { ar: 'أعلن تخرجك', en: 'Announce it' } },
  { Icon: ShoppingBag, t: { ar: 'المتجر', en: 'Store' } },
];
/** Slide: the questions students really ask; every one is answered inside. Three calm rows drifting slowly. */
const QS: string[][] = [
  ['متى أستلم الرداء والقبعة؟', 'كيف أحجز موعد صورة التخرج؟', 'كيف أحجز تذاكر لأهلي؟', 'كم تذكرة إضافية يمكنني شراؤها؟', 'متى البروفة وأين؟'],
  ['أين أوقف سيارتي؟', 'أي حافلة أركب إلى الاستاد؟', 'ماذا ألبس يوم الحفل؟', 'من أي بوابة أدخل؟', 'متى أصل إلى مكان التجمع؟'],
  ['أين يجلس أهلي؟', 'متى دوري في المسيرة؟', 'كيف أجد أهلي بعد الحفل؟', 'أين أشاهد البث؟', 'متى تصلني صوري؟'],
];
const QS_EN: string[][] = [
  ['When do I get my gown?', 'How do I book my photo?', 'How do I get tickets for family?', 'How many extra tickets can I buy?', 'When is the rehearsal?'],
  ['Where do I park?', 'Which bus goes to the stadium?', 'What do I wear?', 'Which gate do I use?', 'When do I gather?'],
  ['Where does my family sit?', 'When is my turn to march?', 'How do I find my family after?', 'Where is the live stream?', 'When do I get my photos?'],
];
const SLIDES: { id: string; name: Text; lead: Text }[] = [
  { id: 'questions', name: { ar: 'عندك أسئلة؟', en: 'Got questions?' }, lead: { ar: 'كلها لها جواب هنا، في مكانها وفي وقتها.', en: 'Every one is answered here, in the right place at the right time.' } },
  { id: 'steps', name: { ar: 'خطوات تخرجك', en: 'Your graduation steps' }, lead: { ar: '١٢ خطوة واضحة، خطوة واحدة في كل مرة.', en: '12 clear steps, one at a time.' } },
  { id: 'services', name: { ar: 'كل خدمات الحفل', en: 'Every ceremony service' }, lead: { ar: 'في مكان واحد، على جوالك.', en: 'In one place, on your phone.' } },
];

/** First visit: a welcome screen, then two short explainer slides. Skippable at any time, like any app. */
export default function Intro({ lang, setLang, onDone, doc }: { lang: Lang; setLang: (l: Lang) => void; onDone: () => void; doc: FlowDoc }) {
  const reduce = useReducedMotion();
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  void doc;
  const [i, setI] = useState(0); // 0 = welcome, 1..n = slides
  const [dir, setDir] = useState(1);
  const n = SLIDES.length;
  const last = i === n;
  const next = () => { sfx.tick(); if (last) onDone(); else { setDir(1); setI(i + 1); } };
  const back = () => { if (i > 0) { setDir(-1); setI(i - 1); } };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) || e.key === (ar ? 'ArrowLeft' : 'ArrowRight')) next();
      if (e.key === (ar ? 'ArrowRight' : 'ArrowLeft')) back();
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  // Swipe sideways like any app: towards reading direction = next.
  const x0 = useRef<number | null>(null);
  const swipe = (dx: number) => { if (Math.abs(dx) < 60) return; const fwd = ar ? dx > 0 : dx < 0; if (fwd) next(); else back(); };
  const slide = reduce ? {} : {
    initial: { opacity: 0, x: (ar ? -60 : 60) * dir }, animate: { opacity: 1, x: 0 }, exit: { opacity: 0, x: (ar ? 60 : -60) * dir },
    transition: { type: 'spring' as const, stiffness: 160, damping: 22 },
  };
  const pop = (k: number) => (reduce ? {} : { initial: { opacity: 0, scale: 0.4 }, animate: { opacity: 1, scale: 1 }, transition: { delay: 0.15 + k * 0.08, type: 'spring' as const, stiffness: 220, damping: 16 } });

  return (
    <motion.div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-brand-900 text-white" exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="flow-title"
      onTouchStart={(e) => { x0.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { const a = x0.current; x0.current = null; if (a !== null) swipe(e.changedTouches[0].clientX - a); }}>
      <GradSky />
      <div className="relative mx-auto flex w-full max-w-md items-center justify-between px-5 pt-4">
        <LangButton lang={lang} setLang={setLang} onDark />
        {!last && <button onClick={onDone} className="min-h-10 rounded-full px-3.5 text-sm font-semibold text-white/85 ring-1 ring-white/25 hover:bg-white/10">{L('تخطَّ', 'Skip')}</button>}
      </div>

      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6">
        <AnimatePresence mode="wait" custom={dir}>
          {i === 0 && (
            <motion.div key="welcome" {...slide} className="flex flex-col items-center text-center">
              <motion.div initial={reduce ? false : { scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 140, damping: 14 }}>
                <UniWordmark className="h-11" />
              </motion.div>
              <h1 id="flow-title" className="mt-7 text-4xl font-extrabold leading-tight">{L('حفل تخرج الدفعة ٥٧', 'Class of 57 Graduation')}</h1>
              <p className="mt-3 text-lg font-bold text-gold-400">{L('الخميس ١٥ أبريل ٢٠٢٧ · ٨:٠٠ مساءً', 'Thursday 15 April 2027 · 8:00 PM')}</p>
              <p className="mt-2 text-base text-white/80">{L('استاد الجامعة · الظهران', 'University stadium · Dhahran')}</p>
            </motion.div>
          )}

          {i === 1 && (
            <motion.div key="questions" {...slide} className="-mx-6 flex flex-col items-center text-center">
              <div dir="ltr" className="w-full space-y-3 overflow-hidden py-2 [mask-image:linear-gradient(to_right,transparent,black_12%,black_88%,transparent)]" aria-hidden>
                {(ar ? QS : QS_EN).map((row, r) => (
                  <motion.div key={r} dir="ltr" className="flex w-max gap-2.5"
                    animate={reduce ? undefined : { x: r % 2 ? ['-50%', '0%'] : ['0%', '-50%'] }}
                    transition={{ repeat: Infinity, duration: 38 + r * 6, ease: 'linear' }}>
                    {[...row, ...row].map((q, k) => (
                      <span key={k} dir={ar ? "rtl" : "ltr"} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold ring-1 ${r === 1 ? 'bg-gold-500 text-brand-900 ring-gold-400' : 'bg-white/10 text-white/90 ring-white/15'}`}>{q}</span>
                    ))}
                  </motion.div>
                ))}
              </div>
              <h1 id="flow-title" className="mt-8 px-6 text-3xl font-extrabold">{tx(SLIDES[0].name, lang)}</h1>
              <p className="mt-2 px-6 text-base text-white/80">{tx(SLIDES[0].lead, lang)}</p>
            </motion.div>
          )}

          {i === 2 && (
            <motion.div key="steps" {...slide} className="flex flex-col items-center text-center">
              {/* Orbit: the cap in the centre, the three phases around it. */}
              <div className="relative size-72" aria-hidden>
                <motion.div className="absolute inset-6 rounded-full border-2 border-dashed border-gold-400/40" animate={reduce ? undefined : { rotate: 360 }} transition={{ repeat: Infinity, duration: 40, ease: 'linear' }} />
                <motion.div {...pop(0)} className="octa absolute left-1/2 top-1/2 grid size-24 -translate-x-1/2 -translate-y-1/2 place-items-center bg-gold-500 text-brand-900">
                  <span className="text-center"><span className="block text-3xl font-extrabold leading-none">{L('١٢', '12')}</span><span className="text-sm font-bold">{L('خطوة', 'steps')}</span></span>
                </motion.div>
                {PHASES.map((p, k) => {
                  const a = (-90 + k * 120) * (Math.PI / 180);
                  return (
                    <motion.div key={k} {...pop(k + 1)} className="absolute flex w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center" style={{ left: `${50 + 40 * Math.cos(a)}%`, top: `${50 + 40 * Math.sin(a)}%` }}>
                      <span className="grid size-14 place-items-center rounded-full bg-white/10 ring-2 ring-gold-400/70 backdrop-blur"><p.Icon className="size-6" /></span>
                      <span className="mt-1 text-sm font-bold">{tx(p.t, lang)}</span>
                      <span className="text-xs text-white/75">{tx(p.s, lang)}</span>
                    </motion.div>
                  );
                })}
              </div>
              <h1 id="flow-title" className="mt-4 text-3xl font-extrabold">{tx(SLIDES[1].name, lang)}</h1>
              <p className="mt-2 text-base text-white/80">{tx(SLIDES[1].lead, lang)}</p>
            </motion.div>
          )}

          {i === 3 && (
            <motion.div key="services" {...slide} className="flex flex-col items-center text-center">
              <ul className="grid w-full grid-cols-3 gap-3" aria-label={L('خدمات الحفل', 'Ceremony services')}>
                {TILES.map((t, k) => (
                  <motion.li key={k} initial={reduce ? false : { opacity: 0, scale: 0.3, x: (1 - (k % 3)) * 60, y: (k < 3 ? 50 : -50) }} animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                    transition={{ delay: 0.1 + k * 0.07, type: 'spring', stiffness: 200, damping: 18 }}
                    className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl bg-white/[.08] ring-1 ring-white/15">
                    <span className="octa grid size-11 place-items-center bg-gold-500 text-brand-900"><t.Icon className="size-5" aria-hidden /></span>
                    <span className="text-sm font-bold leading-tight">{tx(t.t, lang)}</span>
                  </motion.li>
                ))}
              </ul>
              <h1 id="flow-title" className="mt-7 text-3xl font-extrabold">{tx(SLIDES[2].name, lang)}</h1>
              <p className="mt-2 text-base text-white/80">{tx(SLIDES[2].lead, lang)}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="relative mx-auto w-full max-w-md px-5 pb-8 pt-3">
        <div className="mb-4 flex justify-center gap-2" aria-hidden>
          {Array.from({ length: n + 1 }, (_, k) => <span key={k} className={`h-2 rounded-full transition-all ${k === i ? 'w-7 bg-gold-400' : 'w-2 bg-white/30'}`} />)}
        </div>
        <motion.button onClick={next} whileTap={{ scale: 0.97 }} autoFocus
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gold-500 text-lg font-extrabold text-brand-900 shadow-xl">
          {i === 0 ? L('ابدأ', 'Start') : last ? L('الدخول', 'Enter') : L('التالي', 'Next')}{ar ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
        </motion.button>
      </div>
    </motion.div>
  );
}
