// Stadium geometry, computed from data/colleges.json + data/stadium.json. Pure: shared by the 3D view, the 2D fallback and tests.
import type { Text } from './i18n';

export type Pt = [number, number]; // [x east, z south]
export interface Rect { x: number; z: number; w: number; h: number }
export interface College { code: string; name: Text; color: string; counts: Record<'MB' | 'MG' | 'FB' | 'FG', number> }
export interface CollegesDoc { field_order_north_to_south: string[]; colleges: College[]; groups: Record<string, Text>; march_groups: { id: string; groups: string[]; name: Text }[] }
export interface Place { id: string; x: number; z: number; name: Text; for?: Text; gender?: string; w?: number; h?: number; kind?: string }
export interface StadiumDoc {
  field: Rect; seating: Rect & { female_share: number }; stage: Rect & { label: Text }; official_seats: Rect & { label: Text };
  screens: { x: number; z: number; label: Text }[]; stands: { rx: number; rz: number; depth: number; height: number };
  gates: Place[]; exits: Place[]; buildings: Place[];
  march: { path: Pt[]; stage_point: Pt; march_gate: Pt; start: Text };
}
export interface Zone extends Rect { code: string; college: string; group: string; color: string; count: number }

/** Lay out every college/group zone on the field following the organizers' seating plan. */
export function buildZones(col: CollegesDoc, st: StadiumDoc): Zone[] {
  const s = st.seating;
  const byCode = new Map(col.colleges.map((c) => [c.code, c]));
  const order = col.field_order_north_to_south.filter((c) => byCode.has(c));
  const zones: Zone[] = [];
  const sum = (codes: string[], g: keyof College['counts']) => codes.reduce((t, c) => t + byCode.get(c)!.counts[g], 0);

  // Women: northern strip, bachelor's first (north) then postgraduate; colleges side by side west → east.
  const fH = s.h * s.female_share;
  const fb = sum(order, 'FB'), fg = sum(order, 'FG');
  const strips: ['FB' | 'FG', number, number][] = [['FB', s.z, (fH * fb) / (fb + fg)], ['FG', s.z + (fH * fb) / (fb + fg), (fH * fg) / (fb + fg)]];
  for (const [g, z, h] of strips) {
    const total = sum(order, g);
    let x = s.x;
    for (const c of order) {
      const n = byCode.get(c)!.counts[g];
      const w = (s.w * n) / total;
      if (n) zones.push({ code: `${c}-${g}`, college: c, group: g, color: byCode.get(c)!.color, count: n, x, z, w, h });
      x += w;
    }
  }
  // Men: the rest of the field, one band per college north → south; postgraduates on the stage (west) side.
  const mTotal = order.reduce((t, c) => t + byCode.get(c)!.counts.MB + byCode.get(c)!.counts.MG, 0);
  let z = s.z + fH + 0.6;
  const mH = s.h - fH - 0.6;
  for (const c of order) {
    const k = byCode.get(c)!.counts;
    const h = (mH * (k.MB + k.MG)) / mTotal;
    const wG = (s.w * k.MG) / (k.MB + k.MG);
    zones.push({ code: `${c}-MG`, college: c, group: 'MG', color: byCode.get(c)!.color, count: k.MG, x: s.x, z, w: wG, h });
    zones.push({ code: `${c}-MB`, college: c, group: 'MB', color: byCode.get(c)!.color, count: k.MB, x: s.x + wG, z, w: s.w - wG, h });
    z += h;
  }
  return zones;
}

/** Approximate seat position inside a zone: row 1 nearest the stage (west), seats run north → south. */
export function seatPoint(zone: Rect & { count: number }, row: number, seat: number): Pt {
  const area = zone.w * zone.h;
  const pitch = Math.sqrt(area / Math.max(zone.count, 1));
  const rows = Math.max(1, Math.floor(zone.w / pitch));
  const perRow = Math.max(1, Math.floor(zone.h / pitch));
  const r = ((Math.max(1, row) - 1) % rows) + 0.5, sN = ((Math.max(1, seat) - 1) % perRow) + 0.5;
  return [zone.x + (r * zone.w) / rows, zone.z + (sN * zone.h) / perRow];
}

/** Walking route on ceremony day: gathering building → East gate → march start corner → along the east aisle → seat. */
export function routeToSeat(st: StadiumDoc, seat: Pt, female: boolean): Pt[] {
  const building = st.buildings.find((b) => b.id === (female ? '60' : '54')) ?? st.buildings[0];
  const gate = st.gates.find((g) => g.id === '3') ?? st.gates[0];
  const corner = st.march.path[0];
  const aisleX = st.seating.x + st.seating.w + 1.5;
  return [[building.x - (building.w ?? 0) / 2, building.z], [gate.x, gate.z], corner, [aisleX, corner[1]], [aisleX, seat[1]], seat];
}

export function pathLength(p: Pt[]) {
  let L = 0;
  for (let i = 1; i < p.length; i++) L += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  return L;
}
/** Point at fraction t (0..1) along a polyline. */
export function along(p: Pt[], t: number): Pt {
  const L = pathLength(p) * Math.min(Math.max(t, 0), 1);
  let acc = 0;
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (acc + d >= L) { const k = d ? (L - acc) / d : 0; return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k]; }
    acc += d;
  }
  return p[p.length - 1];
}
/** Fraction along the march path where the walker passes the stage. */
export function stageFraction(st: StadiumDoc) {
  const p = st.march.path, sp = st.march.stage_point;
  let best = 0, bestD = Infinity;
  for (let i = 0; i <= 200; i++) { const q = along(p, i / 200); const d = Math.hypot(q[0] - sp[0], q[1] - sp[1]); if (d < bestD) { bestD = d; best = i / 200; } }
  return best;
}
