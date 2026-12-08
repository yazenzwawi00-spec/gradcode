'use client';
/**
 * The page a family member opens from the graduate's link (?g=<graduate id>):
 * "X invites you to their graduation", with when and where, when X walks past the stage (estimate),
 * the quietest time to arrive, the family parking and a button to follow X's full journey.
 * The link carries only the graduate's record id, never a name. All times are samples until the organizers confirm.
 */
import ShareMyLocation from './ShareMyLocation';
import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { CalendarClock, CalendarPlus, Car, Clock, DoorOpen, Route } from 'lucide-react';
import { en, nameIn } from '@/lib/en';
import { num, tx, type Lang } from '@/lib/i18n';
import { buildICS } from '@/lib/journey';
import { saveFile } from '@/lib/save-file';
import type { Grad } from '@/lib/personalize';
import type { CollegesDoc, StadiumDoc } from '@/lib/stadium';
import { GradAvatar, UniWordmark } from './GradId';
import { LOTS } from '../services/Services';
import LangButton from '../ui/LangButton';

const MARCH_START = 20 * 60 + 10; // 8:10 PM, after the opening (sample)
const MARCH_MIN = 40; // the whole march takes about 40 minutes (sample)

/** Each college/group block in march order, with its share of the march time. */
export function marchWindow(g: Grad, col: CollegesDoc) {
  const female = g.female;
  const post = !/بكالوريوس|bachelor/i.test(`${g.degree} ${g.degree_en ?? ''}`);
  const mine = female ? (post ? 'FG' : 'FB') : 'M';
  const blocks = col.march_groups.flatMap((mg) => col.colleges.map((c) => ({ group: mg.id, code: c.code, color: c.color, count: mg.groups.reduce((a, k) => a + (c.counts[k as keyof typeof c.counts] ?? 0), 0) })))
    .filter((b) => b.count > 0);
  const total = blocks.reduce((a, b) => a + b.count, 0);
  let t = 0;
  const out = blocks.map((b) => { const from = t; t += (b.count / total) * MARCH_MIN; return { ...b, from, to: t, me: b.group === mine && b.code === g.college_code }; });
  const me = out.find((b) => b.me);
  return { blocks: out, from: MARCH_START + (me?.from ?? 0), to: MARCH_START + (me?.to ?? MARCH_MIN) };
}

const clock = (min: number, lang: Lang) => {
  const h = Math.floor(min / 60) % 12 || 12, m = Math.round(min % 60);
  return `${num(h, lang)}:${num(String(m).padStart(2, '0'), lang)}`;
};

// Sample crowd at the families' gate per half hour from 4 PM (0 to 1), from past ceremonies' complaints: the rush is 6 to 7 PM.
const CROWD = [0.25, 0.3, 0.45, 0.65, 0.95, 1, 0.7];

