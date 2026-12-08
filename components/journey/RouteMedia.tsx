'use client';
/** Media made in the maps thread: the graduate's timed ceremony-day route, the exit-plan video, and 3D step icons. */
import dressDoc from '@/data/dress.json';
import linksDoc from '@/data/links.json';
import { Camera, Footprints, GraduationCap, Crown, Shirt, Info, ClipboardCheck, CalendarClock, Mail, Clapperboard, SquareParking, Bus, Users, Armchair, Flag, HeartHandshake, type LucideIcon } from 'lucide-react';

import type { Lang } from '@/lib/i18n';
import type { Grad } from '@/lib/personalize';

export const isFemale = (g: Grad) => g.female || /أنثى/.test(String(g.gender));

/** public/grad-route: 8 numbered, timed steps from the lot to the bus back (?who=f for women). */
export function GradRoute({ female, lang, tall }: { female: boolean; lang: Lang; tall?: boolean }) {
  const ar = lang === 'ar';
  const src = `grad-route/index.html${female ? '?who=f' : ''}`;
  return (
    <figure className="mt-3 overflow-hidden rounded-2xl bg-card ring-1 ring-black/10">
      <iframe src={src} title={ar ? 'طريقك يوم الحفل' : 'Your route on the day'} loading="lazy" className={`block w-full border-0 ${tall ? 'h-[72dvh]' : 'h-[600px]'}`} />
      <figcaption className="flex items-center justify-between gap-2 p-2.5 text-xs text-ink-600">
        <span>{ar ? 'اضغط «التالي» أسفل الخريطة لعرض المسار خطوة بخطوة مع الأوقات.' : 'Tap “Next” under the map to walk it step by step, with times.'}</span>
        <a href={src} target="_blank" rel="noopener noreferrer" className="shrink-0 font-bold text-brand-700 underline">{ar ? 'افتحها كاملة' : 'Open full'}</a>
      </figcaption>
    </figure>
  );
}

/** public/exit-plan: how people leave in waves after the ceremony. */
export function ExitVideo({ lang }: { lang: Lang }) {
  const ar = lang === 'ar';
  return (
    <figure className="mt-3 overflow-hidden rounded-2xl bg-black ring-1 ring-black/10">
      <video src="exit-plan/exit-plan.mp4" poster="exit-plan/poster.jpg" controls playsInline muted preload="none" className="block aspect-video w-full" aria-label={ar ? 'فيديو خطة الخروج بعد الحفل' : 'Exit plan video'} />
      <figcaption className="bg-card p-2.5 text-xs text-ink-600">{ar ? 'خطة الخروج: تغادر كل دفعة من بوابتها إلى حافلتها، والتوقيت توضيحي.' : 'Exit plan: each wave leaves through its gate to its bus. Timings are illustrative.'}</figcaption>
    </figure>
  );
}

/** Step icons follow the KFUPM brand guide: line icons on an octagon tile, one colour (YAZEN 8 Dec: the 3D renders looked AI-made). */
const STEP_ICON: Record<string, LucideIcon> = {
  status: ClipboardCheck, 'gown-appointment': CalendarClock, 'gown-pickup': GraduationCap, photo: Camera, invitations: Mail, rehearsal: Clapperboard,
  parking: SquareParking, buses: Bus, 'route-to-gate': Users, seating: Armchair, march: Flag, after: HeartHandshake,
};
export function StepIcon({ id, emoji, tone = 'brand' }: { id: string; emoji?: string; tone?: 'brand' | 'gold' | 'muted' }) {
  const I = STEP_ICON[id];
  if (!I) return <span aria-hidden className="text-base">{emoji}</span>;
  const c = tone === 'gold' ? 'bg-gold-500 text-brand-900' : tone === 'muted' ? 'bg-sand-100 text-ink-600' : 'bg-brand-50 text-brand-700';
  return <span aria-hidden className={`octa grid size-10 place-items-center ${c}`}><I className="size-5" strokeWidth={1.8} /></span>;
}

