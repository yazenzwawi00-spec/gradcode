/**
 * Ceremony-day directions, personalised automatically from the graduate's record (gender + housing).
 * Coordinates come from the campus map's geo fit (public/campus-3d, about 20-40 m error): approximate.
 * The student lot is the one organizers have open now (sample: 20); it will follow LiveState.assigned_lots.
 */
import type { Grad } from './personalize';

export const PT = {
  cg2: '26.316753,50.139302', cg5: '26.304107,50.159762',
  lot20: '26.304066,50.143575', sch: '26.299242,50.153108', r303: '26.314628,50.142971',
  stop1: '26.306038,50.149984', stop2: '26.306196,50.153681',
  // Points on the organizers' official car route inside campus (campus-3d routes.in): Google must pass them, so it
  // drives through the campus roads from the gate instead of going round the outer ring road.
  in2a: '26.307562,50.140538', in2b: '26.305317,50.142737', in5a: '26.300389,50.156381', in5b: '26.300557,50.154146',
  b54: '26.307193,50.154407', b60: '26.306965,50.153436', b68: '26.309504,50.143992', sg3: '26.307346,50.152818',
} as const;

/** Google Maps directions. Waypoints are kept to 3 at most, the limit Google Maps honours on phones. */
export const GM = (to: string, o: { via?: string | string[]; from?: string; mode?: 'driving' | 'walking' } = {}) => {
  const via = ([] as string[]).concat(o.via ?? []).slice(0, 3).join('%7C');
  return `https://www.google.com/maps/dir/?api=1${o.mode ? `&travelmode=${o.mode}` : ''}${o.from ? `&origin=${o.from}` : ''}&destination=${to}${via ? `&waypoints=${via}` : ''}`;
};

/** Google Maps directions to a known place (by map id or name), or null. */
export function placeLink(place?: string): string | null {
  const k = place === 'بوابة الاستاد ٣' ? 'sg3' : place;
  return k && k in PT ? GM(PT[k as keyof typeof PT]) : null;
}

export type RouteRole = 'out' | 'res' | 'fem';
/** Who this graduate is on the day, from the record: women park at the school lot; men in university housing take the 303 bus. */
export function routeRole(g: Pick<Grad, 'female'> & { housing_building?: string }): RouteRole {
  if (g.female) return 'fem';
  if (g.housing_building) return 'res';
  try { if (typeof window !== 'undefined' && localStorage.getItem('gc-housing') === '1') return 'res'; } catch { /* blocked */ }
  return 'out';
}

/** Residents' bus stations (only 303 runs a line today). Nearest to the graduate's building when its position is known. */
const RES_STOPS = [{ id: '303', ar: 'محطة ٣٠٣', en: 'Station 303', ll: PT.r303 }];
export const nearestResStop = () => RES_STOPS[0];

type T2 = [string, string];
/** The ceremony-day steps in one or two short lines each, for this graduate only. */
export function dayStep(id: string, role: RouteRole, gather: string): { short: T2; where?: T2; link?: string } | null {
  const stop = nearestResStop();
  const b = role === 'fem' ? '٦٠' : /٦٠|60/.test(gather) ? '٦٠' : '٥٤';
  const bLL = b === '٦٠' ? PT.b60 : PT.b54;
  const from = role === 'out' ? PT.stop1 : PT.stop2;
  const S: Record<string, Record<RouteRole, { short: T2; where?: T2; link?: string } | null>> = {
    parking: {
      out: { short: ['ادخل من بوابة الجامعة ٢، وأوقف سيارتك في مواقف ٢٠.', 'Enter by Campus Gate 2 and park in lot 20.'], where: ['مواقف ٢٠ (المفتوحة لك الآن)', 'Lot 20 (open for you now)'], link: GM(PT.lot20, { via: [PT.cg2, PT.in2a, PT.in2b], mode: 'driving' }) },
      fem: { short: ['ادخلي من بوابة الجامعة ٥، وأوقفي سيارتك في مواقف المدارس.', 'Enter by Campus Gate 5 and park at the school lot.'], where: ['مواقف المدارس', 'The school lot'], link: GM(PT.sch, { via: [PT.cg5, PT.in5a, PT.in5b], mode: 'driving' }) },
      res: null,
    },
    buses: {
      out: { short: ['اركب الحافلة الخضراء (خط ٣) من محطة موقفك، وانزل عند نقطة الاستاد ١.', 'Take the green bus (line 3) from your lot and get off at stadium stop 1.'], where: ['محطة موقفك', 'Your lot’s stop'] },
      fem: { short: ['اركبي الحافلة الوردية (خط ٥) من مواقف المدارس، وانزلي عند نقطة الاستاد ٢.', 'Take the pink bus (line 5) from the school lot to stadium stop 2.'], where: ['مواقف المدارس', 'The school lot'] },
      res: { short: [`توجّه إلى أقرب محطة لسكنك: ${stop.ar}، واركب الحافلة البنية (خط ٧) إلى نقطة الاستاد ٢.`, `Go to the station nearest your housing, ${stop.en}, and take the brown bus (line 7) to stadium stop 2.`], where: [stop.ar, stop.en], link: GM(stop.ll) },
    },
    'route-to-gate': Object.fromEntries((['out', 'res', 'fem'] as RouteRole[]).map((r) => [r, {
      short: [`امشِ إلى مبنى ${b} قبل ٥:٠٠ م، والبس الرداء والقبعة هناك.`, `Walk to Building ${b === '٦٠' ? 60 : 54} by 5 PM and put on the gown and cap there.`],
      where: [`مبنى ${b}`, `Building ${b === '٦٠' ? 60 : 54}`], link: GM(bLL, { from, mode: 'walking' }),
    }])) as Record<RouteRole, { short: T2; where?: T2; link?: string }>,
  };
  return S[id]?.[role] ?? null;
}

