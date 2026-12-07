'use client';
/**
 * Graduate checklist (the first page a logged-in graduate sees).
 *
 * A step map in three parts (before / during / after the ceremony). Every item is an action ("Apply to
 * graduate", "Pick up your gown"…). Only the next item is open; the rest are dimmed and locked.
 * Tapping the open item walks through it: small tasks to tick, buttons that show how, then a "done" screen.
 * Back on the map the item gets a ✓, the next one opens and the little graduate hops to it.
 *
 * Usability rules applied (Shneiderman's eight): the same node / sheet / button words everywhere;
 * a "continue" shortcut and returning users land on their step; feedback on every tap (tick, toast, hop);
 * a clear "done" screen for each step; locked steps cannot be opened by mistake and "done" stays disabled
 * until every task is ticked; undo in the toast and "not done" in the sheet; close anytime, progress is
 * kept; the screen always shows where you are and what is next, so nothing has to be remembered.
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
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, CalendarPlus, Check, ChevronLeft, ChevronRight, ExternalLink, LifeBuoy, Lock, LogOut, Mail, Map as MapIcon, MapPin, X } from 'lucide-react';

export interface ContactsDoc {
  contacts: { id: string; icon: string; name: Text; for: Text; url?: string; email?: string; phone?: string; sample?: boolean }[];
  emails?: { title: Text; tips: Text[] };
}
export interface MessagesDoc { from: Text; messages: { id: string; at: string; station?: string; text: Text }[] }
type How = NonNullable<NonNullable<JStation['ask']>['how']>[number];
type NodeState = 'done' | 'open' | 'waiting' | 'locked';

const ICON: Record<string, string> = { registrar: '🏛️', directory: '📒', committee: '🎓' };
const STAGES = [
  { id: 'before', ar: 'قبل الحفل', en: 'Before the ceremony', tone: 'bg-brand-700 text-white' },
  { id: 'during', ar: 'يوم الحفل', en: 'Ceremony day', tone: 'bg-gold-500 text-brand-900' },
  { id: 'after', ar: 'بعد الحفل', en: 'After the ceremony', tone: 'bg-brand-900 text-white' },
] as const;
/** The winding path: horizontal offset (px) of each node, Duolingo-style. */
const WAVE = [0, 48, 72, 48, 0, -48, -72, -48];

const readTicks = (id: string): number[] => { try { return JSON.parse(localStorage.getItem(`gc-steps-${id}`) ?? '[]'); } catch { return []; } };
const writeTicks = (id: string, v: number[]) => { try { localStorage.setItem(`gc-steps-${id}`, JSON.stringify(v)); } catch { /* blocked */ } window.dispatchEvent(new Event('gc-steps')); };

