'use client';
/**
 * The simple guide (default for a logged-in graduate).
 *
 * 1. Tour (first visit): swipe through every step, one per screen, with no buttons. Only the last screen
 *    has the button "let's start", so the graduate has seen every step before starting.
 * 2. Do: one step per screen. Each asks one yes/no question; "no" says what to do now and gives a button
 *    that shows how (a link, the map, the stadium, or "add to calendar").
 * 3. Help screen: who to contact and where graduation emails arrive.
 * Messages from the university and live announcements from organizers slide in from the left.
 */
import LangButton from '@/components/ui/LangButton';
import ThemeButton from '../ui/ThemeButton';
import DatePreview from './DatePreview';
import CampusMap from '../live/CampusMap';
import { useFinished, opensLabel } from './StagesPanel';
import { LiveBanner } from '../live/LiveBanner';
import { nameIn } from '@/lib/en';
import { saveFile } from '@/lib/save-file';
import { buildICS, stationState, todaysStation, type JStation } from '@/lib/journey';
import { num, tx, type Lang, type Text } from '@/lib/i18n';
import { personalFacts, type Grad } from '@/lib/personalize';
import type { LiveState } from '@/lib/live';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CalendarPlus, ChevronDown, ExternalLink, LifeBuoy, Lock, LogOut, Mail, Map as MapIcon, MapPin, X } from 'lucide-react';

export interface ContactsDoc {
  contacts: { id: string; icon: string; name: Text; for: Text; url?: string; email?: string; phone?: string; sample?: boolean }[];
  emails?: { title: Text; tips: Text[] };
}
export interface MessagesDoc { from: Text; messages: { id: string; at: string; station?: string; text: Text }[] }
type How = NonNullable<NonNullable<JStation['ask']>['how']>[number];

const ICON: Record<string, string> = { registrar: '🏛️', directory: '📒', committee: '🎓' };

