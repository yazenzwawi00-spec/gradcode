'use client';
import { motion } from 'motion/react';
import { nameIn } from '@/lib/en';
import { useMemo, useState } from 'react';
import { num, tx, type Lang } from '@/lib/i18n';
import type { LiveState } from '@/lib/live';
import { marchQueue, myTurn } from '@/lib/march';
import type { BookletEntry } from './Booklet';
import { Search } from 'lucide-react';
import { buildZones, type CollegesDoc, type StadiumDoc, type Zone } from '@/lib/stadium';

/** Stand sections A–H, clockwise from the west (stage) side. */
const SECTIONS = 'ABCDEFGH'.split('');
const sectionAt = (x: number, z: number) => { const deg = (Math.atan2(z, x) * 180) / Math.PI; return SECTIONS[Math.round((((deg - 180) % 360) + 360) % 360 / 45) % 8]; };
const SIDE: Record<string, { ar: string; en: string }> = {
  A: { ar: 'الغربي قرب المنصة', en: 'west, by the stage' }, B: { ar: 'الشمالي الغربي', en: 'north-west' }, C: { ar: 'الشمالي', en: 'north' }, D: { ar: 'الشمالي الشرقي', en: 'north-east' },
  E: { ar: 'الشرقي', en: 'east' }, F: { ar: 'الجنوبي الشرقي', en: 'south-east' }, G: { ar: 'الجنوبي', en: 'south' }, H: { ar: 'الجنوبي الغربي', en: 'south-west' },
};