export default function GuidedJourney(p: {
  stations: JStation[]; grad: Grad; serverNow: string; contacts: ContactsDoc; messages: MessagesDoc;
  lang: Lang; setLang: (l: Lang) => void; preview: string | null; setPreview: (v: string | null) => void;
  onDetails: (stationId: string) => void; onHome?: () => void; onExit?: () => void; live?: LiveState;
}) {
  const { lang, grad } = p;
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const reduce = useReducedMotion();
  const [clock, setClock] = useState(() => new Date(p.serverNow));
  useEffect(() => { setClock(new Date()); const t = setInterval(() => setClock(new Date()), 30_000); return () => clearInterval(t); }, []);
  const now = useMemo(() => (p.preview ? new Date(p.preview) : clock), [p.preview, clock]);
  const stations = useMemo(() => [...p.stations].sort((a, b) => a.order - b.order), [p.stations]);
  const n = stations.length;
  const today = useMemo(() => todaysStation(stations, now), [stations, now]);
  const finished = useFinished(stations, now);
  const doneCount = stations.filter(finished).length;
  const fmtDay = (iso: string) => new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { timeZone: 'Asia/Riyadh', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(iso));
  const label = (s: JStation) => tx(s.label ?? s.title, lang);

  // The next thing to do = the first step not finished. Everything after it stays locked.
  const cur = stations.findIndex((s) => !finished(s));
  const state = (i: number): NodeState => {
    if (finished(stations[i])) return 'done';
    if (i === cur) return stationState(stations[i], now) === 'upcoming' ? 'waiting' : 'open';
    return 'locked';
  };

  const [sheet, setSheet] = useState<number | null>(null);
  const [wasDone, setWasDone] = useState(false); // opened an already-finished step (review mode)
  const [closure, setClosure] = useState(false);
  const [help, setHelp] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [inbox, setInbox] = useState(false);
  const [read, setRead] = useState<string[]>([]);
  const [toast, setToast] = useState<{ text: string; undo?: () => void } | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const say = useCallback((text: string, undo?: () => void) => {
    setToast({ text, undo }); if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), undo ? 6000 : 2800);
  }, []);
  const nodeRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // The little graduate stands on the current step, and only moves when no sheet is open (so you see the hop).
  const [charAt, setCharAt] = useState(cur);
  useEffect(() => { if (sheet === null) { const t = setTimeout(() => setCharAt(cur), 250); return () => clearTimeout(t); } }, [cur, sheet]);

  // First load: tick "you are on the list" for them (we checked it at sign-up), restore read messages,
  // and scroll the current step into view (returning users land on their step).
  useEffect(() => {
    const st = stations.find((s) => s.id === 'status');
    if (st && localStorage.getItem('gc-steps-status') === null) writeTicks('status', [0]);
    try { setRead(JSON.parse(localStorage.getItem('gc-read') ?? '[]')); } catch { /* blocked */ }
    requestAnimationFrame(() => nodeRefs.current[Math.max(0, cur)]?.scrollIntoView({ block: 'center' }));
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

  const openNode = (i: number) => {
    const s = state(i);
    if (s === 'locked') { say(L(`خلّص «${label(stations[cur])}» أول، بعدها تنفتح هذي`, `Finish “${label(stations[cur])}” first; this opens after`)); return; }
    setClosure(false); setWasDone(s === 'done'); setSheet(i);
  };
  const closeSheet = () => { setSheet(null); setClosure(false); };

  // Shortcut: Enter opens the current step; Escape closes whatever is open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setSheet(null); setClosure(false); setHelp(false); setInbox(false); setMapOpen(false); }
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
    if (m < 1) return L('الحين', 'now');
    if (m < 60) return L(`قبل ${num(m, lang)} دقيقة`, `${m} min ago`);
    const h = Math.round(m / 60); if (h < 24) return L(`قبل ${num(h, lang)} ساعة`, `${h} h ago`);
    const d = Math.round(h / 24); return L(d === 1 ? 'أمس' : d === 2 ? 'قبل يومين' : `قبل ${num(d, lang)} ${d <= 10 ? 'أيام' : 'يوم'}`, `${d} d ago`);
  };

  const ceremony = stations.find((x) => x.view === 'stadium-march')?.opens_at ?? stations[n - 1].opens_at;
  const next = cur >= 0 ? stations[cur] : null;
  const nextState = cur >= 0 ? state(cur) : null;

  return (
    <div className="flex min-h-dvh flex-col bg-sand-50">
      <header className="sticky top-0 z-30 border-b border-black/5 bg-sand-50/90 backdrop-blur">
        {p.live && <LiveBanner live={p.live} lang={lang} />}
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-2.5">
          {p.onHome && <button onClick={p.onHome} aria-label={L('الصفحة الرئيسية', 'Home')} title={L('الصفحة الرئيسية', 'Home')} className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-700 text-xl text-white shadow-sm">🏠</button>}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-[15px] font-bold leading-tight">{L('قائمة الخريج', 'Graduate checklist')}</h1>
            <p className="truncate text-xs text-ink-600">{ar ? grad.name.split(' ').slice(0, 2).join(' ') : nameIn(grad.name, lang).split(' ').slice(0, 2).join(' ')}</p>
          </div>
          <button onClick={openInbox} aria-label={L(`الرسائل${unread ? `، ${unread} جديدة` : ''}`, `Messages${unread ? `, ${unread} new` : ''}`)} title={L('الرسائل', 'Messages')}
            className="relative grid size-9 shrink-0 place-items-center rounded-full bg-card shadow-sm ring-1 ring-black/5">
            <Bell className="size-4" />
            {unread > 0 && <span className="absolute -end-1 -top-1 grid min-w-5 place-items-center rounded-full bg-[#c81e1e] px-1 text-[11px] font-bold leading-5 text-white">{num(unread, lang)}</span>}
          </button>
          <button onClick={() => setHelp(true)} aria-label={L('مساعدة', 'Help')} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-card px-3 text-xs font-bold text-brand-700 shadow-sm ring-1 ring-black/5">
            <LifeBuoy className="size-4" /><span className="hidden sm:inline">{L('مساعدة', 'Help')}</span>
          </button>
          <ThemeButton lang={lang} />
          <LangButton lang={lang} setLang={p.setLang} />
        </div>
        {/* Where am I: progress in one line */}
        <div className="mx-auto max-w-3xl px-4 pb-2.5" role="progressbar" aria-valuemin={0} aria-valuemax={n} aria-valuenow={doneCount} aria-label={L('تقدّمك', 'Your progress')}>
          <div className="flex items-baseline justify-between text-xs">
            <b>{L(`أنجزت ${num(doneCount, lang)} من ${num(n, lang)}`, `${doneCount} of ${n} done`)}</b>
            <span className="text-ink-600">{next ? L(`الجاية: ${label(next)}`, `Next: ${label(next)}`) : L('خلصت كل شي 🎉', 'All done 🎉')}</span>
          </div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-ink-400/20"><div className="h-full rounded-full bg-brand-600 transition-all duration-700" style={{ width: `${(doneCount / n) * 100}%` }} /></div>
        </div>
      </header>

      {/* ---- The step map ---- */}
      <main className="mx-auto w-full max-w-md flex-1 overflow-x-clip px-4 pb-32 pt-4">
        {STAGES.map((stg) => {
          const items = stations.map((s, i) => ({ s, i })).filter(({ s }) => (s.stage ?? 'before') === stg.id);
          if (!items.length) return null;
          const got = items.filter(({ s }) => finished(s)).length;
          return (
            <section key={stg.id} aria-label={ar ? stg.ar : stg.en} className="mb-4">
              <div className={`flex items-center justify-between rounded-2xl px-4 py-3 shadow-sm ${stg.tone}`}>
                <h2 className="text-lg font-extrabold">{ar ? stg.ar : stg.en}</h2>
                <span className="text-sm font-bold opacity-90">{num(got, lang)} / {num(items.length, lang)}</span>
              </div>
              <ol className="mt-2">
                {items.map(({ s, i }) => {
                  const st = state(i);
                  const x = WAVE[i % WAVE.length] * (ar ? -1 : 1);
                  const here = charAt === i || (charAt === -1 && i === n - 1);
                  return (
                    <li key={s.id} className="flex h-[118px] justify-center">
                      <div className="relative flex w-44 flex-col items-center justify-center" style={{ transform: `translateX(${x}px)` }}>
                      {st === 'open' && (
                        <span className="mb-1 rounded-xl bg-card px-2.5 py-1 text-xs font-extrabold text-brand-700 shadow-sm ring-1 ring-brand-600/30">{readTicks(s.id).length ? L('كمّل', 'Continue') : L('ابدأ', 'Start')}</span>
                      )}
                      <button ref={(el) => { nodeRefs.current[i] = el; }} onClick={() => openNode(i)} aria-disabled={st === 'locked'}
                        aria-label={`${num(i + 1, lang)}. ${label(s)} · ${st === 'done' ? L('خلصتها', 'done') : st === 'open' ? L('مفتوحة الحين', 'open now') : st === 'waiting' ? opensLabel(s, now, lang) : L('مقفلة', 'locked')}`}
                        className={`relative grid size-[68px] place-items-center rounded-full border-b-[5px] text-3xl transition active:translate-y-0.5 active:border-b-2 ${
                          st === 'done' ? 'border-brand-900 bg-brand-600 text-white'
                          : st === 'open' ? 'border-[#a8871f] bg-gold-500 shadow-[0_0_0_8px_rgba(212,175,55,.25)] motion-safe:animate-[pulse_2.4s_ease-in-out_infinite]'
                          : st === 'waiting' ? 'border-black/20 bg-card ring-2 ring-gold-500'
                          : 'border-black/15 bg-ink-400/25 opacity-60 grayscale'}`}>
                        {st === 'done' ? <Check className="size-8" strokeWidth={3} /> : st === 'locked' ? <Lock className="size-6 text-ink-600" /> : <span aria-hidden>{s.icon ?? '•'}</span>}
                      </button>
                      <span className={`mt-1.5 max-w-44 text-center text-[13px] leading-tight ${st === 'open' || st === 'waiting' ? 'font-extrabold' : st === 'done' ? 'font-semibold text-ink-600' : 'text-ink-600 opacity-70'}`}>{label(s)}</span>
                      {st === 'waiting' && <span className="text-[11px] font-semibold text-ink-600">{opensLabel(s, now, lang)}</span>}
                      {/* The little graduate: hops to the next step after each one you finish */}
                      {here && (
                        <motion.div layoutId="hopper" transition={{ type: 'spring', stiffness: 160, damping: 18 }} aria-hidden
                          className="pointer-events-none absolute top-6 text-4xl" style={{ [ar ? 'right' : 'left']: 'calc(50% + 46px)' }}>
                          <motion.span key={charAt} className="block" initial={reduce ? false : { y: -36, rotate: -12 }} animate={{ y: 0, rotate: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 9 }}>
                            {cur === -1 ? '🥳' : '🧑‍🎓'}
                          </motion.span>
                        </motion.div>
                      )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
        <div className="mt-2"><DatePreview lang={lang} value={p.preview} onChange={p.setPreview} now={now} ceremony={ceremony}
          jumps={stations.map((st, i) => ({ label: `${num(i + 1, lang)}. ${label(st)}`, at: st.opens_at }))} /></div>
      </main>

      {/* Shortcut: continue where you stopped */}
      {next && sheet === null && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-black/5 bg-sand-50/95 px-4 py-3 backdrop-blur">
          <button onClick={() => openNode(cur)} className={`mx-auto flex min-h-13 w-full max-w-md items-center justify-center gap-2 rounded-2xl px-4 py-3 text-base font-extrabold shadow-sm ${nextState === 'open' ? 'bg-brand-700 text-white' : 'bg-card text-ink-900 ring-1 ring-black/10'}`}>
            <span aria-hidden>{next.icon}</span>
            {nextState === 'open' ? L(`كمّل: ${label(next)}`, `Continue: ${label(next)}`)
              : <span className="flex flex-col leading-tight"><span>{L(`الجاية: ${label(next)}`, `Next: ${label(next)}`)}</span><span className="text-xs font-semibold text-ink-600">{opensLabel(next, now, lang)}</span></span>}
            {ar ? <ChevronLeft className="size-5" /> : <ChevronRight className="size-5" />}
          </button>
        </div>
      )}

      {/* Left-edge tab for messages */}
      <button onClick={openInbox} aria-label={L('الرسائل', 'Messages')} className="fixed left-0 top-1/2 z-20 flex -translate-y-1/2 flex-col items-center gap-1 rounded-r-2xl bg-brand-700 px-1.5 py-3 text-white shadow-md">
        <Mail className="size-4" />
        <span className="text-[11px] font-bold [writing-mode:vertical-rl]">{L('الرسائل', 'Messages')}</span>
        {unread > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-[#c81e1e] px-1 text-[11px] font-bold leading-5">{num(unread, lang)}</span>}
      </button>

      {/* ---- One step: the walkthrough ---- */}
      <AnimatePresence>
        {sheet !== null && (
          <StepSheet key={stations[sheet].id} s={stations[sheet]} i={sheet} n={n} grad={grad} lang={lang} now={now} st={state(sheet)} wasDone={wasDone} closure={closure}
            next={stations.slice(sheet + 1).find((x) => !finished(x)) ?? null} reduce={!!reduce}
            onClose={closeSheet} onDone={() => setClosure(true)} onDetails={() => p.onDetails(stations[sheet].id)} onMap={() => setMapOpen(true)}
            onFinish={(undo) => { const s = stations[sheet]; closeSheet(); say(L(`خلصت «${label(s)}» ✓`, `“${label(s)}” done ✓`), undo); }}
            onUndone={() => say(L('رجّعناها غير منجزة', 'Marked as not done'))} />
        )}
      </AnimatePresence>

      {/* ---- Help ---- */}
      <AnimatePresence>
        {help && (
          <Sheet onClose={() => setHelp(false)} title={L('تحتاج مساعدة؟', 'Need help?')} lang={lang} reduce={!!reduce}>
            <p className="text-sm text-ink-600">{L('هنا تلاقي مين تكلّم، ووين تجيك إيميلات التخرج.', 'Who to contact, and where graduation emails arrive.')}</p>
            <ul className="mt-3 space-y-2">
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
                <li>🟡 {L('الدائرة الصفراء: خطوتك الحين. اضغطها وابدأ.', 'Yellow circle: your step now. Tap it to start.')}</li>
                <li>✅ {L('الخضراء: خلصتها.', 'Green: done.')}</li>
                <li>🔒 {L('الرمادية: تنفتح لما تخلص اللي قبلها.', 'Grey: opens when you finish the one before.')}</li>
              </ul>
            </div>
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
            className="fixed inset-y-0 left-0 z-50 flex w-[88%] max-w-sm flex-col bg-sand-50 shadow-2xl">
            <div className="flex items-center gap-2 border-b border-black/5 px-4 py-3">
              <Bell className="size-5 text-brand-700" />
              <p className="flex-1 text-lg font-bold">{L('الرسائل والتنبيهات', 'Messages and alerts')}</p>
              <button autoFocus onClick={() => setInbox(false)} aria-label={L('إغلاق', 'Close')} className="grid size-10 place-items-center rounded-full hover:bg-card"><X className="size-5" /></button>
            </div>
            <div className="flex-1 space-y-2 overflow-y-auto p-3">
              {msgs.length === 0 && <p className="p-6 text-center text-sm text-ink-600">{L('ما فيه رسائل للحين. لما الجامعة ترسل شي، بيطلع هنا.', 'No messages yet. When the university sends something, it shows here.')}</p>}
              {msgs.map((m) => {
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
            </div>
          </motion.aside>
        </>)}
      </AnimatePresence>

      {/* Map sheet */}
      {mapOpen && (
        <div role="dialog" aria-modal="true" aria-label={L('خريطة الجامعة', 'Campus map')} className="fixed inset-0 z-[60] flex flex-col bg-sand-50">
          <div className="flex items-center gap-2 border-b border-black/5 px-4 py-3">
            <MapPin className="size-5 text-brand-700" /><p className="flex-1 font-bold">{L('خريطة الجامعة', 'Campus map')}</p>
            <button autoFocus onClick={() => setMapOpen(false)} aria-label={L('إغلاق', 'Close')} className="grid size-10 place-items-center rounded-full hover:bg-card"><X className="size-5" /></button>
          </div>
          <div className="flex-1 overflow-y-auto p-3"><CampusMap lang={lang} /></div>
        </div>
      )}

      {/* Feedback toast (with undo) */}
      <AnimatePresence>
        {toast && (
          <motion.div role="status" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="fixed inset-x-4 bottom-24 z-[70] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-brand-900 px-4 py-3 text-sm font-semibold text-white shadow-lg ring-1 ring-white/15">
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
        <div className="min-w-0 flex-1">{top}<p className="truncate text-lg font-extrabold">{title}</p></div>
        <button autoFocus onClick={onClose} aria-label={lang === 'ar' ? 'إغلاق' : 'Close'} className="grid size-10 shrink-0 place-items-center rounded-full bg-card ring-1 ring-black/5"><X className="size-5" /></button>
      </div>
      <div className="overflow-y-auto px-4 pb-6">{children}</div>
    </motion.div>
  </>);
}

/** One step: what to do (tick each task), buttons that show how, then a clear "done" screen. */
function StepSheet({ s, i, n, grad, lang, now, st, wasDone, closure, next, reduce, onClose, onDone, onFinish, onUndone, onDetails, onMap }: {
  s: JStation; i: number; n: number; grad: Grad; lang: Lang; now: Date; st: NodeState; wasDone: boolean; closure: boolean; next: JStation | null; reduce: boolean;
  onClose: () => void; onDone: () => void; onFinish: (undo: () => void) => void; onUndone: () => void; onDetails: () => void; onMap: () => void;
}) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const [ticks, setTicks] = useState<number[]>(() => readTicks(s.id));
  useEffect(() => { const r = () => setTicks(readTicks(s.id)); window.addEventListener('gc-steps', r); return () => window.removeEventListener('gc-steps', r); }, [s.id]);
  const waiting = st === 'waiting';
  const all = s.steps.length > 0 && s.steps.every((_, k) => ticks.includes(k));
  const left = s.steps.length - s.steps.filter((_, k) => ticks.includes(k)).length;
  const toggle = (k: number) => { if (waiting) return; writeTicks(s.id, ticks.includes(k) ? ticks.filter((x) => x !== k) : [...ticks, k]); };
  const facts = personalFacts(s.id, grad, lang).slice(0, 3);
  const how = s.ask?.how ?? [];
  const runHow = (h: How) => {
    if (h.type === 'link' && h.url) window.open(h.url, '_blank', 'noopener');
    else if (h.type === 'map') onMap();
    else if (h.type === 'calendar') {
      const start = new Date(s.id === 'gown-appointment' || s.id === 'gown-pickup' ? `${grad.gown_pickup_date}T09:00:00+03:00` : s.id === 'rehearsal' ? `${grad.rehearsal_date}T20:30:00+03:00` : s.opens_at);
      const ics = buildICS({ uid: `${s.id}-${grad.graduate_id}`, title: tx(s.label ?? s.title, lang), location: L('جامعة الملك فهد للبترول والمعادن', 'KFUPM, Dhahran'), start, end: new Date(start.getTime() + 2 * 3600_000), alarms: ['-P1D', '-PT2H'] });
      void saveFile(`${s.id}.ics`, new Blob([ics], { type: 'text/calendar' }));
    } else onDetails();
  };
  const finishAndClose = () => { const before = ticks; onFinish(() => writeTicks(s.id, before.slice(0, -1))); };
  const top = <p className="text-xs font-bold text-ink-400">{L(`الخطوة ${num(i + 1, lang)} من ${num(n, lang)}`, `Step ${i + 1} of ${n}`)}</p>;

  if (closure) {
    return (
      <Sheet title={tx(s.label ?? s.title, lang)} onClose={finishAndClose} lang={lang} reduce={reduce} top={top}>
        <div className="py-4 text-center">
          <motion.div initial={reduce ? false : { scale: 0.3, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 12 }}
            className="mx-auto grid size-24 place-items-center rounded-full bg-brand-600 text-white shadow-lg"><Check className="size-12" strokeWidth={3} /></motion.div>
          <p className="mt-4 text-2xl font-extrabold">{L('ممتاز! خلصت هذي الخطوة', 'Well done! Step complete')}</p>
          {s.ask?.yes && <p className="mt-2 text-base leading-relaxed text-ink-600">{tx(s.ask.yes, lang)}</p>}
          {next && (
            <p className="mx-auto mt-4 inline-flex items-center gap-2 rounded-2xl bg-card px-4 py-2.5 text-sm shadow-sm ring-1 ring-black/5">
              <span aria-hidden>{next.icon}</span>{L('الجاية:', 'Next:')} <b>{tx(next.label ?? next.title, lang)}</b>
              {stationState(next, now) === 'upcoming' && <span className="text-ink-600">· {opensLabel(next, now, lang)}</span>}
            </p>
          )}
          <button onClick={finishAndClose} className="mt-6 min-h-13 w-full rounded-2xl bg-brand-700 py-3 text-base font-extrabold text-white shadow-sm">{L('ارجع لقائمتي', 'Back to my checklist')}</button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet title={tx(s.label ?? s.title, lang)} onClose={onClose} lang={lang} reduce={reduce} top={top}>
      <p className="text-lg font-semibold leading-relaxed">{s.icon} {tx(s.short ?? s.summary, lang)}</p>
      {waiting && (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-gold-100 px-3 py-2 text-sm font-semibold text-ink-900"><Lock className="size-4" />{opensLabel(s, now, lang)}. {L('تقدر تقرأها الحين، وتسويها وقتها.', 'Read it now, do it then.')}</p>
      )}
      {facts.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {facts.map((f) => (
            <li key={f.label} className="flex items-center gap-2.5 rounded-xl bg-card px-3 py-2 text-sm shadow-sm ring-1 ring-black/5">
              <span aria-hidden>{f.icon}</span><span className="text-ink-600">{f.label}</span><b className="ms-auto text-end">{f.value}</b>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-4 text-sm font-extrabold">{L('سوّ هذي، واضغط على كل وحدة لما تخلصها:', 'Do these, and tap each one when done:')}</p>
      <ul className="mt-2 space-y-2">
        {s.steps.map((t, k) => {
          const on = ticks.includes(k);
          return (
            <li key={k}>
              <button onClick={() => toggle(k)} aria-pressed={on} disabled={waiting}
                className={`flex min-h-12 w-full items-center gap-3 rounded-2xl p-3 text-start text-[15px] shadow-sm ring-1 transition disabled:opacity-60 ${on ? 'bg-brand-50 ring-brand-600/40' : 'bg-card ring-black/5'}`}>
                <motion.span animate={on && !reduce ? { scale: [1, 1.25, 1] } : {}} className={`grid size-7 shrink-0 place-items-center rounded-lg border-2 ${on ? 'border-brand-600 bg-brand-600 text-white' : 'border-ink-400/50'}`}>
                  {on && <Check className="size-4" strokeWidth={3} />}
                </motion.span>
                <span className={on ? 'text-ink-600 line-through decoration-brand-600/50' : 'font-semibold'}>{tx(t, lang)}</span>
              </button>
            </li>
          );
        })}
      </ul>

      {how.length > 0 && (
        <div className="mt-3 grid gap-2">
          {how.map((h, k) => (
            <button key={k} onClick={() => runHow(h)} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-card px-3 text-sm font-bold text-brand-700 ring-1 ring-brand-600/40">
              {h.type === 'link' ? <ExternalLink className="size-4" /> : h.type === 'map' ? <MapPin className="size-4" /> : h.type === 'calendar' ? <CalendarPlus className="size-4" /> : <MapIcon className="size-4" />}
              {tx(h.label, lang)}
            </button>
          ))}
        </div>
      )}

      <div className="sticky bottom-0 -mx-4 mt-4 bg-sand-50 px-4 pt-2">
        {wasDone ? (
          <div className="flex gap-2">
            <button onClick={onClose} className="min-h-12 flex-1 rounded-2xl bg-brand-700 font-bold text-white">{L('تمام', 'OK')}</button>
            <button onClick={() => { writeTicks(s.id, []); onUndone(); onClose(); }} className="min-h-12 rounded-2xl px-4 text-sm font-semibold text-ink-600 ring-1 ring-black/10">{L('ما خلصتها', 'Not done yet')}</button>
          </div>
        ) : (<>
          <button onClick={onDone} disabled={!all || waiting} className="min-h-13 w-full rounded-2xl bg-brand-700 py-3 text-base font-extrabold text-white shadow-sm disabled:bg-ink-400/25 disabled:text-ink-600 disabled:shadow-none">
            {waiting ? opensLabel(s, now, lang) : all ? L('خلصت ✓', 'Done ✓') : L(`باقي ${num(left, lang)} ${left === 1 ? 'شي' : 'أشياء'}`, `${left} left`)}
          </button>
          {s.optional && !waiting && (
            <button onClick={() => { writeTicks(s.id, s.steps.map((_, k) => k)); onDone(); }} className="mt-2 min-h-11 w-full rounded-xl text-sm font-semibold text-ink-600 ring-1 ring-black/10">{tx(s.optional, lang)}</button>
          )}
        </>)}
        <button onClick={onDetails} className="mx-auto mt-1 flex min-h-10 items-center px-3 text-xs font-semibold text-ink-600 underline-offset-4 hover:underline">
          {L('كل التفاصيل', 'All details')}{s.view?.startsWith('stadium') ? L(' والاستاد', ' and stadium') : s.view === 'map' ? L(' والخريطة', ' and map') : ''} {ar ? '←' : '→'}
        </button>
      </div>
    </Sheet>
  );
}
