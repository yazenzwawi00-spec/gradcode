'use client';
/** The family's checklist: the same road idea as the graduate journey, five ticks from ticket to meeting the graduate. */
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import doc from '@/data/guest-checklist.json';
import { num, type Lang } from '@/lib/i18n';

type Step = { id: string; label: { ar: string; en: string }; how: { ar: string; en: string } };
const KEY = 'gc-guest-ticks';

export default function GuestChecklist({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  const steps = (doc as { steps: Step[] }).steps;
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => { try { setDone(JSON.parse(localStorage.getItem(KEY) ?? '[]')); } catch { /* blocked */ } }, []);
  const toggle = (id: string) => { const d = done.includes(id) ? done.filter((x) => x !== id) : [...done, id]; setDone(d); try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* blocked */ } };
  const next = steps.findIndex((s) => !done.includes(s.id));
  return (
    <section aria-labelledby="gchk-h">
      <div className="flex items-baseline justify-between">
        <h2 id="gchk-h" className="text-lg font-bold">{ar ? 'قائمتك ليوم الحفل' : 'Your ceremony checklist'}</h2>
        <span className="text-sm font-bold text-brand-700">{num(done.length, lang)}/{num(steps.length, lang)}</span>
      </div>
      <ol className="relative mt-3 space-y-3 ps-12">
        <span aria-hidden className="absolute inset-y-3 start-[19px] w-1.5 rounded-full bg-ink-400/25" />
        {steps.map((s, i) => {
          const on = done.includes(s.id);
          return (
            <li key={s.id} className="relative">
              <span aria-hidden className={`absolute -start-12 top-2 grid size-10 rotate-45 place-items-center rounded-lg ring-4 ring-sand-50 ${on ? 'bg-brand-600 text-white' : i === next ? 'bg-gold-500 text-brand-900' : 'bg-card text-ink-600 outline outline-1 outline-black/10'}`}>
                <span className="-rotate-45 text-sm font-extrabold">{on ? <Check className="size-5" strokeWidth={3} /> : num(i + 1, lang)}</span>
              </span>
              <button onClick={() => toggle(s.id)} aria-pressed={on} className={`w-full rounded-2xl p-3.5 text-start shadow-sm ring-1 transition ${on ? 'bg-brand-50 ring-brand-600/25' : i === next ? 'bg-card ring-2 ring-gold-500' : 'bg-card ring-black/5'}`}>
                <span className={`block text-[15px] font-extrabold ${on ? 'text-ink-600 line-through decoration-brand-600/50' : ''}`}>{ar ? s.label.ar : s.label.en}</span>
                <span className="mt-0.5 block text-sm text-ink-600">{ar ? s.how.ar : s.how.en}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
