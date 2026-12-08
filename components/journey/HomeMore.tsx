'use client';
/** Lower half of the graduate home: where you sit in the stadium, the class in numbers, and the latest news.
 *  Every block has a job tied to the ceremony, and each one opens the full page for more. */
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import collegesDoc from '@/data/colleges.json';
import linksDoc from '@/data/links.json';
import { buildZones, type CollegesDoc, type StadiumDoc } from '@/lib/stadium';
import { num, tx, type Lang, type Text } from '@/lib/i18n';
import { seatZoneName, type Grad } from '@/lib/personalize';
import { en } from '@/lib/en';

const COL = collegesDoc as unknown as CollegesDoc;
const NEWS = (linksDoc as { news: { at: string; title: Text }[] }).news;
const SHORT: Record<string, Text> = {
  CEP: { ar: 'الهندسة', en: 'Eng.' }, CCM: { ar: 'الحوسبة', en: 'Comp.' }, CBM: { ar: 'الأعمال', en: 'Bus.' },
  CDB: { ar: 'التصميم', en: 'Design' }, CCH: { ar: 'الكيمياء', en: 'Chem.' }, CPG: { ar: 'البترول', en: 'Petro.' },
};

function Card({ title, onMore, more, children }: { title: string; onMore: () => void; more: string; children: React.ReactNode }) {
  return (
    <section className="mb-3 rounded-2xl bg-card p-3.5 shadow-sm ring-1 ring-black/5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-base font-extrabold">{title}</h3>
        <button onClick={onMore} className="inline-flex min-h-10 items-center gap-0.5 rounded-full px-2 text-sm font-bold text-brand-700">{more}<ChevronLeft className="size-4 rtl:block ltr:hidden" aria-hidden /><ChevronRight className="size-4 rtl:hidden" aria-hidden /></button>
      </div>
      {children}
    </section>
  );
}

