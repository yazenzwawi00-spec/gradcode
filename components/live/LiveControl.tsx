'use client';
import ContentEditor from './ContentEditor';
import GateScan from './GateScan';
import { motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { num, tx, type Lang, type Text } from '@/lib/i18n';
import { EXIT_WAVES, type Crowd, type LiveAction, type LiveState } from '@/lib/live';
import { marchQueue } from '@/lib/march';
import type { CollegesDoc } from '@/lib/stadium';

export interface Place { id: string; type: string; x: number; z: number; name: Text; note: Text; walk_min: number; crowd: Crowd }
export interface PlacesDoc { types: Record<string, Text>; places: Place[] }
export const CROWD: Record<Crowd, { dot: string; ar: string; en: string; cls: string }> = {
  quiet: { dot: '🟢', ar: 'هادئ', en: 'Quiet', cls: 'bg-emerald-50 text-emerald-800 ring-emerald-200' },
  moderate: { dot: '🟡', ar: 'متوسط', en: 'Moderate', cls: 'bg-amber-50 text-amber-800 ring-amber-200' },
  busy: { dot: '🔴', ar: 'مزدحم', en: 'Busy', cls: 'bg-red-50 text-red-800 ring-red-200' },
};
export const crowdOf = (live: LiveState, p: Place): Crowd => live.crowd[p.id] ?? p.crowd;

/** Organizer panel: every button here changes the graduate and visitor screens live. */
export default function LiveControl({ lang, live, act, colleges, places }: {
  lang: Lang; live: LiveState; act: (a: LiveAction) => Promise<boolean>; colleges: CollegesDoc; places: PlacesDoc;
}) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [text, setText] = useState('');
  const [level, setLevel] = useState<'info' | 'warn' | 'urgent'>('warn');
  const [sent, setSent] = useState(false);
  const queue = useMemo(() => marchQueue(colleges), [colleges]);
  const cur = queue.findIndex((q) => q.key === live.on_stage);
  const presets = [
    [t('تأخر بدء الحفل ١٥ دقيقة', 'Ceremony delayed 15 minutes'), 'warn'],
    [t('البوابة ١ ممتلئة، فضلاً استخدموا البوابة ٢', 'Gate 1 is full, please use Gate 2'), 'warn'],
    [t('بدأت المسيرة، استعدوا للتصوير 📸', 'The march has started, get your cameras ready 📸'), 'info'],
    [t('يرجى إخلاء الممرات فوراً', 'Please clear the aisles now'), 'urgent'],
  ] as const;
  const send = async (txt: string, lv: typeof level) => { if (await act({ type: 'broadcast', text: txt, level: lv })) { setSent(true); setText(''); setTimeout(() => setSent(false), 1500); } };
  const name = (key: string) => { const [g, c] = key.split(':'); return { col: tx(colleges.colleges.find((x) => x.code === c)?.name, lang), grp: tx(colleges.march_groups.find((x) => x.id === g)?.name, lang) }; };
  const watched = places.places.filter((p) => ['gate', 'parking', 'photo', 'bus'].includes(p.type));

  return (
    <div className="space-y-5">
      <p className="rounded-2xl bg-brand-50 px-4 py-3 text-sm text-brand-800">⚡ {t('أي تغيير هنا يظهر فوراً عند الخريجين والزوار.', 'Every change here shows up on graduate and visitor screens right away.')}</p>

      <section className="rounded-3xl bg-card p-4 shadow-sm ring-1 ring-black/5">
        <h3 className="mb-3 font-bold">📢 {t('تنبيه عاجل / تأخير', 'Alert / delay broadcast')}</h3>
        <div className="mb-3 flex flex-wrap gap-2">
          {presets.map(([p, lv]) => <button key={p} onClick={() => send(p, lv)} className="rounded-full bg-sand-100 px-3 py-2 text-xs font-medium ring-1 ring-black/5 active:scale-95">{p}</button>)}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) send(text, level); }} className="space-y-2">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={200} placeholder={t('اكتب تنبيهاً…', 'Write an alert…')} aria-label={t('نص التنبيه', 'Alert text')}
            className="h-12 w-full min-w-0 rounded-2xl bg-sand-100 px-4 outline-none focus:ring-2 focus:ring-brand-600" />
          <div className="flex gap-2">
            {(['info', 'warn', 'urgent'] as const).map((l) => (
              <button type="button" key={l} onClick={() => setLevel(l)} aria-pressed={level === l}
                className={`h-10 flex-1 rounded-xl text-sm font-semibold ring-1 ${level === l ? (l === 'urgent' ? 'bg-red-600 text-white ring-red-600' : l === 'warn' ? 'bg-gold-500 text-brand-900 ring-gold-500' : 'bg-brand-600 text-white ring-brand-600') : 'ring-black/10'}`}>
                {l === 'info' ? t('معلومة', 'Info') : l === 'warn' ? t('تنبيه', 'Warning') : t('عاجل', 'Urgent')}
              </button>))}
            <button disabled={!text.trim()} className="h-10 rounded-xl bg-brand-700 px-5 text-sm font-semibold text-white disabled:opacity-40">{sent ? '✓' : t('بث', 'Send')}</button>
          </div>
        </form>
        {live.broadcast && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-gold-100 px-3 py-2 text-sm">
            <span className="flex-1">{t('المعروض الآن', 'Showing now')}: <b>{live.broadcast.text}</b></span>
            <button onClick={() => act({ type: 'clear_broadcast' })} className="rounded-lg bg-card px-3 py-1 text-xs font-semibold ring-1 ring-black/10">{t('إيقاف', 'Clear')}</button>
          </div>
        )}
      </section>

      <section className="rounded-3xl bg-card p-4 shadow-sm ring-1 ring-black/5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-bold">🎓 {t('من على المنصة الآن؟', 'Who is on stage now?')}</h3>
          <div className="flex gap-2">
            <button onClick={() => act({ type: 'on_stage', college: cur > 0 ? queue[cur - 1].key : null })} disabled={cur < 0} className="h-9 rounded-xl px-3 text-sm ring-1 ring-black/10 disabled:opacity-30">{lang === 'ar' ? '→' : '←'}</button>
            <button onClick={() => act({ type: 'on_stage', college: queue[Math.min(cur + 1, queue.length - 1)].key })} className="h-9 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white">{cur < 0 ? t('ابدأ المسيرة', 'Start march') : t('التالي', 'Next')} {lang === 'ar' ? '←' : '→'}</button>
          </div>
        </div>
        <ol className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {queue.map((q, i) => { const n = name(q.key); return (
            <li key={q.key}>
              <button onClick={() => act({ type: 'on_stage', college: q.key })} aria-current={i === cur}
                className={`w-36 shrink-0 rounded-2xl p-3 text-start text-xs ring-1 transition ${i === cur ? 'bg-gold-500 ring-gold-500' : i < cur ? 'bg-sand-100 text-ink-400 ring-transparent' : 'bg-card ring-black/10'}`}>
                <span className="block font-bold">{num(i + 1, lang)}. {q.college}</span>
                <span className="block truncate">{n.col}</span>
                <span className="block truncate opacity-70">{n.grp} · {num(q.count, lang)}</span>
              </button>
            </li>); })}
        </ol>
        {cur >= 0 && <button onClick={() => act({ type: 'on_stage', college: null })} className="mt-2 text-xs font-semibold text-ink-600 underline">{t('إنهاء / إعادة ضبط المسيرة', 'End / reset the march')}</button>}
      </section>

      <section className="rounded-3xl bg-card p-4 shadow-sm ring-1 ring-black/5">
        <h3 className="mb-3 font-bold">🚦 {t('حالة الزحام', 'Crowd levels')}</h3>
        <ul className="space-y-2">
          {watched.map((p) => { const c = crowdOf(live, p); return (
            <li key={p.id} className="flex items-center gap-2">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{tx(p.name, lang)}</span>
              <div className="flex gap-1" role="group" aria-label={tx(p.name, lang)}>
                {(Object.keys(CROWD) as Crowd[]).map((lv) => (
                  <button key={lv} onClick={() => act({ type: 'crowd', place: p.id, level: lv })} aria-pressed={c === lv} title={CROWD[lv][lang]}
                    className={`grid size-10 place-items-center rounded-xl text-lg ring-1 transition ${c === lv ? `${CROWD[lv].cls} ring-2` : 'opacity-40 ring-black/5'}`}>{CROWD[lv].dot}</button>
                ))}
              </div>
            </li>); })}
        </ul>
      </section>

      <section className="rounded-3xl bg-card p-4 shadow-sm ring-1 ring-black/5">
        <h3 className="font-bold">🚌 {t('الطلعة بعد الحفل (موجات)', 'Leaving after the ceremony (waves)')}</h3>
        <p className="mt-1 text-xs text-ink-600">{t('تغادر كل دفعة إلى ساحة اللقاء والحافلات بينما ينتظر الباقون، وكل ضغطة ترسل رسالة إلى الخريجين والأهالي.', 'Each wave goes to the meeting area and shuttles while the rest wait. Each tap messages graduates and families.')}</p>
        <ol className="mt-3 space-y-1.5">
          {EXIT_WAVES.map((w, i) => { const n = i + 1, cur = live.exit_wave ?? 0; return (
            <li key={n} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm ring-1 ${n === cur ? 'bg-gold-100 font-bold ring-gold-500' : n < cur ? 'opacity-50 ring-black/5' : 'ring-black/5'}`}>
              <span className="grid size-7 place-items-center rounded-lg bg-brand-50 font-bold text-brand-700">{num(n, lang)}</span>
              <span className="flex-1">{lang === 'ar' ? w.who : w.whoEn}</span>
              <span className="text-xs">{n === cur ? t('تغادر الآن', 'leaving now') : n < cur ? t('طلعت', 'left') : t('تنتظر', 'waiting')}</span>
            </li>); })}
        </ol>
        <div className="mt-3 flex gap-2">
          {(live.exit_wave ?? 0) < EXIT_WAVES.length && (
            <button onClick={() => act({ type: 'exit_wave', n: (live.exit_wave ?? 0) + 1 })} className="h-12 flex-1 rounded-2xl bg-brand-700 font-bold text-white active:scale-[.98]">
              {t(`ابدأ الموجة التالية (${num((live.exit_wave ?? 0) + 1, 'ar')})`, `Start next wave (${(live.exit_wave ?? 0) + 1})`)}
            </button>)}
          {(live.exit_wave ?? 0) > 0 && <button onClick={() => act({ type: 'exit_wave', n: 0 })} className="h-12 rounded-2xl px-4 text-sm font-semibold text-ink-600 ring-1 ring-black/10">{t('من جديد', 'Restart')}</button>}
        </div>
      </section>

      <section className="rounded-3xl bg-card p-4 shadow-sm ring-1 ring-black/5">
        <h3 className="mb-3 font-bold">🧮 {t('عدد الخريجين في منطقة الاصطفاف', 'Graduates checked into line-up')}</h3>
        <div className="flex flex-wrap items-center justify-center gap-4">
          <button onClick={() => act({ type: 'checkin', delta: -1 })} className="size-14 rounded-2xl bg-sand-100 text-2xl font-bold ring-1 ring-black/10 active:scale-95" aria-label="-1">−</button>
          <motion.span key={live.checked_in} initial={{ scale: 1.25 }} animate={{ scale: 1 }} className="min-w-24 text-center text-4xl font-bold tabular-nums">{num(live.checked_in, lang)}</motion.span>
          <button onClick={() => act({ type: 'checkin', delta: 1 })} className="size-14 rounded-2xl bg-brand-700 text-2xl font-bold text-white active:scale-95" aria-label="+1">+</button>
          <button onClick={() => act({ type: 'checkin', delta: 10 })} className="h-14 rounded-2xl bg-brand-50 px-3 font-bold text-brand-700 ring-1 ring-brand-100 active:scale-95">+١٠</button>
        </div>
        <p className="mt-2 text-center text-xs text-ink-600">{t(`من أصل ${num(2986, 'ar')} خريج وخريجة`, 'out of 2,986 graduates')}</p>
      </section>
      <GateScan lang={lang} />
      <ContentEditor lang={lang} live={live} act={act} />
      <button onClick={() => { if (confirmReset()) act({ type: 'reset' }); }} className="w-full text-xs text-ink-400 underline">{t('إعادة ضبط كل الحالة المباشرة (للعرض)', 'Reset all live state (for demos)')}</button>
    </div>
  );
}
// No browser dialogs (they block the demo); a second tap within 3 s confirms instead.
let armed = 0;
function confirmReset() { const now = Date.now(); if (now - armed < 3000) { armed = 0; return true; } armed = now; return false; }
