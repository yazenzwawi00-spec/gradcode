'use client';
import ShareMyLocation from './ShareMyLocation';
import Ticket, { ticketNo } from '../ui/Ticket';
import LangButton from '@/components/ui/LangButton';
import { saveFile } from '@/lib/save-file';
import { en, nameIn } from '@/lib/en';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { buildICS, stationState, todaysStation, type JStation } from '@/lib/journey';
import { num, tx, ui, type Lang } from '@/lib/i18n';
import { buildZones, routeToSeat, seatPoint, type CollegesDoc, type StadiumDoc } from '@/lib/stadium';
import { personalFacts, type Grad } from '@/lib/personalize';
import StadiumView from '../stadium/StadiumView';
import Welcome from './Welcome';
import DatePreview from './DatePreview';
import ThemeButton from '../ui/ThemeButton';
import CampusMap, { useMapLang } from '../live/CampusMap';
import GradLiveCard from '../live/GradLiveCard';
import GradCard from '../live/GradCard';
import StagesPanel, { opensLabel } from './StagesPanel';
import { ListChecks, Lock, LogOut, X } from 'lucide-react';
import { LiveBanner } from '../live/LiveBanner';
import type { LiveState } from '@/lib/live';
import ShareSheet, { type ShareMsg } from '../ui/ShareSheet';

export interface JourneyProps {
  stations: JStation[]; colleges: CollegesDoc; stadium: StadiumDoc;
  samples: { id: string; name: string; label: string }[];
  initialDate: string | null; initialGrad: string | null; serverNow: string;
  /** Set by the portal for a logged-in graduate: skips the ID picker. */
  grad?: Grad | null; onExit?: () => void; live?: LiveState; onHome?: () => void; onLang?: (l: Lang) => void; family?: boolean;
  /** Open on this station instead of today's; and a way back to the simple guide. */
  startAt?: string; onSimple?: () => void; onPreview?: (v: string | null) => void;
}

type Who = { kind: 'grad'; grad: Grad } | { kind: 'guest'; female: boolean } | null;

