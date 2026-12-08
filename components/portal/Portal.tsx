'use client';
import LangButton from '@/components/ui/LangButton';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import type { Lang } from '@/lib/i18n';
import type { CollegesDoc, StadiumDoc } from '@/lib/stadium';
import type { JStation } from '@/lib/journey';
import type { Grad } from '@/lib/personalize';
import Journey from '../journey/Journey';
import GuidedJourney, { type ContactsDoc, type MessagesDoc } from '../journey/GuidedJourney';
import AuthFlow from './AuthFlow';
import TeamSpace from './TeamSpace';
import VisitorGuide, { VisitorPicker } from './VisitorGuide';
import { useLive } from '../live/useLive';
import ThemeButton from '../ui/ThemeButton';
import Intro, { type FlowDoc } from './Intro';
import Tour from './Tour';
import CampusMap, { useMapLang } from '../live/CampusMap';
import About from './About';
import { todaysStation } from '@/lib/journey';
import { tx } from '@/lib/i18n';
import { AnimatePresence } from 'motion/react';
import { smooth } from '@/lib/transition';
import { ArrowLeft, ArrowRight, Compass, GraduationCap, ListOrdered, Map as MapIcon, PlayCircle, Sparkles, Users, type LucideIcon } from 'lucide-react';
import { LiveBanner, LiveHealthBar, LiveStatus } from '../live/LiveBanner';
import type { PlacesDoc } from '../live/LiveControl';
import type { ServicesDoc } from '../journey/Nearby';
import { UniWordmark } from '../journey/GradId';
import GradLoader from '../ui/GradLoader';
import type { DemoGrad, DemoPick } from '@/lib/demo';
import DemoOnboard from './DemoOnboard';
import type { BookletEntry } from '../live/Booklet';
import BlurText from '../bits/BlurText';
import LightRays from '../bits/LightRays';
import StarBorder from '../bits/StarBorder';
import { useReducedMotion } from 'motion/react';
import { api, mkT, Shell, type Account, type TeamsDoc, type VisitorsDoc } from './shared';

type View = 'home' | 'grad' | 'org' | 'visitor' | 'family' | 'vip' | 'journey' | 'team' | 'about' | 'map';
const VIEWS: View[] = ['home', 'grad', 'org', 'visitor', 'family', 'vip', 'journey', 'team', 'about', 'map'];

export interface PortalProps {
  stations: JStation[]; colleges: CollegesDoc; stadium: StadiumDoc; teams: TeamsDoc; visitors: VisitorsDoc;
  demo: { grads?: DemoGrad[]; pool?: DemoPick[]; grad: string; notGrad: string; org: string; notOrg: string }; serverNow: string;
  places: PlacesDoc; booklet: BookletEntry[]; flow: FlowDoc; contacts: ContactsDoc; messages: MessagesDoc; services: ServicesDoc;
}

