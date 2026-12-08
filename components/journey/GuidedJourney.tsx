'use client';
/**
 * Graduate checklist (the first page a logged-in graduate sees): a graduation-march road of milestones.
 *
 * A road of milestones in three parts (before / during / after the ceremony). Every item is an action ("Apply to
 * graduate", "Pick up your gown"…). Only the next item is open; the rest are dimmed and locked.
 * Tapping the open item walks through it: small tasks to tick, buttons that show how, then a "done" screen.
 * Back on the map the item gets a ✓, the next one opens and the graduation cap is tossed to it.
 *
 * Usability rules applied (Shneiderman's eight): the same node / sheet / button words everywhere;
 * a "continue" shortcut and returning users land on their step; feedback on every tap (tick, toast, hop);
 * a clear "done" screen for each step; locked steps cannot be opened by mistake and "done" stays disabled
 * until every task is ticked; undo in the toast and "not done" in the sheet; close anytime, progress is
 * kept; the screen always shows where you are and what is next, so nothing has to be remembered.
 */
import Count from '../motion/Count';
import LangButton from '@/components/ui/LangButton';
import ThemeButton from '../ui/ThemeButton';
import DatePreview from './DatePreview';
import CampusMap from '../live/CampusMap';
import { useFinished, opensLabel } from './StagesPanel';
import { LiveBanner } from '../live/LiveBanner';
import { nameIn } from '@/lib/en';
import { saveFile } from '@/lib/save-file';
import { bgm, setSoundOn, sfx, soundOn } from '@/lib/sound';
import GradCard from '../live/GradCard';
import { Stats, CapToss, TowerCountdown, YearsIntro } from './Milestones';
import Store from '../store/Store';
import Faq from './Faq';
import News from './News';
import OfflinePack from './OfflinePack';
import AskAssistant from './AskAssistant';
import OfficialMap from '../live/OfficialMap';
import { dayStep, routeRole, MINE } from '@/lib/dayRoute';
type Tab = 'home' | 'path' | 'ticket' | 'more' | 'news' | 'services' | 'nearby' | 'stats' | 'post' | 'photos';
const MORE_TABS: Tab[] = ['more', 'news', 'services', 'nearby', 'stats', 'post', 'photos'];
import { DressCode, ExitVideo, OfficialPhoto, StepIcon, isFemale } from './RouteMedia';
import SeatPicker from '../tickets/SeatPicker';
import Service, { ticketWallet, type ServiceId } from '../services/Services';
import TaskForm from './TaskForm';
import { StepPopup, type Popup } from './StepPopups';
import PathPreview from './PathPreview';
import MyTicket from './MyTicket';
import HomeMore from './HomeMore';
import { smooth } from '@/lib/transition';
import GradPost from './GradPost';
import MyPhotos from './MyPhotos';
import { en } from '@/lib/en';
import ShareSheet, { type ShareMsg } from '../ui/ShareSheet';
import { copyText, openUrl } from '@/lib/share';
import GradId, { UniMark } from './GradId';
import { NearbyPanel, NearbyStrip, type ServicesDoc } from './Nearby';
import type { PlacesDoc } from '../live/LiveControl';
import type { StadiumDoc } from '@/lib/stadium';
import { EMPTY_LIVE, withDates } from '@/lib/live';
import { CeremonyHero, Confetti, isCeremonyDay, TodayCard } from './TodayCard';
import { buildICS, stationState, todaysStation, type JStation } from '@/lib/journey';
import { num, tx, type Lang, type Text } from '@/lib/i18n';
import { keyFacts, type Grad } from '@/lib/personalize';
import type { LiveState } from '@/lib/live';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircleQuestion, Camera, Megaphone, Armchair, Backpack, BarChart3, Share2, Home, Menu, Newspaper, Route, Bell, CalendarClock, CalendarPlus, Car, PenLine, Radio, ShoppingBag, Ticket, UtensilsCrossed, Check, ChevronDown, ChevronLeft, ChevronRight, ExternalLink, LifeBuoy, Lock, LogOut, Mail, Map as MapIcon, MapPin, X } from 'lucide-react';

export interface ContactsDoc {
  contacts: { id: string; icon: string; name: Text; for: Text; url?: string; email?: string; phone?: string; sample?: boolean }[];
  emails?: { title: Text; tips: Text[] };
}
export interface MessagesDoc { from: Text; messages: { id: string; at: string; station?: string; text: Text }[] }
type NodeState = 'done' | 'open' | 'todo' | 'waiting' | 'locked';

const ICON: Record<string, string> = { registrar: '🏛️', directory: '📒', committee: '🎓' };
const STAGES = [
  { id: 'before', ar: 'قبل الحفل', en: 'Before the ceremony', tone: 'bg-brand-700 text-white' },
  { id: 'during', ar: 'يوم الحفل', en: 'Ceremony day', tone: 'bg-gold-500 text-brand-900' },
  { id: 'after', ar: 'بعد الحفل', en: 'After the ceremony', tone: 'bg-brand-900 text-white' },
] as const;

const readTicks = (id: string): number[] => { try { return JSON.parse(localStorage.getItem(`gc-steps-${id}`) ?? '[]'); } catch { return []; } };
const writeTicks = (id: string, v: number[]) => { try { localStorage.setItem(`gc-steps-${id}`, JSON.stringify(v)); } catch { /* blocked */ } window.dispatchEvent(new Event('gc-steps')); };

