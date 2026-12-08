'use client';
import { AnimatePresence, motion } from 'motion/react';
import { ExitVideo } from '../journey/RouteMedia';
import GuestChecklist from './GuestChecklist';
import { useState } from 'react';
import { EXIT_WAVES, type LiveState } from '@/lib/live';
import CrowdMap from '../live/CrowdMap';
import CampusMap, { StadiumMap } from '../live/CampusMap';
import FindGraduate from '../live/FindGraduate';
import Booklet, { type BookletEntry } from '../live/Booklet';
import type { PlacesDoc } from '../live/LiveControl';
import { num, tx, type Lang } from '@/lib/i18n';
import type { CollegesDoc, StadiumDoc } from '@/lib/stadium';
import { Compass, Map as MapIcon, Search, Tv, type LucideIcon } from 'lucide-react';
import { mkT, time, type VisitorsDoc } from './shared';

const GATE = { '1': { ar: 'الغربية (١)', en: 'West (1)' }, '2': { ar: 'الشمالية (٢)', en: 'North (2)' }, '3': { ar: 'الشرقية (٣)', en: 'East (3)' }, '4': { ar: 'الجنوبية (٤)', en: 'South (4)' } } as Record<string, { ar: string; en: string }>;

export function VisitorPicker({ lang, doc, onPick }: { lang: Lang; doc: VisitorsDoc; onPick: (id: string) => void }) {
  const t = mkT(lang);
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold">{t('أهلاً بك في حفلنا 🌟', 'Welcome to our ceremony 🌟')}</h1>
        <p className="mt-1 text-ink-600">{t('اختر نوع زيارتك لنعرض لك ما تحتاج إليه', 'Pick your visit type and we will show you what you need')}</p>
      </div>
      {doc.types.map((v, i) => (
        <motion.button key={v.id} onClick={() => onPick(v.id)} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.08 }}
          className="flex w-full items-center gap-4 rounded-3xl bg-card p-5 text-start shadow-sm ring-1 ring-black/5 transition hover:ring-brand-600 active:scale-[.99]">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-gold-100 text-3xl">{v.icon}</span>
          <span className="min-w-0 flex-1"><span className="block text-lg font-bold">{tx(v.name, lang)}</span><span className="block text-sm text-ink-600">{tx(v.blurb, lang)}</span></span>
          <span aria-hidden className="text-ink-400">{lang === 'ar' ? '←' : '→'}</span>
        </motion.button>
      ))}
    </div>
  );
}

type VTab = 'guide' | 'find' | 'map' | 'live';

