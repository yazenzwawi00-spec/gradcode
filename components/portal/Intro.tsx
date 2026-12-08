'use client';
import LangButton from '@/components/ui/LangButton';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { UniWordmark } from '../journey/GradId';
import GradSky from '../ui/GradSky';
import { sfx } from '@/lib/sound';
import { ChevronLeft, ChevronRight, LifeBuoy, Map as MapIcon, MapPin, Radio, Route, Sparkles, Ticket, BadgeCheck, Bus, CalendarCheck, DoorOpen, Flag, Footprints, GraduationCap, HeartHandshake, Mail, Mic, Shirt, Share2, Users, type LucideIcon } from 'lucide-react';
import { num, tx, type Lang, type Text } from '@/lib/i18n';

export interface FlowDoc { phases: { id: string; name: Text; color: string; steps: { icon: string; when: string; title: Text; sub: Text }[] }[] }
const ICONS: Record<string, LucideIcon> = { check: BadgeCheck, gown: Shirt, ticket: Mail, rehearsal: CalendarCheck, gate: DoorOpen, gather: Users, enter: Footprints, start: Mic, march: GraduationCap, meet: HeartHandshake, bus: Bus, card: Share2 };

/** The intro tours the whole site: one slide per main part, each with a few plain rows. */
type Slide = { id: string; name: Text; lead: Text; Icon: LucideIcon; rows: { Icon: LucideIcon; title: Text; sub: Text }[] };
const TOUR: Slide[] = [
  { id: 'path', name: { ar: 'مسار تخرجك', en: 'Your graduation path' }, lead: { ar: 'كل ما عليك من اليوم حتى مغادرة الحفل، خطوة واحدة في كل مرة.', en: 'Everything you need to do, from today until you leave the ceremony, one step at a time.' }, Icon: Route, rows: [
    { Icon: CalendarCheck, title: { ar: 'قبل الحفل', en: 'Before' }, sub: { ar: 'أكّد حضورك، استلم زيّك، أرسل دعوات أهلك، احضر البروفة', en: 'Confirm, get your gown, invite family, attend the rehearsal' } },
    { Icon: GraduationCap, title: { ar: 'يوم الحفل', en: 'On the day' }, sub: { ar: 'الموقف، والحافلة، ومبنى التجمع، والقسم، والمسيرة', en: 'Parking, your bus, gathering, your seat, the march' } },
    { Icon: HeartHandshake, title: { ar: 'بعد الحفل', en: 'After' }, sub: { ar: 'غادر مع دفعة كليتك والتقِ بأهلك', en: 'Leave with your college wave and meet your family' } },
  ] },
  { id: 'map', name: { ar: 'خريطتك ومعالم الحفل', en: 'Your map and landmarks' }, lead: { ar: 'الجامعة والاستاد على خريطة واحدة، وكل زر ينقلك إلى المكان نفسه.', en: 'Campus and stadium on one map; every button opens the exact place.' }, Icon: MapIcon, rows: [
    { Icon: MapPin, title: { ar: 'خريطة الجامعة', en: 'Campus map' }, sub: { ar: 'المواقف والمباني ونقاط الحافلات، بـ 3D أو 2D', en: 'Parking, buildings and bus stops, in 3D or 2D' } },
    { Icon: DoorOpen, title: { ar: 'البوابات', en: 'Gates' }, sub: { ar: 'بوابات الجامعة للسيارات، وبوابات الاستاد للدخول إلى المدرج سيرًا', en: 'Campus gates for cars, stadium gates to walk in' } },
    { Icon: Users, title: { ar: 'داخل الاستاد', en: 'Inside the stadium' }, sub: { ar: 'المنصة والمدرجات ومكان كل كلية', en: 'Stage, stands and where each college sits' } },
  ] },
  { id: 'route', name: { ar: 'طريقك يوم الحفل', en: 'Your route on the day' }, lead: { ar: 'من سيارتك حتى مكانك، بمعالم تعرفها عند وصولك إليها.', en: 'From your car to your seat, by places you will recognize.' }, Icon: Footprints, rows: [
    { Icon: Bus, title: { ar: 'الموقف والحافلة', en: 'Parking and bus' }, sub: { ar: 'موقفك المعتمد وخط حافلتك للاستاد', en: 'Your lot and your bus line to the stadium' } },
    { Icon: Users, title: { ar: 'مبنى التجمع', en: 'Gathering building' }, sub: { ar: 'ارتدِ الرداء وانتظر النداء على كليتك', en: 'Put on your gown and wait for your college' } },
    { Icon: DoorOpen, title: { ar: 'البوابة والمقعد', en: 'Gate and seat' }, sub: { ar: 'بوابتك وصفك ومقعدك، وبعدها المسيرة', en: 'Your gate, row and seat, then the march' } },
  ] },
  { id: 'more', name: { ar: 'وكل ما تحتاج إليه', en: 'And everything else' }, lead: { ar: 'خدمات الحفل كلها في مكان واحد.', en: 'All ceremony services in one place.' }, Icon: Sparkles, rows: [
    { Icon: Ticket, title: { ar: 'تذاكري ومقاعد أهلي', en: 'Tickets and family seats' }, sub: { ar: 'دعواتك، وحجز مقاعد متجاورة لضيوفك', en: 'Your invitations and seats together for family' } },
    { Icon: Radio, title: { ar: 'البث والأخبار', en: 'Stream and news' }, sub: { ar: 'البث أثناء الحفل، وآخر الأخبار والتنبيهات', en: 'The stream during the ceremony, news and alerts' } },
    { Icon: LifeBuoy, title: { ar: 'قريب منك ومساعدة', en: 'Nearby and help' }, sub: { ar: 'ماء وحمامات وإسعاف، وأسئلة وتواصل مع اللجنة', en: 'Water, restrooms, first aid, FAQ and the committee' } },
  ] },
];