export default function GuidedJourney(p: {
  stations: JStation[]; grad: Grad; serverNow: string; contacts: ContactsDoc; messages: MessagesDoc;
  lang: Lang; setLang: (l: Lang) => void; preview: string | null; setPreview: (v: string | null) => void;
  onDetails: (stationId: string) => void; onHome?: () => void; onExit?: () => void; live?: LiveState;
  places: PlacesDoc; stadium: StadiumDoc; services: ServicesDoc;
}) {
  const { lang, grad } = p;
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const reduce = useReducedMotion();
  const [clock, setClock] = useState(() => new Date(p.serverNow));
  useEffect(() => { setClock(new Date()); const t = setInterval(() => setClock(new Date()), 30_000); return () => clearInterval(t); }, []);
  const now = useMemo(() => (p.preview ? new Date(p.preview) : clock), [p.preview, clock]);
  // Only what this graduate needs: residents take the 303 bus, so they have no parking step (role comes from the record).
  const [role, setRole] = useState<'out' | 'res' | 'fem'>(grad.female ? 'fem' : 'out');
  useEffect(() => { setRole(routeRole(grad)); }, [grad]);
  const stations = useMemo(() => withDates([...p.stations], p.live?.content).filter((s) => !(role === 'res' && s.id === 'parking')).sort((a, b) => a.order - b.order), [p.stations, p.live?.content, role]);
  const n = stations.length;
  const today = useMemo(() => todaysStation(stations, now), [stations, now]);
  const finished = useFinished(stations, now);
  const doneCount = stations.filter(finished).length;
  const fmtDay = (iso: string) => new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { timeZone: 'Asia/Riyadh', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso));
  const label = (s: JStation) => tx(s.label ?? s.title, lang);

  // The suggested next step = the first one not finished. Every step is open: they can be done in any order (YAZEN 8 Dec), but all are needed.
  const cur = stations.findIndex((s) => !finished(s));
  const state = (i: number): NodeState => {
    if (finished(stations[i])) return 'done';
    if (i === cur) return 'open'; // never blocked by its date: you can get ready early
    return 'todo';
  };

  const [sheet, setSheet] = useState<number | null>(null);
  const [wasDone, setWasDone] = useState(false); // opened an already-finished step (review mode)
  const [closure, setClosure] = useState(false);
  const [moreOpen, setMoreOpen] = useState<string | null>(null);
  const [dir, setDir] = useState(1); // which way the step sheet slides when moving between steps
  const [help, setHelp] = useState(false);
  const [mapOpen, setMapOpenRaw] = useState(false);
  const [mapPlace, setMapPlaceRaw] = useState<string | undefined>(undefined); // a step can open the map on one place
  const [mapView, setMapView] = useState<'official' | 'campus'>('official');
  const setMapPlace = (pl?: string) => { setMapPlaceRaw(pl); setMapView(pl ? 'campus' : 'official'); };
  const setMapOpen = (v: Parameters<typeof setMapOpenRaw>[0]) => smooth(() => setMapOpenRaw(v)); // full-screen pages open and close smoothly
  const [tab, setTab] = useState<Tab>('home');
  // First visit to the path tab: a one-time overview of the whole road (replayable from the tab).
  const [pathIntro, setPathIntro] = useState(false);
  useEffect(() => {
    if (tab !== 'path') return;
    try { if (!localStorage.getItem('gc-path-intro')) { localStorage.setItem('gc-path-intro', '1'); setPathIntro(true); } } catch { /* blocked */ }
  }, [tab]);
  const goTab = (t: Tab) => { sfx.tick(); smooth(() => { setTab(t); window.scrollTo({ top: 0 }); }); };
  const [nearby, setNearby] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<ShareMsg | null>(null);
  const [scrolled, setScrolled] = useState(false); // the "continue" bar appears once the top cards are out of view
  useEffect(() => { const f = () => setScrolled(window.scrollY > 640); f(); window.addEventListener('scroll', f, { passive: true }); return () => window.removeEventListener('scroll', f); }, []);
  const [inbox, setInbox] = useState(false);
  const [msgAll, setMsgAll] = useState(false);
  const [read, setRead] = useState<string[]>([]);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = useCallback((text: string, undo?: () => void) => {
    setToast({ text, undo }); if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), undo ? 6000 : 2800);
  }, []);
  const nodeRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // The cap sits on the current step, and only moves when no sheet is open (so you see it tossed to the next one).
  const [charAt, setCharAt] = useState(cur);
  const charRef = useRef(cur);
  const [sound, setSound] = useState(true);
  // Music never plays by itself: it starts only after the graduate turns it on (in More).
  const [music, setMusic] = useState(false);
  const musicRef = useRef(false); musicRef.current = music && sound;
  useEffect(() => { setSound(soundOn()); try { setMusic(localStorage.getItem('gc-music') === '1'); } catch { /* blocked */ } }, []);
  useEffect(() => {
    if (sheet !== null) return;
    const t = setTimeout(() => {
      const prev = charRef.current;
      if (cur !== prev && (cur > prev || cur === -1) && prev !== -1) { if (cur !== -1) sfx.hop(); if (cur === -1) setToss(true); }
      charRef.current = cur; setCharAt(cur);
    }, 250);
    return () => clearTimeout(t);
  }, [cur, sheet]);

  // First load: tick "you are on the list" for them (we checked it at sign-up), restore read messages,
  // and scroll the current step into view (returning users land on their step).
  useEffect(() => {
    const st = stations.find((s) => s.id === 'status');
    if (st && localStorage.getItem('gc-steps-status') === null) writeTicks('status', [0]);
    try { setRead(JSON.parse(localStorage.getItem('gc-read') ?? '[]')); } catch { /* blocked */ }
    // first load: stay at the top so the graduate card is the first thing you see
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Demo mode: jumping to a day marks the steps before it as done, so the map shows that moment.
  const lastPreview = useRef(p.preview);
  useEffect(() => {
    if (lastPreview.current === p.preview) return;
    lastPreview.current = p.preview;
    if (!p.preview) return;
    stations.forEach((s, i) => { if (i < today.index) writeTicks(s.id, s.steps.map((_, k) => k)); });
    setTimeout(() => nodeRefs.current[today.index]?.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' }), 400);
  }, [p.preview, stations, today.index, reduce]);

  const openNode = (i: number, force = false) => {
    const s = state(i);
    if (s === 'locked' && !force) { sfx.nope(); say(L(`أكمل «${label(stations[cur])}» أولًا لتُفتح هذه الخطوة`, `Finish “${label(stations[cur])}” first; this opens after`)); return; }
    let first = false; try { first = !sessionStorage.getItem('gc-fanfare'); sessionStorage.setItem('gc-fanfare', '1'); } catch { /* blocked */ }
    (first ? sfx.fanfare : sfx.open)();
    setClosure(false); setWasDone(s === 'done'); setSheet(i);
  };
  const closeSheet = () => { setSheet(null); setClosure(false); };

  // Soft background music on the home page only. Browsers need a first tap before any sound,
  // so it starts after that tap; opening a step fades it out, closing the step brings it back.
  const home = sheet === null;
  const homeRef = useRef(home); homeRef.current = home;
  const tapped = useRef(false);
  useEffect(() => {
    const first = () => { tapped.current = true; setTimeout(() => { if (homeRef.current && musicRef.current) bgm.start(); }, 60); };
    window.addEventListener('pointerdown', first, { once: true }); window.addEventListener('keydown', first, { once: true });
    const vis = () => { if (document.hidden) bgm.stop(0.3); else if (tapped.current && homeRef.current && musicRef.current) bgm.start(); };
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('pointerdown', first); window.removeEventListener('keydown', first); document.removeEventListener('visibilitychange', vis); bgm.stop(0.3); };
  }, []);
  useEffect(() => {
    if (!sound || !music) { bgm.stop(0.3); return; }
    if (!tapped.current) return;
    if (home) bgm.start(); else bgm.stop(0.6);
  }, [home, sound, music]);

  // Remind me: every date in one calendar file, with your own gown and rehearsal days, and alerts a day before and 2 hours before.
  const remindAll = () => {
    const at = (s: JStation) => s.id === 'gown-pickup' ? `${grad.gown_pickup_date}T09:00:00+03:00` : s.id === 'rehearsal' ? `${grad.rehearsal_date}T20:30:00+03:00` : s.opens_at;
    const ics = buildICS(stations.map((s) => {
      const start = new Date(at(s));
      return { uid: `${s.id}-${grad.graduate_id}`, title: `${s.icon ?? ''} ${label(s)}`.trim(), location: L('جامعة الملك فهد للبترول والمعادن', 'KFUPM, Dhahran'),
        description: tx(s.short ?? s.summary, lang), start, end: new Date(start.getTime() + 2 * 3600_000), alarms: ['-P1D', '-PT2H'] };
    }));
    void saveFile('graduation-57-reminders.ics', new Blob([ics], { type: 'text/calendar' }));
    sfx.tick(); say(L('افتح الملف لتُضاف جميع المواعيد إلى تقويمك، مع تذكير قبل كل موعد بيوم وبساعتين', 'Open the file: every date goes into your calendar with alerts a day and 2 hours before'));
  };
  // Share with family: their own link to follow the graduate, with their gate and times.
  const shareFamily = async () => {
    const url = new URL(window.location.href.split('#')[0].split('?')[0]); url.searchParams.set('g', grad.graduate_id);
    const text = L(`تابعوا رحلة تخرجي هنا 🎓 الحفل الخميس ١٥ أبريل ٨:٠٠ م. العائلة تدخل من بوابة الاستاد ١ (الغربية)، الدخول من ٤:٠٠ م ولازم تكونون داخل قبل ٧:٠٠ م.`,
      `Follow my graduation here 🎓 Ceremony Thu 15 April, 8:00 PM. Families enter by Stadium gate 1 (West), from 4:00 PM, seated by 7:00 PM.`);
    setShareMsg({ title: L('شارك أهلك', 'Share with your family'), text, url: url.toString(), noteKey: `gc-note-${grad.graduate_id}` });
  };

  // A whole section finished → confetti.
  const [confetti, setConfetti] = useState(false);
  const [card, setCard] = useState(false);
  const [toss, setToss] = useState(false);
  // The ceremony store opens from home, or from the invitations step (extra tickets).
  const [store, setStoreRaw] = useState<string | false>(false);
  const setStore = (v: Parameters<typeof setStoreRaw>[0]) => smooth(() => setStoreRaw(v)); // full-screen pages open and close smoothly
  const [seats, setSeatsRaw] = useState(false);
  const setSeats = (v: Parameters<typeof setSeatsRaw>[0]) => smooth(() => setSeatsRaw(v)); // full-screen pages open and close smoothly
  const [service, setServiceRaw] = useState<ServiceId | null>(null);
  const setService = (v: Parameters<typeof setServiceRaw>[0]) => smooth(() => setServiceRaw(v)); // full-screen pages open and close smoothly
  useEffect(() => { const o = (e: Event) => setService((e as CustomEvent<ServiceId>).detail); window.addEventListener('gc-open-service', o); return () => window.removeEventListener('gc-open-service', o); }, []);
  useEffect(() => { const o = () => setSeats(true); window.addEventListener('gc-open-seats', o); return () => window.removeEventListener('gc-open-seats', o); }, []);
  // Family seats: the 2 free invitations plus any extra tickets bought in the store.
  const seatCount = () => Math.max(1, ticketWallet(grad).active.length);
  useEffect(() => { const o = (e: Event) => setStore((e as CustomEvent<string>).detail || ''); window.addEventListener('gc-open-store', o); return () => window.removeEventListener('gc-open-store', o); }, []);
  // "Your journey at the university": once per graduate, the first time they land here.
  const [years, setYears] = useState(false);
  useEffect(() => { try { if (!localStorage.getItem(`gc-years-${grad.graduate_id}`)) { setYears(true); localStorage.setItem(`gc-years-${grad.graduate_id}`, '1'); } } catch { /* blocked */ } }, [grad.graduate_id]);
  const endYears = useCallback(() => setYears(false), []);
  const stageDone = STAGES.map((stg) => { const it = stations.filter((s) => (s.stage ?? 'before') === stg.id); return it.length > 0 && it.every(finished); });
  const doneKey = stageDone.join();
  const prevDone = useRef<boolean[] | null>(null);
  useEffect(() => {
    const prev = prevDone.current; prevDone.current = stageDone;
    if (!prev || sheet !== null) { if (sheet !== null) prevDone.current = prev; return; }
    if (stageDone.some((d, k) => d && !prev[k])) { setConfetti(true); const t = setTimeout(() => setConfetti(false), 2600); return () => clearTimeout(t); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doneKey, sheet]);

  // Shortcut: Enter opens the current step; Escape closes whatever is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setSheet(null); setClosure(false); setHelp(false); setInbox(false); setMapOpen(false); setNearby(null); }
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.key === 'Enter' && sheet === null && !help && !inbox && (tag === 'BODY' || !tag) && cur >= 0) { e.preventDefault(); openNode(cur); }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  });

  // ---- Messages: the university's scheduled messages (once their time comes) + organizers' live announcements.
  const liveMsgs = p.live?.messages;
  const msgs = useMemo(() => {
    const sched = p.messages.messages.filter((m) => Date.parse(m.at) <= now.getTime())
      .map((m) => ({ id: m.id, at: m.at, text: tx(m.text, lang), from: tx(p.messages.from, lang), level: 'info' as 'info' | 'warn' | 'urgent', station: m.station as string | undefined }));
    const live = (liveMsgs ?? []).map((m) => ({ id: m.id, at: m.at, text: m.text, from: lang === 'ar' ? 'لجنة الحفل · مباشر' : 'Ceremony committee · live', level: m.level, station: undefined as string | undefined }));
    return [...sched, ...live].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  }, [p.messages, liveMsgs, now, lang]);
  const unread = msgs.filter((m) => !read.includes(m.id)).length;
  const openInbox = () => {
    setInbox(true);
    const ids = [...new Set([...read, ...msgs.map((m) => m.id)])].slice(-200);
    setRead(ids); try { localStorage.setItem('gc-read', JSON.stringify(ids)); } catch { /* blocked */ }
  };
  const ago = (iso: string) => {
    const m = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60_000));
    if (m < 1) return L('الآن', 'now');
    if (m < 60) return L(`قبل ${num(m, lang)} دقيقة`, `${m} min ago`);
    const h = Math.round(m / 60); if (h < 24) return L(`قبل ${num(h, lang)} ساعة`, `${h} h ago`);
    const d = Math.round(h / 24); return L(d === 1 ? 'أمس' : d === 2 ? 'قبل يومين' : `قبل ${num(d, lang)} ${d <= 10 ? 'أيام' : 'يوم'}`, `${d} d ago`);
  };

  const ceremony = stations.find((x) => x.view === 'stadium-march')?.opens_at ?? stations[n - 1].opens_at;
  const next = cur >= 0 ? stations[cur] : null;
  const nextState = cur >= 0 ? state(cur) : null;

  return (
    <div className="gc-matrix-bg flex min-h-dvh flex-col bg-sand-50">
      <header style={{ viewTransitionName: 'gc-head' }} className="sticky top-0 z-30 border-b border-black/5 bg-sand-50/90 backdrop-blur">
        {p.live && <LiveBanner live={p.live} lang={lang} />}
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-1.5 px-2.5 py-2.5 sm:gap-2">
          <button onClick={p.onHome} disabled={!p.onHome} aria-label={L('بوابة الحفل', 'Ceremony portal')} title={L('بوابة الحفل', 'Ceremony portal')} className="shrink-0 rounded-lg p-0.5 ltr:order-last"><UniMark className="h-9" /></button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold leading-tight text-ink-600">{L('الدفعة ٥٧', 'Class of 57')}</p>
            <h1 className="truncate text-[15px] font-bold leading-tight">{L(`أهلًا ${grad.name.split(' ')[0]}`, `Hi ${nameIn(grad.name, lang).split(' ')[0]}`)}</h1>
          </div>
          <button onClick={openInbox} aria-label={L(`الرسائل${unread ? `، ${unread} جديدة` : ''}`, `Messages${unread ? `, ${unread} new` : ''}`)} title={L('الرسائل', 'Messages')}
            className={`relative grid size-10 shrink-0 place-items-center rounded-full text-xs font-bold shadow-sm ring-1 ${unread ? 'bg-brand-700 text-white ring-brand-700' : 'bg-card text-brand-700 ring-black/5'}`}>
            <Mail className="size-4" />
            {unread > 0 && <span className="absolute -end-1 -top-1 grid min-w-5 place-items-center rounded-full bg-[#c43c3c] px-1 text-xs font-bold leading-5 text-white">{num(unread, lang)}</span>}
          </button>
          <button onClick={() => setHelp(true)} aria-label={L('المساعدة', 'Help')} title={L('المساعدة', 'Help')} className="grid size-10 shrink-0 place-items-center rounded-full bg-card text-brand-700 shadow-sm ring-1 ring-black/5">
            <LifeBuoy className="size-4" />
          </button>
          <LangButton lang={lang} setLang={p.setLang} />
        </div>
        <CountdownRow key={p.preview ?? 'live'} base={now} ceremony={ceremony} lang={lang} preview={!!p.preview} onToday={() => p.setPreview(null)} />
      </header>

      {/* ---- The step map ---- */}
      <main className="mx-auto w-full max-w-lg flex-1 overflow-x-clip px-3 pb-40 pt-4">
        {/* The graduation march: a road of milestones from the start to the stage.
            Green road = done, grey = still ahead. The cap sits on your step and is tossed to the next one. */}
        {tab === 'home' && <>
        {/* What matters now comes first: on ceremony day the gate and report time, otherwise the next task (field guide: one task in focus). */}
        {cur !== -1 && isCeremonyDay(now, ceremony) && <CeremonyHero s={stations[today.index]} grad={grad} now={now} lang={lang} ceremonyAt={ceremony} onGo={() => openNode(today.index, true)} onShare={shareFamily} />}
        <GradId grad={grad} lang={lang} done={doneCount} total={n} onCard={() => setCard(true)} />
        {/* The button that takes you to your next step (YAZEN asked to keep it on the home page). */}
        {cur !== -1 && !isCeremonyDay(now, ceremony) && next && <div className="mt-4"><TodayCard s={next} open={stationState(next, now) !== 'upcoming'} now={now} lang={lang} onStart={() => openNode(cur)} onRemind={remindAll} onShare={shareFamily} /></div>}
        <div className="h-4" />
        <HomeMore grad={grad} lang={lang} stadium={p.stadium} onMap={() => { setMapPlace(undefined); setMapOpen(true); }} />
        </>}
        {tab === 'path' && <>
        <div className="flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-extrabold">{L('خطوات تخرجك', 'Your graduation steps')}</h2>
            <p className="text-sm text-ink-600">{L(`${num(n, lang)} خطوة تُكملها قبل الحفل وفي يومه`, `${n} steps to complete before and on the day`)}</p>
          </div>
          <button onClick={() => setPathIntro(true)} aria-label={L('عرض المسار كاملًا', 'See the whole path')} title={L('المسار كاملًا', 'Whole path')} className="grid size-11 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100"><Route className="size-5" aria-hidden /></button>
          <button onClick={remindAll} aria-label={L('ذكّرني بكل المواعيد', 'Remind me of every date')} title={L('ذكّرني بالمواعيد', 'Remind me')} className="grid size-11 place-items-center rounded-full bg-brand-50 text-brand-700 ring-1 ring-brand-100"><Bell className="size-5" aria-hidden /></button>
          <OfflinePack lang={lang} />
        </div>
        {/* Achievement stamps: one per step, stamped when you finish it. */}
        <section aria-label={L('أختامك', 'Your stamps')} className="mt-3 rounded-2xl bg-card p-3 shadow-sm ring-1 ring-black/5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold">{L('أختامك', 'Your stamps')} <span className="text-ink-600"><Count value={doneCount} lang={lang} />/{num(n, lang)}</span></p>
            <button onClick={() => setCard(true)} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-brand-50 px-3 text-xs font-bold text-brand-700 ring-1 ring-brand-100"><Share2 className="size-3.5" aria-hidden />{L('شارك بطاقة تخرجك', 'Share your grad card')}</button>
          </div>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={doneCount} aria-label={L(`أنجزت ${num(doneCount, lang)} من ${num(n, lang)}`, `${doneCount} of ${n} done`)} />
          <ol className="mt-2.5 grid gap-0.5" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
            {stations.map((x, j) => {
              const ok = finished(x);
              return (
                <li key={x.id} title={label(x)} aria-label={`${label(x)} · ${ok ? L('مختومة', 'stamped') : L('باقي', 'not yet')}`} className="grid place-items-center">
                  {ok
                    ? <motion.span initial={reduce ? false : { scale: 1.8, opacity: 0, rotate: 8 }} animate={{ scale: 1, opacity: 1, rotate: -12 }} transition={{ delay: 0.05 * j, type: 'spring', stiffness: 300, damping: 14 }}
                        className="grid aspect-square w-full max-w-8 place-items-center rounded-full bg-brand-600 text-sm shadow-sm ring-2 ring-gold-500 ring-offset-1 ring-offset-card" aria-hidden>{x.icon}</motion.span>
                    : <span className="grid aspect-square w-full max-w-8 place-items-center rounded-full border-2 border-dashed border-ink-400/40 text-xs font-bold text-ink-400" aria-hidden>{num(j + 1, lang)}</span>}
                </li>
              );
            })}
          </ol>
        </section>
        <div className="h-6" />
        <ol className="relative">
          <li className="grid grid-cols-[44px_1fr] items-end">
            <span className="flex flex-col items-center">
              <span className={`h-4 w-1.5 ${cur !== 0 ? 'bg-brand-600' : 'bg-ink-400/25'}`} />
            </span>
            <span className="pb-1 text-xs font-bold text-ink-600">{L('أول خطوة', 'First step')}</span>
          </li>
          {STAGES.map((stg) => {
            const items = stations.map((s, i) => ({ s, i })).filter(({ s }) => (s.stage ?? 'before') === stg.id);
            if (!items.length) return null;
            const got = items.filter(({ s }) => finished(s)).length;
            const first = items[0].i;
            const roadDone = cur === -1 || first < cur;
            return [
              <li key={stg.id} aria-label={ar ? stg.ar : stg.en} className="relative grid grid-cols-[44px_1fr] items-center py-1">
                <span aria-hidden className={`mx-auto h-full w-1.5 ${roadDone || first === cur ? 'bg-brand-600' : 'bg-ink-400/25'}`} />
                <div className="flex items-center justify-between gap-3">
                  <h2 className={`relative flex w-fit items-center gap-3 rounded-full px-4 py-1.5 text-base font-extrabold shadow-sm ${stg.tone}`}>
                    {ar ? stg.ar : stg.en}<span className="text-xs font-bold opacity-90">{num(got, lang)}/{num(items.length, lang)}</span>
                  </h2>
                </div>
              </li>,
              ...items.map(({ s, i }) => {
                const st = state(i);
                const here = charAt === i;
                const done = st === 'done';
                const card = (
                  <button ref={(el) => { nodeRefs.current[i] = el; }} onClick={() => openNode(i)} aria-disabled={st === 'locked'}
                    aria-label={`${num(i + 1, lang)}. ${label(s)} · ${done ? L('مكتملة', 'done') : st === 'open' ? L('التالية المقترحة', 'suggested next') : st === 'todo' ? L('متاحة', 'available') : st === 'waiting' ? opensLabel(s, now, lang) : L('مقفلة', 'locked')}`}
                    className={`flex w-full flex-col overflow-hidden rounded-2xl text-start shadow-sm ring-1 transition hover:-translate-y-0.5 ${
                      st === 'open' ? 'bg-card ring-2 ring-gold-500 shadow-md'
                      : st === 'waiting' ? 'bg-card ring-gold-500/60'
                      : done ? 'bg-brand-50 ring-brand-600/25'
                      : st === 'todo' ? 'bg-card ring-black/10'
                      : 'bg-card/60 ring-black/5 opacity-55'}`}>
                    {/* A wide, real photo from a past KFUPM ceremony (batch 55) across the top of every step card.
                        YAZEN 8 Dec: real photos make the page feel human, not AI-made; no small thumbnails.
                        Files: public/step-photos/<step id>.webp (960x400). The text sits below it, so it reads in light and dark mode. */}
                    <span className="relative block aspect-[12/5] max-h-36 w-full overflow-hidden bg-brand-900 sm:max-h-40">
                      <img src={`step-photos/${s.id}.webp`} alt="" aria-hidden loading="lazy" decoding="async"
                        onError={(e) => { (e.currentTarget.parentElement as HTMLElement).style.display = 'none'; }}
                        className={`size-full object-cover ${st === 'locked' ? 'grayscale' : ''}`} />
                    </span>
                    <span className="flex w-full items-center gap-3 px-3 py-2.5">
                    <span className="shrink-0"><StepIcon id={s.id} emoji={s.icon} tone={st === 'open' ? 'gold' : st === 'locked' ? 'muted' : 'brand'} /></span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-xs font-bold text-ink-600">{L(`الخطوة ${num(i + 1, lang)}`, `Step ${i + 1}`)}</span>
                      <span className={`block text-base leading-snug ${st === 'locked' ? 'font-semibold' : 'font-bold'}`}>{label(s)}</span>
                    </span>
                    <span className="shrink-0 text-xs font-bold">
                      {done ? <span className="text-emerald-800">✓ {L('مكتملة', 'Done')}</span>
                        : st === 'open' ? <span className="inline-block rounded-full bg-brand-700 px-2.5 py-1 text-white">{readTicks(s.id).length ? L('متابعة', 'Continue') : L('ابدأ', 'Start')} {ar ? '←' : '→'}</span>
                        : st === 'waiting' ? <span className="text-ink-600">{opensLabel(s, now, lang)}</span>
                        : null}
                    </span>
                    </span>
                  </button>
                );
                return (
                  <motion.li key={s.id} className="grid grid-cols-[44px_1fr] items-stretch"
                    initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 + i * 0.06, duration: 0.35 }}>
                    <div className="relative flex h-full items-center justify-center" aria-hidden>
                      {/* road: top half / bottom half */}
                      <span className={`absolute left-1/2 top-0 h-1/2 w-1.5 -translate-x-1/2 ${cur === -1 || i <= cur ? 'bg-brand-600' : 'bg-ink-400/25'}`} />
                      <span className={`absolute bottom-0 left-1/2 h-1/2 w-1.5 -translate-x-1/2 ${cur === -1 || i < cur ? 'bg-brand-600' : 'bg-ink-400/25'}`} />
                      {/* milestone */}
                      <span className={`relative grid size-8 rotate-45 place-items-center rounded-md shadow-sm ring-4 ring-sand-50 ${
                        done ? 'bg-brand-600 text-white' : st === 'open' ? 'bg-gold-500 text-brand-900 shadow-[0_0_0_7px_rgba(240,186,79,.22)]' : st === 'todo' ? 'bg-card text-ink-900 outline outline-2 outline-brand-600/40' : st === 'waiting' ? 'bg-card text-brand-900 outline outline-2 outline-gold-500' : 'bg-ink-400/30 text-ink-600'}`}>
                        <span className="-rotate-45 text-sm font-extrabold">{done ? <Check className="size-5" strokeWidth={3} /> : st === 'locked' ? <Lock className="size-4" /> : num(i + 1, lang)}</span>
                      </span>
                      {/* the cap: thrown to your next step each time you finish one */}
                      {here && (
                        <motion.div layoutId="cap" transition={{ type: 'spring', stiffness: 120, damping: 16 }} className="pointer-events-none absolute -top-1 left-1/2 -translate-x-1/2">
                          <motion.span key={charAt} className="block text-2xl drop-shadow" initial={reduce ? false : { y: -80, rotate: -540, scale: 0.6 }} animate={{ y: 0, rotate: 0, scale: 1 }} transition={{ duration: 0.9, ease: [0.2, 0.9, 0.3, 1.2] }}>🎓</motion.span>
                        </motion.div>
                      )}
                    </div>
                    <div className="py-1.5">{card}</div>
                  </motion.li>
                );
              }),
            ];
          })}
          {/* Finish: the stage */}
          <li className="flex flex-col items-center">
            <span aria-hidden className={`h-5 w-1.5 self-start ms-[19px] ${cur === -1 ? 'bg-brand-600' : 'bg-ink-400/25'}`} />
            <div className={`relative w-full overflow-hidden rounded-2xl px-3 pb-3 pt-20 text-center text-white shadow-md ring-1 ${cur === -1 ? 'ring-gold-500' : 'ring-black/10'}`}>
              {/* The stage of a past KFUPM ceremony (batch 55), darkened at the bottom so the text stays readable. */}
              <img src="ceremony/stage.webp" alt="" aria-hidden loading="lazy" className="absolute inset-0 size-full object-cover" />
              <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/50 to-black/0" />
              <p className="relative text-lg font-extrabold">{cur === -1 ? L('مبروك يا خريج! 🎓', 'Congratulations, graduate! 🎓') : L('المنصة', 'The stage')}</p>
              <p className="relative text-xs text-white/90">{L('حفل تخرج الدفعة ٥٧ · الخميس ١٥ أبريل · ٨:٠٠ م', 'Batch 57 ceremony · Thu 15 April · 8:00 PM')}</p>
              {cur === -1 && <button onClick={() => setToss(true)} className="relative mt-3 min-h-11 w-full rounded-xl bg-gold-500 text-sm font-extrabold text-brand-900">{L('🎓 ارمِ قبعتك من جديد', '🎓 Throw your cap again')}</button>}
            </div>
          </li>
        </ol>
        <div className="mt-8"><DatePreview lang={lang} value={p.preview} onChange={p.setPreview} now={now} ceremony={ceremony}
          jumps={stations.map((st, i) => ({ label: `${num(i + 1, lang)}. ${label(st)}`, at: st.opens_at }))} /></div>
        </>}
        {tab === 'ticket' && <MyTicket grad={grad} lang={lang} now={now} onTickets={() => setService('exchange')} onSeats={() => setSeats(true)} onParking={() => setService('parking')} onStore={() => setStore('ticket')} />}
        {tab === 'more' && <section aria-labelledby="more-h">
          <h2 id="more-h" className="text-xl font-extrabold">{L('المزيد', 'More')}</h2>
          <ul className="mt-3 divide-y divide-black/5 overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-black/5">
            {([
              [Megaphone, L('أعلن تخرجك', 'Announce your graduation'), L('منشور جاهز باسمك لـ LinkedIn وX وواتساب', 'A ready post with your name for LinkedIn, X and WhatsApp'), () => goTab('post')],
              [Newspaper, L('الأخبار', 'News'), L('آخر أخبار الحفل وروابط الجامعة', 'Ceremony news and university links'), () => goTab('news')],
              [Ticket, L('خدمات يوم الحفل', 'Ceremony-day services'), L('التذاكر، والمقاعد، والطعام، والطلبات الخاصة', 'Tickets, seats, food to seat, requests'), () => goTab('services')],
              [MapPin, L('المرافق القريبة', 'Nearby facilities'), L('ماء، حمامات، تصوير، صلاة', 'Water, restrooms, photos, prayer'), () => goTab('nearby')],
              [ShoppingBag, L('المتجر', 'Store'), L('اطلب مسبقًا واستلم يوم الحفل', 'Pre-order and pick up on the day'), () => setStore('')],
              [Radio, L('البث', 'Live stream'), L('يشتغل يوم الحفل الساعة ٨ م', 'Starts on the day at 8 PM'), () => setService('stream')],
              [Camera, L('صوري', 'My photos'), L('صورك من الحفل، يختارها النظام لك بعد الحفل', 'Your ceremony photos, picked for you after the ceremony'), () => goTab('photos')],
              [BarChart3, L('الدفعة بالأرقام', 'The class in numbers'), L('كم خريج، وكم كلية', 'How many graduates and colleges'), () => goTab('stats')],
            ] as [typeof Ticket, string, string, () => void][]).map(([Icon, name, sub, go]) => (
              <li key={name}>
                <button onClick={() => { sfx.tick(); setMoreOpen(moreOpen === name ? null : name); }} aria-expanded={moreOpen === name} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2.5 text-start hover:bg-sand-100">
                  <span className="octa grid size-10 shrink-0 place-items-center bg-brand-50"><Icon className="size-5 text-brand-700" aria-hidden strokeWidth={1.8} /></span>
                  <span className="min-w-0 flex-1 text-base font-bold">{name}</span>
                  <ChevronDown className={`size-4 text-ink-400 transition-transform ${moreOpen === name ? 'rotate-180' : ''}`} aria-hidden />
                </button>
                <AnimatePresence initial={false}>{moreOpen === name && (
                  <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                    <div className="flex items-center gap-3 px-3.5 pb-3 ps-[66px]">
                      <p className="min-w-0 flex-1 text-sm text-ink-600">{sub}</p>
                      <button onClick={() => { sfx.tick(); go(); }} className="min-h-10 shrink-0 rounded-xl bg-brand-700 px-4 text-sm font-bold text-white">{L('فتح', 'Open')}</button>
                    </div>
                  </motion.div>
                )}</AnimatePresence>
              </li>
            ))}
          </ul>
          <h3 className="mt-5 text-sm font-bold text-ink-600">{L('الإعدادات', 'Settings')}</h3>
          <ul className="mt-2 divide-y divide-black/5 overflow-hidden rounded-2xl bg-card shadow-sm ring-1 ring-black/5">
            {([
              [L('أصوات الأزرار', 'Button sounds'), sound, () => { const v = !sound; if (!v) bgm.stop(0.3); setSound(v); setSoundOn(v); if (v) sfx.tick(); }],
              [L('موسيقى الصفحة الرئيسية', 'Home page music'), music && sound, () => { const v = !(music && sound); if (v && !sound) { setSound(true); setSoundOn(true); } setMusic(v); tapped.current = true; try { localStorage.setItem('gc-music', v ? '1' : '0'); } catch { /* blocked */ } }],
            ] as [string, boolean, () => void][]).map(([name, on, flip]) => (
              <li key={name}><button role="switch" aria-checked={on} onClick={flip} className="flex min-h-13 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-start">
                <span className="text-base font-semibold">{name}</span>
                <span aria-hidden className={`relative h-7 w-12 rounded-full transition ${on ? 'bg-brand-700' : 'bg-ink-400/40'}`}><span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${on ? 'start-6' : 'start-1'}`} /></span>
              </button></li>
            ))}
            <li className="flex min-h-13 items-center justify-between gap-3 px-3.5 py-2"><span className="text-base font-semibold">{L('الوضع الليلي', 'Dark mode')}</span><ThemeButton lang={lang} /></li>
            {/* Demo: jump to the day step 1 opens, to try the journey now. */}
            {!p.preview && now.getTime() < Date.parse(stations[0].opens_at) && <li><button onClick={() => { sfx.tick(); p.setPreview(new Date(Date.parse(stations[0].opens_at) + 60_000).toISOString()); goTab('home'); }} className="flex min-h-13 w-full items-center justify-between gap-3 px-3.5 py-2.5 text-start">
              <span className="min-w-0"><span className="block text-base font-semibold">{L('جرّب الرحلة من الخطوة ١', 'Try the journey from step 1')}</span><span className="block text-xs text-ink-600">{L(`تبدأ فعليًا ${fmtDay(stations[0].opens_at)}`, `Really starts ${fmtDay(stations[0].opens_at)}`)}</span></span>
              <span className="shrink-0 rounded-full bg-brand-700 px-3 py-1.5 text-sm font-bold text-white">{L('جرّب', 'Try')}</span>
            </button></li>}
          </ul>
        </section>}
        {MORE_TABS.includes(tab) && tab !== 'more' && <button onClick={() => goTab('more')} className="-mt-1 mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-bold text-brand-700">{ar ? <ChevronRight className="size-4" aria-hidden /> : <ChevronLeft className="size-4" aria-hidden />}{L('رجوع', 'Back')}</button>}
        {tab === 'services' && <section id="services" aria-labelledby="svc-h">
          <h2 id="svc-h" className="text-lg font-extrabold">{L('خدمات يوم الحفل', 'Ceremony-day services')}</h2>
          <div className="mt-3 grid grid-cols-3 gap-2.5">
            {([
              [Ticket, L('تذاكري', 'My tickets'), () => setService('exchange')],
              [Armchair, L('مقاعد الضيوف', 'Family seats'), () => setSeats(true)],
              [ShoppingBag, L('المتجر', 'Store'), () => setStore('')],
              [UtensilsCrossed, L('طلب الطعام إلى المقعد', 'Food to seat'), () => setStore('food:')],
              [Radio, L('البث المباشر', 'Live stream'), () => setService('stream')],
              [Car, L('أين أوقفت سيارتي؟', 'My parking'), () => setService('parking')],
              [PenLine, L('طلب خاص', 'Special request'), () => setService('request')],
            ] as [typeof Ticket, string, () => void][]).map(([Icon, name, go]) => (
              <button key={name} onClick={() => { sfx.tick(); go(); }} className="flex min-h-[88px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-card p-2 text-center shadow-sm ring-1 ring-black/5 transition hover:ring-brand-600 active:scale-[.98]">
                <span className="octa grid size-12 place-items-center bg-brand-50"><Icon className="size-6 text-brand-700" aria-hidden strokeWidth={1.8} /></span><span className="text-xs font-bold leading-tight">{name}</span>
              </button>
            ))}
          </div>
        </section>}
        {tab === 'nearby' && <NearbyStrip doc={p.services} lang={lang} onOpen={setNearby} />}
        {tab === 'news' && <News lang={lang} now={now} ceremony={ceremony} extra={p.live?.content?.news} onSoon={(m) => say(m)} />}
        {tab === 'stats' && <Stats lang={lang} college={grad.college_code} />}
        {tab === 'post' && <GradPost grad={grad} lang={lang} />}
        {tab === 'photos' && <MyPhotos grad={grad} lang={lang} now={now} />}
        <div aria-hidden className="h-28" />
      </main>

      {/* One "next step" pill on every tab (on home and the path only once their own next-step card is scrolled away). */}
      {next && sheet === null && (scrolled || (tab !== 'home' && tab !== 'path')) && (
        <button onClick={() => openNode(cur)} style={{ bottom: 'calc(84px + env(safe-area-inset-bottom))' }}
          className={`fixed start-1/2 z-30 flex min-h-12 max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-2 rounded-full px-4 py-1.5 text-start shadow-lg ring-2 ring-white/70 rtl:translate-x-1/2 ${nextState === 'open' ? 'gc-nudge bg-brand-700 text-white' : 'bg-card text-ink-900'}`}>
          <Route className="size-5 shrink-0" aria-hidden />
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-extrabold">{L(`الخطوة ${num(cur + 1, lang)}: ${label(next)}`, `Step ${cur + 1}: ${label(next)}`)}</span>
            <span className={`block truncate text-xs ${nextState === 'open' ? 'text-white/85' : 'text-ink-600'}`}>{nextState === 'open' ? L('متاحة الآن، اضغط للمتابعة', 'Open now, tap to continue') : opensLabel(next, now, lang)}</span>
          </span>
          {ar ? <ChevronLeft className="size-5 shrink-0" aria-hidden /> : <ChevronRight className="size-5 shrink-0" aria-hidden />}
        </button>
      )}

      {/* Bottom bar: four places, always in reach of the thumb. */}
      <nav aria-label={L('أقسام الموقع', 'Site sections')} style={{ viewTransitionName: 'gc-nav' }} className="fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <ul className="mx-auto grid max-w-lg grid-cols-4">
          {([
            ['home', Home, L('الرئيسية', 'Home')], ['path', Route, L('خطواتي', 'My steps')], ['ticket', Ticket, L('تذاكري', 'My tickets')], ['more', Menu, L('المزيد', 'More')],
          ] as [Tab, typeof Home, string][]).map(([id, Icon, name]) => {
            const on = id === 'more' ? MORE_TABS.includes(tab) : tab === id;
            return (
              <li key={id}><button onClick={() => goTab(id)} aria-current={on ? 'page' : undefined}
                className={`flex h-[4.6rem] w-full flex-col items-center justify-center gap-0.5 text-xs font-bold ${on ? 'text-brand-700' : 'text-ink-600'}`}>
                <span className={`grid h-7 w-12 place-items-center rounded-full ${on ? 'bg-brand-50' : ''}`}><Icon className="size-5" aria-hidden strokeWidth={on ? 2.4 : 1.8} /></span>{name}
              </button></li>
            );
          })}
        </ul>
      </nav>

      {/* Left-edge tab for messages */}
      <button onClick={openInbox} aria-label={L('الرسائل', 'Messages')} className="fixed left-0 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-center md:flex gap-1 rounded-r-2xl bg-brand-700 px-1.5 py-3 text-white shadow-md">
        <Mail className="size-4" />
        <span className="text-xs font-bold [writing-mode:vertical-rl]">{L('الرسائل', 'Messages')}</span>
        {unread > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-[#c43c3c] px-1 text-xs font-bold leading-5">{num(unread, lang)}</span>}
      </button>

      {/* ---- One step: the walkthrough ---- */}
      <AnimatePresence>
        {sheet !== null && (
          <StepSheet key="step" stations={stations} states={stations.map((_, j) => state(j))} onGo={(j) => { if (j < 0 || j >= n) return; setDir(j > sheet ? 1 : -1); openNode(j); }} dir={dir} s={stations[sheet]} i={sheet} n={n} grad={grad} lang={lang} now={now} st={state(sheet)} wasDone={wasDone} closure={closure}
            next={stations.slice(sheet + 1).find((x) => !finished(x)) ?? null} reduce={!!reduce}
            onClose={closeSheet} onDone={() => { sfx.done(); try { navigator.vibrate?.(20); } catch { /* not supported */ } setClosure(true); }} onDetails={() => p.onDetails(stations[sheet].id)} onMap={(pl) => { setMapPlace(pl); setMapOpen(true); }} onInbox={() => { closeSheet(); openInbox(); }}
            onFinish={(undo) => { const s = stations[sheet]; closeSheet(); say(L(`أكملت «${label(s)}» ✓`, `“${label(s)}” done ✓`), undo); }}
            onNext={() => { const s = stations[sheet]; const j = stations.findIndex((x, k) => k > sheet && !finished(x)); say(L(`أكملت «${label(s)}» ✓`, `“${label(s)}” done ✓`)); if (j < 0) closeSheet(); else { setDir(1); openNode(j, true); } }}
            onUndone={() => say(L('أُعيدت إلى غير مكتملة', 'Marked as not done'))} />
        )}
      </AnimatePresence>

      {/* ---- Help ---- */}
      <AnimatePresence>
        {help && (
          <Sheet onClose={() => setHelp(false)} title={L('تحتاج مساعدة؟', 'Need help?')} lang={lang} reduce={!!reduce}>
            <AskAssistant lang={lang} stations={stations} who={`${isFemale(grad) ? L('خريجة', 'female graduate') : L('خريج', 'graduate')} · ${grad.college} · ${role === 'res' ? L('يسكن في السكن الجامعي', 'lives on campus') : L('يسكن خارج الجامعة', 'lives off campus')}`} />
            <Faq lang={lang} extra={p.live?.content?.faq} />
            <h3 className="font-extrabold">{L('تكلّم مع أحد', 'Talk to someone')}</h3>
            <p className="text-sm text-ink-600">{L('هنا تجد جهات التواصل، ومكان وصول رسائل التخرج.', 'Who to contact, and where graduation emails arrive.')}</p>
            <ul className="mt-3 space-y-2">
              {p.contacts.contacts.map((c) => {
                const body = (
                  <>
                    <span className="text-2xl" aria-hidden>{ICON[c.icon] ?? '📞'}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5 font-bold">{tx(c.name, lang)}{c.url ? <ExternalLink className="size-3.5 text-ink-400" /> : <Mail className="size-3.5 text-ink-400" />}</span>
                      <span className="mt-0.5 block text-sm text-ink-600">{tx(c.for, lang)}</span>
                      {(c.email || c.phone) && <span dir="ltr" className="mt-0.5 block select-all text-start text-xs font-semibold text-brand-700">{c.email ?? c.phone}</span>}
                      {c.sample && <span className="mt-1 inline-block rounded-full bg-gold-100 px-2 py-0.5 text-xs font-bold text-ink-900">{L('عنوان تجريبي تحدده اللجنة', 'Sample address, set by the committee')}</span>}
                    </span>
                  </>
                );
                const box = 'flex items-start gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-black/5';
                return (
                  <li key={c.id}>
                    {c.url
                      ? <a href={c.url} target="_blank" rel="noopener noreferrer" className={`${box} hover:ring-brand-600/40`}>{body}</a>
                      : <div className={box}>{body}
                          <button onClick={async () => say(await copyText(c.email ?? c.phone ?? '') ? L('انتسخ الإيميل، الصقه في بريدك', 'Email copied; paste it in your mail app') : L('اضغط مطوّل على الإيميل وانسخه', 'Press and hold the address to copy it'))}
                            className="shrink-0 self-center rounded-full bg-brand-700 px-3 py-2 text-xs font-bold text-white">{L('انسخ', 'Copy')}</button>
                        </div>}
                  </li>
                );
              })}
            </ul>
            {p.contacts.emails && (
              <div className="mt-3 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-600/20">
                <p className="flex items-center gap-2 font-bold text-brand-800"><Mail className="size-4" />{tx(p.contacts.emails.title, lang)}</p>
                <ul className="mt-2 space-y-1.5 text-sm text-ink-900">
                  {p.contacts.emails.tips.map((t, k) => <li key={k} className="flex gap-2"><span className="text-brand-700">{num(k + 1, lang)}.</span>{tx(t, lang)}</li>)}
                </ul>
              </div>
            )}
            <div className="mt-3 rounded-2xl bg-card p-4 text-sm shadow-sm ring-1 ring-black/5">
              <p className="font-bold">{L('كيف أستخدم القائمة؟', 'How does the checklist work?')}</p>
              <ul className="mt-1.5 space-y-1 text-ink-600">
                <li>🟡 {L('الدائرة الصفراء: خطوتك الحالية، اضغطها للبدء.', 'Yellow circle: your step now. Tap it to start.')}</li>
                <li>✅ {L('الخضراء: مكتملة.', 'Green: done.')}</li>
                <li>🔒 {L('الرمادية: تُفتح بعد إكمال ما قبلها.', 'Grey: opens when you finish the one before.')}</li>
              </ul>
            </div>
            <div className="mt-3 flex items-center justify-between rounded-2xl bg-card p-3 text-sm shadow-sm ring-1 ring-black/5 sm:hidden"><span className="font-semibold">{L('الوضع الليلي / النهاري', 'Dark / light mode')}</span><ThemeButton lang={lang} /></div>
            {p.onExit && <button onClick={p.onExit} className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-ink-600 ring-1 ring-black/10"><LogOut className="size-4 rtl:-scale-x-100" />{L('تسجيل خروج', 'Log out')}</button>}
          </Sheet>
        )}
      </AnimatePresence>

      {/* ---- Messages drawer: slides in from the left ---- */}
      <AnimatePresence>
        {inbox && (<>
          <motion.div key="shade" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setInbox(false)} className="fixed inset-0 z-40 bg-black/40" aria-hidden />
          <motion.aside key="inbox" role="dialog" aria-modal="true" aria-label={L('الرسائل', 'Messages')}
            initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: reduce ? 0 : 0.25 }}
            className="fixed inset-y-0 left-0 z-50 flex h-dvh w-[88%] max-w-sm flex-col bg-sand-50 shadow-2xl">
            <div className="flex items-center gap-2 border-b border-black/5 px-4 py-3">
              <Bell className="size-5 text-brand-700" />
              <p className="flex-1 text-lg font-bold">{L('الرسائل والتنبيهات', 'Messages and alerts')}</p>
              <button autoFocus onClick={() => setInbox(false)} aria-label={L('إغلاق', 'Close')} className="grid size-10 place-items-center rounded-full hover:bg-card"><X className="size-5" /></button>
            </div>
            <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] [-webkit-overflow-scrolling:touch]">
              {msgs.length === 0 && <p className="p-6 text-center text-sm text-ink-600">{L('لا توجد رسائل حتى الآن، وستظهر هنا رسائل الجامعة فور إرسالها.', 'No messages yet. When the university sends something, it shows here.')}</p>}
              {(msgAll ? msgs : msgs.slice(0, 1)).map((m) => {
                const si = m.station ? stations.findIndex((x) => x.id === m.station) : -1;
                const tone = m.level === 'urgent' ? 'ring-red-500/40' : m.level === 'warn' ? 'ring-amber-500/50' : 'ring-black/5';
                return (
                  <article key={m.id} className={`rounded-2xl bg-card p-3.5 shadow-sm ring-1 ${tone}`}>
                    <p className="flex items-center gap-2 text-xs text-ink-600"><b className="text-ink-900">{m.from}</b><span className="ms-auto shrink-0">{ago(m.at)}</span></p>
                    <p className="mt-1 text-[15px] leading-relaxed">{m.level === 'urgent' ? '🚨 ' : m.level === 'warn' ? '⚠️ ' : ''}{m.text}</p>
                    {si >= 0 && state(si) !== 'locked' && (
                      <button onClick={() => { setInbox(false); openNode(si); }} className="mt-2 min-h-9 rounded-full bg-brand-700 px-3 text-xs font-bold text-white">
                        {L(`افتح «${label(stations[si])}»`, `Open “${label(stations[si])}”`)}
                      </button>
                    )}
                  </article>
                );
              })}
              {/* Older messages stay stacked behind the newest one, like phone notifications. */}
              {!msgAll && msgs.length > 1 && (
                <button onClick={() => setMsgAll(true)} className="relative block w-full pt-1 text-center" aria-label={L(`عرض جميع الرسائل (${num(msgs.length, lang)})`, `Show all ${msgs.length} messages`)}>
                  <span aria-hidden className="absolute inset-x-3 -top-3 h-4 rounded-b-2xl bg-card/80 shadow-sm ring-1 ring-black/5" />
                  {msgs.length > 2 && <span aria-hidden className="absolute inset-x-6 -top-1 h-4 rounded-b-2xl bg-card/60 shadow-sm ring-1 ring-black/5" />}
                  <span className="mt-3 inline-flex min-h-10 items-center rounded-full bg-card px-4 text-sm font-bold text-brand-700 ring-1 ring-black/5">{L(`عرض الكل (${num(msgs.length, lang)})`, `Show all (${msgs.length})`)}</span>
                </button>
              )}
              {msgAll && msgs.length > 1 && <button onClick={() => setMsgAll(false)} className="mx-auto block min-h-10 rounded-full px-4 text-sm font-bold text-ink-600">{L('طي الرسائل', 'Collapse')}</button>}
            </div>
          </motion.aside>
        </>)}
      </AnimatePresence>

      <ShareSheet msg={shareMsg} lang={lang} onClose={() => setShareMsg(null)} />

      {/* Nearby services (optional) */}
      <AnimatePresence>
        {nearby && (
          <Sheet title={L('قريب منك يوم الحفل', 'Near you on the day')} onClose={() => setNearby(null)} lang={lang} reduce={!!reduce}
            top={<p className="text-xs font-semibold text-ink-600">{L('خدمات اختيارية، ليست من الخطوات', 'Optional services, not steps')}</p>}>
            <NearbyPanel doc={p.services} places={p.places} stadium={p.stadium} live={p.live ?? EMPTY_LIVE} lang={lang} start={nearby} />
          </Sheet>
        )}
      </AnimatePresence>

      {/* Help is always one tap away: a tab pinned to the side edge, clear of the bottom bar and the next-step pill. */}
      {sheet === null && !help && !mapOpen && (
        <button onClick={() => { sfx.tick(); setHelp(true); }} aria-label={L('تحتاج مساعدة؟ اسأل المساعد', 'Need help? Ask the assistant')}
          className="fixed left-0 top-[46%] z-30 flex w-10 flex-col items-center gap-1 rounded-r-2xl bg-brand-700 py-3 text-white shadow-lg ring-1 ring-gold-500/50">
          <MessageCircleQuestion className="size-5" aria-hidden />
          <span className="text-xs font-extrabold leading-tight">{L('اسأل', 'Ask')}</span>
        </button>
      )}

      {/* Map sheet */}
      {mapOpen && (
        <div role="dialog" aria-modal="true" aria-label={L('خريطة الجامعة', 'Campus map')} className="fixed inset-0 z-[80] flex flex-col bg-sand-50">
          <div className="flex items-center gap-2 border-b border-black/5 px-3 py-2">
            <button autoFocus onClick={() => setMapOpen(false)} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-base font-bold text-brand-700">{ar ? <ChevronRight className="size-5" aria-hidden /> : <ChevronLeft className="size-5" aria-hidden />}{L('رجوع', 'Back')}</button>
            <p className="flex-1 text-center font-bold">{L('خريطة يوم الحفل', 'Ceremony-day map')}</p>
            <span className="w-16" aria-hidden />
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            {/* One map for the day (YAZEN 8 Dec): routes, steps, going/return and its own 2D/3D switch live inside it. */}
            {/* Two views: the organizers' approved map with tappable places (default), and the campus map (2D first, 3D optional). */}
            <div role="tablist" aria-label={L('نوع الخريطة', 'Map type')} className="mb-3 grid grid-cols-2 gap-1 rounded-2xl bg-card p-1 ring-1 ring-black/5">
              {([['official', L('الخريطة المعتمدة', 'Approved map')], ['campus', L('خريطة الجامعة', 'Campus map')]] as const).map(([k, lb]) => (
                <button key={k} role="tab" aria-selected={mapView === k} onClick={() => smooth(() => setMapView(k))} className={`min-h-11 rounded-xl text-sm font-bold ${mapView === k ? 'bg-brand-700 text-white' : 'text-ink-600'}`}>{lb}</button>
              ))}
            </div>
            {mapView === 'official' ? <OfficialMap lang={lang} mine={MINE[role]} />
              : mapPlace ? <CampusMap lang={lang} place={mapPlace} /> : <CampusMap lang={lang} role={role} />}
          </div>
        </div>
      )}

      {confetti && <Confetti reduce={!!reduce} />}
      <AnimatePresence>{pathIntro && <PathPreview stations={stations} lang={lang} onClose={() => setPathIntro(false)} />}</AnimatePresence>
      <AnimatePresence>{seats && <SeatPicker now={now} count={Math.min(6, seatCount())} lang={lang} grad={grad} onClose={() => setSeats(false)} onBooked={(b) => { setSeats(false); setService(null); window.dispatchEvent(new Event('gc-seats')); say(L(`تم! مربع ${b.section} صف ${b.row}`, `Booked! Block ${b.section} row ${b.row}`)); }} />}</AnimatePresence>
      <AnimatePresence>{store !== false && <Store now={now} grad={grad} lang={lang} cat={store.startsWith('food:') ? 'food' : 'shop'} focus={store.replace('food:', '') || undefined} onClose={() => setStore(false)} />}</AnimatePresence>
      <AnimatePresence>{service && <Service id={service} grad={grad} lang={lang} now={now} ceremony={ceremony} onClose={() => setService(null)} />}</AnimatePresence>
      <AnimatePresence>{toss && <CapToss grad={grad} lang={lang} onClose={() => setToss(false)} onCard={() => { setToss(false); setCard(true); }} />}</AnimatePresence>
      <AnimatePresence>{years && <YearsIntro grad={grad} lang={lang} onDone={endYears} />}</AnimatePresence>
      {card && <GradCard grad={grad} lang={lang} onClose={() => setCard(false)} />}

      {/* Feedback toast (with undo) */}
      <AnimatePresence>
        {toast && (
          <motion.div role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="fixed inset-x-4 bottom-36 z-[70] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-brand-900 px-4 py-3 text-sm font-semibold text-white shadow-lg ring-1 ring-white/15">
            <span className="flex-1">{toast.text}</span>
            {toast.undo && <button onClick={() => { toast.undo?.(); setToast(null); }} className="min-h-9 rounded-lg bg-white/15 px-3 font-bold text-gold-400">{L('تراجع', 'Undo')}</button>}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** A bottom sheet on phones, a centred card on bigger screens. */
function Sheet({ title, onClose, children, lang, reduce, top }: { title: string; onClose: () => void; children: React.ReactNode; lang: Lang; reduce: boolean; top?: React.ReactNode }) {
  return (<>
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 z-40 bg-black/45" aria-hidden />
    <motion.div role="dialog" aria-modal="true" aria-label={title}
      initial={reduce ? { opacity: 0 } : { y: '100%' }} animate={reduce ? { opacity: 1 } : { y: 0 }} exit={reduce ? { opacity: 0 } : { y: '100%' }} transition={{ type: 'tween', duration: 0.25 }}
      className="fixed inset-x-0 bottom-0 z-50 mx-auto flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl bg-sand-50 shadow-2xl sm:bottom-6 sm:rounded-3xl">
      <div className="flex items-center gap-2 px-4 pb-2 pt-3">
        <div className="min-w-0 flex-1">{top}<h2 className="text-2xl font-bold leading-tight">{title}</h2></div>
        <button autoFocus onClick={onClose} aria-label={lang === 'ar' ? 'إغلاق' : 'Close'} className="grid size-10 shrink-0 place-items-center rounded-full bg-card ring-1 ring-black/5"><X className="size-5" /></button>
      </div>
      <div className="overflow-y-auto px-4 pb-6">{children}</div>
    </motion.div>
  </>);
}

/** One step: what to do (tick each task), buttons that show how, then a clear "done" screen. */
type StepProps = {
  s: JStation; i: number; n: number; grad: Grad; lang: Lang; now: Date; st: NodeState; wasDone: boolean; closure: boolean; next: JStation | null; reduce: boolean;
  onClose: () => void; onDone: () => void; onFinish: (undo: () => void) => void; onNext: () => void; onUndone: () => void; onDetails: () => void; onMap: (place?: string) => void; onInbox: () => void;
  stations: JStation[]; states: NodeState[]; onGo: (j: number) => void; dir: number;
};

/** The step sheet: numbered dots on top (jump to any open step), then the step itself, sliding sideways when you move between steps. */
function StepSheet(props: StepProps) {
  const { s, i, n, lang, reduce, closure, onClose, onFinish, states, stations, onGo, dir } = props;
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const close = closure ? () => { const before = readTicks(s.id); onFinish(() => writeTicks(s.id, before.slice(0, -1))); } : onClose;
  const top = (<>
    <ol aria-label={L('كل الخطوات', 'All steps')} className="-mx-1 mb-2 flex items-center gap-[3px] overflow-x-auto px-1 py-1 [scrollbar-width:none]">
      {stations.map((x, j) => {
        const stt = states[j]; const here = j === i;
        return (
          <li key={x.id} className="shrink-0">
            <button onClick={() => j !== i && onGo(j)} aria-current={here ? 'step' : undefined}
              aria-label={`${L('الخطوة', 'Step')} ${num(j + 1, lang)}: ${tx(x.label ?? x.title, lang)} · ${stt === 'done' ? L('مكتملة', 'done') : stt === 'locked' ? L('مقفلة', 'locked') : L('متاحة', 'open')}`}
              className={`grid size-[26px] place-items-center rounded-full text-xs font-extrabold transition ${here ? 'ring-2 ring-brand-700 ring-offset-2 ring-offset-sand-50' : ''} ${
                stt === 'done' ? 'bg-brand-600 text-white' : stt === 'open' ? 'bg-gold-500 text-brand-900' : stt === 'todo' ? 'bg-card text-ink-900 ring-1 ring-brand-600/40' : 'bg-ink-400/20 text-ink-600'}`}>
              {stt === 'done' ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : num(j + 1, lang)}
            </button>
          </li>
        );
      })}
    </ol>
    <p className="text-xs font-bold text-ink-400">{L(`الخطوة ${num(i + 1, lang)} من ${num(n, lang)}`, `Step ${i + 1} of ${n}`)}</p>
  </>);
  const off = (reduce ? 0 : 48) * dir * (ar ? -1 : 1);
  return (
    <Sheet title={tx(s.label ?? s.title, lang)} onClose={close} lang={lang} reduce={reduce} top={top}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div key={s.id} initial={{ opacity: 0, x: off }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -off }} transition={{ duration: 0.2, ease: 'easeOut' }}>
          <StepBody {...props} />
        </motion.div>
      </AnimatePresence>
    </Sheet>
  );
}

function StepBody({ s, i, n, grad, lang, now, st, wasDone, closure, next, reduce, onClose, onDone, onFinish, onNext, onUndone, onDetails, onMap, onInbox, stations, states, onGo }: StepProps) {
  void n;
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [ticks, setTicks] = useState<number[]>(() => readTicks(s.id));
  useEffect(() => { const r = () => setTicks(readTicks(s.id)); window.addEventListener('gc-steps', r); return () => window.removeEventListener('gc-steps', r); }, [s.id]);
  const waiting = false; // steps are never blocked by their date
  void st;
  const all = s.steps.length > 0 && s.steps.every((_, k) => ticks.includes(k));
  const left = s.steps.length - s.steps.filter((_, k) => ticks.includes(k)).length;
  const toggle = (k: number) => { if (waiting) return; (ticks.includes(k) ? sfx.untick : sfx.tick)(); writeTicks(s.id, ticks.includes(k) ? ticks.filter((x) => x !== k) : [...ticks, k]); };
  const kf = keyFacts(s, grad, lang);
  const [form, setForm] = useState<number | null>(null);
  const [openHow, setOpenHow] = useState<number | null>(null);
  const [popup, setPopup] = useState<Popup | null>(null);
  const [infoOpen, setInfoOpen] = useState<number | null>(null);
  const runHow = (h: { type: string; label: unknown; url?: string }) => {
    if (h.type === 'link' && h.url) openUrl(h.url);
    else if (h.type === 'map') onMap();
    else if (h.type === 'calendar') {
      const start = new Date(s.id === 'gown-appointment' || s.id === 'gown-pickup' ? `${grad.gown_pickup_date}T09:00:00+03:00` : s.id === 'rehearsal' ? `${grad.rehearsal_date}T20:30:00+03:00` : s.opens_at);
      const ics = buildICS({ uid: `${s.id}-${grad.graduate_id}`, title: tx(s.label ?? s.title, lang), location: L('جامعة الملك فهد للبترول والمعادن', 'KFUPM, Dhahran'), start, end: new Date(start.getTime() + 2 * 3600_000), alarms: ['-P1D', '-PT2H'] });
      void saveFile(`${s.id}.ics`, new Blob([ics], { type: 'text/calendar' }));
    } else onDetails();
  };
  const finishAndClose = () => { const before = ticks; onFinish(() => writeTicks(s.id, before.slice(0, -1))); };
  const after = stations[i + 1] ?? null;
  const dayOf = (iso: string) => new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { timeZone: 'Asia/Riyadh', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso));

  if (closure) {
    return (
      <>
        <div className="py-4 text-center">
          <motion.div initial={reduce ? false : { scale: 0.3, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}
            className="mx-auto grid size-20 place-items-center rounded-full bg-brand-600 text-white shadow-lg"><Check className="size-10" strokeWidth={3} /></motion.div>
          <p className="mt-3 text-xl font-extrabold">{L('أحسنت! أكملت هذه الخطوة', 'Well done! Step complete')}</p>
          {s.ask?.yes && <p className="mt-2 text-base leading-relaxed text-ink-600">{tx(s.ask.yes, lang)}</p>}
          {next && (
            <p className="mx-auto mt-4 inline-flex items-center gap-2 rounded-2xl bg-card px-4 py-2.5 text-sm shadow-sm ring-1 ring-black/5">
              <span aria-hidden>{next.icon}</span>{L('التالية:', 'Next:')} <b>{tx(next.label ?? next.title, lang)}</b>
              {stationState(next, now) === 'upcoming' && <span className="text-ink-600">· {opensLabel(next, now, lang)}</span>}
            </p>
          )}
          <button onClick={next ? onNext : finishAndClose} className="mt-5 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 py-3 text-base font-extrabold text-white shadow-sm">
            {next ? L('أكمل إلى الخطوة التالية', 'Continue to the next step') : L('العودة إلى خطواتي', 'Back to my steps')}{next && (ar ? <ChevronLeft className="size-5" aria-hidden /> : <ChevronRight className="size-5" aria-hidden />)}</button>
        </div>
      </>
    );
  }

  const tasks = s.tasks ?? s.steps.map((x) => ({ text: x, how: undefined, act: undefined }));
  const plain = (t: string) => t.replace(/[[\]]/g, '');
  const DETAIL: Record<string, string> = { rehearsal: 'rehearsal', seating: 'seating', march: 'march', 'route-to-gate': 'gather' };
  // Every [word] opens a small sheet over this step (map place, link steps, or the personal detail), never a new page.
  const runAct = (k: number) => {
    const t = tasks[k]; const a = t?.act; if (!a) return;
    const title = plain(tx(t.text, lang));
    if (a.type === 'form' || a.type === 'image' || a.type === 'route' || a.type === 'video' || a.type === 'dress' || a.type === 'photo') { setForm(form === k ? null : k); return; }
    if (a.type === 'link' && a.url) setPopup({ kind: 'link', title, url: a.url, how: t.how ? plain(tx(t.how, lang)) : undefined });
    else if (a.type === 'map') setPopup({ kind: 'place', title, place: a.place || undefined, name: s.id === 'gown-pickup' ? kf.where : s.id === 'after' ? en(grad.stadium_exit, lang) : undefined });
    else if (a.type === 'inbox') onInbox();
    else if (a.type === 'calendar') runHow({ type: 'calendar', label: '' });
    else if (DETAIL[s.id]) setPopup({ kind: 'detail', title, topic: DETAIL[s.id] });
    else onDetails();
  };
  const tickOn = (k: number) => { if (!ticks.includes(k)) { sfx.tick(); writeTicks(s.id, [...readTicks(s.id).filter((x) => x !== k), k]); } };
  /** Task text with the [tappable word] turned into a link-style button that opens a sheet over the step. */
  const rich = (k: number, text: string) => text.split(/(\[[^\]]+\])/).map((part, j) =>
    part.startsWith('[') && tasks[k]?.act
      ? <button key={j} onClick={() => runAct(k)} className="inline font-bold text-brand-700 underline decoration-2 underline-offset-4 hover:decoration-gold-500">{part.slice(1, -1)}</button>
      : <span key={j}>{part.replace(/[[\]]/g, '')}</span>);
  // Where: tappable when we know the place on the map (or the personal detail).
  const wherePlace = s.id === 'gown-pickup' || s.id === 'gown-appointment' ? 'b68' : s.id === 'photo' ? (isFemale(grad) ? 'b60' : 'b54') : s.id === 'route-to-gate' ? (/٦٠|60/.test(grad.gathering_point) ? 'b60' : 'b54') : s.id === 'rehearsal' ? 'بوابة الاستاد ٣' : undefined;
  // Ceremony day: one or two lines for this graduate only (resident / off-campus / female), and the place opens Google Maps directly.
  const day = dayStep(s.id, routeRole(grad), grad.gathering_point);
  const where = day?.where ? day.where[ar ? 0 : 1] : kf.where;
  const whereTap = day?.link ? () => openUrl(day.link!) : wherePlace ? () => setPopup({ kind: 'place', title: L('المكان على الخريطة', 'On the map'), place: wherePlace, name: kf.where })
    : DETAIL[s.id] ? () => setPopup({ kind: 'detail', title: L('مكانك', 'Your place'), topic: DETAIL[s.id] }) : undefined;
  const info = s.info ?? [];
  const tapInfo = (k: number) => {
    const r = info[k]; const a = r?.act; if (!a) return;
    if (a.type === 'map') setPopup({ kind: 'place', title: tx(r.k, lang), place: a.place || undefined });
    else if (a.type === 'calendar') runHow({ type: 'calendar', label: '' });
    else if (a.type === 'detail') setPopup({ kind: 'detail', title: tx(r.v, lang), topic: DETAIL[s.id] ?? 'seating' });
    else setInfoOpen(infoOpen === k ? null : k);
  };
  const chev = ar ? <ChevronLeft className="size-4 shrink-0 self-center text-ink-400" aria-hidden /> : <ChevronRight className="size-4 shrink-0 self-center text-ink-400" aria-hidden />;
  const row = (key: string, k: string, v: string, onTap?: () => void, strong = true, expanded?: boolean) => onTap
    ? <div key={key}><dt className="sr-only">{k}</dt><dd><button onClick={onTap} aria-expanded={expanded} className="flex min-h-11 w-full items-baseline gap-3 px-3.5 py-2 text-start">
        <span aria-hidden className="w-14 shrink-0 text-sm text-ink-600">{k}</span><span className="min-w-0 flex-1 text-sm font-semibold text-brand-700 underline decoration-brand-700/30 underline-offset-4">{v}</span>{expanded === undefined ? chev : <ChevronDown className={`size-4 shrink-0 self-center text-ink-400 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden />}</button></dd></div>
    : <div key={key} className="flex items-baseline gap-3 px-3.5 py-2"><dt className="w-14 shrink-0 text-sm text-ink-600">{k}</dt><dd className={`min-w-0 flex-1 text-sm ${strong ? 'font-semibold' : ''}`}>{v}</dd></div>;
  const openRow = infoOpen !== null ? info[infoOpen] : null;

  return (
    <>
      {/* Reading order: title (sheet header) → one quiet line → guidance card (when/where/bring/dress…) → only real actions. */}
      {/* The answer to the title's question: the most important line, so it stands out first. */}
      <p className="rounded-xl border-s-4 border-gold-500 bg-gold-100 px-3 py-2 text-base font-bold leading-relaxed text-ink-900">{day ? day.short[ar ? 0 : 1] : tx(s.short ?? s.summary, lang)}</p>
      {(kf.when || where || kf.bring || info.length > 0) && (
        <dl className="mt-3 divide-y divide-black/5 rounded-2xl bg-card ring-1 ring-black/5">
          {kf.when && row('when', L('متى', 'When'), kf.when)}
          {where && row('where', L('المكان', 'Where'), where, whereTap)}
          {kf.bring && row('bring', L('أحضر', 'Bring'), kf.bring, undefined, false)}
          {info.map((r, k) => row(`i${k}`, tx(r.k, lang), tx(r.v, lang), r.act ? () => tapInfo(k) : undefined, true,
            r.act && !['map', 'detail', 'calendar'].includes(r.act.type) ? infoOpen === k : undefined))}
        </dl>
      )}
      {openRow?.act?.type === 'dress' && <div className="mt-2"><DressCode female={isFemale(grad)} lang={lang} /></div>}
      
      {openRow?.act?.type === 'video' && <div className="mt-2"><ExitVideo lang={lang} /></div>}
      {openRow?.act?.type === 'image' && openRow.act.url && (
        <figure className="mt-2 overflow-hidden rounded-2xl bg-card ring-1 ring-black/10">
          <a href={openRow.act.url} target="_blank" rel="noopener noreferrer"><img src={openRow.act.url} alt={tx(openRow.v, lang)} className="block w-full" loading="lazy" /></a>
          <figcaption className="p-2 text-sm text-ink-600">{L('الخريطة المعتمدة من المنظمين. اضغطها لتكبيرها.', 'The organizers’ approved map. Tap to enlarge.')}</figcaption>
        </figure>
      )}

      {/* A step with nothing to tick (seating, march) is information only: it completes by itself when its time passes. */}
      {tasks.length === 0 && <p className="mt-4 rounded-2xl bg-card px-3.5 py-2.5 text-sm text-ink-600 ring-1 ring-black/5">{L('لا يُطلب منك شيء هنا، وتكتمل هذه الخطوة تلقائيًا في وقتها.', 'Nothing to do here. This step completes by itself at its time.')}</p>}
      {tasks.length > 0 && <h3 className="mt-4 text-sm font-bold text-ink-600">{L(`المطلوب منك (${num(tasks.length, lang)})`, `To do (${tasks.length})`)}</h3>}
      {tasks.length > 0 && <ol className="mt-1.5 divide-y divide-black/5 rounded-2xl bg-card ring-1 ring-black/5">
        {tasks.map((task, k) => {
          const on = ticks.includes(k);
          const open = openHow === k;
          return (
            <li key={k} className="px-2 py-1">
              <div className="flex items-center gap-2">
                <motion.button onClick={() => toggle(k)} aria-pressed={on} aria-label={on ? L('محددة، اضغط لإلغاء التحديد', 'Ticked, tap to untick') : L('حدّدها عند الإنجاز', 'Tick when done')}
                  animate={on && !reduce ? { scale: [1, 1.2, 1] } : {}} className="grid size-11 shrink-0 place-items-center">
                  <span className={`grid size-6 place-items-center rounded-lg border-2 ${on ? 'border-brand-700 bg-brand-700 text-white' : 'border-ink-400/70 bg-card'}`}>{on && <Check className="size-4" strokeWidth={3} />}</span>
                </motion.button>
                <p className={`min-w-0 flex-1 text-[15px] leading-snug ${on ? 'text-ink-600 line-through decoration-ink-400/50' : 'font-medium'}`}>{rich(k, tx(task.text, lang))}</p>
                {task.how && (
                  <button onClick={() => setOpenHow(open ? null : k)} aria-expanded={open} aria-label={L('كيف؟', 'How?')} className="grid size-11 shrink-0 place-items-center rounded-full text-ink-600">
                    <ChevronDown className={`size-5 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
                  </button>
                )}
              </div>
              {open && task.how && <p className="ms-13 pb-1.5 text-sm leading-relaxed text-ink-600">{rich(k, tx(task.how, lang))}</p>}
              {form === k && task.act?.type === 'image' && task.act.url && (
                <figure className="mt-2 overflow-hidden rounded-2xl bg-card ring-1 ring-black/10">
                  <a href={task.act.url} target="_blank" rel="noopener noreferrer"><img src={task.act.url} alt={plain(tx(task.text, lang))} className="block w-full" loading="lazy" /></a>
                  <figcaption className="p-2 text-sm text-ink-600">{L('الخريطة المعتمدة من المنظمين. اضغطها لتكبيرها.', 'The organizers’ approved map. Tap to enlarge.')}</figcaption>
                </figure>
              )}
              {form === k && task.act?.type === 'route' && <button onClick={() => onMap()} className="mt-1 min-h-11 w-full rounded-xl text-sm font-bold text-brand-700 ring-1 ring-brand-700/30">{L('افتح الخريطة', 'Open the map')}</button>}
              {form === k && task.act?.type === 'video' && <ExitVideo lang={lang} />}
              {form === k && task.act?.type === 'dress' && <DressCode female={isFemale(grad)} lang={lang} />}
              {form === k && task.act?.type === 'photo' && <OfficialPhoto grad={grad} lang={lang} />}
              {form === k && task.act?.form && (
                <TaskForm kind={task.act.form} grad={grad} lang={lang} onDone={() => { tickOn(k); setForm(null); }} />
              )}
            </li>
          );
        })}
      </ol>}
      {s.id === 'invitations' && (
        <button onClick={() => window.dispatchEvent(new CustomEvent('gc-open-store', { detail: 'ticket' }))} className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-2xl bg-gold-100 px-3.5 py-2 text-start ring-1 ring-gold-500/40">
          <span className="text-lg" aria-hidden>🎟️</span>
          <span className="min-w-0 flex-1 text-sm font-semibold">{L('هل تحتاج إلى تذاكر إضافية؟ يمكنك شراؤها من المتجر (بحد أقصى تذكرتين).', 'Need more tickets? Buy them in the store (up to 2).')}</span>
          {ar ? <ChevronLeft className="size-4 shrink-0" aria-hidden /> : <ChevronRight className="size-4 shrink-0" aria-hidden />}
        </button>
      )}
      {s.happens && <p className="mt-2 px-1 text-sm leading-relaxed text-ink-400">{L('بعدها: ', 'Then: ')}{tx(s.happens, lang)}</p>}
      <StepPopup p={popup} grad={grad} lang={lang} onClose={() => setPopup(null)} onMap={(pl) => { setPopup(null); onMap(pl); }} />

      <div className="sticky bottom-0 -mx-4 mt-3 bg-sand-50 px-4 pt-2">
        {tasks.length === 0 ? (
          <button onClick={onClose} className="min-h-12 w-full rounded-2xl bg-brand-700 py-2.5 text-base font-extrabold text-white">{L('حسنًا', 'OK')}</button>
        ) : wasDone ? (
          <div className="flex gap-2">
            <button onClick={onClose} className="min-h-12 flex-1 rounded-2xl bg-brand-700 font-bold text-white">{L('تمام', 'OK')}</button>
            <button onClick={() => { writeTicks(s.id, []); onUndone(); onClose(); }} className="min-h-12 rounded-2xl px-4 text-sm font-semibold text-ink-600 ring-1 ring-black/10">{L('لم تكتمل', 'Not done yet')}</button>
          </div>
        ) : (<>
          <button onClick={onDone} disabled={!all || waiting} className="min-h-12 w-full rounded-2xl bg-brand-700 py-2.5 text-base font-extrabold text-white shadow-sm disabled:bg-ink-400/25 disabled:text-ink-600 disabled:shadow-none">
            {waiting ? opensLabel(s, now, lang) : all ? L('تم ✓', 'Done ✓') : L(`باقي ${num(left, lang)} ${left === 1 ? 'مهمة' : left === 2 ? 'مهمتان' : 'مهام'}`, `${left} left`)}
          </button>
          {s.optional && !waiting && (
            <button onClick={() => { writeTicks(s.id, s.steps.map((_, k) => k)); onDone(); }} className="mt-1.5 min-h-11 w-full rounded-xl text-sm font-semibold text-ink-600 ring-1 ring-black/10">{tx(s.optional, lang)}</button>
          )}
        </>)}
        <div className="mt-1 flex items-center justify-between">
          <button onClick={() => onGo(i - 1)} disabled={i === 0} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-bold text-ink-600 disabled:opacity-30">{ar ? <ChevronRight className="size-4" aria-hidden /> : <ChevronLeft className="size-4" aria-hidden />}{L('السابقة', 'Previous')}</button>
          <button onClick={onDetails} className="min-h-11 px-2 text-sm font-semibold text-ink-600 underline-offset-4 hover:underline">{L('كل التفاصيل', 'All details')}</button>
          <button onClick={() => onGo(i + 1)} disabled={!after} aria-disabled={!after || states[i + 1] === 'locked'} aria-label={after ? `${L('التالية', 'Next')}: ${tx(after.label ?? after.title, lang)} · ${dayOf(after.opens_at)}` : undefined} className={`inline-flex min-h-11 items-center gap-1 rounded-xl px-2 text-sm font-bold disabled:opacity-30 ${after && states[i + 1] !== 'locked' ? 'text-brand-700' : 'text-ink-400'}`}>{after && states[i + 1] === 'locked' && <Lock className="size-3.5" aria-hidden />}{L('التالية', 'Next')}{ar ? <ChevronLeft className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}</button>
        </div>
        {(s.updated_at || s.source) && <p className="pb-1 text-center text-xs text-ink-400">
          {s.updated_at && L(`آخر تحديث: ${new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-arab', { day: 'numeric', month: 'long' }).format(new Date(`${s.updated_at}T12:00:00+03:00`))}`, `Last updated: ${new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' }).format(new Date(`${s.updated_at}T12:00:00+03:00`))}`)}
          {s.updated_at && s.source ? ' · ' : ''}{s.source && L(`المصدر: ${tx(s.source, 'ar')}`, `Source: ${tx(s.source, 'en')}`)}
        </p>}
      </div>
    </>
  );
}

/** A slim live countdown under the header (seconds tick). In "time travel" it shows the travelled date and a way back to today. */
function CountdownRow({ base, ceremony, lang, preview, onToday }: { base: Date; ceremony: string; lang: Lang; preview: boolean; onToday: () => void }) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [t0] = useState(() => Date.now());
  const [tick, setTick] = useState(0);
  useEffect(() => { const id = setInterval(() => setTick((v) => v + 1), 1000); return () => clearInterval(id); }, []);
  void tick;
  const now = base.getTime() + (Date.now() - t0);
  const start = new Date(`${new Date(ceremony).toISOString().slice(0, 10)}T20:00:00+03:00`).getTime();
  const ms = start - now;
  const d = Math.floor(ms / 86_400_000), h = Math.floor((ms % 86_400_000) / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000), sec = Math.floor((ms % 60_000) / 1000);
  const box = (v: number, unit: string) => (
    <span className="inline-flex items-baseline gap-0.5"><span className="min-w-[1.6em] rounded-md bg-brand-700 px-1 text-center font-extrabold tabular-nums text-white">{num(String(v).padStart(2, '0'), lang)}</span><span className="text-ink-600">{unit}</span></span>
  );
  return (
    <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-2 gap-y-1 px-3 pb-2 text-xs font-semibold">
      {ms > 0
        ? <div role="timer" className="flex flex-wrap items-center gap-1.5" aria-label={L(`الحفل بعد ${d} يوم`, `Ceremony in ${d} days`)}><span className="font-bold">{L('الحفل بعد', 'Ceremony in')}</span>{box(d, L('يوم', 'd'))}{box(h, L('ساعة', 'h'))}{box(m, L('دقيقة', 'm'))}<span aria-hidden>{box(sec, L('ثانية', 's'))}</span></div>
        : <p className="font-bold text-brand-700">{ms > -150 * 60_000 ? L('بدأ الحفل الآن 🎓', 'The ceremony is on now 🎓') : L('مبروك التخرج 🎓', 'Congratulations, graduate 🎓')}</p>}
      {preview && <button onClick={onToday} className="ms-auto inline-flex min-h-8 items-center gap-1 rounded-full bg-gold-500 px-3 font-bold text-brand-900">↩ {L('ارجع لليوم', 'Back to today')}</button>}
    </div>
  );
}
