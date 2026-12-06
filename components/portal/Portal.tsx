'use client';
import { motion } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import type { Lang } from '@/lib/i18n';
import type { CollegesDoc, StadiumDoc } from '@/lib/stadium';
import type { JStation } from '@/lib/journey';
import type { Grad } from '@/lib/personalize';
import Journey from '../journey/Journey';
import AuthFlow from './AuthFlow';
import TeamSpace from './TeamSpace';
import VisitorGuide, { VisitorPicker } from './VisitorGuide';
import { useLive } from '../live/useLive';
import { LiveBanner, LiveStatus } from '../live/LiveBanner';
import type { PlacesDoc } from '../live/LiveControl';
import type { BookletEntry } from '../live/Booklet';
import { api, mkT, Shell, type Account, type TeamsDoc, type VisitorsDoc } from './shared';

type View = 'home' | 'grad' | 'org' | 'visitor' | 'family' | 'vip' | 'journey' | 'team';
const VIEWS: View[] = ['home', 'grad', 'org', 'visitor', 'family', 'vip', 'journey', 'team'];

export interface PortalProps {
  stations: JStation[]; colleges: CollegesDoc; stadium: StadiumDoc; teams: TeamsDoc; visitors: VisitorsDoc;
  demo: { grad: string; notGrad: string; org: string; notOrg: string }; serverNow: string;
  places: PlacesDoc; booklet: BookletEntry[];
}

/** Home page: "Graduation ceremony 57" with three doors: graduate, visitor, organizer. */
export default function Portal(p: PortalProps) {
  const [lang, setLangState] = useState<Lang>('ar');
  const [view, setView] = useState<View>('home');
  const [me, setMe] = useState<{ account: Account; graduate: Grad | null } | null>(null);
  const [ready, setReady] = useState(false);
  const t = mkT(lang);
  const { live, act } = useLive();
  const banner = <LiveBanner live={live} lang={lang} />;
  const now = new Date(p.serverNow) > new Date() ? new Date(p.serverNow) : new Date();

  const go = useCallback((v: View) => {
    setView(v);
    try { history.pushState(null, '', v === 'home' ? window.location.pathname + window.location.search : `#${v}`); } catch { /* sandboxed */ }
    window.scrollTo({ top: 0 });
  }, []);
  const setLang = (l: Lang) => { setLangState(l); localStorage.setItem('gc-lang', l); };

  useEffect(() => {
    const l = new URLSearchParams(window.location.search).get('lang') ?? localStorage.getItem('gc-lang');
    setLangState(l === 'en' ? 'en' : 'ar');
    const fromHash = () => { const h = window.location.hash.slice(1) as View; setView(VIEWS.includes(h) ? h : 'home'); };
    fromHash();
    window.addEventListener('popstate', fromHash);
    api<{ account: Account | null; graduate: Grad | null }>('me').then((r) => {
      if (r.ok && r.data.account) {
        setMe(r.data as { account: Account; graduate: Grad | null });
        const h = window.location.hash.slice(1);
        if (!h || h === 'grad' || h === 'org') setView(r.data.account.role === 'GRAD' ? 'journey' : 'team');
      }
      setReady(true);
    });
    return () => window.removeEventListener('popstate', fromHash);
  }, []);
  useEffect(() => { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }, [lang]);

  const logout = async () => { await api('logout', {}); setMe(null); go('home'); };
  const signedIn = (r: { account: Account; graduate: unknown }) => { setMe(r as { account: Account; graduate: Grad | null }); go(r.account.role === 'GRAD' ? 'journey' : 'team'); };

  if (!ready) return <div className="grid min-h-dvh place-items-center"><div className="size-10 animate-spin rounded-full border-4 border-brand-100 border-t-brand-700" /></div>;

  // Logged-in graduate → the journey page (the main product).
  if (view === 'journey' && me?.account.role === 'GRAD' && me.graduate) {
    return <Journey stations={p.stations} colleges={p.colleges} stadium={p.stadium} samples={[]} initialDate={null} initialGrad={null}
      serverNow={p.serverNow} grad={me.graduate} onExit={logout} live={live} onHome={() => go('home')} />;
  }
  const logoutBtn = me && <button onClick={logout} className="rounded-full border border-black/10 px-3 py-1.5 text-xs font-medium text-ink-600 hover:bg-white">{t('تسجيل خروج', 'Log out')}</button>;
  const shell = { lang, setLang, banner, onBack: () => go(view === 'family' || view === 'vip' ? 'visitor' : 'home') };

  if (view === 'team' && me?.account.role === 'ORGANIZER') {
    return <Shell lang={lang} setLang={setLang} banner={banner} onBack={() => go('home')} title={t('صفحة الفريق', 'Team page')} subtitle={`${me.account.first_name} ${me.account.last_name}`} right={logoutBtn}>
      <TeamSpace lang={lang} account={me.account} doc={p.teams} now={now} live={live} act={act} colleges={p.colleges} places={p.places} /></Shell>;
  }
  if (view === 'grad' || view === 'org' || view === 'journey' || view === 'team') {
    const role = view === 'grad' || view === 'journey' ? 'GRAD' : 'ORGANIZER';
    return <Shell {...shell} title={role === 'GRAD' ? t('بوابة الخريج', 'Graduate portal') : t('بوابة المنظمين', 'Organizer portal')} subtitle={t('حفل تخرج الدفعة ٥٧', 'Batch 57 graduation')}>
      <div className="mx-auto max-w-md"><AuthFlow key={role} role={role} lang={lang} teams={p.teams.teams} onIn={signedIn}
        demo={role === 'GRAD' ? { yes: p.demo.grad, no: p.demo.notGrad } : { yes: p.demo.org, no: p.demo.notOrg }} /></div></Shell>;
  }
  if (view === 'visitor') return <Shell {...shell} title={t('بوابة الزوار', 'Visitors')}><VisitorPicker lang={lang} doc={p.visitors} onPick={(id) => go(id as View)} /></Shell>;
  if (view === 'family' || view === 'vip') {
    return <Shell {...shell} title={view === 'family' ? t('دليل أهالي الخريجين', "Families' guide") : t('دليل ضيوف الشرف', 'Guests of honor guide')} subtitle={t('حفل تخرج الدفعة ٥٧', 'Batch 57 graduation')}>
      <VisitorGuide lang={lang} doc={p.visitors} type={view} stadium={p.stadium} colleges={p.colleges} now={now} live={live} places={p.places} booklet={p.booklet} /></Shell>;
  }
  return <Home lang={lang} setLang={setLang} go={go} me={me} live={live} colleges={p.colleges} />;
}