export default function GuestInvite({ grad, lang, setLang, colleges, stadium, onJourney }: {
  grad: Grad; lang: Lang; setLang: (l: Lang) => void; colleges: CollegesDoc; stadium: StadiumDoc; onJourney: () => void;
}) {
  const ar = lang === 'ar';
  const L = (a: string, e: string) => (ar ? a : e);
  const reduce = useReducedMotion();
  const first = nameIn(grad.name, lang).split(' ')[0];
  const college = colleges.colleges.find((c) => c.code === grad.college_code);
  const color = college?.color ?? '#115F66';
  const w = useMemo(() => marchWindow(grad, colleges), [grad, colleges]);
  const famGate = stadium.gates.find((x) => x.id === '1');
  const soloGate = stadium.gates.find((x) => x.id === '2');
  const day = new Intl.DateTimeFormat(ar ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Riyadh' }).format(new Date(`${grad.ceremony_date}T12:00:00+03:00`));
  const famLots = LOTS.filter((l) => l.whoEn === 'Families');
  const [saved, setSaved] = useState(false);
  useEffect(() => { document.title = L(`${first} يدعوك لحفل تخرجه`, `${first} invites you to their graduation`); });

  const addCal = () => {
    const start = new Date(`${grad.ceremony_date}T20:00:00+03:00`);
    const ics = buildICS({ uid: `ceremony-${grad.graduate_id}`, title: L(`حفل تخرج ${first} · الدفعة ٥٧`, `${first}'s graduation · Class of 57`), location: L('استاد جامعة الملك فهد للبترول والمعادن', 'KFUPM stadium'), start, end: new Date(start.getTime() + 150 * 60_000), alarms: ['-P1D', '-PT4H'] });
    void saveFile('ceremony.ics', new Blob([ics], { type: 'text/calendar' })); setSaved(true);
  };

  const card = 'rounded-2xl bg-card p-4 shadow-sm ring-1 ring-black/5';
  return (
    <div className="min-h-dvh bg-sand-50 pb-10">
      <div className="mx-auto max-w-lg px-4 pt-4">
        <div className="flex items-center justify-between gap-2"><UniWordmark className="h-7 min-w-0 max-w-[calc(100%-64px)] object-contain" tone="teal" /><span className="shrink-0"><LangButton lang={lang} setLang={setLang} /></span></div>

        {/* The invitation */}
        <motion.section initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="mt-4 overflow-hidden rounded-3xl bg-card shadow-md ring-1 ring-black/5">
          <div className="h-1.5" style={{ background: color }} />
          <div className="flex items-center gap-3 p-4 max-[300px]:flex-col-reverse">
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-extrabold leading-snug"><span className="gc-shine">{first}</span> {grad.female ? L('تدعوك لحضور حفل تخرجها', 'invites you to her graduation') : L('يدعوك لحضور حفل تخرجه', 'invites you to his graduation')}</h1>
              <p className="mt-1 text-sm text-ink-600">{en(grad.college, lang)} · {L('الدفعة ٥٧', 'Class of 57')}</p>
            </div>
            <span className="size-20 shrink-0 overflow-hidden rounded-2xl bg-brand-800"><GradAvatar badge={false} stole={color} /></span>
          </div>
          <dl className="grid grid-cols-3 gap-2 px-4 pb-4 text-center max-[340px]:grid-cols-1">
            {([
              [CalendarClock, day, L('يبدأ الحفل ٨:٠٠ م', 'Starts 8:00 PM')],
              [Clock, L('قبل ٧:٠٠ م', 'Before 7:00 PM'), L('كن داخل الاستاد', 'Be in your seat')],
              [DoorOpen, famGate ? tx(famGate.name, lang).replace(/\s*\(.*\)/, '') : '', famGate ? tx(famGate.for ?? famGate.name, lang) : ''],
            ] as [typeof Clock, string, string][]).map(([Icon, big, small]) => (
              <div key={small} className="rounded-xl bg-sand-50 p-2.5 ring-1 ring-black/5">
                <Icon className="mx-auto size-5 text-brand-700" aria-hidden />
                <dt className="sr-only">{small}</dt>
                <dd className="mt-1 text-sm font-extrabold leading-tight">{big}</dd>
                <dd className="mt-0.5 text-xs leading-tight text-ink-600">{small}</dd>
              </div>
            ))}
          </dl>
          <div className="px-4 pb-4">
            <button onClick={addCal} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl bg-brand-700 text-base font-bold text-white"><CalendarPlus className="size-5" aria-hidden />{saved ? L('تمت الإضافة ✓', 'Added ✓') : L('أضف الحفل لتقويمي', 'Add to my calendar')}</button>
            {soloGate && <p className="mt-2 text-center text-xs text-ink-600">{L('جاي لحالك؟ ادخل من ', 'Coming alone? Use ')}{tx(soloGate.name, lang)}</p>}
          </div>
        </motion.section>

        {/* When the graduate walks past the stage */}
        <section className={`${card} mt-3`} aria-labelledby="walk-h">
          <h2 id="walk-h" className="text-lg font-extrabold">{grad.female ? L(`متى تمر ${first} أمام المنصة؟`, `When does ${first} pass the stage?`) : L(`متى يمر ${first} أمام المنصة؟`, `When does ${first} pass the stage?`)}</h2>
          <p className="mt-1 text-2xl font-extrabold text-brand-700">{L(`بين ${clock(w.from, lang)} و${clock(w.to, lang)} م`, `${clock(w.from, lang)}–${clock(w.to, lang)} PM`)}</p>
          <div className="mt-3 flex h-7 gap-0.5 overflow-hidden rounded-lg" role="img" aria-label={L('ترتيب الكليات في المسيرة، وكلية خريجك مظللة', 'College order in the march, your graduate’s block highlighted')}>
            {w.blocks.map((b) => (
              <span key={`${b.group}${b.code}`} className={`h-full ${b.me ? 'ring-2 ring-inset ring-brand-900' : 'opacity-45'}`} style={{ background: b.color, flexGrow: b.to - b.from }} />
            ))}
          </div>
          <div className="mt-1 flex flex-wrap justify-between gap-x-2 text-xs text-ink-600"><span>{L(`${clock(MARCH_START, lang)} م بداية المسيرة`, `${clock(MARCH_START, lang)} PM march starts`)}</span><span>{L(`${clock(MARCH_START + MARCH_MIN, lang)} م نهايتها`, `${clock(MARCH_START + MARCH_MIN, lang)} PM ends`)}</span></div>
          <details className="mt-2 text-xs text-ink-600"><summary className="inline-flex min-h-6 cursor-pointer items-center gap-1 rounded-full px-2 ring-1 ring-black/10">{L('تقديري ⓘ', 'Estimate ⓘ')}</summary><p className="mt-1.5 leading-relaxed">{L(`محسوب من ترتيب المسيرة (الخريجون، ثم الخريجات بكالوريوس، ثم دراسات عليا) وعدد خريجي كل كلية، على أن المسيرة كلها تستغرق نحو ${num(MARCH_MIN, lang)} دقيقة من ${clock(MARCH_START, lang)} م. يتأكد يوم الحفل.`, `Computed from the march order (men, then women bachelor’s, then postgraduate) and each college’s size, assuming the whole march takes about ${MARCH_MIN} minutes from ${clock(MARCH_START, lang)} PM. Confirmed on the day.`)}</p></details>
        </section>

        {/* When to arrive */}
        <section className={`${card} mt-3`} aria-labelledby="arrive-h">
          <h2 id="arrive-h" className="text-lg font-extrabold">{L('متى تصلون؟', 'When to arrive?')}</h2>
          <p className="mt-1 text-base">{L('أهدأ وقت: ', 'Quietest: ')}<b className="text-emerald-800">{L('٤:٠٠ إلى ٥:٠٠ م', '4:00 to 5:00 PM')}</b>{L(' · الذروة: ', ' · Busiest: ')}<b className="text-[#a3261b]">{L('٦:٠٠ إلى ٧:٠٠ م', '6:00 to 7:00 PM')}</b></p>
          <div className="mt-3 flex h-20 items-end gap-1.5" role="img" aria-label={L('الازدحام عند البوابة من ٤ إلى ٧:٣٠ م', 'Crowd at the gate from 4 to 7:30 PM')}>
            {CROWD.map((v, k) => (
              <div key={k} className="flex flex-1 flex-col items-center gap-1">
                <motion.span initial={reduce ? false : { height: 0 }} animate={{ height: `${v * 56}px` }} transition={{ delay: 0.1 * k }} className={`w-full rounded-t-md ${v < 0.5 ? 'bg-emerald-600' : v < 0.8 ? 'bg-gold-500' : 'bg-[#c43c3c]'}`} />
                <span className="text-xs text-ink-600 max-[300px]:sr-only">{clock(16 * 60 + k * 30, lang)}</span>
              </div>
            ))}
          </div>
          <details className="mt-2 text-xs text-ink-600"><summary className="inline-flex min-h-6 cursor-pointer items-center gap-1 rounded-full px-2 ring-1 ring-black/10">{L('تقديري ⓘ', 'Estimate ⓘ')}</summary><p className="mt-1.5 leading-relaxed">{L('استنادًا إلى الحفلات السابقة: تصل أغلب العائلات بين ٦ و٧ م فتزدحم البوابة. تُفتح البوابات ٤:٠٠ م، ويجب أن تكونوا في أماكنكم قبل ٧:٠٠ م.', 'From past ceremonies’ complaints: most families arrive 6–7 PM, so the gate gets crowded. Gates open at 4:00 PM; be seated by 7:00 PM.')}</p></details>
        </section>

        {/* Parking */}
        <section className={`${card} mt-3`} aria-labelledby="park-h">
          <h2 id="park-h" className="flex items-center gap-2 text-lg font-extrabold"><Car className="size-5 text-brand-700" aria-hidden />{L('أين توقفون سياراتكم؟', 'Where to park?')}</h2>
          <p className="mt-1 text-base">{L('مواقف العوائل: ', 'Family lots: ')}<b>{famLots.filter((l) => /\d/.test(l.id)).map((l) => num(l.id, lang)).join('، ')}</b></p>
          <p className="mt-1 text-sm text-ink-600">{L('الحافلة ', 'The ')}<b className="inline-flex items-center gap-1"><span aria-hidden className="inline-block size-2.5 rounded-full" style={{ background: famLots[0]?.color }} />{L(famLots[0]?.line ?? '', famLots[0]?.lineEn ?? '')}</b>{L(' تنقلكم من الموقف إلى بوابة الاستاد وتعيدكم بعد الحفل.', ' takes you from the lot to the stadium gate and back after the ceremony.')}</p>
          <a href="official/parking-buses.jpg" target="_blank" rel="noopener noreferrer" className="mt-3 block overflow-hidden rounded-xl ring-1 ring-black/10"><img src="official/parking-buses.jpg" alt={L('خريطة المواقف والحافلات المعتمدة', 'Approved parking and bus map')} className="w-full" loading="lazy" /></a>
        </section>

        <ShareMyLocation g={grad.graduate_id} first={first} lang={lang} />

        <button onClick={onJourney} className="mt-4 flex min-h-13 w-full items-center justify-center gap-2 rounded-2xl bg-gold-500 text-base font-extrabold text-brand-900 shadow-sm"><Route className="size-5" aria-hidden />{L(`تابع رحلة ${first} كاملة`, `Follow ${first}'s full journey`)}</button>
        <p className="mt-3 text-center text-xs text-ink-400">{L('معاينة تجريبية: الأسماء والأوقات وهمية.', 'Demo preview: names and times are fictional.')}</p>
      </div>
    </div>
  );
}
