'use client';
/** Light 2D fallback (SVG) of the same stadium data, for weak phones or no WebGL. Animations use SMIL-free CSS offsets. */
import { useEffect, useState } from 'react';
import { along, type Pt } from '@/lib/stadium';
import { tx } from '@/lib/i18n';
import type { StadiumProps } from './Stadium3D';

export default function Stadium2D(p: StadiumProps) {
  const S = p.stadium;
  const [t, setT] = useState(1);
  const path: Pt[] = p.mode === 'route' && p.route ? p.route : p.mode === 'march' ? S.march.path : [];
  useEffect(() => {
    if (!path.length) return;
    let raf = 0; const start = performance.now(); const dur = p.mode === 'march' ? 9000 : 6500;
    const tick = () => { const f = Math.min(1, (performance.now() - start) / dur); setT(f); if (f < 1) raf = requestAnimationFrame(tick); };
    setT(0); raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [p.mode, p.playKey, path.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const vb = `${-(S.stands.rx + S.stands.depth + 4)} ${-(S.stands.rz + S.stands.depth + 4)} ${2 * (S.stands.rx + S.stands.depth + 4) + 30} ${2 * (S.stands.rz + S.stands.depth + 4)}`;
  const d = (pts: Pt[]) => pts.map((q, i) => `${i ? 'L' : 'M'}${q[0]} ${q[1]}`).join(' ');
  const walker = path.length ? along(path, t) : null;
  const visiblePath = path.length ? (() => { const out: Pt[] = []; for (let i = 0; i <= 60; i++) out.push(along(path, (i / 60) * t)); return out; })() : [];
  const active = p.highlightZone || p.highlightCollege;
  return (
    <svg viewBox={vb} className="h-full w-full" role="img" aria-label={p.labels.stage}>
      <rect x="-200" y="-200" width="400" height="400" fill="#0d1f17" />
      <ellipse cx="0" cy="0" rx={S.stands.rx + S.stands.depth} ry={S.stands.rz + S.stands.depth} fill="#c4bdac" />
      <ellipse cx="0" cy="0" rx={S.stands.rx} ry={S.stands.rz} fill="#a8553f" />
      <rect x={S.field.x} y={S.field.z} width={S.field.w} height={S.field.h} fill="#2a7d44" rx="2" />
      <rect x={S.stage.x} y={S.stage.z} width={S.stage.w} height={S.stage.h} fill="#f0ba4f" rx="1" />
      <text x={S.stage.x + S.stage.w / 2} y={S.stage.z - 2} fontSize="4" textAnchor="middle" fill="#fff">{p.labels.stage}</text>
      {p.zones.map((z) => {
        const mine = p.highlightZone === z.code, myCol = p.highlightCollege === z.college;
        return <rect key={z.code} x={z.x + 0.25} y={z.z + 0.25} width={Math.max(z.w - 0.5, 0.2)} height={Math.max(z.h - 0.5, 0.2)} fill={z.color}
          opacity={active && !mine && !myCol ? 0.25 : 1} stroke={mine ? '#fff' : 'none'} strokeWidth={mine ? 0.8 : 0} rx="0.6" />;
      })}
      {S.gates.map((g) => (
        <g key={g.id}><circle cx={g.x} cy={g.z} r="2.6" fill="#115f66" stroke="#fff" strokeWidth="0.5" />
          <text x={g.x} y={g.z + 1.2} fontSize="3" textAnchor="middle" fill="#fff">{g.id}</text></g>
      ))}
      {S.buildings.map((b) => (
        <g key={b.id}><rect x={b.x - (b.w ?? 12) / 2} y={b.z - (b.h ?? 12) / 2} width={b.w ?? 12} height={b.h ?? 12} fill="#b9b1a0" rx="1" />
          <text x={b.x} y={b.z + 1.5} fontSize="4" textAnchor="middle" fill="#14211b">{b.id}</text></g>
      ))}
      {visiblePath.length > 1 && <path d={d(visiblePath)} fill="none" stroke={p.mode === 'march' ? '#f5d36b' : '#fff'} strokeWidth="1.2" strokeLinecap="round" strokeDasharray="2.5 1.5" />}
      {walker && <circle cx={walker[0]} cy={walker[1]} r="2" fill="#fff" stroke="#f0ba4f" strokeWidth="0.8" />}
      {p.seat && p.mode !== 'march' && <g><circle cx={p.seat[0]} cy={p.seat[1]} r="2.2" fill="#f5d36b" stroke="#fff" strokeWidth="0.6" />
        <text x={p.seat[0]} y={p.seat[1] - 3.5} fontSize="3.6" textAnchor="middle" fill="#fff" fontWeight="700">{p.labels.seat}</text></g>}
      <text x={S.gates[0]?.x ?? 0} y={-(S.stands.rz + S.stands.depth)} fontSize="3" fill="#8a978f">{tx(S.march.start, p.lang)}</text>
    </svg>
  );
}