function Home({ lang, setLang, go, me, live, colleges }: { lang: Lang; setLang: (l: Lang) => void; go: (v: View) => void; me: { account: Account } | null; live: import('@/lib/live').LiveState; colleges: CollegesDoc }) {
  const t = mkT(lang);
  const doors: { v: View; icon: string; title: string; body: string }[] = [
    { v: me?.account.role === 'GRAD' ? 'journey' : 'grad', icon: '🎓', title: t('أنا خريج', "I'm a graduate"), body: t('رحلتك من الرداء حتى المنصة، خطوة بخطوة', 'Your journey from gown to stage, step by step') },
    { v: 'visitor', icon: '👨‍👩‍👧', title: t('أنا زائر / ولي أمر', "I'm a visitor / family"), body: t('الأهالي وضيوف الشرف: المواقف والبوابات والأجندة', 'Families and guests of honor: parking, gates, agenda') },
    { v: me?.account.role === 'ORGANIZER' ? 'team' : 'org', icon: '🧭', title: t('أنا منظم', "I'm an organizer"), body: t('فريقك ومهامك، والتحكم المباشر بالحفل', 'Your team, tasks and live ceremony control') },
  ];
  return (
    <div className="relative min-h-dvh overflow-hidden bg-brand-900 text-white">
      <div className="relative z-10"><LiveBanner live={live} lang={lang} /></div>
      <div aria-hidden className="pointer-events-none absolute inset-0 opacity-60" style={{ background: 'radial-gradient(60% 40% at 50% 0%, #1d4b8a 0%, transparent 70%), radial-gradient(40% 30% at 90% 100%, #d4af3755 0%, transparent 70%)' }} />
      <div className="relative mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-10 pt-6">
        <div className="flex justify-end"><button onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} className="rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/20">{lang === 'ar' ? 'English' : 'العربية'}</button></div>
        <div className="mt-10 text-center">
          <motion.div initial={{ y: -30, rotate: -25, opacity: 0 }} animate={{ y: 0, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 12 }} className="mx-auto mb-4 grid size-24 place-items-center rounded-[28px] bg-gold-500 text-5xl shadow-2xl shadow-gold-500/30">🎓</motion.div>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15 }} className="text-sm tracking-wide text-gold-400">{t('جامعة الملك فهد للبترول والمعادن', 'KFUPM')}</motion.p>
          <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mt-1 text-4xl font-bold">{t('حفل تخرج ٥٧', 'Graduation 57')}</motion.h1>
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }} className="mt-2 text-brand-100">{t('الخميس ١٥ أبريل ٢٠٢٧ · ٨:٠٠ مساءً', 'Thursday 15 April 2027 · 8:00 PM')}</motion.p>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-4"><LiveStatus live={live} lang={lang} colleges={colleges} /></motion.div>
        </div>
        <p className="mt-10 mb-3 text-center font-semibold">{t('مين أنت؟', 'Who are you?')}</p>
        <div className="space-y-3">
          {doors.map((d, i) => (
            <motion.button key={d.v} onClick={() => go(d.v)} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 + i * 0.08, ease: [0.2, 0.8, 0.2, 1] }}
              whileHover={{ scale: 1.015 }} whileTap={{ scale: 0.98 }}
              className="flex w-full items-center gap-4 rounded-3xl bg-white p-4 text-start text-ink-900 shadow-xl">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-brand-50 text-3xl">{d.icon}</span>
              <span className="min-w-0 flex-1"><span className="block text-lg font-bold">{d.title}</span><span className="block text-sm text-ink-600">{d.body}</span></span>
              <span aria-hidden className="text-xl text-brand-700">{lang === 'ar' ? '←' : '→'}</span>
            </motion.button>
          ))}
        </div>
        {me && <p className="mt-6 text-center text-sm text-brand-100">{t('مسجّل دخول باسم', 'Signed in as')} {me.account.first_name} {me.account.last_name}</p>}
        <p className="mt-auto pt-10 text-center text-xs text-white/50">GradCode · GradXthon 2026 · {t('بيانات تجريبية وهمية', 'Fictional demo data')}</p>
      </div>
    </div>
  );
}
