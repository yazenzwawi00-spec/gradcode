'use client';
/** Searchable questions and rules, seeded from past graduates' real complaints (data/faq.json). */
import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import faqDoc from '@/data/faq.json';
import { tx, type Lang, type Text } from '@/lib/i18n';

const FAQ = (faqDoc as { faq: { tag: string; q: Text; a: Text }[] }).faq;
const TAGS: Record<string, Text> = { tickets: { ar: 'التذاكر', en: 'Tickets' }, seats: { ar: 'الكراسي', en: 'Seats' }, march: { ar: 'المسيرة', en: 'March' }, exit: { ar: 'الطلعة', en: 'Leaving' }, parking: { ar: 'المواقف', en: 'Parking' }, store: { ar: 'المتجر', en: 'Store' }, rules: { ar: 'التعليمات والممنوعات', en: 'Rules' } };
const norm = (s: string) => s.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[ًٌٍَُِّْـ]/g, '');

export default function Faq({ lang, extra = [] }: { lang: Lang; extra?: { q: string; a: string; at: string }[] }) {
  const ar = lang === 'ar';
  const [q, setQ] = useState('');
  const [tag, setTag] = useState<string | null>(null);
  const all = useMemo(() => [...extra.map((x) => ({ tag: 'new', q: { ar: x.q, en: x.q } as Text, a: { ar: x.a, en: x.a } as Text })), ...FAQ], [extra]);
  const list = useMemo(() => all.filter((f) => (!tag || f.tag === tag) && (!q.trim() || norm(`${tx(f.q, lang)} ${tx(f.a, lang)}`).includes(norm(q.trim())))), [all, q, tag, lang]);
  return (
    <section aria-labelledby="faq-h" className="mb-5">
      <h3 id="faq-h" className="font-extrabold">{ar ? 'أسئلة شائعة وتعليمات' : 'FAQ and rules'}</h3>
      <label className="mt-2 flex items-center gap-2 rounded-2xl bg-card px-3 ring-1 ring-black/10 focus-within:ring-2 focus-within:ring-brand-600">
        <Search className="size-4 text-ink-400" />
        <input value={q} onChange={(e) => setQ(e.target.value.slice(0, 60))} placeholder={ar ? 'ابحث: تذاكر، موقف، مسيرة…' : 'Search: tickets, parking, march…'} aria-label={ar ? 'ابحث في الأسئلة' : 'Search questions'} className="min-h-11 flex-1 bg-transparent text-sm outline-none" />
      </label>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {Object.entries(TAGS).map(([k, v]) => <button key={k} onClick={() => setTag(tag === k ? null : k)} aria-pressed={tag === k} className={`min-h-8 rounded-full px-3 text-xs font-semibold ring-1 ${tag === k ? 'bg-brand-700 text-white ring-brand-700' : 'bg-card ring-black/10'}`}>{tx(v, lang)}</button>)}
      </div>
      <ul className="mt-3 space-y-2">
        {list.map((f, k) => (
          <li key={k}><details className="group rounded-2xl bg-card ring-1 ring-black/5">
            <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2.5 text-sm font-bold">{tx(f.q, lang)}<span className="ms-auto text-ink-400 transition group-open:rotate-180">▾</span></summary>
            <p className="px-4 pb-3.5 text-sm leading-relaxed text-ink-600">{tx(f.a, lang)}</p>
          </details></li>
        ))}
        {!list.length && <li className="rounded-2xl bg-card p-4 text-center text-sm text-ink-600">{ar ? 'ما لقينا جواب. ارفع «طلب خاص» من الرئيسية ونرد عليك.' : 'No answer found. Send a “Special request” from home and we will reply.'}</li>}
      </ul>
    </section>
  );
}
