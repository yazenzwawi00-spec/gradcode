'use client';
import { useMemo, useState } from 'react';
import { nameIn } from '@/lib/en';
import { num, tx, type Lang } from '@/lib/i18n';
import type { LiveState } from '@/lib/live';
import type { CollegesDoc } from '@/lib/stadium';
import StreamBox from './StreamBox';
import { ceremonyPhase, CEREMONY_START } from '@/lib/ceremony';

export interface BookletEntry { name: string; college_code: string; major: string; major_en?: string; degree: string; degree_en?: string; seat_zone?: string; student_id?: string }

/** Live broadcast placeholder for overflow guests + the digital graduates booklet. */
export default function Booklet({ lang, list, colleges, live, now }: { lang: Lang; list: BookletEntry[]; colleges: CollegesDoc; live: LiveState; now: Date }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [q, setQ] = useState('');
  const [col, setCol] = useState('');
  const norm = (s: string) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const rows = useMemo(() => list.filter((g) => (!col || g.college_code === col) && (!q.trim() || norm(`${g.name} ${g.major} ${g.major_en ?? ''}`).includes(norm(q.trim())))), [list, q, col]);
  const onStage = ceremonyPhase(now, CEREMONY_START) === 'live' ? live.on_stage?.split(':')[1] : undefined;
  return (
    <div className="space-y-5">
      <section>
        <StreamBox lang={lang} now={now}>
          {onStage && <span className="absolute bottom-3 start-3 rounded-full bg-black/50 px-3 py-1 text-xs text-white">{t('على المنصة', 'On stage')}: {tx(colleges.colleges.find((c) => c.code === onStage)?.name, lang)}</span>}
        </StreamBox>
      </section>
      <section className="space-y-3">
        <h2 className="text-lg font-bold">📖 {t('كتيّب الخريجين', 'Graduates booklet')} <span className="text-sm font-normal text-ink-600">({num(rows.length, lang)})</span></h2>
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('ابحث بالاسم أو التخصص…', 'Search name or major…')} aria-label={t('بحث', 'Search')}
            className="h-12 min-w-0 flex-1 rounded-2xl border border-black/10 bg-card px-4 outline-none focus:ring-2 focus:ring-brand-600" />
          <select value={col} onChange={(e) => setCol(e.target.value)} aria-label={t('الكلية', 'College')} className="h-12 w-28 rounded-2xl border border-black/10 bg-card px-2 text-sm">
            <option value="">{t('كل الكليات', 'All')}</option>
            {colleges.colleges.map((c) => <option key={c.code} value={c.code}>{c.code}</option>)}
          </select>
        </div>
        <ul className="divide-y divide-black/5 overflow-hidden rounded-2xl bg-card ring-1 ring-black/5">
          {rows.slice(0, 60).map((g, i) => {
            const c = colleges.colleges.find((x) => x.code === g.college_code);
            return (
              <li key={i} className="flex items-center gap-3 px-4 py-3">
                <span className="size-2.5 shrink-0 rounded-full" style={{ background: c?.color }} />
                <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{nameIn(g.name, lang)}</span>
                  <span className="block truncate text-xs text-ink-600">{lang === 'en' ? g.major_en ?? g.major : g.major} · {lang === 'en' ? g.degree_en ?? g.degree : g.degree}</span></span>
                <span className="text-xs font-semibold text-ink-400">{g.college_code}</span>
              </li>
            );
          })}
          {rows.length === 0 && <li className="px-4 py-6 text-center text-sm text-ink-400">{t('لا توجد نتائج', 'No results')}</li>}
        </ul>
        {rows.length > 60 && <p className="text-center text-xs text-ink-400">{t('اكتب في البحث لتضييق النتائج', 'Type to narrow the list')}</p>}
        <p className="text-center text-xs text-ink-400">{t('أسماء وهمية للعرض', 'Fictional names for the demo')}</p>
      </section>
    </div>
  );
}
