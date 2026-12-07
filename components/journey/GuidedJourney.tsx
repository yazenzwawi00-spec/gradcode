'use client';
/**
 * The simple guide (default for a logged-in graduate).
 * One screen = one step. Swipe up/down (or arrow keys) to move one step at a time; the other steps fade out.
 * First screen: "to graduate you need…" in plain words. Each step asks one yes/no question and says what to do now.
 * Last screen: who to contact and where graduation emails arrive.
 */
import LangButton from '@/components/ui/LangButton';
import ThemeButton from '../ui/ThemeButton';
import DatePreview from './DatePreview';
import { useFinished, opensLabel } from './StagesPanel';
import { LiveBanner } from '../live/LiveBanner';
import { nameIn } from '@/lib/en';
import { stationState, todaysStation, type JStation } from '@/lib/journey';
import { num, tx, type Lang, type Text } from '@/lib/i18n';
import { personalFacts, type Grad } from '@/lib/personalize';
import type { LiveState } from '@/lib/live';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ExternalLink, LifeBuoy, Lock, LogOut, Mail, Map as MapIcon } from 'lucide-react';

export interface ContactsDoc {
  contacts: { id: string; icon: string; name: Text; for: Text; url?: string; email?: string; phone?: string; sample?: boolean }[];
  emails?: { title: Text; tips: Text[] };
}

const ICON: Record<string, string> = { registrar: '🏛️', directory: '📒', committee: '🎓' };

