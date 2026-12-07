/**
 * KFUPM "FAST Matrix" (Brand Guidelines 8.1–8.5): the university's own graphic pattern,
 * vertical units on a grid skewed 5° (the slant of the KFUPM wordmark), in Bold / Medium / Light densities.
 * `fill` (0–1) lights units from the start edge (a short column-by-column sweep when it changes), so the pattern can carry meaning (progress, countdown) instead of decoration.
 */
const UNIT = [0.82, 0.5, 0.2]; // bold, medium, light: share of the cell width
const rnd = (i: number) => { const x = Math.sin(i * 12.9898 + 78.233) * 43758.5453; return x - Math.floor(x); };

export default function FastMatrix({ cols = 18, rows = 4, fill = 1, on = '#f0ba4f', off = 'rgb(255 255 255 / .14)', className = '', seed = 1 }: {
  cols?: number; rows?: number; fill?: number; on?: string; off?: string; className?: string; seed?: number;
}) {
  const cell = 10, h = 40, W = cols * cell, H = rows * h;
  const lit = Math.round(cols * Math.max(0, Math.min(1, fill)));
  const bars: { x: number; y: number; w: number; hh: number; c: string; d: number }[] = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const k = seed * 101 + c * 7 + r * 13;
      const u = UNIT[Math.floor(rnd(k) * 3)];
      if (rnd(k + 3) < 0.12) continue; // gaps keep the rhythm generative
      const w = cell * u, gap = rnd(k + 5) < 0.3 ? 6 : 2;
      bars.push({ x: c * cell + (cell - w) / 2, y: r * h + gap / 2, w, hh: h - gap, c: c < lit ? on : off, d: c * 25 });
    }
  }
  return (
    <svg viewBox={`-${H * 0.09} 0 ${W + H * 0.18} ${H}`} preserveAspectRatio="none" className={className} aria-hidden focusable="false">
      <g transform="skewX(-5)">{bars.map((b, i) => <rect key={i} x={b.x} y={b.y} width={b.w} height={b.hh} fill={b.c} style={{ transition: `fill .5s ease ${b.d}ms` }} />)}</g>
    </svg>
  );
}