/** "Find my graduate": pick the college and group, see where they sit and the best stand section to watch from. */
export default function FindGraduate({ lang, colleges, stadium, live, list = [] }: { lang: Lang; colleges: CollegesDoc; stadium: StadiumDoc; live: LiveState; list?: BookletEntry[] }) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const zones = useMemo(() => buildZones(colleges, stadium), [colleges, stadium]);
  const queue = useMemo(() => marchQueue(colleges), [colleges]);
  const [col, setCol] = useState<string>('');
  const [grp, setGrp] = useState<'MB' | 'MG' | 'FB' | 'FG'>('MB');
  const [q, setQ] = useState('');
  const [who, setWho] = useState<string | null>(null);
  const norm = (v: string) => v.toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  const hits = q.trim().length >= 2 ? list.filter((g) => norm(g.name).includes(norm(q.trim())) || (g.student_id ?? '').startsWith(norm(q.trim()))).slice(0, 5) : [];
  const pick = (g: BookletEntry) => { setCol(g.college_code); const z = g.seat_zone?.split('-').pop(); if (z === 'MB' || z === 'MG' || z === 'FB' || z === 'FG') setGrp(z); setWho(g.name); setQ(''); };
  const zone: Zone | undefined = zones.find((z) => z.college === col && z.group === grp);
  // Best view of the seat: the stand section straight out from the zone (north zones → north stand, etc.).
  const cx = zone ? zone.x + zone.w / 2 : 0, cz = zone ? zone.z + zone.h / 2 : 0;
  const best = zone ? sectionAt(cx * 0.4, cz === 0 ? 1 : cz) : null;
  const turn = zone ? myTurn(queue, live, `${col}-${grp}`, col, new Date()) : null;
  const S = stadium, R = S.stands, d = R.depth;
  const arc = (i: number) => {
    const a0 = Math.PI + (i - 0.5) * (Math.PI / 4), a1 = a0 + Math.PI / 4, n = 10, pts: string[] = [];
    for (let k = 0; k <= n; k++) { const a = a0 + ((a1 - a0) * k) / n; pts.push(`${(R.rx + d) * Math.cos(a)} ${(R.rz + d) * Math.sin(a)}`); }
    for (let k = n; k >= 0; k--) { const a = a0 + ((a1 - a0) * k) / n; pts.push(`${R.rx * Math.cos(a)} ${R.rz * Math.sin(a)}`); }
    return `M${pts.join(' L')} Z`;
  };
  const labelPt = (i: number) => { const a = Math.PI + i * (Math.PI / 4); return [(R.rx + d / 2) * Math.cos(a), (R.rz + d / 2) * Math.sin(a)]; };

  return (
    <div className="space-y-4">
      <div className="relative">
        <label className="block"><span className="mb-1.5 block text-sm font-semibold">{t('ابحث باسم خريجك أو رقمه الجامعي', 'Search by name or student ID')}</span>
          <span className="relative block"><Search className="pointer-events-none absolute start-3 top-1/2 size-5 -translate-y-1/2 text-ink-400" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('مثال: محمد، أو 2021…', 'e.g. Mohammed, or 2021…')} className="h-12 w-full rounded-2xl border border-black/10 bg-card ps-10 pe-4 outline-none focus:ring-2 focus:ring-brand-600" /></span></label>
        {hits.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-2xl bg-card shadow-xl ring-1 ring-black/10">
            {hits.map((g) => <li key={`${g.name}${g.student_id}`}><button onClick={() => pick(g)} className="flex w-full items-center justify-between px-4 py-3 text-start hover:bg-sand-100"><span className="font-semibold">{nameIn(g.name, lang)}</span><span className="text-xs text-ink-600">{g.college_code} · {tx(colleges.groups[g.seat_zone?.split('-').pop() ?? ''], lang)}</span></button></li>)}
          </ul>
        )}
        {who && <p className="mt-2 text-sm text-brand-700">✓ {who}</p>}
      </div>
      <p className="text-center text-xs text-ink-400">{t('أو اختر يدوياً', 'or choose manually')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="mb-1.5 block text-sm font-semibold">{t('كلية خريجك', "Your graduate's college")}</span>
          <select value={col} onChange={(e) => { setCol(e.target.value); setWho(null); }} className="h-12 w-full rounded-2xl border border-black/10 bg-card px-3">
            <option value="">{t('اختر الكلية…', 'Choose the college…')}</option>
            {colleges.colleges.map((c) => <option key={c.code} value={c.code}>{tx(c.name, lang)}</option>)}
          </select></label>
        <div><span className="mb-1.5 block text-sm font-semibold">{t('الفئة', 'Group')}</span>
          <div className="grid grid-cols-4 gap-1 rounded-2xl bg-card p-1 ring-1 ring-black/10">
            {(['MB', 'MG', 'FB', 'FG'] as const).map((g) => (
              <button key={g} onClick={() => setGrp(g)} aria-pressed={grp === g} className={`h-10 rounded-xl text-xs font-semibold ${grp === g ? 'bg-brand-700 text-white' : ''}`}>{tx(colleges.groups[g], lang)}</button>
            ))}
          </div></div>
      </div>

      <div className="overflow-hidden rounded-3xl bg-brand-900 shadow-lg">
        <svg viewBox={`${-(R.rx + d + 4)} ${-(R.rz + d + 4)} ${2 * (R.rx + d + 4)} ${2 * (R.rz + d + 4)}`} className="h-auto w-full" role="img" aria-label={t('أقسام المدرجات', 'Stand sections')}>
          {SECTIONS.map((s, i) => {
            const isBest = s === best, isPhoto = s === 'A';
            const [lx, lz] = labelPt(i);
            return (<g key={s}>
              <path d={arc(i)} fill={isBest ? '#f0ba4f' : isPhoto && zone ? '#f2c56c66' : '#3b5a4a'} stroke="#08363a" strokeWidth="0.8" />
              <text x={lx} y={lz + 2} fontSize="6" textAnchor="middle" fontWeight="700" fill={isBest ? '#08363a' : '#fff'}>{s}</text>
            </g>);
          })}
          <ellipse cx="0" cy="0" rx={R.rx} ry={R.rz} fill="#7a4a3c" />
          <rect x={S.field.x} y={S.field.z} width={S.field.w} height={S.field.h} rx="2" fill="#2f7a4a" />
          <rect x={S.stage.x} y={S.stage.z} width={S.stage.w} height={S.stage.h} rx="1" fill="#f0ba4f" />
          {zones.map((z) => (
            <rect key={z.code} x={z.x + 0.3} y={z.z + 0.3} width={Math.max(z.w - 0.6, 0.2)} height={Math.max(z.h - 0.6, 0.2)} rx="0.6" fill={z.color}
              opacity={zone ? (z === zone ? 1 : 0.18) : 0.85} stroke={z === zone ? '#fff' : 'none'} strokeWidth="1" />
          ))}
          {zone && <motion.circle key={zone.code} cx={cx} cy={cz} r="3" fill="#fff" initial={{ r: 0 }} animate={{ r: [3, 5, 3] }} transition={{ repeat: Infinity, duration: 1.6 }} />}
        </svg>
      </div>

      {zone && best ? (
        <motion.div key={zone.code} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
          <div className="rounded-2xl bg-gold-100 p-4">
            <p className="font-bold">💺 {t(`اجلس في القسم ${best}`, `Sit in Section ${best}`)} <span className="font-normal">({t('المدرج', 'the')} {SIDE[best][lang]}{lang === 'en' ? ' stand' : ''})</span></p>
            <p className="mt-1 text-sm text-ink-600">{t(`خريجك يجلس في ${zone.z + zone.h / 2 < 0 ? 'الجزء الشمالي' : zone.z + zone.h / 2 > 15 ? 'الجزء الجنوبي' : 'وسط'} أرض الملعب، وهذا القسم هو الأقرب لمقعده.`, `Your graduate sits in the ${cz < 0 ? 'northern' : cz > 15 ? 'southern' : 'middle'} part of the field; this section is closest to their seat.`)}</p>
          </div>
          <div className="rounded-2xl bg-card p-4 ring-1 ring-black/5">
            <p className="font-bold">📸 {t('لأجمل صورة وقت مرور المسيرة قدام المنصة: القسم A', 'Best photo as the march passes the stage: Section A')}</p>
            <p className="mt-1 text-sm text-ink-600">{t('المدرج الغربي بجانب المنصة، وهو قريب من بوابة العوائل (١). المسيرة تمر من أمامه.', 'The west stand beside the stage, close to the family gate (1). The march passes right in front of it.')}</p>
          </div>
          {turn && (
            <div className="rounded-2xl bg-brand-700 p-4 text-white" aria-live="polite">
              <p className="text-sm text-white/75">{turn.state === 'waiting' || turn.state === 'unknown' ? t('حالة المسيرة', 'March status') : t('المسيرة الآن', 'March now')}</p>
              <p className="text-lg font-bold">{turn.state === 'now' ? t('🎉 كلية خريجك على المنصة الآن! جهّز الكاميرا', '🎉 Your graduate’s college is on stage now! Cameras ready')
                : turn.state === 'soon' ? t(`دورهم بعد حوالي ${num(turn.minutes, 'ar')} دقيقة (${num(turn.ahead, 'ar')} كليات قبلهم)`, `Their turn in about ${turn.minutes} min (${turn.ahead} colleges ahead)`)
                : turn.state === 'done' ? t('مرّت كليتهم على المنصة ✅ التقِ بهم بعد الحفل في ساحة اللقاء', 'Their college has crossed the stage ✅ Meet them at the plaza after the ceremony')
                : t(`المسيرة ما بدأت بعد. ترتيبهم ${num(turn.ahead + 1, 'ar')} في المسيرة`, `The march has not started. They are number ${turn.ahead + 1} in the march`)}</p>
            </div>
          )}
        </motion.div>
      ) : <p className="text-center text-sm text-ink-600">{t('اختر الكلية لنعرض لك مكان خريجك وأفضل مكان تجلس فيه', 'Choose the college to see where your graduate sits and the best place for you')}</p>}
    </div>
  );
}