export default function GuidedJourney(p: {
  stations: JStation[]; grad: Grad; serverNow: string; contacts: ContactsDoc;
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

  // Screens: 0 = overview, 1..n = steps, n+1 = help.
  const total = stations.length + 2;
  const scroller = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0); activeRef.current = active;
  const [answers, setAnswers] = useState<Record<string, 'no'>>({});
  const [reduce, setReduce] = useState(false);
  useEffect(() => { setReduce(window.matchMedia('(prefers-reduced-motion: reduce)').matches); }, []);

  const goTo = useCallback((i: number, smooth = true) => {
    const el = scroller.current?.querySelector<HTMLElement>(`[data-screen="${Math.max(0, Math.min(total - 1, i))}"]`);
    el?.scrollIntoView({ block: 'center', behavior: smooth && !reduce && Math.abs(i - activeRef.current) <= 2 ? 'smooth' : 'auto' });
  }, [total, reduce]);

  // The screen that crosses the middle line of the view is the one in focus.
  useEffect(() => {
    const root = scroller.current; if (!root) return;
    const io = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.screen)); },
      { root, rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    root.querySelectorAll('[data-screen]').forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [total]);

  // First visit: start at the overview. Later visits: open on today's step.
  const first = useRef(true);
  useEffect(() => {
    if (!first.current) return; first.current = false;
    try { setAnswers(JSON.parse(localStorage.getItem('gc-ask') ?? '{}')); } catch { /* blocked */ }
    let seen = false; try { seen = localStorage.getItem('gc-guide') === '1'; } catch { /* blocked */ }
    if (seen) requestAnimationFrame(() => goTo(today.index + 1, false));
  }, [goTo, today.index]);
  // Demo date changed → jump to that day's step.
  const lastPreview = useRef(p.preview);
  useEffect(() => { if (lastPreview.current !== p.preview) { lastPreview.current = p.preview; goTo(today.index + 1); } }, [p.preview, today.index, goTo]);

  // Arrow keys / Page keys move one screen.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); goTo(active + 1); }
      if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); goTo(active - 1); }
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  }, [active, goTo]);

  const wheel = useRef({ acc: 0, lockUntil: 0 });
  // Mouse wheel / trackpad: one flick = one step (unless this screen is taller than the view and still has more to show).
  useEffect(() => {
    const root = scroller.current; if (!root) return;
    const w = wheel.current;
    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;
      const cur = root.querySelector<HTMLElement>(`[data-screen="${active}"]`); if (!cur) return;
      const r = cur.getBoundingClientRect(), view = root.getBoundingClientRect();
      const moreBelow = r.bottom > view.bottom + 2, moreAbove = r.top < view.top - 2;
      if ((e.deltaY > 0 && moreBelow) || (e.deltaY < 0 && moreAbove)) return; // let it scroll inside the tall screen
      e.preventDefault();
      if (Date.now() < w.lockUntil) { w.lockUntil = Math.max(w.lockUntil, Date.now() + 250); return; } // trackpad inertia: wait for the flick to end
      w.acc += e.deltaY;
      if (Math.abs(w.acc) > 30) { goTo(active + (w.acc > 0 ? 1 : -1)); w.acc = 0; w.lockUntil = Date.now() + 700; }
    };
    root.addEventListener('wheel', onWheel, { passive: false });
    return () => root.removeEventListener('wheel', onWheel);
  }, [active, goTo]);

  const start = () => { try { localStorage.setItem('gc-guide', '1'); } catch { /* blocked */ } goTo(today.index + 1); };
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

  const dim = (i: number) => (i === active ? 'opacity-100 scale-100' : 'opacity-25 scale-[0.96] blur-[1px] pointer-events-none select-none');
  const ceremony = stations.find((x) => x.view === 'stadium-march')?.opens_at ?? stations[stations.length - 1].opens_at;
  const phases = useMemo(() => {
    const out: { phase: string; items: { s: JStation; i: number }[] }[] = [];
    stations.forEach((s, i) => { const ph = tx(s.phase, lang); const last = out[out.length - 1]; if (last?.phase === ph) last.items.push({ s, i }); else out.push({ phase: ph, items: [{ s, i }] }); });
    return out;
  }, [stations, lang]);

  return (
    <div className="fixed inset-0 flex flex-col bg-sand-50">
      <header className="z-20 shrink-0 border-b border-black/5 bg-sand-50/90 backdrop-blur">
        {p.live && <LiveBanner live={p.live} lang={lang} />}
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-2.5">
          {p.onHome && <button onClick={p.onHome} aria-label={L('الصفحة الرئيسية', 'Home')} title={L('الصفحة الرئيسية', 'Home')} className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-700 text-xl text-white shadow-sm">🏠</button>}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-bold leading-tight">{L(`أهلًا ${grad.name.split(' ')[0]} 👋`, `Hi ${nameIn(grad.name, lang).split(' ')[0]} 👋`)}</p>
            <p className="truncate text-xs text-ink-600">{L(`أنجزت ${num(doneCount, lang)} من ${num(stations.length, lang)}`, `${doneCount} of ${stations.length} done`)}</p>
          </div>
          <button onClick={() => goTo(total - 1)} aria-label={L('مساعدة', 'Help')} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-card px-3 text-xs font-bold text-brand-700 shadow-sm ring-1 ring-black/5">
            <LifeBuoy className="size-4" /><span>{L('مساعدة', 'Help')}</span>
          </button>
          <ThemeButton lang={lang} />
          <LangButton lang={lang} setLang={p.setLang} />
          {p.onExit && <button onClick={p.onExit} aria-label={L('تسجيل خروج', 'Log out')} title={L('تسجيل خروج', 'Log out')} className="hidden size-9 shrink-0 sm:grid place-items-center rounded-full border border-black/10 text-ink-600 hover:bg-card"><LogOut className="size-4 rtl:-scale-x-100" /></button>}
        </div>
        <div className="h-1 bg-black/5" aria-hidden><div className="h-full bg-brand-600 transition-all" style={{ width: `${(doneCount / stations.length) * 100}%` }} /></div>
      </header>

      <div className="relative min-h-0 flex-1">
        <main ref={scroller} className="no-scrollbar h-full snap-y snap-mandatory overflow-y-auto overscroll-contain" aria-label={L('خطوات التخرج', 'Graduation steps')}>
          <div aria-hidden className="h-[12%]" />
          {/* 0 · Overview */}
          <section data-screen={0} className="flex min-h-[62%] snap-center snap-always items-center justify-center py-6 ps-5 pe-10 sm:px-12">
            <div className={`w-full max-w-md transition duration-500 ${dim(0)}`}>
              <p className="text-sm font-semibold text-brand-700">{L('ابدأ من هنا', 'Start here')}</p>
              <h1 className="mt-1 text-2xl font-extrabold leading-snug">{L('عشان تتخرج، هذي كل الخطوات', 'To graduate, these are all the steps')}</h1>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-600">{L(`${num(stations.length, lang)} خطوات بسيطة. بنوريك وحدة وحدة، وكل خطوة تنفتح في وقتها.`, `${stations.length} simple steps. We show them one at a time, each on its own date.`)}</p>
              <div className="mt-4 space-y-3">
                {phases.map((g) => (
                  <div key={g.phase}>
                    <p className="mb-1 text-xs font-bold text-ink-400">{g.phase}</p>
                    <ol className="space-y-1">
                      {g.items.map(({ s, i }) => {
                        const done = finished(s), lk = locked(i), cur = i === today.index;
                        return (
                          <li key={s.id}>
                            <button onClick={() => goTo(i + 1)} className={`flex min-h-9 w-full items-center gap-2.5 rounded-xl px-2 py-1 text-start text-sm ${cur ? 'bg-card font-bold shadow-sm ring-1 ring-brand-600/40' : ''}`}>
                              <span className={`grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-bold ${done ? 'bg-brand-600 text-white' : cur ? 'bg-gold-500 text-brand-900' : 'bg-black/5 text-ink-600'}`}>
                                {done ? '✓' : lk ? <Lock className="size-3" /> : num(i + 1, lang)}
                              </span>
                              <span className={`min-w-0 flex-1 ${lk && !cur ? 'text-ink-600' : ''}`}>{tx(s.short ?? s.title, lang)}</span>
                              {cur && <span className="shrink-0 rounded-full bg-gold-100 px-2 py-0.5 text-[11px] font-bold text-ink-900">{L('الحين', 'Now')}</span>}
                            </button>
                          </li>
                        );
                      })}
                    </ol>
                  </div>
                ))}
              </div>
              <button onClick={start} className="mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 px-4 text-base font-bold text-white shadow-sm">
                {L('ابدأ: وش أسوي الحين؟', 'Start: what do I do now?')}<ChevronDown className="size-5" />
              </button>
              <p className="mt-2 text-center text-xs text-ink-600">{L('أو اسحب الشاشة لفوق، وتنتقل خطوة خطوة', 'Or swipe up to move one step at a time')}</p>
              <div className="-mx-4 mt-3"><DatePreview lang={lang} value={p.preview} onChange={p.setPreview} now={now} ceremony={ceremony}
                jumps={stations.map((st, i) => ({ label: `${num(i + 1, lang)}. ${tx(st.title, lang)}`, at: st.opens_at }))} /></div>
            </div>
          </section>

          {/* 1..n · One step per screen */}
          {stations.map((s, i) => {
            const n = i + 1, done = finished(s), lk = locked(i), cur = i === today.index, said = answers[s.id];
            const facts = personalFacts(s.id, grad, lang).slice(0, 3);
            return (
              <section key={s.id} data-screen={n} aria-label={tx(s.title, lang)} className="flex min-h-[62%] snap-center snap-always items-center justify-center py-6 ps-5 pe-10 sm:px-12">
                <div className={`w-full max-w-md transition duration-500 ${dim(n)}`}>
                  <div className="flex items-center gap-2 text-xs font-bold">
                    <span className="text-ink-400">{L(`الخطوة ${num(n, lang)} من ${num(stations.length, lang)}`, `Step ${n} of ${stations.length}`)}</span>
                    {cur && !done && <span className="rounded-full bg-gold-100 px-2 py-0.5 text-ink-900">{L('هذي خطوتك الحين', 'This is your step now')}</span>}
                    {done && <span className="rounded-full bg-brand-100 px-2 py-0.5 text-brand-800">✓ {L('خلصتها', 'Done')}</span>}
                  </div>
                  <h2 className="mt-1.5 text-3xl font-extrabold leading-tight">{tx(s.title, lang)}</h2>
                  <p className="mt-2 text-lg leading-relaxed text-ink-600">{tx(s.short ?? s.summary, lang)}</p>

                  {lk ? (
                    <div className="mt-5 rounded-2xl bg-card p-4 shadow-sm ring-1 ring-black/5">
                      <p className="flex items-center gap-2 font-bold"><Lock className="size-4 text-ink-400" />{L('مو وقتها الحين', 'Not yet')}</p>
                      <p className="mt-1 text-sm text-ink-600">{opensLabel(s, now, lang)}. {L('ما عليك شي فيها الحين، ارجع لها وقتها.', 'Nothing to do here yet, come back then.')}</p>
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
                          {n < stations.length && <button onClick={() => goTo(n + 1)} className="flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-3 text-sm font-bold text-white">{L('الخطوة الجاية', 'Next step')}<ChevronDown className="size-4" /></button>}
                          <button onClick={() => undo(s)} className="min-h-11 rounded-xl px-3 text-xs font-semibold text-ink-600 ring-1 ring-black/10">{L('لا، ما خلصتها', 'No, not done')}</button>
                        </div>
                      </>) : said === 'no' ? (<>
                        <p className="text-xs font-bold text-ink-400">{L('وش تسوي الحين', 'What to do now')}</p>
                        <p className="mt-1 text-base font-semibold leading-relaxed">👉 {s.ask ? tx(s.ask.no, lang) : tx(s.summary, lang)}</p>
                        <div className="mt-3 flex gap-2">
                          <button onClick={() => answer(s, true)} className="min-h-11 flex-1 rounded-xl bg-brand-700 px-3 text-sm font-bold text-white">{L('سويتها ✓', 'Done it ✓')}</button>
                          <button onClick={() => p.onDetails(s.id)} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-semibold text-brand-700 ring-1 ring-black/10"><MapIcon className="size-4" />{L('الخطوات والخريطة', 'Steps and map')}</button>
                        </div>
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

          {/* n+1 · Help: who to contact, where the emails are */}
          <section data-screen={total - 1} className="flex min-h-[62%] snap-center snap-always items-center justify-center py-6 ps-5 pe-10 sm:px-12">
            <div className={`w-full max-w-md transition duration-500 ${dim(total - 1)}`}>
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
              <div className="mt-4 flex gap-2">
                <button onClick={() => goTo(0)} className="min-h-11 flex-1 rounded-xl text-sm font-semibold text-brand-700 ring-1 ring-black/10">{L('↑ ارجع لكل الخطوات', '↑ Back to all steps')}</button>
                {p.onExit && <button onClick={p.onExit} className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold text-ink-600 ring-1 ring-black/10"><LogOut className="size-4 rtl:-scale-x-100" />{L('تسجيل خروج', 'Log out')}</button>}
              </div>
            </div>
          </section>
          <div aria-hidden className="h-[12%]" />
        </main>

        {/* Side dots: where you are; tap to jump */}
        <nav aria-label={L('التنقل بين الخطوات', 'Step navigation')} className="absolute end-1.5 top-1/2 flex -translate-y-1/2 flex-col items-center rounded-full bg-card/80 py-1.5 shadow-sm ring-1 ring-black/5 backdrop-blur">
          {Array.from({ length: total }, (_, k) => {
            const s = k > 0 && k <= stations.length ? stations[k - 1] : null;
            const label = k === 0 ? L('كل الخطوات', 'All steps') : s ? tx(s.title, lang) : L('مساعدة', 'Help');
            const color = s && finished(s) ? 'bg-brand-600' : s && k - 1 === today.index ? 'bg-gold-500' : 'bg-ink-400/40';
            return <button key={k} onClick={() => goTo(k)} aria-label={label} title={label} aria-current={k === active ? 'step' : undefined} className="grid h-6 w-7 place-items-center">
              <span className={`block rounded-full transition-all ${color} ${k === active ? 'h-5 w-2.5 ring-2 ring-brand-600/40' : 'size-2'}`} /></button>;
          })}
        </nav>

      </div>
    </div>
  );
}
