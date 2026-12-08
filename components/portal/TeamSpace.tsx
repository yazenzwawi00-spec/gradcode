'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { num, tx, type Lang } from '@/lib/i18n';
import { CalendarDays, ListChecks, MessageCircle, StickyNote, Zap, type LucideIcon } from 'lucide-react';
import { api, day, fmt, mkT, time, type Account, type TeamsDoc } from './shared';
import LiveControl, { type PlacesDoc } from '../live/LiveControl';
import type { LiveAction, LiveState } from '@/lib/live';
import type { CollegesDoc } from '@/lib/stadium';

type Tab = 'live' | 'tasks' | 'chat' | 'plan' | 'notes';
interface Msg { id: string; body: string; at: string; name: string; mine: boolean }

export default function TeamSpace({ lang, account, doc, now, live, act, colleges, places }: {
  lang: Lang; account: Account; doc: TeamsDoc; now: Date; live: LiveState; act: (a: LiveAction) => Promise<boolean>; colleges: CollegesDoc; places: PlacesDoc;
}) {
  const t = mkT(lang);
  const team = doc.teams.find((x) => x.id === account.team_id);
  const [tab, setTab] = useState<Tab>('live');
  const [done, setDone] = useState<Record<string, string>>({});
  const [members, setMembers] = useState<string[]>([]);
  const load = useCallback(async () => {
    const r = await api<{ done: { task_id: string; by: string }[]; members: string[] }>('team');
    if (r.ok) { setDone(Object.fromEntries(r.data.done.map((d) => [d.task_id, d.by]))); setMembers(r.data.members); }
  }, []);
  useEffect(() => { load(); }, [load]);
  if (!team) return <p>{t('ما لقينا فريقك', 'Team not found')}</p>;

  const toggle = async (id: string) => {
    const on = !done[id];
    setDone((d) => { const n = { ...d }; if (on) n[id] = `${account.first_name} ${account.last_name}`; else delete n[id]; return n; });
    await api('team/tasks', { task_id: id, done: on });
  };
  const plan = doc.schedule.filter((s) => s.teams.includes(team.id)).sort((a, b) => a.at.localeCompare(b.at));
  const nextPlan = plan.find((p) => new Date(p.at) > now);
  const doneCount = team.tasks.filter((x) => done[x.id]).length;
  const tabs: [Tab, LucideIcon, string][] = [['live', Zap, t('مباشر', 'Live')], ['tasks', ListChecks, t('المهام', 'Tasks')], ['chat', MessageCircle, t('الشات', 'Chat')], ['plan', CalendarDays, t('الخطة', 'Plan')], ['notes', StickyNote, t('ملاحظات', 'Notes')]];

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-3xl p-5 text-white shadow-lg" style={{ background: `linear-gradient(135deg, ${team.color}, #08363a)` }}>
        <p className="text-sm text-white/80">{t('أهلاً', 'Hi')} {account.first_name} 👋</p>
        <h1 className="mt-1 flex items-center gap-2 text-xl font-bold"><span aria-hidden>{team.icon}</span>{tx(team.name, lang)}</h1>
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <span className="rounded-full bg-white/15 px-3 py-1">⭐ {t('القائد', 'Lead')}: {team.leader}</span>
          <span className="rounded-full bg-white/15 px-3 py-1">👥 {num(members.length, lang)} {t('أعضاء مسجلين', 'members signed up')}</span>
          <span className="rounded-full bg-white/15 px-3 py-1">✅ {t(`${num(doneCount, 'ar')} من ${num(team.tasks.length, 'ar')} مهام`, `${doneCount} of ${team.tasks.length} tasks`)}</span>
        </div>
        {nextPlan && <p className="mt-3 rounded-2xl bg-black/20 px-3 py-2 text-sm">📅 {t('التدريب القادم', 'Next session')}: <b>{tx(nextPlan.title, lang)}</b> · {day(nextPlan.at, lang)} {time(nextPlan.at, lang)}</p>}
      </div>

      <div role="tablist" className="grid grid-cols-5 gap-1 max-[340px]:grid-cols-3 rounded-2xl bg-card p-1 shadow-sm ring-1 ring-black/5">
        {tabs.map(([id, Icon, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`relative h-12 rounded-xl text-xs font-semibold transition sm:text-sm ${tab === id ? 'text-white' : 'text-ink-600'}`}>
            {tab === id && <motion.span layoutId="tab" className="absolute inset-0 rounded-xl bg-brand-700" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
            <span className="relative flex flex-col items-center gap-0.5 leading-tight"><Icon className="size-5" />{label}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {tab === 'live' && <LiveControl lang={lang} live={live} act={act} colleges={colleges} places={places} />}
          {tab === 'tasks' && (
            <ul className="space-y-3">
              {team.tasks.map((x) => (
                <li key={x.id}>
                  <button onClick={() => toggle(x.id)} aria-pressed={!!done[x.id]} className="flex w-full gap-3 rounded-2xl bg-card p-4 text-start shadow-sm ring-1 ring-black/5">
                    <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg border-2 text-sm transition ${done[x.id] ? 'border-brand-600 bg-brand-600 text-white' : 'border-black/20'}`}>{done[x.id] ? '✓' : ''}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block font-semibold ${done[x.id] ? 'text-ink-400 line-through' : ''}`}>{tx(x.title, lang)}</span>
                      <span className="mt-1 block text-xs text-ink-600">🕒 {day(x.when, lang)} · {time(x.when, lang)}{x.where && <> · 📍 {tx(x.where, lang)}</>}</span>
                      {done[x.id] && <span className="mt-1 block text-xs text-brand-700">{t('أنجزها', 'Done by')} {done[x.id]}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {tab === 'chat' && <Chat lang={lang} />}
          {tab === 'plan' && (
            <ol className="space-y-3">
              {plan.map((p, i) => {
                const past = new Date(p.at) < now, d = Math.ceil((new Date(p.at).getTime() - now.getTime()) / 86400_000);
                return (
                  <li key={i} className={`flex gap-3 rounded-2xl bg-card p-4 shadow-sm ring-1 ${p === nextPlan ? 'ring-2 ring-gold-500' : 'ring-black/5'} ${past ? 'opacity-60' : ''}`}>
                    <div className="grid w-14 shrink-0 place-items-center rounded-xl bg-brand-50 py-2 text-center">
                      <span className="text-xl font-bold leading-none text-brand-700">{fmt(p.at, lang, { day: 'numeric' })}</span>
                      <span className="text-xs text-ink-600">{fmt(p.at, lang, { month: 'short' })}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold">{tx(p.title, lang)}</p>
                      <p className="text-xs text-ink-600">🕒 {fmt(p.at, lang, { weekday: 'long' })} {time(p.at, lang)} · 📍 {tx(p.place, lang)}</p>
                      {!past && <p className="mt-1 text-xs font-semibold text-brand-700">{d <= 0 ? t('اليوم', 'Today') : t(`بعد ${num(d, 'ar')} يوم`, `in ${d} days`)}</p>}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {tab === 'notes' && (
            <div className="space-y-4">
              <p className="rounded-2xl bg-card p-4 text-sm ring-1 ring-black/5">{team.icon} {tx(team.about, lang)}</p>
              <ul className="space-y-2">{doc.notes.map((n, i) => <li key={i} className="rounded-2xl bg-gold-100 p-4 text-sm">📌 {tx(n, lang)}</li>)}</ul>
              <MyNotes lang={lang} id={account.id} />
              {members.length > 0 && <div className="rounded-2xl bg-card p-4 ring-1 ring-black/5"><p className="mb-2 font-semibold">👥 {t('أعضاء الفريق', 'Team members')}</p><p className="text-sm text-ink-600">{members.join('، ')}</p></div>}
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Chat({ lang }: { lang: Lang }) {
  const t = mkT(lang);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const last = useRef(0);
  const box = useRef<HTMLDivElement>(null);
  const pull = useCallback(async () => {
    const r = await api<Msg[]>(`team/messages?after=${last.current}`);
    if (r.ok && Array.isArray(r.data) && r.data.length) {
      last.current = Number(r.data[r.data.length - 1].id);
      setMsgs((m) => [...m, ...(r.data as Msg[])]);
    }
  }, []);
  useEffect(() => { pull(); const i = setInterval(pull, 4000); return () => clearInterval(i); }, [pull]);
  useEffect(() => { box.current?.scrollTo({ top: box.current.scrollHeight }); }, [msgs.length]);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const b = text.trim(); if (!b) return;
    setText('');
    await api('team/messages', { body: b }); pull();
  };
  return (
    <div className="flex h-[60dvh] flex-col rounded-3xl bg-card shadow-sm ring-1 ring-black/5">
      <div ref={box} className="flex-1 space-y-2 overflow-y-auto p-4" aria-live="polite">
        {msgs.length === 0 && <p className="mt-10 text-center text-sm text-ink-400">{t('ابدأ المحادثة مع فريقك 👋', 'Start the conversation with your team 👋')}</p>}
        {msgs.map((m) => (
          <motion.div key={m.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${m.mine ? 'justify-start' : 'justify-end'}`}>
            <div className={`max-w-[80%] rounded-2xl px-3 py-2 text-sm ${m.mine ? 'bg-brand-700 text-white' : 'bg-sand-100'}`}>
              {!m.mine && <p className="text-xs font-semibold text-brand-700">{m.name}</p>}
              <p className="whitespace-pre-wrap break-words">{m.body}</p>
              <p className={`mt-0.5 text-xs ${m.mine ? 'text-white/70' : 'text-ink-400'}`}>{time(m.at, lang)}</p>
            </div>
          </motion.div>
        ))}
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-black/5 p-3">
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder={t('اكتب رسالة…', 'Write a message…')} aria-label={t('رسالة', 'Message')}
          className="h-11 min-w-0 flex-1 rounded-xl bg-sand-100 px-3 outline-none focus:ring-2 focus:ring-brand-600" />
        <button className="h-11 shrink-0 rounded-xl bg-brand-700 px-4 font-semibold text-white disabled:opacity-40" disabled={!text.trim()}>{t('إرسال', 'Send')}</button>
      </form>
    </div>
  );
}

function MyNotes({ lang, id }: { lang: Lang; id: string }) {
  const [v, setV] = useState('');
  useEffect(() => { setV(localStorage.getItem(`gc-notes-${id}`) ?? ''); }, [id]);
  return (
    <label className="block rounded-2xl bg-card p-4 ring-1 ring-black/5">
      <span className="mb-2 block font-semibold">✍️ {lang === 'ar' ? 'ملاحظاتي (تنحفظ على جهازك)' : 'My notes (saved on this device)'}</span>
      <textarea value={v} onChange={(e) => { setV(e.target.value); localStorage.setItem(`gc-notes-${id}`, e.target.value); }} rows={4}
        className="w-full rounded-xl bg-sand-100 p-3 text-sm outline-none focus:ring-2 focus:ring-brand-600" />
    </label>
  );
}