export default function VisitorGuide(p: {
  lang: Lang; doc: VisitorsDoc; type: string; stadium: StadiumDoc; colleges: CollegesDoc; now: Date; live: LiveState; places: PlacesDoc; booklet: BookletEntry[];
}) {
  const { lang } = p;
  const t = mkT(lang);
  const [tab, setTab] = useState<VTab>('guide');
  const tabs: [VTab, LucideIcon, string][] = p.type === 'family'
    ? [['guide', Compass, t('الدليل', 'Guide')], ['find', Search, t('أين خريجي؟', 'Find my grad')], ['map', MapIcon, t('الخرائط', 'Maps')], ['live', Tv, t('البث والكتيب', 'Stream')]]
    : [['guide', Compass, t('الدليل', 'Guide')], ['map', MapIcon, t('الخرائط', 'Maps')], ['live', Tv, t('البث والكتيب', 'Stream')]];
  return (
    <div className="space-y-5">
      <div role="tablist" className={`grid gap-1 rounded-2xl bg-card p-1 shadow-sm ring-1 ring-black/5 ${tabs.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
        {tabs.map(([id, Icon, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`relative h-12 rounded-xl text-xs font-semibold transition sm:text-sm ${tab === id ? 'text-white' : 'text-ink-600'}`}>
            {tab === id && <motion.span layoutId="vtab" className="absolute inset-0 rounded-xl bg-brand-700" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
            <span className="relative flex flex-col items-center gap-0.5 leading-tight"><Icon className="size-5" />{label}</span>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {tab === 'guide' && <Guide {...p} />}
          {tab === 'find' && <FindGraduate lang={lang} colleges={p.colleges} stadium={p.stadium} live={p.live} list={p.booklet} />}
          {tab === 'map' && <Maps {...p} />}
          {tab === 'live' && <Booklet lang={lang} list={p.booklet} colleges={p.colleges} live={p.live} now={p.now} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Guide({ lang, doc, type, now, live }: { lang: Lang; doc: VisitorsDoc; type: string; stadium: StadiumDoc; colleges: CollegesDoc; now: Date; live: LiveState }) {
  const t = mkT(lang);
  const v = doc.types.find((x) => x.id === type) ?? doc.types[0];
  const nextIdx = doc.agenda.findIndex((a) => new Date(a.at) > now);
  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-brand-700 p-5 text-white shadow-lg">
        <p className="text-3xl" aria-hidden>{v.icon}</p>
        <h1 className="mt-1 text-2xl font-bold">{tx(v.name, lang)}</h1>
        <p className="text-white/75">{t('الخميس ١٥ أبريل ٢٠٢٧ · استاد الجامعة', 'Thursday 15 April 2027 · University stadium')}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {v.gates.map((g) => <span key={g} className="rounded-full bg-white/15 px-3 py-1 text-sm">🚪 {t('بوابة', 'Gate')} {tx(GATE[g], lang)}</span>)}
          <span className="rounded-full bg-gold-500 px-3 py-1 text-sm font-semibold text-brand-900">⏰ {t('ادخل قبل ٧:٠٠ م', 'Enter before 7:00 PM')}</span>
        </div>
      </div>

      {type === 'family' && <GuestChecklist lang={lang} />}

      <section aria-labelledby="map-h">
        <h2 id="map-h" className="mb-2 text-lg font-bold">{t('خريطة الاستاد والزونات', 'Stadium map and zones')}</h2>
        <StadiumMap lang={lang} who={v.id === 'family' ? 'fam' : undefined} />
      </section>

      <section aria-labelledby="ess-h" className="space-y-3">
        <h2 id="ess-h" className="text-lg font-bold">{t('الأساسيات', 'Essentials')}</h2>
        {v.sections.map((s, i) => (
          <motion.div key={i} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="flex gap-3 rounded-2xl bg-card p-4 shadow-sm ring-1 ring-black/5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-2xl" aria-hidden>{s.icon}</span>
            <div><h3 className="font-bold">{tx(s.title, lang)}</h3><p className="mt-0.5 text-sm leading-relaxed text-ink-600">{tx(s.body, lang)}</p></div>
          </motion.div>
        ))}
      </section>

      <section aria-labelledby="ag-h">
        <h2 id="ag-h" className="mb-3 text-lg font-bold">{t('أجندة الحفل', 'Ceremony agenda')}</h2>
        <ol className="relative space-y-3 border-s-2 border-brand-100 ps-5">
          {doc.agenda.map((a, i) => (
            <li key={i} className="relative">
              <span className={`absolute -start-[27px] top-1.5 size-3.5 rounded-full ring-4 ring-sand-50 ${i === nextIdx ? 'bg-gold-500' : i < nextIdx || nextIdx === -1 ? 'bg-brand-600' : 'bg-brand-100'}`} />
              <p className="text-sm font-bold text-brand-700">{time(a.at, lang)}{i === nextIdx && <span className="ms-2 rounded-full bg-gold-100 px-2 py-0.5 text-xs text-ink-900">{t('التالي', 'Next')}</span>}</p>
              <p className="text-ink-900">{tx(a.title, lang)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="exit-h">
        <h2 id="exit-h" className="text-lg font-bold">{t('بعد الحفل: كيف تغادر دون ازدحام', 'After the ceremony: leaving without the crush')}</h2>
        <p className="mb-2 mt-1 text-sm text-ink-600">{t('يغادر الخريجون على دفعات حسب الكلية. اختر كلية خريجك لتعرف مكان اللقاء وموعده، وستصلك رسالة عند بدء دفعتكم.', 'Graduates leave in waves by college. Pick your graduate’s college to see where to meet and when it’s your turn. You get a message when your wave starts.')}</p>
        {(live.exit_wave ?? 0) > 0 && <p className="mb-2 rounded-xl bg-gold-100 px-3 py-2 text-sm font-bold">🚌 {t(`تغادر الآن الدفعة ${num(live.exit_wave ?? 0, 'ar')}: ${EXIT_WAVES[(live.exit_wave ?? 1) - 1]?.who ?? ''}`, `Now leaving, wave ${live.exit_wave}: ${EXIT_WAVES[(live.exit_wave ?? 1) - 1]?.whoEn ?? ''}`)}</p>}
        <div className="mb-3"><ExitVideo lang={lang} /></div>
        <StadiumMap lang={lang} exit wave={live.exit_wave ?? 0} />
      </section>

      {v.tips.length > 0 && (
        <section className="rounded-2xl bg-gold-100 p-4">
          <h2 className="mb-1 font-bold">💡 {t('نصائح', 'Tips')}</h2>
          <ul className="list-disc space-y-1 ps-5 text-sm">{v.tips.map((x, i) => <li key={i}>{tx(x, lang)}</li>)}</ul>
        </section>
      )}
    </div>
  );
}

function Maps(p: { lang: Lang; live: LiveState; places: PlacesDoc; stadium: StadiumDoc; type: string }) {
  const [which, setWhich] = useState<'campus' | 'inside' | 'stadium'>('campus');
  const t = mkT(p.lang);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-card p-1 ring-1 ring-black/5">
        {(['campus', 'inside', 'stadium'] as const).map((w) => (
          <button key={w} onClick={() => setWhich(w)} aria-pressed={which === w} className={`h-10 rounded-xl text-sm font-semibold ${which === w ? 'bg-brand-700 text-white' : 'text-ink-600'}`}>
            {w === 'campus' ? t('الجامعة والمواقف', 'Campus & parking') : w === 'inside' ? t('داخل الاستاد', 'Inside the stadium') : t('الزحام مباشر', 'Live crowds')}</button>
        ))}
      </div>
      {which === 'inside' ? <StadiumMap lang={p.lang} who={p.type === 'family' ? 'fam' : undefined} wave={p.live.exit_wave ?? 0} /> : which === 'campus' ? <CampusMap lang={p.lang} group={p.type === 'vip' ? 'vip' : p.type === 'family' ? 'fam' : undefined} role={p.type === 'vip' ? 'vip' : p.type === 'family' ? 'fam' : undefined} /> : <CrowdMap lang={p.lang} live={p.live} places={p.places} stadium={p.stadium} />}
    </div>
  );
}
