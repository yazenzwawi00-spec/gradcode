/**
 * The welcome screen's background, made of graduation things:
 * - gold embroidered bands down both sides, like the trim on the front of a bisht, with a slow shimmer,
 * - outlined graduation caps (with tassels) drifting up and turning slowly, as if tossed,
 * - a few tiny gold sparkles.
 * Pure SVG + CSS (see .gs-* in globals.css): no canvas, only transform/opacity animate, so it is cheap on weak phones.
 * With reduced motion everything stands still.
 */

/** A repeating strip of bisht-style gold embroidery (zari): rails, a chain of diamonds, and small dots. */
export function BishtTrim({ className = '', vertical = true, id = 'bt' }: { className?: string; vertical?: boolean; id?: string }) {
  const w = 22, h = 26;
  const tile = (
    <g fill="none" stroke="#d4af37" strokeWidth="1.1" strokeLinejoin="round">
      <path d={`M2 0 V${h} M${w - 2} 0 V${h}`} strokeWidth="1.4" />
      <path d={`M${w / 2} 3 L${w - 6} ${h / 2} L${w / 2} ${h - 3} L6 ${h / 2} Z`} />
      <path d={`M${w / 2} 8 L${w - 9.5} ${h / 2} L${w / 2} ${h - 8} L9.5 ${h / 2} Z`} fill="#d4af37" fillOpacity=".55" stroke="none" />
      <circle cx={w / 2} cy="0" r="1.2" fill="#e0c25e" stroke="none" />
      <path d={`M5 ${h / 2} h1.5 M${w - 6.5} ${h / 2} h1.5`} strokeLinecap="round" />
    </g>
  );
  return (
    <svg aria-hidden className={className} preserveAspectRatio="none">
      <defs>
        <pattern id={id} width={vertical ? w : h} height={vertical ? h : w} patternUnits="userSpaceOnUse">
          {vertical ? tile : <g transform={`rotate(-90) translate(-${w} 0)`}>{tile}</g>}
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

function CapOutline({ className, size }: { className?: string; size: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} className={className} aria-hidden>
      <g fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M32 12 L60 24 L32 36 L4 24 Z" />
        <path d="M16 30 V41 C16 46 24 49 32 49 C40 49 48 46 48 41 V30" />
      </g>
      <g className="gs-tassel" style={{ transformOrigin: '32px 24px' }}>
        <path d="M32 24 L50 29 V41" fill="none" stroke="#e0c25e" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M47.5 41 L50 50 L52.5 41 Z" fill="#e0c25e" />
      </g>
      <circle cx="32" cy="24" r="2" fill="#e0c25e" />
    </svg>
  );
}

// x (% across), size (px), seconds per trip, start offset, spin direction, colour opacity
const CAPS: [number, number, number, number, 1 | -1, number][] = [
  [8, 34, 26, 0, 1, 0.35], [24, 22, 31, 9, -1, 0.25], [41, 44, 34, 17, 1, 0.3], [58, 26, 28, 4, -1, 0.28],
  [74, 38, 30, 21, 1, 0.33], [88, 24, 25, 13, -1, 0.25], [33, 18, 23, 6, 1, 0.2], [66, 18, 27, 24, -1, 0.2],
];
const SPARKS: [number, number, number][] = [[14, 22, 0], [82, 16, 1.4], [50, 9, 2.6], [28, 64, 0.8], [71, 58, 2], [90, 80, 3.1], [10, 86, 1.7]];

export default function GradSky() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* soft light from above, like stadium lights */}
      <div className="absolute inset-0" style={{ background: 'radial-gradient(70% 45% at 50% -5%, #0a7a43 0%, transparent 70%), radial-gradient(50% 30% at 50% 105%, #d4af3730 0%, transparent 70%)' }} />
      {CAPS.map(([x, s, d, o, dir, a], k) => (
        <div key={k} className="gs-rise absolute bottom-0" style={{ left: `${x}%`, animationDuration: `${d}s`, animationDelay: `-${o}s` }}>
          <div className="gs-sway text-gold-400" style={{ animationDuration: `${5 + (k % 3)}s`, ['--spin' as string]: `${dir * 24}deg`, opacity: Math.min(0.6, a * 1.7) }}>
            <CapOutline className="block" size={Math.round(s * 1.3)} />
          </div>
        </div>
      ))}
      {SPARKS.map(([x, y, dl], k) => (
        <span key={k} className="gs-spark absolute size-1 rounded-full bg-gold-400" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${dl}s` }} />
      ))}
      {/* bisht trim down both edges, with a slow shimmer running along it */}
      {(['start-0', 'end-0'] as const).map((side) => (
        <div key={side} className={`absolute inset-y-0 ${side} w-[22px] opacity-60`}>
          <BishtTrim className="size-full" id={`bt-${side}`} />
          <div className="gs-shine absolute inset-0" />
        </div>
      ))}
    </div>
  );
}
