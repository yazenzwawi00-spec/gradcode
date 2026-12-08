'use client';
import { useEffect, useRef } from 'react';
import type { Lang } from '@/lib/i18n';
import { GM, HOTSPOTS } from '@/lib/dayRoute';

/**
 * The organizers' approved parking & bus map, wide enough to read (scroll sideways), with every lot, gate and stop
 * tappable: a tap opens that place in Google Maps. "Yours" are ringed in gold, and the view starts on the first of them.
 */
export default function OfficialMap({ lang, mine = [] }: { lang: Lang; mine?: string[] }) {
  const ar = lang === 'ar';
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current; const first = HOTSPOTS.find((h) => h.id === mine[mine.length - 1]) ?? HOTSPOTS.find((h) => h.id === mine[0]);
    if (!el || !first) return;
    const w = el.scrollWidth, hgt = el.scrollHeight;
    el.scrollTo({ left: (first.x / 100) * w - el.clientWidth / 2 - (ar ? w - el.clientWidth : 0), top: (first.y / 100) * hgt - el.clientHeight / 2 });
  }, [mine, ar]);
  return (
    <div>
      <p className="mb-2 text-sm text-ink-600">{ar ? 'اضغط على أي موقف أو بوابة أو محطة ليفتح طريقه في خرائط Google. أماكنك محاطة بالذهبي.' : 'Tap any lot, gate or stop to open it in Google Maps. Your places are ringed in gold.'}</p>
      <div ref={box} dir="ltr" className="max-h-[70dvh] overflow-auto rounded-2xl ring-1 ring-black/10">
        <div className="relative w-[760px] max-w-none">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="official/parking-buses.jpg" alt={ar ? 'خريطة المواقف والحافلات المعتمدة من المنظمين' : 'The organizers’ approved parking and bus map'} className="block w-full" />
          {HOTSPOTS.map((h) => {
            const me = mine.includes(h.id);
            return (
              <a key={h.id} href={GM(h.ll)} target="_blank" rel="noopener noreferrer" aria-label={`${ar ? h.ar : h.en}${me ? (ar ? ' (مكانك)' : ' (yours)') : ''}: ${ar ? 'افتح في خرائط Google' : 'open in Google Maps'}`}
                style={{ left: `${h.x}%`, top: `${h.y}%` }}
                className={`absolute grid size-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ${me ? 'ring-4 ring-gold-500 bg-gold-500/20 gc-nudge' : 'ring-2 ring-white/80 bg-white/10 hover:bg-white/30'}`} />
            );
          })}
        </div>
      </div>
      <p className="mt-2 text-center text-sm text-ink-600">{ar ? 'المواقع في خرائط Google تقريبية.' : 'Google Maps locations are approximate.'}</p>
    </div>
  );
}