/** Home page: "Graduation ceremony 57" with three doors: graduate, visitor, organizer. */
export default function Portal(p: PortalProps) {
  const [lang, setLangState] = useState<Lang>('ar');
  const [view, setView] = useState<View>('home');
  const [me, setMe] = useState<{ account: Account; graduate: Grad | null } | null>(null);
  // The home page is rendered on the server, so it appears before any script loads.
  const [ready, setReady] = useState(true);
  const [intro, setIntro] = useState(false);
  const [tour, setTour] = useState(false);
  const [role, setRole] = useState<string | null>(null);
  const [isDemo, setIsDemo] = useState(false);
  useEffect(() => { try { setIsDemo(!!localStorage.getItem('gc-demo')); } catch { /* blocked */ } }, []);
  const t = mkT(lang);
  const { live, act, health, lastOk, retry } = useLive();
  const banner = <><LiveHealthBar health={health} lastOk={lastOk} retry={retry} lang={lang} /><LiveBanner live={live} lang={lang} /></>;
  const [dateOverride, setDateOverride] = useState<string | null>(null);
  /** Graduate view: null = the simple guide; a station id = the detailed page opened on that station. */
  const [detail, setDetail] = useState<string | null>(null);
  const now = dateOverride ? new Date(dateOverride) : new Date();

  const go = useCallback((v: View) => {
    smooth(() => setView(v));
    if (['grad', 'org', 'family', 'vip', 'visitor'].includes(v)) { setRole(v); try { localStorage.setItem('gc-role', v); } catch { /* blocked */ } }
    try { history.pushState(null, '', v === 'home' ? window.location.pathname + window.location.search : `#${v}`); } catch { /* sandboxed */ }
    window.scrollTo({ top: 0 });
  }, []);
  const setLang = useCallback((l: Lang) => { setLangState(l); localStorage.setItem('gc-lang', l); }, []);
  useMapLang(setLang);

  useEffect(() => {
    const l = new URLSearchParams(window.location.search).get('lang') ?? localStorage.getItem('gc-lang');
    setLangState(l === 'en' ? 'en' : 'ar');
    setRole(localStorage.getItem('gc-role'));
    const q = new URLSearchParams(window.location.search); const d = q.get('now') ?? q.get('date');
    // ?now=2027-04-15T19:30 travels the whole site in time.
    if (d && !Number.isNaN(Date.parse(d))) setDateOverride(d);
    if (!localStorage.getItem('gc-intro') && !window.location.hash) setIntro(true);
    const fromHash = () => { const h = window.location.hash.slice(1) as View; setView(VIEWS.includes(h) ? h : 'home'); };
    fromHash();
    window.addEventListener('popstate', fromHash);
    // Most visitors are not signed in: show the page at once and check the session in the background.
    // Only someone who signed in on this device waits for the check, so they land straight on their page.
    let signedHint = false; try { signedHint = !!localStorage.getItem('gc-signed'); } catch { /* blocked */ }
    if (signedHint) setReady(false);
    api<{ account: Account | null; graduate: Grad | null }>('me').then((r) => {
      if (r.ok && r.data.account) {
        setMe(r.data as { account: Account; graduate: Grad | null });
        const h = window.location.hash.slice(1);
        if (!h || h === 'grad' || h === 'org') setView(r.data.account.role === 'GRAD' ? 'journey' : 'team');
        try { localStorage.setItem('gc-signed', '1'); } catch { /* blocked */ }
      } else { try { localStorage.removeItem('gc-signed'); } catch { /* blocked */ } }
      setReady(true);
    });
    return () => window.removeEventListener('popstate', fromHash);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);

  const logout = async () => { await api('logout', {}); try { localStorage.removeItem('gc-signed'); localStorage.removeItem('gc-demo'); } catch { /* blocked */ } setIsDemo(false); setMe(null); go('home'); };
  // Demo mode: fictional account, no phone or password, with a clear "preview" badge while it is on.
  const [demoErr, setDemoErr] = useState('');
  const [onboard, setOnboard] = useState(false);
  const tryDemo = async (r: 'GRAD' | 'ORGANIZER', pick?: string) => {
    setDemoErr('');
    if (r === 'GRAD' && !pick && p.demo.pool?.length) { setOnboard(true); return; }
    setOnboard(false);
    const res = await api<{ account: Account; graduate: unknown }>('demo', { role: r, id: r === 'GRAD' ? pick ?? p.demo.grads?.[0]?.id : p.demo.org });
    if (!res.ok) { setDemoErr(t('تعذّر فتح الحساب التجريبي. تحقق من الاتصال ثم حاول مرة أخرى.', 'Could not open the demo account. Check your connection and try again.')); return; }
    try { localStorage.setItem('gc-demo', '1'); } catch { /* blocked */ }
    setIsDemo(true); signedIn(res.data);
  };
  const signedIn = (r: { account: Account; graduate: unknown }) => { try { localStorage.setItem('gc-signed', '1'); } catch { /* blocked */ } setMe(r as { account: Account; graduate: Grad | null }); go(r.account.role === 'GRAD' ? 'journey' : 'team'); };

  if (!ready) return <Skeleton />;
  const doneIntro = () => { setIntro(false); try { localStorage.setItem('gc-intro', '1'); } catch { /* blocked */ } };
  const demoBadge = isDemo && me ? <DemoBadge lang={lang} onExit={logout} /> : null;
  const introEl = <><AnimatePresence>{intro && <Intro lang={lang} setLang={setLang} onDone={doneIntro} doc={p.flow} />}</AnimatePresence><AnimatePresence>{onboard && p.demo.pool && <DemoOnboard lang={lang} pool={p.demo.pool} colleges={p.colleges} onPick={(id) => tryDemo('GRAD', id)} onClose={() => setOnboard(false)} />}</AnimatePresence>{tour && <Tour lang={lang} onClose={() => setTour(false)} />}</>;

  // Logged-in graduate → the journey page (the main product).
  if (view === 'journey' && me?.account.role === 'GRAD' && me.graduate) {
    if (detail === null) return <>{demoBadge}<GuidedJourney stations={p.stations} grad={me.graduate} serverNow={p.serverNow} contacts={p.contacts} messages={p.messages} lang={lang} setLang={setLang}
      preview={dateOverride} setPreview={setDateOverride} onDetails={setDetail} places={p.places} stadium={p.stadium} services={p.services} onHome={() => go('home')} onExit={logout} live={live} /></>;
    return <Journey key={detail} stations={p.stations} colleges={p.colleges} stadium={p.stadium} samples={[]} initialGrad={null} startAt={detail} onSimple={() => setDetail(null)} onPreview={setDateOverride}
      serverNow={p.serverNow} grad={me.graduate} onExit={logout} live={live} onHome={() => go('home')} onLang={setLang} initialDate={dateOverride} />;
  }
  const logoutBtn = me && <button onClick={logout} className="rounded-full border border-black/10 px-3 py-1.5 text-xs font-medium text-ink-600 hover:bg-card">{t('تسجيل خروج', 'Log out')}</button>;
  const shell = { lang, setLang, banner, onBack: () => go(view === 'family' || view === 'vip' ? 'visitor' : 'home') };

  if (view === 'team' && me?.account.role === 'ORGANIZER') {
    return <Shell lang={lang} setLang={setLang} banner={banner} onBack={() => go('home')} title={t('صفحة الفريق', 'Team page')} subtitle={`${me.account.first_name} ${me.account.last_name}`} right={logoutBtn}>
      {demoBadge}<TeamSpace lang={lang} account={me.account} doc={p.teams} now={now} live={live} act={act} colleges={p.colleges} places={p.places} /></Shell>;
  }
  if (view === 'grad' || view === 'org' || view === 'journey' || view === 'team') {
    const role = view === 'grad' || view === 'journey' ? 'GRAD' : 'ORGANIZER';
    return <Shell {...shell} title={role === 'GRAD' ? t('بوابة الخريج', 'Graduate portal') : t('بوابة المنظمين', 'Organizer portal')} subtitle={t('حفل تخرج الدفعة ٥٧', 'Batch 57 graduation')}>
      <div className="mx-auto max-w-md"><AuthFlow key={role} role={role} lang={lang} teams={p.teams.teams} onIn={signedIn}
        demo={role === 'GRAD' ? { yes: p.demo.grad, no: p.demo.notGrad, grads: p.demo.grads } : { yes: p.demo.org, no: p.demo.notOrg }} /></div></Shell>;
  }
  if (view === 'map') return <Shell {...shell} title={t('خريطة الجامعة', 'Campus map')} subtitle={t('المواقف والبوابات والخدمات', 'Parking, gates and services')}><CampusMap lang={lang} /></Shell>;
  if (view === 'about') return <Shell {...shell} title={t('عن المشروع', 'About the project')} subtitle="GradCode · GradXthon"><About lang={lang} /></Shell>;
  if (view === 'visitor') return <Shell {...shell} title={t('بوابة الزوار', 'Visitors')}><VisitorPicker lang={lang} doc={p.visitors} onPick={(id) => go(id as View)} /></Shell>;
  if (view === 'family' || view === 'vip') {
    return <Shell {...shell} trail={[t('الرئيسية', 'Home'), t('بوابة الزوار', 'Visitors')]} title={view === 'family' ? t('دليل أهالي الخريجين', "Families' guide") : t('دليل ضيوف الشرف', 'Guests of honor guide')} subtitle={t('حفل تخرج الدفعة ٥٧', 'Batch 57 graduation')}>
      <VisitorGuide lang={lang} doc={p.visitors} type={view} stadium={p.stadium} colleges={p.colleges} now={now} live={live} places={p.places} booklet={p.booklet} /></Shell>;
  }
  const sorted = [...p.stations].sort((a, b) => a.order - b.order);
  const todayIdx = todaysStation(sorted, now).index;
  const today = { station: sorted[Math.max(0, todayIdx)] };
  const next: { label: string; v: View } | null = me?.account.role === 'GRAD' ? { label: t(`رحلتك اليوم: ${tx(today.station.title, 'ar')}`, `Today: ${tx(today.station.title, 'en')}`), v: 'journey' }
    : me?.account.role === 'ORGANIZER' ? { label: t('افتح لوحة التحكم المباشر', 'Open the live control panel'), v: 'team' }
    : null; // no guessed role: visitors pick one of the three equal doors below
  return <>{introEl}<Home lang={lang} setLang={setLang} go={go} me={me} live={live} colleges={p.colleges} next={next} banner={banner} tryDemo={tryDemo} demoErr={demoErr} now={now} start={sorted.find((x) => x.view === 'stadium-march')?.opens_at ?? sorted[sorted.length - 1].opens_at} openFlow={() => setIntro(true)} openTour={() => setTour(true)} /></>;
}

function Home({ lang, setLang, go, me, live, colleges, next, openFlow, openTour, now, start, tryDemo, demoErr, banner }: { banner: React.ReactNode; now: Date; start: string; tryDemo: (r: 'GRAD' | 'ORGANIZER') => void; demoErr: string; openFlow: () => void; openTour: () => void; lang: Lang; setLang: (l: Lang) => void; go: (v: View) => void; me: { account: Account } | null; live: import('@/lib/live').LiveState; colleges: CollegesDoc; next: { label: string; v: View } | null }) {
  const t = mkT(lang);
  const still = useReducedMotion();
  const doors: { v: View; icon: LucideIcon; title: string; body: string }[] = [
    { v: me?.account.role === 'GRAD' ? 'journey' : 'grad', icon: GraduationCap, title: t('أنا خريج', "I'm a graduate"), body: t('رحلتك من الرداء حتى المنصة، خطوة بخطوة', 'Your journey from gown to stage, step by step') },
    { v: 'visitor', icon: Users, title: t('أنا زائر / ولي أمر', "I'm a visitor / family"), body: t('الأهالي وضيوف الشرف: المواقف والبوابات والأجندة', 'Families and guests of honor: parking, gates, agenda') },
    { v: me?.account.role === 'ORGANIZER' ? 'team' : 'org', icon: Compass, title: t('أنا منظم', "I'm an organizer"), body: t('فريقك ومهامك، والتحكم المباشر بالحفل', 'Your team, tasks and live ceremony control') },
  ];
  return (
    <div className="relative min-h-dvh overflow-hidden bg-brand-900 text-white">
      <div className="relative z-10">{banner}</div>
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60" style={{ background: 'radial-gradient(60% 40% at 50% 0%, #177782 0%, transparent 70%), radial-gradient(40% 30% at 90% 100%, #f0ba4f55 0%, transparent 70%)' }} />
      {/* React Bits Light Rays in KFUPM beige/sand, falling softly from the top. Off with reduced motion. */}
      {!still && <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[75dvh] opacity-90 [mask-image:linear-gradient(to_bottom,black_55%,transparent)]">
        <LightRays raysOrigin="top-center" raysColor="#ECE0C7" raysSpeed={0.5} lightSpread={0.9} rayLength={1.6} intensity={1} glow={0.5} haze={0.2}
          followMouse mouseInfluence={0.05} cursorShadow={false} clickPulse={false} fadeDistance={1} saturation={0.8} />
      </div>}
      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-10 pt-6">
        <div className="flex justify-end gap-2"><ThemeButton lang={lang} onDark /><LangButton lang={lang} setLang={setLang} onDark /></div>
        <div className="mt-10 text-center">
          <motion.div initial={{ y: -30, rotate: -25, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 12 }} className="mx-auto mb-5 flex justify-center"><UniWordmark className="h-10" /></motion.div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="text-sm tracking-wide text-gold-400">{t('جامعة الملك فهد للبترول والمعادن', 'KFUPM')}</motion.p>
          <BlurText key={lang} as="h1" text={t('حفل تخرج ٥٧', 'Graduation 57')} animateBy="words" direction="top" delay={120} trigger="load" className="mt-1 justify-center text-4xl font-bold" />
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-2 text-white/75">{t('الخميس ١٥ أبريل ٢٠٢٧ · ٨:٠٠ مساءً', 'Thursday 15 April 2027 · 8:00 PM')}</motion.p>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-4"><LiveStatus live={live} lang={lang} colleges={colleges} now={now} start={start} /></motion.div>
        </div>
        {next && (
          <motion.button onClick={() => go(next.v)} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.3 }} whileTap={{ scale: 0.98 }}
            className="mt-8 flex w-full items-center gap-3 rounded-3xl bg-gold-500 p-4 text-start text-brand-900 shadow-xl shadow-gold-500/20">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-900/10"><Sparkles className="size-6" /></span>
            <span className="min-w-0 flex-1"><span className="block text-xs font-semibold opacity-75">{t('ما المطلوب مني الآن؟', 'What do I do now?')}</span><span className="block truncate text-lg font-bold">{next.label}</span></span>
            {lang === 'ar' ? <ArrowLeft className="size-6" /> : <ArrowRight className="size-6" />}
          </motion.button>
        )}
        <p className="mt-8 mb-3 text-center font-semibold">{next ? t('أو اختر صفتك', 'Or choose your role') : t('من أنت؟', 'Who are you?')}</p>
        <div className="space-y-3">
          {doors.map((d, i) => (
            <motion.button key={d.v} onClick={() => go(d.v)} initial={{ y: 20 }} animate={{ y: 0 }} transition={{ delay: 0.15 + i * 0.06, ease: [0.2, 0.8, 0.2, 1] }}
              whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.98 }}
              className="flex w-full items-center gap-4 rounded-3xl bg-card p-4 text-start text-ink-900 shadow-xl">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-brand-700"><d.icon className="size-7" strokeWidth={1.8} /></span>
              <span className="min-w-0 flex-1"><span className="block text-lg font-bold">{d.title}</span><span className="block text-sm text-ink-600">{d.body}</span></span>
              {lang === 'ar' ? <ArrowLeft className="size-5 text-brand-700" /> : <ArrowRight className="size-5 text-brand-700" />}
            </motion.button>
          ))}
        </div>
        {!me && (
          <div className="mt-5 rounded-3xl bg-white/[.07] p-4 text-center ring-1 ring-white/10">
            <p className="font-bold">{t('هل تريد تجربة الموقع دون تسجيل؟', 'Want to look around without signing up?')}</p>
            <p className="mt-1 text-sm text-white/75">{t('ادخل بحساب تجريبي ببيانات وهمية، دون رقم جوال أو كلمة مرور.', 'Enter a demo account with fictional data. No phone or password needed.')}</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <StarBorder onClick={() => tryDemo('GRAD')} radius={16} thickness={1.5} color="#F0BA4F" trailColor="#ECE0C7" duration={6} glow={0.5} hover="lap" clickPulse
                backgroundColor="#ffffff" textColor="var(--color-brand-900)" borderColor="rgb(240 186 79 / .35)" className="min-h-12 !px-2 !py-0 text-sm !font-extrabold">{t('جرّب كخريج', 'Try as a graduate')}</StarBorder>
              <button onClick={() => tryDemo('ORGANIZER')} className="min-h-12 rounded-2xl bg-white text-sm font-extrabold text-brand-900">{t('جرّب كمنظم', 'Try as an organizer')}</button>
            </div>
            {demoErr && <p role="alert" className="mt-2 text-sm font-semibold text-gold-400">{demoErr}</p>}
          </div>
        )}
        {me && <p className="mt-6 text-center text-sm text-white/75">{t('مسجّل دخول باسم', 'Signed in as')} {me.account.first_name} {me.account.last_name}</p>}
        <div className="mt-6 grid grid-cols-3 gap-2">
          {([[MapIcon, t('خريطة الجامعة', 'Campus map'), () => go('map')], [ListOrdered, t('ماذا يتضمن الموقع', "What's inside"), openFlow], [PlayCircle, t('جولة توضيحية', 'Walkthrough'), openTour]] as const).map(([I, label, fn]) => (
            <button key={label} onClick={fn} className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/[.07] px-2 py-3 text-xs font-semibold ring-1 ring-white/10 active:scale-95"><I className="size-5 text-gold-400" />{label}</button>
          ))}
        </div>
        <div className="mt-auto pt-8 text-center text-xs text-white/50">
          <button onClick={() => go('about')} className="mb-1 px-3 py-2 underline underline-offset-4">{t('عن المشروع (للحكام)', 'About the project (for judges)')}</button>
          <p>GradCode · GradXthon 2026 · {t('بيانات تجريبية وهمية', 'Fictional demo data')}</p>
        </div>
      </div>
    </div>
  );
}

function Skeleton() {
  return (
    <GradLoader text="جارٍ تجهيز رحلتك… · Getting your journey ready" />
  );
}

/** Shown on every signed-in screen while a demo account is in use. */
function DemoBadge({ lang, onExit }: { lang: Lang; onExit: () => void }) {
  const ar = lang === 'ar';
  return (
    <div role="status" className="flex items-center justify-center gap-2 bg-gold-500 px-3 py-0.5 text-xs font-bold text-brand-900">
      <span className="truncate">{ar ? 'معاينة تجريبية · بيانات وهمية' : 'Demo preview · fictional data'}</span>
      <button onClick={onExit} className="min-h-[24px] min-w-[44px] rounded-full px-2 underline underline-offset-2">{ar ? 'خروج' : 'Exit'}</button>
    </div>
  );
}
