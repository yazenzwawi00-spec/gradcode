'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { tx, type Lang, type Text } from '@/lib/i18n';

export interface CampusPlace { id: string; kind: 'venue' | 'lot' | 'bus' | 'service' | 'ugate'; x: number; y: number; name: Text; note: Text }
export interface CampusDoc { kinds: Record<string, Text>; places: CampusPlace[] }

const COLOR = { venue: '#d4af37', lot: '#1d4b8a', bus: '#0ea5e9', service: '#16a34a', ugate: '#64748b' } as const;
const ICON = { venue: '★', lot: 'P', bus: '🚌', service: '+', ugate: '⇥' } as const;
// "Where do I park?" shortcuts: which lots each kind of person uses (track guide).
const WHO: { id: string; ar: string; en: string; lots: string[] }[] = [
  { id: 'family', ar: 'أهالي وضيوف', en: 'Families & guests', lots: ['p22', 'p8', 'p9', 'p10', 'p42', 'p59', 'p64', 'p72', 'p73', 'p81'] },
  { id: 'vip', ar: 'ضيوف الشرف', en: 'Guests of honor', lots: ['vvip', 'vip'] },
  { id: 'student', ar: 'طلاب وطالبات', en: 'Students', lots: ['p71', 'p1'] },
  { id: 'staff', ar: 'أساتذة وموظفون', en: 'Faculty & staff', lots: ['p21'] },
];

/** General campus map: gates, parking by category, buses and services. Schematic, not to scale. */
export default function CampusMap({ lang, doc }: { lang: Lang; doc: CampusDoc }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [kind, setKind] = useState<string>('all');
  const [who, setWho] = useState<string | null>(null);
  const [sel, setSel] = useState<CampusPlace | null>(null);
  const lots = who ? WHO.find((w) => w.id === who)!.lots : null;
  const visible = doc.places.filter((p) => p.kind === 'venue' || kind === 'all' || p.kind === kind);
  const dim = (p: CampusPlace) => (lots && p.kind === 'lot' && !lots.includes(p.id) ? 0.25 : 1);
  return (
    <div className="space-y-3">
      <div>
        <p className="mb-2 text-sm font-semibold">{t('وين أوقف؟ اختر من أنت:', 'Where do I park? I am:')}</p>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {WHO.map((w) => (
            <button key={w.id} onClick={() => { setWho(who === w.id ? null : w.id); setKind('all'); setSel(null); }} aria-pressed={who === w.id}
              className={`h-11 rounded-2xl text-sm font-semibold ring-1 transition ${who === w.id ? 'bg-brand-700 text-white ring-brand-700' : 'bg-card ring-black/10'}`}>{w[lang]}</button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl bg-[#e9eef5] shadow-lg ring-1 ring-black/5 dark:bg-[#0f1d33]">
        <svg viewBox="0 0 200 140" className="h-auto w-full" role="img" aria-label={t('خريطة الجامعة', 'Campus map')}>
          <rect x="4" y="4" width="192" height="132" rx="10" fill="none" stroke="#94a3b8" strokeWidth="2.4" strokeOpacity=".55" />
          <path d="M10 70 H60 M60 6 V40 M190 40 H160 M120 134 V112 M60 70 Q60 40 100 40 Q140 40 140 70 Q140 112 100 112 Q60 112 60 70" fill="none" stroke="#94a3b8" strokeWidth="2.4" strokeOpacity=".55" />
          <ellipse cx="100" cy="70" rx="22" ry="15" fill="#2f7a4a" stroke="#d4af37" strokeWidth="1.2" />
          {visible.map((p) => {
            const on = sel?.id === p.id, c = COLOR[p.kind];
            const big = p.kind === 'venue' && p.id === 'st';
            if (big) return <text key={p.id} x={p.x} y={p.y + 1.5} fontSize="4.2" textAnchor="middle" fill="#fff" fontWeight="700" onClick={() => setSel(p)} className="cursor-pointer">{tx(p.name, lang)}</text>;
            const label = p.kind === 'lot' ? tx(p.name, 'en').replace(' lot', '') : ICON[p.kind];
            return (
              <g key={p.id} transform={`translate(${p.x} ${p.y})`} opacity={dim(p)} onClick={() => setSel(on ? null : p)} className="cursor-pointer" role="button" tabIndex={0}
                aria-label={tx(p.name, lang)} onKeyDown={(e) => { if (e.key === 'Enter') setSel(p); }}>
                {lots?.includes(p.id) && <circle r="7.5" fill={c} opacity=".25"><animate attributeName="r" values="5.5;8.5;5.5" dur="1.6s" repeatCount="indefinite" /></circle>}
                {p.kind === 'lot'
                  ? <rect x={-(label.length * 1.7 + 2.5)} y="-3.6" width={label.length * 3.4 + 5} height="7.2" rx="2" fill={c} stroke={on ? '#d4af37' : '#fff'} strokeWidth={on ? 1.2 : 0.6} />
                  : <circle r="4" fill={c} stroke={on ? '#d4af37' : '#fff'} strokeWidth={on ? 1.2 : 0.6} />}
                <text y="1.6" fontSize={p.kind === 'lot' ? 4 : 4.2} textAnchor="middle" fill="#fff" fontWeight="700">{label}</text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="tablist">
        {[['all', t('الكل', 'All')], ...Object.entries(doc.kinds).filter(([k]) => k !== 'venue').map(([k, v]) => [k, tx(v, lang)])].map(([k, label]) => (
          <button key={k} role="tab" aria-selected={kind === k} onClick={() => { setKind(k); setSel(null); }}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ring-1 ${kind === k ? 'bg-brand-700 text-white ring-brand-700' : 'bg-card ring-black/10'}`}>{label}</button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        {(sel || who) && (
          <motion.div key={sel?.id ?? who} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="rounded-2xl bg-card p-4 shadow-sm ring-2 ring-gold-500">
            {sel ? (<>
              <p className="flex items-center gap-2 font-bold"><span className="size-3 rounded-full" style={{ background: COLOR[sel.kind] }} />{tx(sel.name, lang)}</p>
              <p className="mt-1 text-sm text-ink-600">{tx(sel.note, lang)}</p>
            </>) : (<>
              <p className="font-bold">{t('مواقفك:', 'Your lots:')} {lots!.map((id) => tx(doc.places.find((p) => p.id === id)?.name, 'en')).join(' · ')}</p>
              <p className="mt-1 text-sm text-ink-600">{who === 'family' ? t('الحافلات الترددية تنقلك من المواقف إلى نقطة النزول قرب مبنى ٦٠. أقرب المواقف للاستاد: P59 وP60 وP54.', 'Shuttles run from these lots to the drop-off near Building 60. Closest to the stadium: P59, P60, P54.')
                : who === 'vip' ? t('مواقفكم بجانب الاستاد مباشرة، ويستقبلكم فريق المراسم.', 'Your lots are right by the stadium; the protocol team will meet you.')
                : who === 'student' ? t('الطلاب P71، والطالبات P1، مع حافلات من محطة ٣٠٣.', 'Male students P71, female students P1, with buses from Station 303.')
                : t('مواقف الأساتذة والموظفين P2-1.', 'Faculty and staff use P2-1.')}</p>
            </>)}
          </motion.div>
        )}
      </AnimatePresence>
      <p className="text-center text-xs text-ink-400">{t('مخطط توضيحي، ليس بمقياس رسم. أسماء المواقف وسعتها من دليل المسار.', 'Schematic, not to scale. Lot names and capacities from the track guide.')}</p>
    </div>
  );
}