export default function Journey(p: JourneyProps) {
  const reduce = useReducedMotion();
  const [lang, setLang] = useState<Lang>('ar');
  useMapLang(setLang);
  const [who, setWho] = useState<Who>(null);
  const [congrats, setCongrats] = useState(false);
  const [ready, setReady] = useState(false);
  const [preview, setPreview] = useState<string | null>(p.initialDate);
  const [clock, setClock] = useState(() => new Date(p.serverNow));
  const now = useMemo(() => (preview ? new Date(preview) : clock), [preview, clock]);
  const stations = useMemo(() => [...p.stations].sort((a, b) => a.order - b.order), [p.stations]);
  const today = useMemo(() => todaysStation(stations, now), [stations, now]);
  const [idx, setIdx] = useState(() => { const k = p.startAt ? stations.findIndex((x) => x.id === p.startAt) : -1; return k >= 0 ? k : today.index; });
  const [dir, setDir] = useState(1);
  const [playKey, setPlayKey] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<ShareMsg | null>(null);
  const restored = useRef(false);
  // A thank-you note the graduate wrote for the family (?note= on the shared link).
  const [familyNote, setFamilyNote] = useState('');
  const [guestTicket, setGuestTicket] = useState<{ k: number; name: string; seat?: { block: string; row: string; seat: number; gate: string; wave?: number } } | null>(null);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setFamilyNote((q.get('note') ?? '').slice(0, 180));
    const k = Number(q.get('t'));
    const sp = (q.get('s') ?? '').split('.'); const seat = sp.length >= 4 && sp[0] ? { block: sp[0].slice(0, 6), row: sp[1].slice(0, 3), seat: Number(sp[2]) || 0, gate: sp[3].slice(0, 2), wave: Number(sp[4]) || undefined } : undefined;
    if (k === 1 || k === 2) setGuestTicket({ k: k - 1, name: (q.get('n') ?? '').slice(0, 40), seat });
  }, []);

  // Restore language and identity; a shared family link (?g=) opens that graduate's journey.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('lang');
    const l = (q === 'en' || q === 'ar' ? q : localStorage.getItem('gc-lang')) as Lang | null;
    setLang(l === 'en' ? 'en' : 'ar');
    restored.current = true;
    if (p.grad) { setWho({ kind: 'grad', grad: p.grad }); setReady(true); return; }
    const id = p.initialGrad || localStorage.getItem('gc-grad');
    const g = localStorage.getItem('gc-guest');
    if (id) fetch(`/api/journey/graduate/${encodeURIComponent(id)}`).then((r) => (r.ok ? r.json() : null)).then((grad) => {
      if (grad) setWho({ kind: 'grad', grad }); setReady(true);
    }).catch(() => setReady(true));
    else { if (g) setWho({ kind: 'guest', female: g === 'f' }); setReady(true); }
  }, [p.initialGrad, p.grad]);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    if (restored.current) { localStorage.setItem('gc-lang', lang); p.onLang?.(lang); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);
  useEffect(() => { const t = setInterval(() => setClock(new Date()), 30_000); return () => clearInterval(t); }, []);
  useEffect(() => { setIdx(today.index); }, [today.index]);

  // A step that has not opened yet stays locked (you see when it opens, not its content).
  const isLocked = useCallback((i: number) => i > today.index && stationState(stations[i], now) === 'upcoming', [stations, now, today.index]);
  const [panel, setPanel] = useState(false);
  useEffect(() => {
    if (!panel) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setPanel(false); };
    window.addEventListener('keydown', esc); return () => window.removeEventListener('keydown', esc);
  }, [panel]);
  const go = useCallback((i: number) => {
    if (i < 0 || i >= stations.length || i === idx) return;
    if (isLocked(i)) {
      setToast(`🔒 ${tx(stations[i].title, lang)}: ${opensLabel(stations[i], now, lang)}`); setTimeout(() => setToast(null), 2600);
      return;
    }
    setDir(i > idx ? 1 : -1); setIdx(i); setPlayKey((k) => k + 1);
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }, [idx, stations, reduce, isLocked, now, lang]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const fwd = lang === 'ar' ? 'ArrowLeft' : 'ArrowRight', back = lang === 'ar' ? 'ArrowRight' : 'ArrowLeft';
      if (e.key === fwd) go(idx + 1); if (e.key === back) go(idx - 1);
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [go, idx, lang]);

  const grad = who?.kind === 'grad' ? who.grad : null;
  const female = who?.kind === 'grad' ? who.grad.female : who?.kind === 'guest' ? who.female : null;
  const zones = useMemo(() => buildZones(p.colleges, p.stadium), [p.colleges, p.stadium]);
  const myZone = grad ? zones.find((z) => z.code === grad.seat_zone) ?? null : null;
  const seat = myZone && grad ? seatPoint(myZone, grad.seat_row, grad.seat_number) : null;
  const route = seat ? routeToSeat(p.stadium, seat, !!female) : null;

  const s = stations[idx];
  if (!s) return null;
  const state = stationState(s, now);
  const daysTo = Math.ceil((Date.parse(s.opens_at) - now.getTime()) / 86_400_000);
  const ceremony = stations.find((x) => x.view === 'stadium-march')?.opens_at ?? stations[stations.length - 1].opens_at;
  const facts = personalFacts(s.id, grad, lang);
  const rawNote = female === null ? '' : tx(female ? s.female : s.male, lang);
  // Skip the gender note when a personal fact already says the same thing.
  const genderNote = facts.some((f) => rawNote.includes(f.value)) ? '' : rawNote;
  const rtl = lang === 'ar';
  const slide = reduce ? 0 : 60 * dir * (rtl ? -1 : 1);

  const share = async () => {
    const url = new URL(window.location.origin);
    if (grad) url.searchParams.set('g', grad.graduate_id);
    const title = lang === 'ar' ? `رحلة تخرج ${grad?.name ?? ''}` : `${grad ? nameIn(grad.name, lang) : 'Graduation'} journey`;
    setShareMsg({ title: lang === 'ar' ? 'شارك أهلك' : 'Share with family', text: title, url: url.toString() });
  };
  const calendar = () => {
    const start = new Date(s.view === 'calendar' && grad ? `${grad.rehearsal_date}T20:30:00+03:00` : s.opens_at);
    const ics = buildICS({ uid: `${s.id}-${grad?.graduate_id ?? 'all'}`, title: `${tx(s.title, lang)} · ${ui('batch', lang)}`, location: tx(s.summary, lang).slice(0, 80), start, end: new Date(start.getTime() + 2 * 3600_000) });
    void saveFile(`${s.id}.ics`, new Blob([ics], { type: 'text/calendar' }));
  };
  // Every step in one calendar file, each with a reminder the day before it opens and on the morning it opens.
  const calendarAll = () => {
    const ics = buildICS(stations.map((st) => ({
      uid: `${st.id}-${grad?.graduate_id ?? 'all'}`, title: `${tx(st.title, lang)} · ${ui('batch', lang)}`,
      location: lang === 'ar' ? 'جامعة الملك فهد للبترول والمعادن' : 'KFUPM, Dhahran',
      description: [st.short ? tx(st.short, lang) : '', st.check ? `✓ ${tx(st.check, lang)}` : ''].filter(Boolean).join('\n'),
      start: new Date(st.opens_at), end: new Date(Math.min(Date.parse(st.closes_at), Date.parse(st.opens_at) + 2 * 3600_000)), alarms: ['-P1D', 'PT0M'],
    })));
    void saveFile('graduation-57.ics', new Blob([ics], { type: 'text/calendar' }));
  };

  const stadiumMode = s.view === 'stadium-route' ? 'route' : s.view === 'stadium-seat' ? 'seat' : s.view === 'stadium-march' ? 'march' : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <ShareSheet msg={shareMsg} lang={lang} onClose={() => setShareMsg(null)} />
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-black/5 bg-sand-50/85 backdrop-blur">
        {p.live && <LiveBanner live={p.live} lang={lang} />}
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          {p.onHome ? <button onClick={p.onHome} title={lang === 'ar' ? 'تغيير الصفة' : 'Switch role'} aria-label={lang === 'ar' ? 'تغيير الصفة' : 'Switch role'} className="grid size-10 place-items-center rounded-2xl bg-brand-700 text-xl text-white shadow-sm">🏠</button>
            : <div className="grid size-10 place-items-center rounded-2xl bg-brand-700 text-xl text-white shadow-sm" aria-hidden>🎓</div>}
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-bold leading-tight">{ui('appName', lang)}</p>
            <p className="truncate text-xs text-ink-600">{grad ? `${nameIn(grad.name, lang)} · ${grad.college_code}` : ui('batch', lang)}</p>
          </div>
          {p.onExit ? <button onClick={p.onExit} aria-label={lang === 'ar' ? 'تسجيل خروج' : 'Log out'} title={lang === 'ar' ? 'تسجيل خروج' : 'Log out'} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-black/10 px-2.5 text-xs font-medium text-ink-600 hover:bg-card"><LogOut className="size-4 rtl:-scale-x-100" /><span className="hidden sm:inline">{lang === 'ar' ? 'تسجيل خروج' : 'Log out'}</span></button>
            : who && <button onClick={() => { localStorage.removeItem('gc-grad'); localStorage.removeItem('gc-guest'); setWho(null); }}
            className="rounded-full border border-black/10 px-3 py-1.5 text-xs font-medium text-ink-600 hover:bg-card">{ui('change', lang)}</button>}
          {p.onSimple && <button onClick={p.onSimple} className="inline-flex h-9 shrink-0 items-center gap-1 rounded-full bg-brand-700 px-3 text-xs font-bold text-white shadow-sm">{lang === 'ar' ? '→ الدليل البسيط' : '← Simple guide'}</button>}
          <button onClick={() => setPanel(true)} aria-label={lang === 'ar' ? 'كل المراحل' : 'All steps'} title={lang === 'ar' ? 'كل المراحل' : 'All steps'}
            className="grid size-9 place-items-center rounded-full bg-card shadow-sm ring-1 ring-black/5 xl:hidden"><ListChecks className="size-4" /></button>
          <ThemeButton lang={lang} />
          <LangButton lang={lang} setLang={setLang} />
        </div>
        {/* Progress rail */}
        <nav aria-label={ui('station', lang)} className="no-scrollbar mx-auto flex max-w-3xl gap-1.5 overflow-x-auto px-4 pb-3">
          {stations.map((st, i) => {
            const stt = stationState(st, now);
            const cur = i === idx, isToday = i === today.index;
            return (
              <button key={st.id} onClick={() => go(i)} ref={cur ? (el) => el?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) : undefined} aria-current={cur ? 'step' : undefined} aria-disabled={isLocked(i)} title={isLocked(i) ? `${tx(st.title, lang)} · ${opensLabel(st, now, lang)}` : tx(st.title, lang)}
                className={`group relative flex min-w-[44px] flex-1 flex-col items-center gap-1 rounded-xl px-1 py-1.5 transition ${cur ? 'bg-card shadow-sm ring-1 ring-black/5' : 'hover:bg-white/60'}`}>
                <span className={`grid size-7 place-items-center rounded-full text-xs font-bold transition
                  ${cur ? 'bg-brand-700 text-white' : stt === 'done' ? 'bg-brand-100 text-brand-700' : stt === 'open' ? 'bg-gold-100 text-ink-900' : 'bg-black/5 text-ink-400'}`}>
                  {isLocked(i) ? <Lock className="size-3" /> : stt === 'done' && !cur ? '✓' : num(i + 1, lang)}
                </span>
                <span className={`hidden max-w-[72px] truncate text-xs sm:block ${cur ? 'font-semibold text-ink-900' : 'text-ink-400'}`}>{tx(st.title, lang)}</span>
                {isToday && <span className="absolute -top-0.5 size-2 rounded-full bg-gold-500 ring-2 ring-sand-50" aria-label={ui('today', lang)} />}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-36 pt-4">
        {p.family && grad && guestTicket && (
          <section className="mb-4">
            <p className="mb-2 text-sm font-bold">🎟️ {lang === 'ar' ? 'تذكرتك للحفل، اعرضها عند البوابة' : 'Your ceremony ticket, show it at the gate'}</p>
            <Ticket name={guestTicket.name || (lang === 'ar' ? 'ضيف' : 'Guest')} no={ticketNo(grad.graduate_id, guestTicket.k)} lang={lang} seat={guestTicket.seat} />
          </section>
        )}
        {/* «التقِ بأهلك»: the guest can share their location with this graduate only, to be found after the ceremony. */}
        {p.family && grad && guestTicket && <div className="-mt-1 mb-4"><ShareMyLocation g={grad.graduate_id} first={nameIn(grad.name, lang).split(' ')[0]} lang={lang} /></div>}
        {p.family && grad && familyNote && (
          <section className="mb-4 rounded-3xl bg-brand-800 p-5 text-white shadow-md ring-1 ring-gold-500/50">
            <p className="text-xs font-semibold text-gold-400">💌 {lang === 'ar' ? `رسالة من ${grad.name.split(' ')[0]} لكم` : `A note from ${grad.name.split(' ')[0]}`}</p>
            <p className="mt-2 whitespace-pre-wrap text-lg font-bold leading-relaxed">{familyNote}</p>
          </section>
        )}
        {p.family && grad && (
          <button onClick={() => setCongrats(true)} className="mb-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-2xl bg-gold-500 text-base font-extrabold text-brand-900 shadow-sm">
            🎉 {lang === 'ar' ? `اصنع بطاقة تهنئة لـ${grad.name.split(' ')[0]}` : `Make a congratulation card for ${nameIn(grad.name, 'en').split(' ')[0]}`}
          </button>
        )}
        {congrats && grad && <GradCard grad={grad} lang={lang} congrats onClose={() => setCongrats(false)} />}
        {p.live && grad && <GradLiveCard grad={grad} live={p.live} colleges={p.colleges} lang={lang} stationTitle={tx(stations[today.index]?.title, lang)} family={p.family} now={now} />}
        {today.phase === 'finished' && idx === today.index && (
          <p className="mb-3 rounded-2xl bg-gold-100 px-4 py-2.5 text-sm text-ink-900">
            {ui('journeyFinished', lang)}
          </p>
        )}
        <AnimatePresence mode="wait" initial={false} custom={slide}>
          <motion.article key={s.id} custom={slide}
            initial={{ opacity: 0, x: slide }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -slide }}
            transition={{ duration: 0.28, ease: [0.2, 0.8, 0.2, 1] }}
            drag={reduce ? false : 'x'} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.18}
            onDragEnd={(_, info) => { const fwd = rtl ? info.offset.x > 80 : info.offset.x < -80; const back = rtl ? info.offset.x < -80 : info.offset.x > 80; if (fwd) go(idx + 1); else if (back) go(idx - 1); }}
            className="space-y-4">
            {/* Title block */}
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-brand-100 px-2.5 py-1 font-semibold text-brand-700">{tx(s.phase, lang)}</span>
                <span className="text-ink-400">{ui('station', lang)} {num(idx + 1, lang)} {ui('of', lang)} {num(stations.length, lang)}</span>
                <span className={`rounded-full px-2.5 py-1 font-semibold ${state === 'open' ? 'bg-gold-500 text-brand-900' : state === 'done' ? 'bg-black/5 text-ink-600' : 'bg-card text-ink-600 ring-1 ring-black/10'}`}>
                  {state === 'open' ? ui('open', lang) : state === 'done' ? ui('done', lang) : `${ui('opensIn', lang)} ${num(Math.max(daysTo, 0), lang)} ${ui('days', lang)}`}
                </span>
              </div>
              <p className="text-sm font-semibold text-brand-600">{tx(s.title, lang)}</p>
              <h1 className="mt-0.5 text-[28px] font-bold leading-tight tracking-tight sm:text-4xl">{tx(s.question, lang)}</h1>
              <p className="mt-2 text-[17px] leading-relaxed text-ink-600">{tx(s.summary, lang)}</p>
            </div>

            {/* Visual for the station */}
            {s.view === 'map' && <CampusMap lang={lang} />}
            {stadiumMode && (
              <section className="space-y-2">
                <StadiumView className="h-[340px] sm:h-[420px]" stadium={p.stadium} zones={zones} lang={lang} mode={stadiumMode}
                  highlightZone={myZone?.code ?? null} highlightCollege={grad?.college_code ?? null} seat={seat} route={route} playKey={playKey}
                  labels={{ seat: ui('yourSeat', lang), stage: ui('stage', lang), you: lang === 'ar' ? 'أنت' : 'You', certificate: lang === 'ar' ? '🎓 هنا تمر أمام المنصة' : '🎓 You pass the stage here' }} />
                <div className="flex flex-wrap items-center gap-2">
                  {(stadiumMode === 'route' || stadiumMode === 'march') && (
                    <button onClick={() => setPlayKey((k) => k + 1)} className="rounded-full bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm active:scale-[.98]">
                      ▶ {stadiumMode === 'march' ? ui('playMarch', lang) : ui('playRoute', lang)}
                    </button>
                  )}
                  {!grad && <span className="text-xs text-ink-400">{lang === 'ar' ? 'أدخل رقمك الجامعي لترى مكانك ومسارك' : 'Enter your ID to see your own seat and route'}</span>}
                </div>
                {stadiumMode === 'march' && grad && <MarchOrder grad={grad} colleges={p.colleges} lang={lang} />}
                {stadiumMode === 'seat' && <Legend colleges={p.colleges} lang={lang} mine={grad?.college_code} />}
              </section>
            )}
            {/* Personal block */}
            {(facts.length > 0 || genderNote) && (
              <motion.section initial={reduce ? false : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.12, duration: 0.3 }}
                className="rounded-3xl bg-brand-700 p-4 text-white shadow-[0_10px_30px_-12px_rgb(11_93_59/.6)]">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-white/80">{ui('forYou', lang)}</p>
                {facts.length > 0 && (
                  <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {facts.map((f) => (
                      <div key={f.label} className="rounded-2xl bg-white/10 px-3 py-2.5">
                        <dt className="text-xs text-white/70">{f.icon} {f.label}</dt>
                        <dd className="mt-0.5 text-[15px] font-semibold leading-snug">{f.value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {genderNote && <p className={`${facts.length ? 'mt-3' : ''} text-[15px] leading-relaxed text-white/90`}>{genderNote}</p>}
              </motion.section>
            )}

            {s.view === 'invitations' && <Invitations count={grad?.guest_tickets ?? 2} lang={lang} />}

            {/* Steps */}
            {s.steps.length > 0 && (
              <section className="rounded-3xl bg-card p-4 shadow-sm ring-1 ring-black/5">
                <h2 className="mb-2 text-sm font-semibold text-ink-600">{ui('steps', lang)}</h2>
                <Checklist id={s.id} items={s.steps.map((x) => tx(x, lang))} locked={state === 'upcoming'} lockNote={lang === 'ar' ? `يمكنك تحديد المهام عند فتح الخطوة بعد ${num(daysTo, lang)} يوم` : `You can tick these when this step opens in ${daysTo} days`} />
              </section>
            )}
            {/* Bring + deadline + actions */}
            <div className="grid gap-3 sm:grid-cols-2">
              {s.bring && s.bring.length > 0 && (
                <section className="rounded-3xl bg-card p-4 shadow-sm ring-1 ring-black/5">
                  <h2 className="mb-2 text-sm font-semibold text-ink-600">🎒 {ui('bring', lang)}</h2>
                  <div className="flex flex-wrap gap-2">{s.bring.map((b, i) => <span key={i} className="rounded-full bg-sand-100 px-3 py-1.5 text-sm">{tx(b, lang)}</span>)}</div>
                </section>
              )}
              {tx(s.next_deadline, lang) && (
                <section className="rounded-3xl bg-gold-100 p-4">
                  <h2 className="mb-1 text-sm font-semibold text-ink-600">⏰ {ui('nextDeadline', lang)}</h2>
                  <p className="text-[15px] font-semibold">{tx(s.next_deadline, lang)}</p>
                </section>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {(s.view === 'calendar' || s.id === 'gown-appointment') && <button onClick={calendar} className="rounded-full bg-card px-4 py-2.5 text-sm font-semibold shadow-sm ring-1 ring-black/10">📅 {ui('addCal', lang)}</button>}
              {grad && <button onClick={share} className="rounded-full bg-card px-4 py-2.5 text-sm font-semibold shadow-sm ring-1 ring-black/10">💌 {ui('share', lang)}</button>}
            </div>
            {s.source && <p className="text-xs text-ink-400">{lang === 'ar' ? 'المصدر' : 'Source'}: {s.source} · {ui('sampleNote', lang)}</p>}
          </motion.article>
        </AnimatePresence>
      </main>

      {/* Bottom navigation */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-card/90 backdrop-blur" style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
          <button onClick={() => go(idx - 1)} disabled={idx === 0} className="h-12 rounded-2xl px-4 text-sm font-semibold text-ink-600 ring-1 ring-black/10 disabled:opacity-30">
            {rtl ? '→' : '←'} {ui('prev', lang)}
          </button>
          <button onClick={() => go(today.index)} disabled={idx === today.index} className="h-12 flex-1 truncate rounded-2xl px-3 text-sm font-semibold text-brand-700 disabled:opacity-40">
            ● {ui('backToToday', lang)}
          </button>
          <button onClick={() => go(idx + 1)} disabled={idx === stations.length - 1} className={`h-12 rounded-2xl px-5 text-sm font-semibold shadow-sm disabled:opacity-30 ${isLocked(idx + 1) ? 'bg-black/5 text-ink-400' : 'bg-brand-700 text-white'}`}>
            {isLocked(idx + 1) && <Lock className="me-1 inline size-3.5" />}{ui('next', lang)} {rtl ? '←' : '→'}
          </button>
        </div>
        <DatePreview lang={lang} value={preview} onChange={(v) => { setPreview(v); p.onPreview?.(v); try { const u = new URL(window.location.href); if (v) u.searchParams.set('date', v); else u.searchParams.delete('date'); history.replaceState(null, '', u); } catch { /* sandboxed preview */ } }}
          jumps={stations.map((st, i) => ({ label: `${num(i + 1, lang)}. ${tx(st.title, lang)}`, at: st.opens_at }))} ceremony={ceremony} now={now} />
      </div>

      {ready && !who && !p.onExit && (
        <Welcome lang={lang} setLang={setLang} samples={p.samples}
          onGrad={(g) => { localStorage.setItem('gc-grad', g.graduate_id); setWho({ kind: 'grad', grad: g }); }}
          onGuest={(f) => { localStorage.setItem('gc-guest', f ? 'f' : 'm'); setWho({ kind: 'guest', female: f }); }} />
      )}
      {/* Overview of all steps: always on the left on wide screens, a drawer from the left on phones and tablets. */}
      {grad && (
        <aside className="fixed bottom-[150px] left-3 top-40 z-20 hidden w-60 overflow-y-auto rounded-3xl bg-sand-100/60 p-3 ring-1 ring-black/5 xl:block" aria-label={lang === 'ar' ? 'كل المراحل' : 'All steps'}>
          <StagesPanel stations={stations} now={now} lang={lang} current={idx} todayIndex={today.index} onPick={go} grad={grad} onCalendar={calendarAll} />
        </aside>
      )}
      <AnimatePresence>
        {panel && (
          <motion.div className="fixed inset-0 z-50 bg-black/40 xl:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setPanel(false)} role="dialog" aria-modal="true">
            <motion.div onClick={(e) => e.stopPropagation()} initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ duration: reduce ? 0 : 0.25 }}
              className="absolute inset-y-0 left-0 w-[86%] max-w-sm overflow-y-auto bg-sand-50 p-4 shadow-2xl" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
              <button onClick={() => setPanel(false)} aria-label={lang === 'ar' ? 'إغلاق' : 'Close'} className="float-end grid size-9 place-items-center rounded-full bg-card ring-1 ring-black/5"><X className="size-4" /></button>
              <StagesPanel stations={stations} now={now} lang={lang} current={idx} todayIndex={today.index} grad={grad} onCalendar={calendarAll} onPick={(i) => { go(i); if (!isLocked(i)) setPanel(false); }} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>{toast && <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="fixed bottom-28 start-1/2 z-50 -translate-x-1/2 rounded-full bg-brand-900 px-4 py-2 text-sm text-white shadow-lg ring-1 ring-white/15 rtl:translate-x-1/2">{toast}</motion.div>}</AnimatePresence>
    </div>
  );
}

function Checklist({ id, items, locked = false, lockNote }: { id: string; items: string[]; locked?: boolean; lockNote?: string }) {
  const [done, setDone] = useState<number[]>([]);
  useEffect(() => { setDone(JSON.parse(localStorage.getItem(`gc-steps-${id}`) ?? '[]')); }, [id]);
  const toggle = (i: number) => { const n = done.includes(i) ? done.filter((x) => x !== i) : [...done, i]; setDone(n); localStorage.setItem(`gc-steps-${id}`, JSON.stringify(n)); window.dispatchEvent(new Event('gc-steps')); };
  return (
    <ol className="space-y-1">
      {items.map((t, i) => (
        <li key={i}>
          <button onClick={() => toggle(i)} disabled={locked} className="flex w-full items-start gap-3 rounded-xl px-1 py-2 text-start hover:bg-sand-50 disabled:cursor-default disabled:hover:bg-transparent">
            <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold transition ${done.includes(i) ? 'bg-brand-700 text-white' : 'ring-2 ring-black/10 text-ink-400'}`}>{done.includes(i) ? '✓' : i + 1}</span>
            <span className={`text-[15px] leading-relaxed ${done.includes(i) ? 'text-ink-400 line-through' : ''}`}>{t}</span>
          </button>
        </li>
      ))}
      {locked && lockNote && <li className="px-1 pt-1 text-xs text-ink-400">🔒 {lockNote}</li>}
    </ol>
  );
}

function Legend({ colleges, lang, mine }: { colleges: CollegesDoc; lang: Lang; mine?: string }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {colleges.colleges.map((c) => (
        <span key={c.code} className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${mine === c.code ? 'bg-brand-900 font-semibold text-white' : 'bg-card text-ink-600 ring-1 ring-black/5'}`}>
          <span className="size-2.5 rounded-full" style={{ background: c.color }} />{tx(c.name, lang).replace(/^كلية |^College of /, '')}
        </span>
      ))}
    </div>
  );
}

function MarchOrder({ grad, colleges, lang }: { grad: Grad; colleges: CollegesDoc; lang: Lang }) {
  const groups = grad.female ? (/عليا|post/i.test(grad.march_group) ? ['FG'] : ['FB']) : ['MB', 'MG'];
  const order = [...colleges.colleges].sort((a, b) => groups.reduce((t, g) => t + b.counts[g as 'MB'], 0) - groups.reduce((t, g) => t + a.counts[g as 'MB'], 0));
  return (
    <div className="rounded-3xl bg-card p-4 shadow-sm ring-1 ring-black/5">
      <h3 className="mb-3 text-sm font-semibold text-ink-600">🚩 {ui('marchOrder', lang)} · {en(grad.march_group, lang)}</h3>
      <ol className="flex flex-wrap items-center gap-1.5">
        {order.map((c, i) => (
          <li key={c.code} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm ${c.code === grad.college_code ? 'bg-gold-500 font-bold text-brand-900 shadow' : 'bg-sand-100 text-ink-600'}`}>
            <span className="text-xs opacity-70">{num(i + 1, lang)}</span>{c.code}
          </li>
        ))}
      </ol>
    </div>
  );
}

function Invitations({ count, lang }: { count: number; lang: Lang }) {
  return (
    <div className="no-scrollbar -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
      {Array.from({ length: count }, (_, i) => (
        <motion.div key={i} initial={{ opacity: 0, rotate: -3, y: 10 }} animate={{ opacity: 1, rotate: 0, y: 0 }} transition={{ delay: 0.1 + i * 0.1 }}
          className="relative w-56 shrink-0 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 to-brand-900 p-4 text-white shadow-lg">
          <p className="text-xs text-gold-400">{lang === 'ar' ? 'دعوة ضيف' : 'Guest invitation'} {num(i + 1, lang)}</p>
          <p className="mt-6 text-lg font-bold">{ui('batch', lang)}</p>
          <p className="text-xs text-white/70">{lang === 'ar' ? 'تُمسح عند البوابة مرة واحدة' : 'Scanned once at the gate'}</p>
          <div className="absolute -end-6 -top-6 size-20 rounded-full border-8 border-gold-500/40" />
        </motion.div>
      ))}
    </div>
  );
}