export default function GuidedJourney(p: {
  stations: JStation[]; grad: Grad; serverNow: string; contacts: ContactsDoc; messages: MessagesDoc;
  lang: Lang; setLang: (l: Lang) => void; preview: string | null; setPreview: (v: string | null) => void;
  onDetails: (stationId: string) => void; onHome?: () => void; onExit?: () => void; live?: LiveState;
}) {
  const { lang, grad } = p;
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [clock, setClock] = useState(() => new Date(p.serverNow));
  useEffect(() => { setClock(new Date()); const t = setInterval(() => setClock(new Date()), 30_000); return () => clearInterval(t); }, []);
  const now = useMemo(() => (p.preview ? new Date(p.preview) : clock), [p.preview, clock]);
  const stations = useMemo(() => [...p.stations].sort((a, b) => a.order - b.order), [p.stations]);
  const today = useMemo(() => todaysStation(stations, now), [stations, now]);
  const finished = useFinished(stations, now);
  const doneCount = stations.filter(finished).length;
  const locked = (i: number) => i > today.index && stationState(stations[i], now) === 'upcoming';
  const fmtDay = (iso: string) => new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { timeZone: 'Asia/Riyadh', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso));

  // ---- Mode: the tour (first visit) or doing the steps.
  const [mode, setMode] = useState<'tour' | 'do'>('tour');
  const n = stations.length;
  // tour: 0 intro, 1..n steps, n+1 "let's start".  do: 0..n-1 steps, n help.
  const total = mode === 'tour' ? n + 2 : n + 1;
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0); activeRef.current = active;
  const [answers, setAnswers] = useState<Record<string, 'no'>>({});
  const [reduce, setReduce] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [inbox, setInbox] = useState(false);
  const [read, setRead] = useState<string[]>([]);
  const pending = useRef<number | null>(null);

  const goTo = useCallback((i: number, smooth = true) => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-screen="${Math.max(0, Math.min(total - 1, i))}"]`);
    el?.scrollIntoView({ block: 'center', behavior: smooth && !reduce && Math.abs(i - activeRef.current) <= 2 ? 'smooth' : 'auto' });
  }, [total, reduce]);

  // Restore: answers, read messages, and whether the tour was already seen.
  useEffect(() => {
    setReduce(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    try {
      setAnswers(JSON.parse(localStorage.getItem('gc-ask') ?? '{}'));
      setRead(JSON.parse(localStorage.getItem('gc-read') ?? '[]'));
      if (localStorage.getItem('gc-guide') === '1') { pending.current = today.index; setMode('do'); }
    } catch { /* blocked */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The screen crossing the middle line of the view is the one in focus.
  useEffect(() => {
    const root = scroller.current; if (!root) return;
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.screen)); },
      { root, rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    root.querySelectorAll('[data-screen]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [total, mode]);

  // After switching mode, jump to the wanted screen once it is drawn.
  useEffect(() => {
    const want = pending.current; if (want === null) { scroller.current?.scrollTo({ top: 0 }); return; }
    pending.current = null;
    requestAnimationFrame(() => goTo(want, false));
  }, [mode, goTo]);

  // Demo date changed → jump to that day's step.
  const lastPreview = useRef(p.preview);
  useEffect(() => {
    if (lastPreview.current === p.preview) return;
    lastPreview.current = p.preview;
    if (mode === 'do') goTo(today.index); else { pending.current = today.index; setMode('do'); }
  }, [p.preview, today.index, goTo, mode]);

  // Arrow keys / Page keys move one screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (inbox || mapOpen || tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); goTo(active + 1); }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); goTo(active - 1); }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [active, goTo, inbox, mapOpen]);

  // Mouse wheel / trackpad: one flick = one step (unless this screen is taller than the view and still has more to show).
  const wheel = useRef({ acc: 0, lockUntil: 0 });
  useEffect(() => {
    const root = scroller.current; if (!root) return;
    const w = wheel.current;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      const cur = root.querySelector<HTMLElement>(`[data-screen="${active}"]`); if (!cur) return;
      const r = cur.getBoundingClientRect(), view = root.getBoundingClientRect();
      if ((e.deltaY > 0 && r.bottom > view.bottom + 2) || (e.deltaY < 0 && r.top < view.top - 2)) return; // let it scroll inside a tall screen
      e.preventDefault();
      if (Date.now() < w.lockUntil) { w.lockUntil = Math.max(w.lockUntil, Date.now() + 250); return; } // trackpad inertia: wait for the flick to end
      w.acc += e.deltaY;
      if (Math.abs(w.acc) > 30) { goTo(active + (w.acc > 0 ? 1 : -1)); w.acc = 0; w.lockUntil = Date.now() + 700; }
    };
    root.addEventListener('wheel', onWheel, { passive: false });
    return () => root.removeEventListener('wheel', onWheel);
  }, [active, goTo, mode]);

  const startDoing = (at = today.index) => { try { localStorage.setItem('gc-guide', '1'); } catch { /* blocked */ } pending.current = at; setMode('do'); };
  const replayTour = () => { pending.current = null; setMode('tour'); };
  const saveAnswers = (a: Record<string, 'no'>) => { setAnswers(a); try { localStorage.setItem('gc-ask', JSON.stringify(a)); } catch { /* blocked */ } };
  const answer = (s: JStation, yes: boolean) => {
    try { localStorage.setItem(`gc-steps-${s.id}`, JSON.stringify(yes ? s.steps.map((_, k) => k) : [])); } catch { /* blocked */ }
    window.dispatchEvent(new Event('gc-steps'));
    const a = { ...answers }; if (yes) delete a[s.id]; else a[s.id] = 'no';
    saveAnswers(a);
  };
  const undo = (s: JStation) => {
    try { localStorage.removeItem(`gc-steps-${s.id}`); } catch { /* blocked */ }
    window.dispatchEvent(new Event('gc-steps'));
    const a = { ...answers }; delete a[s.id]; saveAnswers(a);
  };
  const addToCalendar = (s: JStation) => {
    const start = new Date(s.id === 'gown-appointment' || s.id === 'gown-pickup' ? `${grad.gown_pickup_date}T09:00:00+03:00`
      : s.id === 'rehearsal' ? `${grad.rehearsal_date}T20:30:00+03:00` : s.opens_at);
    const ics = buildICS({ uid: `${s.id}-${grad.graduate_id}`, title: tx(s.short ?? s.title, lang), location: L('جامعة الملك فهد للبترول والمعادن', 'KFUPM, Dhahran'),
      start, end: new Date(start.getTime() + 2 * 3600_000), alarms: ['-P1D', '-PT2H'] });
    void saveFile(`${s.id}.ics`, new Blob([ics], { type: 'text/calendar' }));
  };
  const runHow = (s: JStation, h: How) => {
    if (h.type === 'link' && h.url) window.open(h.url, '_blank', 'noopener');
    else if (h.type === 'map') setMapOpen(true);
    else if (h.type === 'calendar') addToCalendar(s);
    else p.onDetails(s.id);
  };

  // ---- Messages: the university's scheduled messages (once their time comes) + live announcements.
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
  useEffect(() => {
    if (!inbox && !mapOpen) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setInbox(false); setMapOpen(false); } };
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc);
  }, [inbox, mapOpen]);
  const ago = (iso: string) => {
    const m = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60_000));
    if (m < 1) return L('الحين', 'now');
    if (m < 60) return L(`قبل ${num(m, lang)} دقيقة`, `${m} min ago`);
    const h = Math.round(m / 60); if (h < 24) return L(`قبل ${num(h, lang)} ساعة`, `${h} h ago`);
    const d = Math.round(h / 24); return L(d === 1 ? 'أمس' : d === 2 ? 'قبل يومين' : `قبل ${num(d, lang)} ${d <= 10 ? 'أيام' : 'يوم'}`, `${d} d ago`);
  };

  const dim = (i: number) => (i === active ? 'opacity-100 scale-100' : 'opacity-25 scale-[0.96] blur-[1px] pointer-events-none select-none');
  const ceremony = stations.find((x) => x.view === 'stadium-march')?.opens_at ?? stations[n - 1].opens_at;
  const screen = 'flex min-h-[62%] snap-center snap-always items-center justify-center py-6 px-11 sm:px-14';
  const hint = (
    <p className="mt-8 flex items-center justify-center gap-1.5 text-sm font-semibold text-brand-700 motion-safe:animate-bounce">
      <ChevronDown className="size-5" />{L('مرّر لتحت', 'Swipe up for the next one')}
    </p>
  );

  return (
    <div className="fixed inset-0 flex flex-col bg-sand-50">
      <header className="z-20 shrink-0 border-b border-black/5 bg-sand-50/90 backdrop-blur">
        {p.live && <LiveBanner live={p.live} lang={lang} />}
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-2.5">
          {p.onHome && <button onClick={p.onHome} aria-label={L('الصفحة الرئيسية', 'Home')} title={L('الصفحة الرئيسية', 'Home')} className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-700 text-xl text-white shadow-sm">🏠</button>}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold leading-tight">{L(`أهلًا ${grad.name.split(' ')[0]} 👋`, `Hi ${nameIn(grad.name, lang).split(' ')[0]} 👋`)}</p>
            <p className="truncate text-xs text-ink-600">{L(`أنجزت ${num(doneCount, lang)} من ${num(n, lang)}`, `${doneCount} of ${n} done`)}</p>
          </div>
          <button onClick={openInbox} aria-label={L(`الرسائل${unread ? `، ${unread} جديدة` : ''}`, `Messages${unread ? `, ${unread} new` : ''}`)} title={L('الرسائل', 'Messages')}
            className="relative grid size-9 shrink-0 place-items-center rounded-full bg-card shadow-sm ring-1 ring-black/5">
            <Bell className="size-4" />
            {unread > 0 && <span className="absolute -end-1 -top-1 grid min-w-5 place-items-center rounded-full bg-[#c81e1e] px-1 text-[11px] font-bold leading-5 text-white">{num(unread, lang)}</span>}
          </button>
          {mode === 'do' && (
            <button onClick={() => goTo(total - 1)} aria-label={L('مساعدة', 'Help')} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-card px-3 text-xs font-bold text-brand-700 shadow-sm ring-1 ring-black/5">
              <LifeBuoy className="size-4" /><span className="hidden min-[380px]:inline">{L('مساعدة', 'Help')}</span>
            </button>
          )}
          <ThemeButton lang={lang} />
          <LangButton lang={lang} setLang={p.setLang} />
        </div>
        <div className="h-1 bg-black/5" aria-hidden>
          <div className="h-full bg-brand-600 transition-all" style={{ width: `${mode === 'tour' ? (active / (total - 1)) * 100 : (doneCount / n) * 100}%` }} />
        </div>
      </header>

      <div className="relative min-h-0 flex-1">
        <main key={mode} ref={scroller} className="no-scrollbar h-full snap-y snap-mandatory overflow-y-auto overscroll-contain" aria-label={L('خطوات التخرج', 'Graduation steps')}>
          <div aria-hidden className="h-[12%]" />

          {mode === 'tour' ? (<>
            {/* Tour 0 · intro (no buttons) */}
            <section data-screen={0} className={screen}>
              <div className={`w-full max-w-md text-center transition duration-500 ${dim(0)}`}>
                <p className="text-5xl" aria-hidden>🎓</p>
                <h1 className="mt-3 text-3xl font-extrabold leading-snug">{L(`عشان تتخرج، تمرّ بـ ${num(n, lang)} خطوة`, `To graduate, you go through ${n} steps`)}</h1>
                <p className="mt-3 text-lg leading-relaxed text-ink-600">{L('مرّر الشاشة لتحت، وتعرف كل خطوة لحالها. في الآخر تبدأ.', 'Swipe through to see each step on its own. You start at the end.')}</p>
                {hint}
              </div>
            </section>
            {/* Tour 1..n · one step each (no buttons) */}
            {stations.map((s, i) => (
              <section key={s.id} data-screen={i + 1} aria-label={tx(s.title, lang)} className={screen}>
                <div className={`w-full max-w-md text-center transition duration-500 ${dim(i + 1)}`}>
                  <span className="mx-auto grid size-16 place-items-center rounded-full bg-brand-700 text-2xl font-extrabold text-white shadow-sm">{num(i + 1, lang)}</span>
                  <p className="mt-3 text-xs font-bold text-ink-400">{tx(s.phase, lang)} · {L(`${num(i + 1, lang)} من ${num(n, lang)}`, `${i + 1} of ${n}`)}</p>
                  <h2 className="mt-1 text-3xl font-extrabold">{tx(s.title, lang)}</h2>
                  <p className="mt-3 text-xl font-semibold leading-relaxed">{tx(s.short ?? s.summary, lang)}</p>
                  <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-sm text-ink-600 shadow-sm ring-1 ring-black/5">📅 {fmtDay(s.opens_at)}</p>
                  {i < n - 1 ? hint : <p className="mt-8 text-sm font-semibold text-brand-700">{L('آخر خطوة! مرّر مرة كمان 👇', 'Last one! Swipe once more 👇')}</p>}
                </div>
              </section>
            ))}
            {/* Tour n+1 · the only button: start */}
            <section data-screen={n + 1} className={screen}>
              <div className={`w-full max-w-md transition duration-500 ${dim(n + 1)}`}>
                <p className="text-center text-4xl" aria-hidden>✅</p>
                <h2 className="mt-2 text-center text-2xl font-extrabold">{L('خلاص، عرفت كل الخطوات', 'That is every step')}</h2>
                <ol className="mt-4 space-y-1 rounded-2xl bg-card p-3 shadow-sm ring-1 ring-black/5">
                  {stations.map((s, i) => (
                    <li key={s.id} className="flex items-center gap-2.5 text-sm">
                      <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${finished(s) ? 'bg-brand-600 text-white' : i === today.index ? 'bg-gold-500 text-brand-900' : 'bg-black/5 text-ink-600'}`}>{finished(s) ? '✓' : num(i + 1, lang)}</span>
                      <span className={i === today.index ? 'font-bold' : ''}>{tx(s.short ?? s.title, lang)}</span>
                    </li>
                  ))}
                </ol>
                <button onClick={() => startDoing()} className="mt-5 min-h-14 w-full rounded-2xl bg-brand-700 px-4 text-lg font-bold text-white shadow-sm">
                  {today.index === 0 ? L('يلا نبدأ الخطوة الأولى', 'Let’s start step 1') : L(`يلا نبدأ: الخطوة ${num(today.index + 1, lang)}`, `Let’s start: step ${today.index + 1}`)}
                </button>
              </div>
            </section>
          </>) : (<>
            {/* Do 0..n-1 · one step per screen */}
            {stations.map((s, i) => {
              const done = finished(s), lk = locked(i), cur = i === today.index, said = answers[s.id];
              const facts = personalFacts(s.id, grad, lang).slice(0, 3);
              const how = s.ask?.how ?? [];
              return (
                <section key={s.id} data-screen={i} aria-label={tx(s.title, lang)} className={screen}>
                  <div className={`w-full max-w-md transition duration-500 ${dim(i)}`}>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      <span className="text-ink-400">{L(`الخطوة ${num(i + 1, lang)} من ${num(n, lang)}`, `Step ${i + 1} of ${n}`)}</span>
                      {cur && !done && <span className="rounded-full bg-gold-100 px-2 py-0.5 text-ink-900">{L('هذي خطوتك الحين', 'This is your step now')}</span>}
                      {done && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-brand-800">✓ {L('خلصتها', 'Done')}</span>}
                    </div>
                    <h2 className="mt-1.5 text-3xl font-extrabold leading-tight">{tx(s.title, lang)}</h2>
                    <p className="mt-2 text-lg font-semibold leading-relaxed">{tx(s.short ?? s.summary, lang)}</p>

                    {lk ? (
                      <div className="mt-5 rounded-2xl bg-card p-4 shadow-sm ring-1 ring-black/5">
                        <p className="flex items-center gap-2 font-bold"><Lock className="size-4 text-ink-400" />{L('مو وقتها الحين', 'Not yet')}</p>
                        <p className="mt-1 text-sm text-ink-600">{opensLabel(s, now, lang)}. {L('ما عليك شي فيها الحين، بنرسل لك رسالة لما تنفتح.', 'Nothing to do yet; we will message you when it opens.')}</p>
                      </div>
                    ) : (<>
                      {facts.length > 0 && (
                        <ul className="mt-4 space-y-1.5">
                          {facts.map((f) => (
                            <li key={f.label} className="flex items-center gap-2.5 rounded-xl bg-card px-3 py-2 text-sm shadow-sm ring-1 ring-black/5">
                              <span aria-hidden>{f.icon}</span><span className="text-ink-600">{f.label}</span><b className="ms-auto text-end">{f.value}</b>
                            </li>
                          ))}
                        </ul>
                      )}
                      <div className="mt-4 rounded-2xl bg-card p-4 shadow-sm ring-1 ring-black/5" aria-live="polite">
                        {done ? (<>
                          <p className="text-base font-bold text-emerald-800">✓ {s.ask ? tx(s.ask.yes, lang) : L('ممتاز، خلصت هذي الخطوة.', 'Great, this step is done.')}</p>
                          <div className="mt-3 flex gap-2">
                            {i < n - 1 && <button onClick={() => goTo(i + 1)} className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 text-sm font-bold text-white">{L('الخطوة الجاية', 'Next step')}<ChevronDown className="size-4" /></button>}
                            <button onClick={() => undo(s)} className="min-h-11 rounded-xl px-3 text-xs font-semibold text-ink-600 ring-1 ring-black/10">{L('لا، ما خلصتها', 'No, not done')}</button>
                          </div>
                        </>) : said === 'no' ? (<>
                          <p className="text-xs font-bold text-ink-400">{L('سوّ كذا الحين', 'Do this now')}</p>
                          <p className="mt-1 text-base font-semibold leading-relaxed">👉 {s.ask ? tx(s.ask.no, lang) : tx(s.summary, lang)}</p>
                          {how.length > 0 && (
                            <div className="mt-3 flex flex-col gap-2">
                              {how.map((h, k) => (
                                <button key={k} onClick={() => runHow(s, h)} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-brand-50 px-3 text-sm font-bold text-brand-800 ring-1 ring-brand-600/30">
                                  {h.type === 'link' ? <ExternalLink className="size-4" /> : h.type === 'map' ? <MapPin className="size-4" /> : h.type === 'calendar' ? <CalendarPlus className="size-4" /> : <MapIcon className="size-4" />}
                                  {tx(h.label, lang)}
                                </button>
                              ))}
                            </div>
                          )}
                          <button onClick={() => answer(s, true)} className="mt-2 min-h-11 w-full rounded-xl bg-brand-700 px-3 text-sm font-bold text-white">{L('سوّيتها ✓', 'Done it ✓')}</button>
                        </>) : (<>
                          <p className="text-lg font-bold">{s.ask ? tx(s.ask.q, lang) : tx(s.question, lang)}</p>
                          <div className="mt-3 grid grid-cols-2 gap-2">
                            <button onClick={() => answer(s, true)} className="min-h-12 rounded-xl bg-brand-700 text-base font-bold text-white">{L('إيه', 'Yes')}</button>
                            <button onClick={() => answer(s, false)} className="min-h-12 rounded-xl bg-ink-400/15 text-base font-bold text-ink-900">{L('لا / مو متأكد', 'No / not sure')}</button>
                          </div>
                        </>)}
                      </div>
                    </>)}
                    <button onClick={() => p.onDetails(s.id)} className="mx-auto mt-2 flex min-h-10 items-center gap-1 px-3 text-xs font-semibold text-ink-600 underline-offset-4 hover:underline">
                      {L('كل التفاصيل', 'All details')}{s.view?.startsWith('stadium') ? L(' والاستاد', ' and stadium') : ''} {ar ? '←' : '→'}
                    </button>
                  </div>
                </section>
              );
            })}

            {/* Do n · Help: who to contact, where the emails are */}
            <section data-screen={n} className={screen}>
              <div className={`w-full max-w-md transition duration-500 ${dim(n)}`}>
                <h2 className="text-2xl font-extrabold">{L('تحتاج مساعدة؟', 'Need help?')}</h2>
                <p className="mt-1 text-sm text-ink-600">{L('هنا تلاقي مين تكلّم، ووين تجيك إيميلات التخرج.', 'Who to contact, and where graduation emails arrive.')}</p>
                <ul className="mt-4 space-y-2">
                  {p.contacts.contacts.map((c) => {
                    const href = c.url ?? (c.email ? `mailto:${c.email}` : c.phone ? `tel:${c.phone}` : undefined);
                    return (
                      <li key={c.id}>
                        <a href={href} target={c.url ? '_blank' : undefined} rel="noreferrer" className="flex items-start gap-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-black/5 hover:ring-brand-600/40">
                          <span className="text-2xl" aria-hidden>{ICON[c.icon] ?? '📞'}</span>
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5 font-bold">{tx(c.name, lang)}{c.url ? <ExternalLink className="size-3.5 text-ink-400" /> : <Mail className="size-3.5 text-ink-400" />}</span>
                            <span className="mt-0.5 block text-sm text-ink-600">{tx(c.for, lang)}</span>
                            {(c.email || c.phone) && <span dir="ltr" className="mt-0.5 block text-start text-xs font-semibold text-brand-700">{c.email ?? c.phone}</span>}
                            {c.sample && <span className="mt-1 inline-block rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-bold text-ink-900">{L('عنوان تجريبي، اللجنة تحدده', 'Sample address, set by the committee')}</span>}
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
                {p.contacts.emails && (
                  <div className="mt-4 rounded-2xl bg-brand-50 p-4 ring-1 ring-brand-600/20">
                    <p className="flex items-center gap-2 font-bold text-brand-800"><Mail className="size-4" />{tx(p.contacts.emails.title, lang)}</p>
                    <ul className="mt-2 space-y-1.5 text-sm text-ink-900">
                      {p.contacts.emails.tips.map((t, k) => <li key={k} className="flex gap-2"><span className="text-brand-700">{num(k + 1, lang)}.</span>{tx(t, lang)}</li>)}
                    </ul>
                  </div>
                )}
                <div className="mt-4 flex flex-wrap gap-2">
                  <button onClick={replayTour} className="min-h-11 flex-1 rounded-xl px-3 text-sm font-semibold text-brand-700 ring-1 ring-black/10">{L('شوف كل الخطوات من جديد', 'See all steps again')}</button>
                  {p.onExit && <button onClick={p.onExit} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-ink-600 ring-1 ring-black/10"><LogOut className="size-4 rtl:-scale-x-100" />{L('تسجيل خروج', 'Log out')}</button>}
                </div>
                <div className="-mx-4 mt-3"><DatePreview lang={lang} value={p.preview} onChange={p.setPreview} now={now} ceremony={ceremony}
                  jumps={stations.map((st, i) => ({ label: `${num(i + 1, lang)}. ${tx(st.title, lang)}`, at: st.opens_at }))} /></div>
              </div>
            </section>
          </>)}
          <div aria-hidden className="h-[12%]" />
        </main>

        {/* Side dots (right): where you are; tap to jump */}
        <nav aria-label={L('التنقل بين الخطوات', 'Step navigation')} className="absolute right-1.5 top-1/2 flex -translate-y-1/2 flex-col items-center rounded-full bg-card/80 py-1.5 shadow-sm ring-1 ring-black/5 backdrop-blur">
          {Array.from({ length: total }, (_, k) => {
            const si = mode === 'tour' ? k - 1 : k;
            const s = si >= 0 && si < n ? stations[si] : null;
            const label = s ? tx(s.title, lang) : mode === 'tour' ? (k === 0 ? L('البداية', 'Start') : L('يلا نبدأ', 'Let’s start')) : L('مساعدة', 'Help');
            const color = s && finished(s) ? 'bg-brand-600' : s && si === today.index ? 'bg-gold-500' : 'bg-ink-400/40';
            return <button key={k} onClick={() => goTo(k)} aria-label={label} title={label} aria-current={k === active ? 'step' : undefined} className="grid h-6 w-7 place-items-center">
              <span className={`block rounded-full transition-all ${color} ${k === active ? 'h-5 w-2.5 ring-2 ring-brand-600/40' : 'size-2'}`} /></button>;
          })}
        </nav>

        {/* Messages tab on the left edge */}
        <button onClick={openInbox} aria-label={L('الرسائل', 'Messages')} className="absolute left-0 top-1/2 flex -translate-y-1/2 flex-col items-center gap-1 rounded-r-2xl bg-brand-700 px-1.5 py-3 text-white shadow-md">
          <Mail className="size-4" />
          <span className="text-[11px] font-bold [writing-mode:vertical-rl]">{L('الرسائل', 'Messages')}</span>
          {unread > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-[#c81e1e] px-1 text-[11px] font-bold leading-5">{num(unread, lang)}</span>}
        </button>
      </div>

      {/* Messages drawer: slides in from the left */}
      <AnimatePresence>
        {inbox && (<>
          <motion.div key="shade" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setInbox(false)} className="fixed inset-0 z-40 bg-black/40" aria-hidden />
          <motion.aside key="inbox" role="dialog" aria-modal="true" aria-label={L('الرسائل', 'Messages')}
            initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'tween', duration: reduce ? 0 : 0.25 }}
            className="fixed inset-y-0 left-0 z-50 flex w-[88%] max-w-sm flex-col bg-sand-50 shadow-2xl">
            <div className="flex items-center gap-2 border-b border-black/5 px-4 py-3">
              <Bell className="size-5 text-brand-700" />
              <p className="flex-1 text-lg font-bold">{L('الرسائل والتنبيهات', 'Messages and alerts')}</p>
              <button autoFocus onClick={() => setInbox(false)} aria-label={L('إغلاق', 'Close')} className="grid size-10 place-items-center rounded-full hover:bg-card"><X className="size-5" /></button>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {msgs.length === 0 && <p className="p-6 text-center text-sm text-ink-600">{L('ما فيه رسائل للحين. لما الجامعة ترسل شي، بيطلع هنا.', 'No messages yet. When the university sends something, it shows here.')}</p>}
              {msgs.map((m) => {
                const st = m.station ? stations.findIndex((x) => x.id === m.station) : -1;
                const tone = m.level === 'urgent' ? 'ring-red-500/40' : m.level === 'warn' ? 'ring-amber-500/50' : 'ring-black/5';
                return (
                  <article key={m.id} className={`rounded-2xl bg-card p-3.5 shadow-sm ring-1 ${tone}`}>
                    <p className="flex items-center gap-2 text-xs text-ink-600"><b className="text-ink-900">{m.from}</b><span className="ms-auto shrink-0">{ago(m.at)}</span></p>
                    <p className="mt-1 text-[15px] leading-relaxed">{m.level === 'urgent' ? '🚨 ' : m.level === 'warn' ? '⚠️ ' : ''}{m.text}</p>
                    {st >= 0 && (
                      <button onClick={() => { setInbox(false); if (mode === 'do') goTo(st); else startDoing(st); }} className="mt-2 min-h-9 rounded-full bg-brand-700 px-3 text-xs font-bold text-white">
                        {L(`افتح الخطوة ${num(st + 1, lang)}`, `Open step ${st + 1}`)}
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
          </motion.aside>
        </>)}
      </AnimatePresence>

      {/* Map sheet */}
      {mapOpen && (
        <div role="dialog" aria-modal="true" aria-label={L('خريطة الجامعة', 'Campus map')} className="fixed inset-0 z-50 flex flex-col bg-sand-50">
          <div className="flex items-center gap-2 border-b border-black/5 px-4 py-3">
            <MapPin className="size-5 text-brand-700" /><p className="flex-1 font-bold">{L('خريطة الجامعة', 'Campus map')}</p>
            <button autoFocus onClick={() => setMapOpen(false)} aria-label={L('إغلاق', 'Close')} className="grid size-10 place-items-center rounded-full hover:bg-card"><X className="size-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-3"><CampusMap lang={lang} /></div>
        </div>
      )}
    </div>
  );
}
