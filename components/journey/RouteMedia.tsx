'use client';
/** Media made in the maps thread: the graduate's timed ceremony-day route, the exit-plan video, and 3D step icons. */
import { useState } from 'react';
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
        <span>{ar ? 'اضغط «التالي» تحت الخريطة وتمشي معك خطوة خطوة بالوقت.' : 'Tap “Next” under the map to walk it step by step, with times.'}</span>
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
      <figcaption className="bg-card p-2.5 text-xs text-ink-600">{ar ? 'خطة الخروج: كل موجة تطلع من بوابتها لحافلتها، والتوقيت توضيحي.' : 'Exit plan: each wave leaves through its gate to its bus. Timings are illustrative.'}</figcaption>
    </figure>
  );
}

/** 3D icon for a step (public/step-icons/<id>-96.webp), falls back to the emoji. */
export function StepIcon({ id, emoji }: { id: string; emoji?: string }) {
  const [bad, setBad] = useState(false);
  if (bad) return <span aria-hidden className="text-base">{emoji}</span>;
  return <img src={`step-icons/${id}-96.webp`} srcSet={`step-icons/${id}-96.webp 1x, step-icons/${id}-192.webp 2x`} alt="" aria-hidden width={40} height={40} loading="lazy" onError={() => setBad(true)} className="size-10 -my-1.5 object-contain" />;
}
