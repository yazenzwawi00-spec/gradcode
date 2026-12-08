'use client';
/** Lower half of the graduate home: where you sit in the stadium, drawn straight on the page (not another card). Tap to open the maps. */
import { ChevronLeft, ChevronRight } from 'lucide-react';
import collegesDoc from '@/data/colleges.json';
import { buildZones, type CollegesDoc, type StadiumDoc } from '@/lib/stadium';
import { tx, type Lang } from '@/lib/i18n';
import { seatZoneName, type Grad } from '@/lib/personalize';
import { en } from '@/lib/en';

const COL = collegesDoc as unknown as CollegesDoc;


export default function HomeMore({ grad, lang, stadium, onMap }: { grad: Grad; lang: Lang; stadium?: StadiumDoc; onMap: () => void }) {
  const L = (ar: string, e: string) => (lang === 'ar' ? ar : e);
  const zones = stadium ? buildZones(COL, stadium) : [];
  const mine = zones.find((z) => z.code === grad.seat_zone);
  const gateNo = grad.stadium_gate.match(/[0-9٠-٩]+/)?.[0];
  const gate = stadium?.gates.find((g) => g.id === gateNo || tx(g.name, 'ar') === grad.stadium_gate) ?? stadium?.gates[0];

  return (
    // Not a card: the stadium sits straight on the page, like an illustration, so home is not box after box.
    stadium ? (
      <section aria-labelledby="where-h" className="mt-2">
        <div className="flex items-baseline justify-between gap-2 px-1">
          <h3 id="where-h" className="text-base font-extrabold">{L('مكانك في الاستاد', 'Your place in the stadium')}</h3>
          <button onClick={onMap} className="inline-flex min-h-10 items-center gap-0.5 text-sm font-bold text-brand-700">{L('افتح الخريطة', 'Open map')}{lang === 'ar' ? <ChevronLeft className="size-4" aria-hidden /> : <ChevronRight className="size-4" aria-hidden />}</button>
        </div>
        <button onClick={onMap} aria-label={L('فتح خريطة الاستاد', 'Open the stadium map')} className="-mx-3 block w-[calc(100%+1.5rem)]">
          <svg viewBox="-90 -60 180 120" className="block h-auto w-full drop-shadow-sm" role="img" aria-label={L(`قسمك: ${seatZoneName(grad, lang)}`, `Your section: ${seatZoneName(grad, lang)}`)}>
            <ellipse cx="0" cy="0" rx={stadium.stands.rx} ry={stadium.stands.rz} fill="none" stroke="currentColor" strokeOpacity=".14" strokeWidth={stadium.stands.depth} className="text-brand-700" />
            <ellipse cx="0" cy="0" rx={stadium.stands.rx + stadium.stands.depth / 2} ry={stadium.stands.rz + stadium.stands.depth / 2} fill="none" stroke="currentColor" strokeOpacity=".25" strokeWidth=".6" className="text-brand-700" />
            <rect x={stadium.field.x} y={stadium.field.z} width={stadium.field.w} height={stadium.field.h} rx="5" className="fill-brand-600/20" />
            {zones.map((z) => (
              <rect key={z.code} x={z.x + 0.4} y={z.z + 0.4} width={Math.max(0, z.w - 0.8)} height={Math.max(0, z.h - 0.8)} rx="1"
                fill={z.color} fillOpacity={z.code === grad.seat_zone ? 1 : 0.2} stroke={z.code === grad.seat_zone ? '#0b1f1c' : 'none'} strokeWidth="1" />
            ))}
            <rect x={stadium.stage.x} y={stadium.stage.z} width={stadium.stage.w} height={stadium.stage.h} rx="1.5" className="fill-gold-500" />
            <text x={stadium.stage.x + stadium.stage.w / 2} y="1.8" textAnchor="middle" fontSize="5" fontWeight="700" className="fill-brand-900" transform={`rotate(-90 ${stadium.stage.x + stadium.stage.w / 2} 0)`}>{tx(stadium.stage.label, lang)}</text>
            {gate && <g><circle cx={gate.x} cy={gate.z} r="5.5" className="fill-brand-700" stroke="#fff" strokeWidth="1.5" /><text x={gate.x} y={gate.z + 1.9} textAnchor="middle" fontSize="5.5" fontWeight="800" fill="#fff">{gate.id}</text></g>}
            {mine && <g><circle cx={mine.x + mine.w / 2} cy={mine.z + mine.h / 2} r="4.5" fill="#fff" stroke="#0b1f1c" strokeWidth="1.2" /><circle cx={mine.x + mine.w / 2} cy={mine.z + mine.h / 2} r="1.8" fill="#0b1f1c" /></g>}
          </svg>
        </button>
        <ul className="mt-1 flex flex-wrap justify-center gap-x-4 gap-y-1.5 text-sm">
          <li className="flex items-center gap-1.5"><span className="grid size-4 place-items-center rounded-full bg-white ring-2 ring-ink-900" aria-hidden><span className="size-1.5 rounded-full bg-ink-900" /></span><b>{seatZoneName(grad, lang)}</b></li>
          <li className="flex items-center gap-1.5"><span className="size-4 rounded-full bg-brand-700" aria-hidden /><b>{en(grad.stadium_gate, lang)}</b></li>
        </ul>
      </section>
    ) : null
  );
}
