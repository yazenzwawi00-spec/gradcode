'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { num, tx, type Lang } from '@/lib/i18n';
import type { LiveState } from '@/lib/live';
import type { StadiumDoc } from '@/lib/stadium';
import { CROWD, crowdOf, type Place, type PlacesDoc } from './LiveControl';

const ICON: Record<string, string> = { gate: '🚪', parking: '🅿️', bus: '🚌', photo: '📸', restroom: '🚻', cafe: '☕', access: '♿', shop: '🛒', prayer: '🕌', aid: '⛑️', book: '📖', store: '🧴' };
const FILTERS: { id: string; types: string[]; ar: string; en: string }[] = [
  { id: 'all', types: [], ar: 'الكل', en: 'All' },
  { id: 'parking', types: ['parking', 'bus'], ar: 'المواقف والحافلات', en: 'Parking' },
  { id: 'photo', types: ['photo'], ar: 'التصوير', en: 'Photo spots' },
  { id: 'rest', types: ['restroom', 'cafe'], ar: 'دورات المياه والمقاهي', en: 'Restrooms & cafes' },
  { id: 'access', types: ['access'], ar: 'كبار السن', en: 'Accessibility' },
];
const RING = { quiet: '#22c55e', moderate: '#eab308', busy: '#ef4444' } as const;

/** Schematic map of the stadium surroundings with live crowd badges from the organizers. */
export default function CrowdMap({ lang, live, places, stadium, focus }: { lang: Lang; live: LiveState; places: PlacesDoc; stadium: StadiumDoc; focus?: string[] }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [f, setF] = useState('all');
  const [sel, setSel] = useState<Place | null>(() => (focus?.length ? places.places.find((p) => p.id === focus[0]) ?? null : null));
  const types = FILTERS.find((x) => x.id === f)!.types;
  const shown = focus ? places.places.filter((p) => p.type === 'gate' || focus.includes(p.id)) : places.places.filter((p) => p.type === 'gate' || !types.length || types.includes(p.type));
  const S = stadium;
  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-3xl bg-brand-900 shadow-lg">
        <svg viewBox="-145 -100 300 210" className="h-auto w-full" role="img" aria-label={t('خريطة الاستاد والمرافق', 'Stadium and facilities map')}>
          <defs><pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse"><path d="M10 0H0V10" fill="none" stroke="#ffffff10" strokeWidth=".4" /></pattern></defs>
          <rect x="-145" y="-100" width="300" height="210" fill="url(#grid)" />
          <path d="M-145 82 H155 M150 -100 V110" stroke="#ffffff22" strokeWidth="6" />
          <text x="-140" y="79" fontSize="4" fill="#ffffff55">{t('طريق', 'Road')}</text>
          <ellipse cx="0" cy="0" rx={S.stands.rx + S.stands.depth} ry={S.stands.rz + S.stands.depth} fill="#3b5a4a" />
          <ellipse cx="0" cy="0" rx={S.stands.rx} ry={S.stands.rz} fill="#7a4a3c" />
          <rect x={S.field.x} y={S.field.z} width={S.field.w} height={S.field.h} rx="2" fill="#2f7a4a" />
          <rect x={S.stage.x} y={S.stage.z} width={S.stage.w} height={S.stage.h} rx="1" fill="#d4af37" />
          <text x="0" y="3" fontSize="7" textAnchor="middle" fill="#ffffffcc" fontWeight="700">{t('الاستاد (مبنى ٣٦)', 'Stadium (Bldg 36)')}</text>
          {S.buildings.map((b) => (
            <g key={b.id}><rect x={b.x - (b.w ?? 12) / 2} y={b.z - (b.h ?? 12) / 2} width={b.w ?? 12} height={b.h ?? 12} rx="1.5" fill="#64748b" />
              <text x={b.x} y={b.z + 1.5} fontSize="4.5" textAnchor="middle" fill="#fff">{num(b.id, lang)}</text></g>
          ))}
          {shown.map((p) => {
            const c = crowdOf(live, p), on = sel?.id === p.id;
            return (
              <g key={p.id} transform={`translate(${p.x} ${p.z})`} onClick={() => setSel(on ? null : p)} className="cursor-pointer" role="button" tabIndex={0}
                aria-label={`${tx(p.name, lang)}: ${CROWD[c][lang]}`} onKeyDown={(e) => { if (e.key === 'Enter') setSel(p); }}>
                {c === 'busy' && <circle r="9" fill={RING.busy} opacity=".35"><animate attributeName="r" values="6;11;6" dur="1.6s" repeatCount="indefinite" /></circle>}
                <circle r={on ? 8 : 6.5} fill="#fff" stroke={RING[c]} strokeWidth="2" />
                <text y="2.6" fontSize="7" textAnchor="middle">{ICON[p.type]}</text>
              </g>
            );
          })}
        </svg>
        <div className="absolute bottom-2 start-2 flex gap-1.5 rounded-full bg-black/40 px-2.5 py-1 text-[11px] text-white backdrop-blur">
          {(Object.keys(CROWD) as (keyof typeof CROWD)[]).map((k) => <span key={k}>{CROWD[k].dot} {CROWD[k][lang]}</span>)}
        </div>
      </div>
      {!focus && <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist">
        {FILTERS.map((x) => (
          <button key={x.id} role="tab" aria-selected={f === x.id} onClick={() => { setF(x.id); setSel(null); }}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ring-1 transition ${f === x.id ? 'bg-brand-700 text-white ring-brand-700' : 'bg-card ring-black/10'}`}>{x[lang]}</button>
        ))}
      </div>}
      <AnimatePresence mode="wait">
        {sel && <PlaceCard key={sel.id} p={sel} lang={lang} live={live} />}
      </AnimatePresence>
      <ul className="space-y-2">
        {shown.filter((p) => p.id !== sel?.id && (!focus || p.type !== 'gate')).map((p) => (
          <li key={p.id}><button onClick={() => setSel(p)} className="w-full text-start"><PlaceRow p={p} lang={lang} live={live} /></button></li>
        ))}
      </ul>
      <p className="text-center text-xs text-ink-400">{t('مخطط توضيحي بأماكن تجريبية، ليس بمقياس رسم', 'Schematic with sample places, not to scale')}</p>
    </div>
  );
}

function PlaceRow({ p, lang, live }: { p: Place; lang: Lang; live: LiveState }) {
  const c = crowdOf(live, p);
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-card p-3 shadow-sm ring-1 ring-black/5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sand-100 text-xl">{ICON[p.type]}</span>
      <span className="min-w-0 flex-1"><span className="block truncate font-semibold">{tx(p.name, lang)}</span><span className="block truncate text-xs text-ink-600">{tx(p.note, lang)}</span></span>
      <span className="text-end text-xs">
        <motion.span key={c} initial={{ scale: 0.7 }} animate={{ scale: 1 }} className={`block rounded-full px-2 py-0.5 font-semibold ring-1 ${CROWD[c].cls}`}>{CROWD[c].dot} {CROWD[c][lang]}</motion.span>
        <span className="mt-1 block text-ink-600">🚶 {num(p.walk_min, lang)} {lang === 'ar' ? 'د' : 'min'}</span>
      </span>
    </div>
  );
}

function PlaceCard({ p, lang, live }: { p: Place; lang: Lang; live: LiveState }) {
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl ring-2 ring-gold-500">
      <PlaceRow p={p} lang={lang} live={live} />
    </motion.div>
  );
}
