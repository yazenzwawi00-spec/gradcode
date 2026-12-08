'use client';
import { useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import type { Lang } from '@/lib/i18n';
import { GM, HOTSPOTS } from '@/lib/dayRoute';

const ZOOMS = [1, 1.7, 2.6, 3.6];

/**
 * The organizers' approved parking & bus map. It opens fitted to the screen (the whole map at once, no page scrolling);
 * zoom in with the +/− buttons, a double tap or two fingers, then drag to move. Every lot, gate and stop is tappable:
 * a tap opens that place in Google Maps. "Yours" are ringed in gold.
 */
export default function OfficialMap({ lang, mine = [] }: { lang: Lang; mine?: string[] }) {
  const ar = lang === 'ar';
  const box = useRef<HTMLDivElement>(null);
  const [z, setZ] = useState(1);
  const zoomTo = (next: number, at?: { x: number; y: number }) => {
    const el = box.current; if (!el) return;
    const n = Math.min(ZOOMS[ZOOMS.length - 1], Math.max(1, next));
    // Keep the point under the fingers (or the centre) where it is.
    const r = el.getBoundingClientRect(); const px = at ? at.x - r.left : r.width / 2; const py = at ? at.y - r.top : r.height / 2;
    const fx = (el.scrollLeft + px) / el.scrollWidth; const fy = (el.scrollTop + py) / el.scrollHeight;
    setZ(n);
    requestAnimationFrame(() => { el.scrollLeft = fx * el.scrollWidth - px; el.scrollTop = fy * el.scrollHeight - py; });
  };
  const step = (d: 1 | -1) => { const i = ZOOMS.findIndex((v) => v >= z - 0.01); zoomTo(ZOOMS[Math.min(ZOOMS.length - 1, Math.max(0, (i < 0 ? 0 : i) + d))]); };

  // Two-finger pinch.
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const dist = () => { const [a, b] = [...pts.current.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const down = (e: React.PointerEvent) => { pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.current.size === 2) pinch.current = { d: dist(), z }; };
  const move = (e: React.PointerEvent) => {
    if (!pts.current.has(e.pointerId)) return; pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2 && pinch.current) { const [a, b] = [...pts.current.values()]; zoomTo(pinch.current.z * (dist() / pinch.current.d), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }); }
  };
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); if (pts.current.size < 2) pinch.current = null; };

  const btn = 'grid size-11 place-items-center rounded-full bg-card text-ink-900 shadow ring-1 ring-black/10 disabled:opacity-40';
  return (
    <div>
      <p className="mb-2 text-sm text-ink-600">{ar ? 'اضغط على أي موقف أو بوابة أو محطة ليفتح طريقه في خرائط Google. أماكنك محاطة بالذهبي. للتكبير: زر +، أو اضغط مرتين، أو بإصبعين.' : 'Tap any lot, gate or stop to open it in Google Maps. Your places are ringed in gold. Zoom with +, a double tap or two fingers.'}</p>
      <div className="relative">
        <div ref={box} dir="ltr" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onDoubleClick={(e) => zoomTo(z >= ZOOMS[ZOOMS.length - 1] ? 1 : ZOOMS[Math.min(ZOOMS.length - 1, ZOOMS.findIndex((v) => v >= z - 0.01) + 1)], { x: e.clientX, y: e.clientY })}
          style={{ touchAction: z > 1 ? 'pan-x pan-y' : 'pan-y' }}
          className={`rounded-2xl ring-1 ring-black/10 ${z > 1 ? 'aspect-[1170/1213] max-h-[72dvh] overflow-auto' : 'overflow-hidden'}`}>
          <div className="relative max-w-none" style={{ width: `${z * 100}%` }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="official/parking-buses.jpg" alt={ar ? 'خريطة المواقف والحافلات المعتمدة من المنظمين' : 'The organizers’ approved parking and bus map'} className="block w-full select-none" draggable={false} />
            {HOTSPOTS.map((h) => {
              const me = mine.includes(h.id);
              return (
                <a key={h.id} href={GM(h.ll)} target="_blank" rel="noopener noreferrer" aria-label={`${ar ? h.ar : h.en}${me ? (ar ? ' (مكانك)' : ' (yours)') : ''}: ${ar ? 'افتح في خرائط Google' : 'open in Google Maps'}`}
                  style={{ left: `${h.x}%`, top: `${h.y}%` }}
                  className={`absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ${z > 1 ? 'size-10' : 'size-7'} ${me ? 'ring-4 ring-gold-500 bg-gold-500/20 gc-nudge' : 'ring-2 ring-white/80 bg-white/10 hover:bg-white/30'}`} />
              );
            })}
          </div>
        </div>
        <div className="absolute bottom-2 end-2 flex flex-col gap-2">
          <button onClick={() => step(1)} disabled={z >= ZOOMS[ZOOMS.length - 1]} aria-label={ar ? 'تكبير' : 'Zoom in'} className={btn}><Plus className="size-5" aria-hidden /></button>
          <button onClick={() => step(-1)} disabled={z <= 1} aria-label={ar ? 'تصغير' : 'Zoom out'} className={btn}><Minus className="size-5" aria-hidden /></button>
        </div>
      </div>
      <p className="mt-2 text-center text-sm text-ink-600">{ar ? 'المواقع في خرائط Google تقريبية.' : 'Google Maps locations are approximate.'}</p>
    </div>
  );
}
