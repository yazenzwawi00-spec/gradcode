'use client';
/** Organizers change step dates, add FAQ answers and news from here: no code, checked before saving, live for everyone in seconds. */
import { useState } from 'react';
import stationsDoc from '@/data/stations.json';
import { EMPTY_CONTENT, type LiveAction, type LiveState } from '@/lib/live';
import { tx, type Lang, type Text } from '@/lib/i18n';

type St = { id: string; order: number; opens_at: string; closes_at: string; label?: Text; title: Text };
const STATIONS = ([...(stationsDoc as { stations: St[] }).stations]).sort((a, b) => a.order - b.order);
// <input type="datetime-local"> works in local time; the ceremony runs on Riyadh time (+03:00).
const toLocal = (iso: string) => new Date(Date.parse(iso) + 3 * 3600_000).toISOString().slice(0, 16);
const fromLocal = (v: string) => `${v}:00+03:00`;
const nice = (iso: string, lang: Lang) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Riyadh' }).format(new Date(iso));

export default function ContentEditor({ lang, live, act }: { lang: Lang; live: LiveState; act: (a: LiveAction) => Promise<boolean> }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const c = live.content ?? EMPTY_CONTENT;
  const [kind, setKind] = useState<'dates' | 'faq' | 'news'>('dates');
  const [sid, setSid] = useState(STATIONS[0].id);
  const base = STATIONS.find((s) => s.id === sid)!;
  const cur = c.dates[sid] ?? base;
  const [o, setO] = useState(toLocal(cur.opens_at));
  const [cl, setCl] = useState(toLocal(cur.closes_at));
  const [q, setQ] = useState(''); const [a, setA] = useState('');
  const [ok, setOk] = useState('');
  const pick = (id: string) => { setSid(id); const s = c.dates[id] ?? STATIONS.find((x) => x.id === id)!; setO(toLocal(s.opens_at)); setCl(toLocal(s.closes_at)); };
  const dateErr = !o || !cl ? t('اكتب التاريخين', 'Fill both dates') : Date.parse(fromLocal(o)) >= Date.parse(fromLocal(cl)) ? t('لازم يفتح قبل ما يقفل', 'It must open before it closes') : '';
  const textErr = q.trim().length < 5 || a.trim().length < 5 ? t('اكتب ٥ أحرف على الأقل في كل خانة', 'At least 5 characters in each field') : '';
  const done = (m: string) => { setOk(m); setTimeout(() => setOk(''), 2000); };
  const field = 'h-12 w-full rounded-2xl bg-sand-50 px-3 ring-1 ring-black/10 focus:outline-none focus:ring-2 focus:ring-brand-600';
  return (
    <section className="rounded-3xl bg-card p-4 shadow-sm ring-1 ring-black/5" aria-labelledby="ce-h">
      <h3 id="ce-h" className="font-bold">✏️ {t('محرر المحتوى', 'Content editor')}</h3>
      <p className="mt-0.5 text-xs text-ink-600">{t('غيّر موعد خطوة أو أضف سؤال أو خبر. يظهر عند الكل خلال ثواني بدون تعديل كود.', 'Change a step date or add a question or news. Everyone sees it within seconds, no code change.')}</p>
      <div role="tablist" className="mt-3 grid grid-cols-3 gap-1 rounded-2xl bg-sand-100 p-1">
        {(['dates', 'faq', 'news'] as const).map((k) => <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={`h-10 rounded-xl text-sm font-semibold ${kind === k ? 'bg-brand-700 text-white' : 'text-ink-600'}`}>{k === 'dates' ? t('المواعيد', 'Dates') : k === 'faq' ? t('الأسئلة', 'FAQ') : t('الأخبار', 'News')}</button>)}
      </div>

      {kind === 'dates' && (
        <div className="mt-3 space-y-3">
          <label className="block text-sm font-semibold">{t('الخطوة', 'Step')}
            <select value={sid} onChange={(e) => pick(e.target.value)} className={`mt-1 ${field}`}>
              {STATIONS.map((s) => <option key={s.id} value={s.id}>{s.order}. {tx(s.label ?? s.title, lang)}{c.dates[s.id] ? ' ✎' : ''}</option>)}
            </select></label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-sm font-semibold">{t('تفتح', 'Opens')}<input type="datetime-local" value={o} onChange={(e) => setO(e.target.value)} className={`mt-1 ${field}`} /></label>
            <label className="block text-sm font-semibold">{t('تقفل', 'Closes')}<input type="datetime-local" value={cl} onChange={(e) => setCl(e.target.value)} className={`mt-1 ${field}`} /></label>
          </div>
          {/* Live preview: exactly what graduates will read */}
          <p className={`rounded-xl px-3 py-2 text-sm ${dateErr ? 'bg-red-50 text-red-800' : 'bg-brand-50'}`} aria-live="polite">
            {dateErr || `${t('معاينة: ', 'Preview: ')}${nice(fromLocal(o), lang)} ← ${nice(fromLocal(cl), lang)}`}
          </p>
          <div className="flex gap-2">
            <button disabled={!!dateErr} onClick={async () => { if (await act({ type: 'set_dates', station: sid, opens_at: fromLocal(o), closes_at: fromLocal(cl) })) done(t('تم الحفظ ✓', 'Saved ✓')); }} className="h-12 flex-1 rounded-2xl bg-brand-700 font-bold text-white disabled:opacity-40">{t('احفظ الموعد', 'Save date')}</button>
            {c.dates[sid] && <button onClick={async () => { if (await act({ type: 'reset_dates', station: sid })) { setO(toLocal(base.opens_at)); setCl(toLocal(base.closes_at)); done(t('رجع لموعد الملف', 'Back to the file date')); } }} className="h-12 rounded-2xl px-3 text-sm font-semibold ring-1 ring-black/10">{t('استعادة الأصل', 'Restore')}</button>}
          </div>
        </div>
      )}

      {kind !== 'dates' && (
        <div className="mt-3 space-y-3">
          <label className="block text-sm font-semibold">{kind === 'faq' ? t('السؤال', 'Question') : t('العنوان', 'Title')}<input value={q} onChange={(e) => setQ(e.target.value)} maxLength={kind === 'faq' ? 160 : 120} className={`mt-1 ${field}`} /></label>
          <label className="block text-sm font-semibold">{kind === 'faq' ? t('الجواب', 'Answer') : t('التفاصيل', 'Details')}<textarea value={a} onChange={(e) => setA(e.target.value)} maxLength={kind === 'faq' ? 600 : 400} rows={3} className={`mt-1 ${field} h-auto py-2`} /></label>
          {q || a ? <p className={`text-xs ${textErr ? 'text-red-700' : 'text-ink-600'}`}>{textErr || t('جاهز للنشر', 'Ready to publish')}</p> : null}
          <button disabled={!!textErr} onClick={async () => { if (await act(kind === 'faq' ? { type: 'add_faq', q, a } : { type: 'add_news', title: q, body: a })) { setQ(''); setA(''); done(t('نُشر ✓', 'Published ✓')); } }} className="h-12 w-full rounded-2xl bg-brand-700 font-bold text-white disabled:opacity-40">{t('انشر', 'Publish')}</button>
          <ul className="space-y-1.5">
            {(kind === 'faq' ? c.faq.map((x) => ({ at: x.at, h: x.q })) : c.news.map((x) => ({ at: x.at, h: x.title }))).map((x) => (
              <li key={x.at} className="flex items-center gap-2 rounded-xl bg-sand-50 px-3 py-2 text-sm"><span className="flex-1 truncate">{x.h}</span>
                <button onClick={() => act({ type: 'remove_content', kind, at: x.at })} className="text-xs font-semibold text-red-700 underline">{t('احذف', 'Remove')}</button></li>
            ))}
          </ul>
        </div>
      )}
      {ok && <p role="status" className="mt-2 text-center text-sm font-bold text-brand-700">{ok}</p>}
    </section>
  );
}
