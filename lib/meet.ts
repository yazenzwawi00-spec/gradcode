/** Helpers for «التقِ بأهلك»: distance and direction between two positions, in words a person can follow. */
export interface Pos { lat: number; lng: number }
export interface FamilyPos extends Pos { guest: string; name: string; accuracy_m: number | null; updated_at: string; sample?: boolean }

const R = 6371000, rad = (d: number) => (d * Math.PI) / 180;
export function distanceM(a: Pos, b: Pos) {
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
export function bearing(a: Pos, b: Pos) {
  const y = Math.sin(rad(b.lng - a.lng)) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(rad(b.lng - a.lng));
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
const DIRS = [['الشمال', 'north'], ['الشمال الشرقي', 'north-east'], ['الشرق', 'east'], ['الجنوب الشرقي', 'south-east'], ['الجنوب', 'south'], ['الجنوب الغربي', 'south-west'], ['الغرب', 'west'], ['الشمال الغربي', 'north-west']] as const;
export const direction = (deg: number, ar: boolean) => DIRS[Math.round(deg / 45) % 8][ar ? 0 : 1];

/** Demo only: where a family usually waits after the ceremony (outside Stadium Gate 1, the families' gate). */
export const SAMPLE_FAMILY: FamilyPos = { guest: 'sample', name: 'أهلك (مثال)', lat: 26.30742, lng: 50.15046, accuracy_m: 15, updated_at: '', sample: true };