/** What to wear on the day, with pictures, for the graduate's gender (data/dress.json). */
const DRESS_ICON: Record<string, LucideIcon> = { shirt: Shirt, crown: Crown, gown: Shirt, cap: GraduationCap, shoe: Footprints };
export function DressCode({ female, lang }: { female: boolean; lang: Lang }) {
  const ar = lang === 'ar';
  const d = dressDoc as { male: { icon: string; text: { ar: string; en: string } }[]; female: { icon: string; text: { ar: string; en: string } }[]; tassel: { ar: string; en: string }; avoid: { ar: string; en: string } };
  const items = female ? d.female : d.male;
  return (
    <div className="mt-3 rounded-2xl bg-card p-3.5 ring-1 ring-black/10">
      <p className="text-sm font-extrabold">{ar ? (female ? 'زي الخريجة يوم الحفل' : 'زي الخريج يوم الحفل') : 'What to wear on the day'}</p>
      <ul className="mt-2 grid grid-cols-2 gap-2">
        {items.map((x) => { const I = DRESS_ICON[x.icon] ?? Shirt; return (
          <li key={x.text.en} className="flex flex-col items-center gap-1.5 rounded-xl bg-brand-50 p-2.5 text-center">
            <I className={`size-8 text-brand-700 ${x.icon === 'gown' ? 'fill-brand-700/20' : ''}`} aria-hidden strokeWidth={1.6} />
            <span className="text-xs font-semibold leading-snug">{ar ? x.text.ar : x.text.en}</span>
          </li>
        ); })}
      </ul>
      <p className="mt-2.5 flex gap-1.5 text-xs text-ink-600"><GraduationCap className="size-4 shrink-0 text-brand-700" aria-hidden />{ar ? d.tassel.ar : d.tassel.en}</p>
      <p className="mt-1 flex gap-1.5 text-xs text-ink-600"><Info className="size-4 shrink-0 text-brand-700" aria-hidden />{ar ? d.avoid.ar : d.avoid.en}</p>
      <p className="mt-1.5 text-xs text-ink-400">{ar ? 'تعليمات تجريبية إلى أن تعتمدها اللجنة.' : 'Sample guidance until the committee confirms.'}</p>
    </div>
  );
}

/** After the ceremony: find your photo on stage in the official album, by college and march order. */
export function OfficialPhoto({ grad, lang }: { grad: Grad; lang: Lang }) {
  const ar = lang === 'ar';
  const url = (linksDoc as { gallery_url: string }).gallery_url;
  const tag = `${grad.college_code}-${String((grad as { college_order_in_march?: number }).college_order_in_march ?? '')}`;
  return (
    <div className="mt-3 rounded-2xl bg-card p-3.5 ring-1 ring-black/10">
      <p className="flex items-center gap-2 text-sm font-extrabold"><Camera className="size-5 text-brand-700" aria-hidden />{ar ? 'صورتك الرسمية على المنصة' : 'Your official photo on stage'}</p>
      <p className="mt-1 text-xs text-ink-600">{ar ? 'المصور الرسمي يرفع الصور خلال أيام من الحفل، مرتبة بالكلية. دوّر بمجلد كليتك:' : 'The official photographer uploads photos within days, sorted by college. Look in your college folder:'}</p>
      <p className="mt-2 rounded-lg bg-brand-50 px-3 py-2 text-center font-mono text-sm font-bold" dir="ltr">{tag}</p>
      {url
        ? <a href={url} target="_blank" rel="noopener noreferrer" className="mt-2 flex min-h-11 items-center justify-center rounded-xl bg-brand-700 text-sm font-extrabold text-white">{ar ? 'افتح ألبوم الحفل' : 'Open the ceremony album'}</a>
        : <p className="mt-2 text-center text-xs font-semibold text-ink-600">{ar ? 'يُتاح الألبوم بعد الحفل، وسنرسل إليك رسالة فور جاهزيته.' : 'The album opens after the ceremony; we will message you.'}</p>}
    </div>
  );
}