/**
 * First-visit tour of the whole site, one screen at a time:
 * welcome (your page for the ceremony) → graduation path → map and landmarks → route on the day → other services → into the site.
 */
export default function Intro({ lang, setLang, onDone, doc }: { lang: Lang; setLang: (l: Lang) => void; onDone: () => void; doc: FlowDoc }) {
  const reduce = useReducedMotion();
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [i, setI] = useState(0); // 0 = welcome, 1..n = phases
  void doc; // the ceremony timeline now lives in the graduation path; the intro tours the whole site
  const n = TOUR.length;
  const ph = i > 0 ? TOUR[i - 1] : null;
  const last = i === n;
  // The button always works. Only swipe/scroll waits a short read time, so a stray scroll does not skip a screen unread.
  const wait = i === 0 ? 1500 : 1200 + (ph?.rows.length ?? 0) * 450;
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(false); const t = setTimeout(() => setReady(true), wait); return () => clearTimeout(t); }, [i, wait]);
  const next = (bySwipe = false) => { if (bySwipe && !ready) return; sfx.tick(); if (last) onDone(); else { setDir(1); setI(i + 1); } };
  const back = () => { setDir(-1); setI(Math.max(0, i - 1)); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) || e.key === (ar ? 'ArrowLeft' : 'ArrowRight')) next();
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
    if (d > 0) next(true); else if (i > 0) back();
  };

  return (
    <motion.div className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-brand-900 text-white" exit={{ opacity: 0 }} role="dialog" aria-modal="true" aria-labelledby="flow-title">
      <GradSky />
      <div className="relative mx-auto flex w-full max-w-md items-center justify-between px-5 pt-4">
        {i > 0 ? <button onClick={back} className="min-h-10 rounded-full px-3 text-sm font-semibold text-white/80 hover:bg-white/10">{ar ? '→ رجوع' : '← Back'}</button> : <span />}
        <div className="flex items-center gap-2">
          <button onClick={onDone} className="min-h-10 rounded-full px-3.5 text-sm font-semibold text-white/85 ring-1 ring-white/25 hover:bg-white/10">{L('تخطَّ', 'Skip')}</button>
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
              <p className="mt-4 text-xl font-bold text-gold-400">{L('صفحتك لحفل التخرج: كل ما تحتاج إليه في مكان واحد', 'Your graduation page: everything you need, in one place')}</p>
              <p className="mt-3 text-white/75">{L('الخميس ١٥ أبريل ٢٠٢٧ · ٨:٠٠ مساءً', 'Thursday 15 April 2027 · 8:00 PM')}</p>
              <p className="mt-8 max-w-xs text-sm leading-relaxed text-white/70">{L('تعرّف على الموقع في أربع شاشات سريعة.', 'Here is what is inside, in four quick screens.')}</p>
            </motion.div>
          ) : (
            <motion.section key={ph.id} {...slide} className="pb-8 pt-6">
              <p className="text-sm font-semibold text-white/70">{L(`${num(i, lang)} من ${num(n, lang)}`, `${i} of ${n}`)}</p>
              <h1 id="flow-title" className="mt-2 flex items-center gap-3 text-3xl font-extrabold leading-tight">
                <span className="octa grid size-12 shrink-0 place-items-center bg-gold-500 text-brand-900"><ph.Icon className="size-6" strokeWidth={1.8} /></span>
                {tx(ph.name, lang)}
              </h1>
              <p className="mt-3 text-base leading-relaxed text-white/80">{tx(ph.lead, lang)}</p>
              <ul className="mt-6 space-y-3">
                {ph.rows.map((r, k) => (
                  <motion.li key={k} initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: reduce ? 0 : 0.15 + k * 0.12 }}
                    className="flex items-center gap-3 rounded-2xl bg-white/[.08] p-3.5 ring-1 ring-white/10">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10"><r.Icon className="size-5" aria-hidden /></span>
                    <span className="min-w-0 flex-1"><span className="block text-base font-semibold leading-snug">{tx(r.title, lang)}</span><span className="mt-0.5 block text-sm text-white/75">{tx(r.sub, lang)}</span></span>
                  </motion.li>
                ))}
              </ul>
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
        <motion.button onClick={() => next()} whileTap={{ scale: 0.97 }} autoFocus
          className="relative flex h-14 w-full items-center justify-center gap-2 overflow-hidden rounded-2xl bg-gold-500 text-lg font-extrabold text-brand-900 shadow-xl">
          <span className="relative flex items-center gap-2">
          {i === 0 ? L('ابدأ', 'Start') : last ? L('الدخول', "Let's go") : L(`التالي: ${tx(TOUR[i].name, lang)}`, `Next: ${tx(TOUR[i].name, lang)}`)}
          {ar ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
          </span>
        </motion.button>
      </div>
    </motion.div>
  );
}