export default function HomeMore({ grad, lang, stadium, onMap, onStats, onNews }: { grad: Grad; lang: Lang; stadium?: StadiumDoc; onMap: () => void; onStats: () => void; onNews: () => void }) {
  const L = (ar: string, e: string) => (lang === 'ar' ? ar : e);
  const zones = stadium ? buildZones(COL, stadium) : [];
  const mine = zones.find((z) => z.code === grad.seat_zone);
  const gateNo = grad.stadium_gate.match(/[0-9٠-٩]+/)?.[0];
  const gate = stadium?.gates.find((g) => g.id === gateNo || tx(g.name, 'ar') === grad.stadium_gate) ?? stadium?.gates[0];
  const totals = COL.colleges.map((c) => ({ code: c.code, n: Object.values(c.counts).reduce((a, b) => a + b, 0) }));
  const max = Math.max(...totals.map((t) => t.n));
  const all = totals.reduce((a, t) => a + t.n, 0);
  const news = [...NEWS].reverse().slice(0, 2);
  const fmt = (iso: string) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { day: 'numeric', month: 'long' }).format(new Date(iso));

  return (
    <>
      {/* 1. Where you sit: the real seating plan, your college section lit up. */}
      {stadium && (
        <Card title={L('مكانك في الاستاد', 'Your place in the stadium')} more={L('الخرائط', 'Maps')} onMore={onMap}>
          <button onClick={onMap} aria-label={L('فتح خريطة الاستاد', 'Open the stadium map')} className="block w-full overflow-hidden rounded-xl bg-sand-100">
            <svg viewBox="-92 -62 200 124" className="block h-auto w-full" role="img" aria-label={L(`قسمك: ${seatZoneName(grad, lang)}`, `Your section: ${seatZoneName(grad, lang)}`)}>
              <ellipse cx="0" cy="0" rx={stadium.stands.rx} ry={stadium.stands.rz} fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth={stadium.stands.depth} className="text-ink-900" />
              <rect x={stadium.field.x} y={stadium.field.z} width={stadium.field.w} height={stadium.field.h} rx="4" className="fill-brand-600/25" />
              {zones.map((z) => (
                <rect key={z.code} x={z.x + 0.4} y={z.z + 0.4} width={Math.max(0, z.w - 0.8)} height={Math.max(0, z.h - 0.8)} rx="1"
                  fill={z.color} fillOpacity={z.code === grad.seat_zone ? 1 : 0.22} stroke={z.code === grad.seat_zone ? '#0b1f1c' : 'none'} strokeWidth="1" />
              ))}
              <rect x={stadium.stage.x} y={stadium.stage.z} width={stadium.stage.w} height={stadium.stage.h} rx="1.5" className="fill-gold-500" />
              <text x={stadium.stage.x + stadium.stage.w / 2} y="2" textAnchor="middle" fontSize="5" fontWeight="700" className="fill-brand-900" transform={`rotate(-90 ${stadium.stage.x + stadium.stage.w / 2} 0)`}>{tx(stadium.stage.label, lang)}</text>
              {gate && <g><circle cx={gate.x} cy={gate.z} r="5" className="fill-brand-700" stroke="#fff" strokeWidth="1.5" /><text x={gate.x} y={gate.z + 1.8} textAnchor="middle" fontSize="5" fontWeight="800" fill="#fff">{gate.id}</text></g>}
              {mine && <g><circle cx={mine.x + mine.w / 2} cy={mine.z + mine.h / 2} r="4" fill="#fff" stroke="#0b1f1c" strokeWidth="1.2" /><circle cx={mine.x + mine.w / 2} cy={mine.z + mine.h / 2} r="1.6" fill="#0b1f1c" /></g>}
            </svg>
          </button>
          <ul className="mt-2.5 space-y-1.5 text-sm">
            <li className="flex items-center gap-2"><span className="grid size-4 place-items-center rounded-full bg-white ring-2 ring-ink-900" aria-hidden><span className="size-1.5 rounded-full bg-ink-900" /></span><span className="text-ink-600">{L('قسمك', 'Your section')}</span><b className="ms-auto truncate">{seatZoneName(grad, lang)}</b></li>
            <li className="flex items-center gap-2"><span className="size-4 rounded-full bg-brand-700" aria-hidden /><span className="text-ink-600">{L('بوابتك', 'Your gate')}</span><b className="ms-auto truncate">{en(grad.stadium_gate, lang)}</b></li>
            <li className="flex items-center gap-2"><span className="h-4 w-2 rounded-sm bg-gold-500" aria-hidden /><span className="text-ink-600">{L('المنصة', 'Stage')}</span><b className="ms-auto">{L('غرب الملعب', 'West side')}</b></li>
          </ul>
        </Card>
      )}

      {/* 2. The class in numbers: graduates per college, yours highlighted. */}
      <Card title={L('الدفعة ٥٧ بالأرقام', 'Class of 57 in numbers')} more={L('المزيد', 'More')} onMore={onStats}>
        <p className="text-sm text-ink-600">{L(`${num(all, lang)} خريجًا وخريجة من ${num(totals.length, lang)} كليات`, `${all} graduates from ${totals.length} colleges`)}</p>
        <ol className="mt-3 flex h-36 items-end gap-2" aria-label={L('عدد الخريجين في كل كلية', 'Graduates per college')}>
          {totals.map((t) => {
            const me = t.code === grad.college_code;
            return (
              <li key={t.code} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${tx(SHORT[t.code] ?? { ar: t.code, en: t.code }, lang)}: ${num(t.n, lang)}`}>
                <span className={`text-xs font-bold ${me ? 'text-brand-700' : 'text-ink-600'}`}>{num(t.n, lang)}</span>
                <span className={`w-full max-w-9 rounded-t-[4px] ${me ? 'bg-brand-700' : 'bg-brand-700/25'}`} style={{ height: `${Math.max(6, (70 * t.n) / max)}%` }} aria-hidden />
                <span className={`w-full truncate text-center text-xs ${me ? 'font-extrabold text-ink-900' : 'text-ink-600'}`}>{tx(SHORT[t.code] ?? { ar: t.code, en: t.code }, lang)}</span>
              </li>
            );
          })}
        </ol>
        <p className="mt-2 text-xs text-ink-600">{L('العمود الداكن كليتك · أعداد تقريبية', 'Dark column = your college · approximate counts')}</p>
      </Card>

      {/* 3. Latest news: headlines only. */}
      <Card title={L('آخر الأخبار', 'Latest news')} more={L('كل الأخبار', 'All news')} onMore={onNews}>
        <ul className="divide-y divide-black/5">
          {news.map((n) => (
            <li key={n.at + tx(n.title, 'en')}>
              <button onClick={onNews} className="flex min-h-12 w-full items-center gap-3 py-2 text-start">
                <span className="w-14 shrink-0 text-xs font-bold text-brand-700">{fmt(n.at)}</span>
                <span className="min-w-0 flex-1 text-sm font-semibold leading-snug">{tx(n.title, lang)}</span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <p className="flex items-center justify-center gap-1 pb-2 text-xs text-ink-600"><MapPin className="size-3.5" aria-hidden />{L('استاد الجامعة · الظهران', 'University stadium · Dhahran')}</p>
    </>
  );
}
