'use client';
/**
 * The step sheet: one graduation step opened over the steps page.
 * Top: numbered dots to jump between steps. Body: the answer line, an info card (when, where, what to bring),
 * the checklist of real actions, then the "done" screen with "go to the next step".
 * Step content comes from data/stations.json; ticks are kept in this browser (localStorage gc-steps-<id>).
 */
import { opensLabel } from './StagesPanel';
import { saveFile } from '@/lib/save-file';
import { sfx } from '@/lib/sound';
import { dayStep, routeRole } from '@/lib/dayRoute';
import { DressCode, ExitVideo, OfficialPhoto, isFemale } from './RouteMedia';
import TaskForm from './TaskForm';
import { StepPopup, type Popup } from './StepPopups';
import { en } from '@/lib/en';
import { openUrl } from '@/lib/share';
import { buildICS, stationState, type JStation } from '@/lib/journey';
import { num, tx, type Lang } from '@/lib/i18n';
import { keyFacts, type Grad } from '@/lib/personalize';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import Sheet from '../ui/Sheet';
import MeetFamily from './MeetFamily';
import { rehearsalStatus } from '@/lib/rehearsal';

export type NodeState = 'done' | 'open' | 'todo' | 'waiting' | 'locked';

/** Which tasks of a step are ticked, kept in this browser. Other screens listen to the 'gc-steps' event. */
export const readTicks = (id: string): number[] => { try { return JSON.parse(localStorage.getItem(`gc-steps-${id}`) ?? '[]'); } catch { return []; } };
export const writeTicks = (id: string, v: number[]) => { try { localStorage.setItem(`gc-steps-${id}`, JSON.stringify(v)); } catch { /* blocked */ } window.dispatchEvent(new Event('gc-steps')); };

/** One step: what to do (tick each task), buttons that show how, then a clear "done" screen. */
type StepProps = {
  s: JStation; i: number; n: number; grad: Grad; lang: Lang; now: Date; st: NodeState; wasDone: boolean; closure: boolean; next: JStation | null; reduce: boolean;
  onClose: () => void; onDone: () => void; onFinish: (undo: () => void) => void; onNext: () => void; onUndone: () => void; onDetails: () => void; onMap: (place?: string) => void; onInbox: () => void;
  stations: JStation[]; states: NodeState[]; onGo: (j: number) => void; dir: number;
};

/** The step sheet: numbered dots on top (jump to any open step), then the step itself, sliding sideways when you move between steps. */
export default function StepSheet(props: StepProps) {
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
      {s.id === 'rehearsal' && <RehearsalStatusBox grad={grad} now={now} lang={lang} />}
      {s.id === 'after' && <MeetFamily lang={lang} />}
      {tasks.length === 0 && s.id !== 'rehearsal' && <p className="mt-4 rounded-2xl bg-card px-3.5 py-2.5 text-sm text-ink-600 ring-1 ring-black/5">{L('لا يُطلب منك شيء هنا، وتكتمل هذه الخطوة تلقائيًا في وقتها.', 'Nothing to do here. This step completes by itself at its time.')}</p>}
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
      {s.id === 'invitations' && (<>
        <button onClick={() => window.dispatchEvent(new CustomEvent('gc-open-store', { detail: 'ticket' }))} className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-2xl bg-gold-100 px-3.5 py-2 text-start ring-1 ring-gold-500/40">
          <span className="text-lg" aria-hidden>🎟️</span>
          <span className="min-w-0 flex-1 text-sm font-semibold">{L('هل تحتاج إلى تذاكر إضافية؟ اشترها من المتجر: من الجامعة أو من سوق إعادة البيع (بحد أقصى تذكرتين).', 'Need more tickets? Buy them in the store: from the university or the resale market (up to 2).')}</span>
          {ar ? <ChevronLeft className="size-4 shrink-0" aria-hidden /> : <ChevronRight className="size-4 shrink-0" aria-hidden />}
        </button>
        <button onClick={() => window.dispatchEvent(new CustomEvent('gc-open-service', { detail: 'exchange' }))} className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-2xl bg-card px-3.5 py-2 text-start ring-1 ring-black/10">
          <span className="text-lg" aria-hidden>🔁</span>
          <span className="min-w-0 flex-1 text-sm font-semibold">{L('بِع تذاكري: بيع سريع للجامعة، أو اعرضها في السوق بسعرك.', 'Sell my tickets: quick sale to the university, or list them at your price.')}</span>
          {ar ? <ChevronLeft className="size-4 shrink-0" aria-hidden /> : <ChevronRight className="size-4 shrink-0" aria-hidden />}
        </button>
      </>)}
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

/** Rehearsal attendance: the organizers record it when the card is scanned at the gate; the graduate only sees the result. */
function RehearsalStatusBox({ grad, now, lang }: { grad: Grad; now: Date; lang: Lang }) {
  const L = (a: string, e: string) => (lang === 'ar' ? a : e);
  const st = rehearsalStatus(grad, now);
  const tone = st === 'attended' ? 'bg-emerald-50 ring-emerald-700/25' : st === 'absent' ? 'bg-gold-100 ring-gold-500/40' : 'bg-card ring-black/5';
  return (
    <div className={`mt-4 rounded-2xl px-3.5 py-2.5 ring-1 ${tone}`}>
      <p className="text-sm font-bold">{st === 'attended' ? L('✓ سُجّل حضورك للبروفة', '✓ Your attendance is recorded')
        : st === 'absent' ? L('لم يُسجَّل حضورك للبروفة', 'No attendance recorded')
        : L('حضورك يسجّله المنظمون', 'The organizers record your attendance')}</p>
      <p className="mt-0.5 text-sm text-ink-600">{st === 'attended' ? L('أُضيفت إلى تذاكرك تذكرة ثالثة مجانية لضيوفك.', 'A third free guest ticket was added to your tickets.')
        : st === 'absent' ? L('إن حضرت ولم يظهر حضورك، تواصل مع لجنة الحفل.', 'If you attended, contact the ceremony committee.')
        : L('تُمسح بطاقتك الجامعية عند بوابة الاستاد ٣، ولا تحتاج إلى تحديد شيء هنا. من يحضر يحصل على تذكرة ثالثة مجانية لضيوفه.', 'Your university card is scanned at Stadium Gate 3; nothing to tick here. Attending adds a third free guest ticket.')}</p>
    </div>
  );
}