/** Tappable places on the organizers' approved map (public/official/parking-buses.jpg), in % of the image, with their location. */
export const HOTSPOTS = [
  { id: '10', ar: 'مواقف ١٠', en: 'Lot 10', x: 51.11, y: 3.38, ll: '26.316894,50.149357' },
  { id: '14', ar: 'مواقف ١٤', en: 'Lot 14', x: 17.09, y: 54.08, ll: '26.306444,50.142062' },
  { id: '18', ar: 'مواقف ١٨', en: 'Lot 18', x: 24.1, y: 57.96, ll: '26.305590,50.143530' },
  { id: '19', ar: 'مواقف ١٩', en: 'Lot 19', x: 22.56, y: 60.59, ll: '26.305045,50.143199' },
  { id: '20', ar: 'مواقف ٢٠', en: 'Lot 20', x: 24.44, y: 65.21, ll: '26.304065,50.143584' },
  { id: '23', ar: 'مواقف ٢٣', en: 'Lot 23', x: 38.21, y: 57.05, ll: '26.305699,50.146504' },
  { id: '25', ar: 'مواقف ٢٥', en: 'Lot 25', x: 39.06, y: 61.5, ll: '26.304760,50.146673' },
  { id: '42', ar: 'مواقف ٤٢', en: 'Lot 42', x: 52.22, y: 33.06, ll: '26.310656,50.149517' },
  { id: '48', ar: 'مواقف ٤٨', en: 'Lot 48', x: 57.52, y: 5.77, ll: '26.316356,50.150702' },
  { id: '58', ar: 'مواقف ٥٨', en: 'Lot 58', x: 53.25, y: 8.74, ll: '26.315757,50.149794' },
  { id: '59', ar: 'مواقف ٥٩', en: 'Lot 59', x: 44.53, y: 47.82, ll: '26.307602,50.147860' },
  { id: '59W', ar: 'مواقف ٥٩ (الغربية)', en: 'Lot 59 (west)', x: 30.94, y: 44.35, ll: '26.308407,50.145004' },
  { id: '63', ar: 'مواقف ٦٣', en: 'Lot 63', x: 12.48, y: 32.48, ll: '26.311006,50.141144' },
  { id: '64', ar: 'مواقف ٦٤', en: 'Lot 64', x: 8.55, y: 29.51, ll: '26.311652,50.140323' },
  { id: '71', ar: 'مواقف ٧١', en: 'Lot 71', x: 7.26, y: 17.89, ll: '26.314100,50.140081' },
  { id: '72', ar: 'مواقف ٧٢', en: 'Lot 72', x: 42.74, y: 5.85, ll: '26.316423,50.147586' },
  { id: '73', ar: 'مواقف ٧٣', en: 'Lot 73', x: 45.64, y: 25.56, ll: '26.312269,50.148149' },
  { id: '74', ar: 'مواقف ٧٤ الإضافية', en: 'Extra lot 74', x: 31.79, y: 20.94, ll: '26.313318,50.145243' },
  { id: '77', ar: 'مواقف ٧٧', en: 'Lot 77', x: 44.44, y: 57.79, ll: '26.305508,50.147817' },
  { id: '81', ar: 'مواقف ٨١', en: 'Lot 81', x: 58.21, y: 19.7, ll: '26.313426,50.150811' },
  { id: 'P1', ar: 'مواقف القنصلية', en: 'Consulate lot', x: 92.05, y: 66.2, ll: '26.303468,50.157828' },
  { id: 'SCH', ar: 'مواقف المدارس', en: 'School lot', x: 69.91, y: 86.97, ll: '26.299233,50.153111' },
  { id: 'VIP', ar: 'مواقف كبار الزوار', en: 'VIP lot', x: 63.16, y: 56.88, ll: '26.305590,50.151763' },
  { id: 'VVIP', ar: 'مواقف كبار الشخصيات', en: 'VVIP lot', x: 73.16, y: 46.33, ll: '26.307749,50.153897' },
  { id: 'FAC', ar: 'مواقف الأساتذة', en: 'Faculty lot', x: 59.83, y: 83.35, ll: '26.300053,50.150995' },
  { id: 'cg1', ar: 'بوابة الجامعة ١', en: 'Campus Gate 1', x: 47.86, y: 39.98, ll: '26.309227,50.148582' },
  { id: 'cg2', ar: 'بوابة الجامعة ٢', en: 'Campus Gate 2', x: 3.42, y: 5.36, ll: '26.316753,50.139302' },
  { id: 'cg3', ar: 'بوابة الجامعة ٣', en: 'Campus Gate 3', x: 71.37, y: 42.46, ll: '26.308573,50.153528' },
  { id: 'stop1', ar: 'نقطة الاستاد ١', en: 'Stadium stop 1', x: 54.7, y: 54.99, ll: '26.306037,50.149985' },
  { id: 'stop2', ar: 'نقطة الاستاد ٢', en: 'Stadium stop 2', x: 72.22, y: 53.75, ll: '26.306196,50.153680' },
  { id: 's303', ar: 'محطة ٣٠٣', en: 'Station 303', x: 19.66, y: 14.01, ll: '26.314842,50.142703' },
  { id: 'stadium', ar: 'الاستاد', en: 'The stadium', x: 63.25, y: 47.24, ll: '26.307615,50.151805' },
  { id: 's900', ar: 'محطة ٩٠٠', en: 'Station 900', x: 46.15, y: 75.85, ll: '26.301707,50.148132' }
];
/** Which hotspots are "yours" on the approved map. */
export const MINE: Record<RouteRole, string[]> = { out: ['cg2', '20', 'stop1'], res: ['s303', 'stop2'], fem: ['SCH', 'stop2'] };
