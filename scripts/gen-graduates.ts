/**
 * Generates data/graduates.json: 151 FICTIONAL graduates in the organizers' field format,
 * spread over colleges and groups in the same proportions as batch 56.
 * Deterministic (fixed seed). Replace the output with the organizers' file when it arrives.
 */
import { readFileSync, writeFileSync } from 'node:fs';

const colleges = JSON.parse(readFileSync('data/colleges.json', 'utf8'));
let s = 57;
const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

const MALE = ['عبدالله', 'محمد', 'فيصل', 'خالد', 'عمر', 'يوسف', 'سعود', 'تركي', 'نواف', 'فهد', 'زياد', 'ماجد', 'سلطان', 'ريان', 'بندر', 'مشعل', 'إبراهيم', 'علي'];
const FEMALE = ['رهف', 'نورة', 'سارة', 'ريم', 'لمى', 'حصة', 'فاطمة', 'الجوهرة', 'مها', 'هيا', 'شهد', 'جود'];
const FAMILY = ['الخالدي', 'الهاجري', 'الدوسري', 'العتيبي', 'العنزي', 'القحطاني', 'الغامدي', 'الشهري', 'الزهراني', 'المطيري', 'الشمري', 'السبيعي'];
const MAJORS: Record<string, [string, string][]> = {
  CEP: [['الهندسة الميكانيكية', 'Mechanical Engineering'], ['الهندسة الكهربائية', 'Electrical Engineering'], ['الهندسة المدنية', 'Civil Engineering'], ['الفيزياء', 'Physics']],
  CCM: [['علوم الحاسب', 'Computer Science'], ['هندسة البرمجيات', 'Software Engineering'], ['الرياضيات', 'Mathematics'], ['الذكاء الاصطناعي', 'Artificial Intelligence']],
  CBM: [['المحاسبة', 'Accounting'], ['المالية', 'Finance'], ['نظم المعلومات الإدارية', 'MIS']],
  CDB: [['العمارة', 'Architecture'], ['الهندسة المعمارية', 'Architectural Engineering'], ['تخطيط المدن', 'City Planning']],
  CCH: [['الكيمياء', 'Chemistry'], ['الهندسة الكيميائية', 'Chemical Engineering'], ['هندسة المواد', 'Materials Engineering']],
  CPG: [['هندسة البترول', 'Petroleum Engineering'], ['علوم الأرض', 'Geosciences']],
};
const GROUP_ORDER = ['MB', 'MG', 'FB', 'FG'];
const total = colleges.colleges.reduce((a: number, c: any) => a + GROUP_ORDER.reduce((x, g) => x + c.counts[g], 0), 0);
const N = 151;

// Largest-remainder allocation so the 151 records keep batch-56 proportions.
const cells = colleges.colleges.flatMap((c: any) => GROUP_ORDER.map((g) => ({ c: c.code, g, exact: (c.counts[g] / total) * N })));
cells.forEach((x: any) => (x.n = Math.floor(x.exact)));
let left = N - cells.reduce((a: number, x: any) => a + x.n, 0);
[...cells].sort((a: any, b: any) => (b.exact - b.n) - (a.exact - a.n)).slice(0, left).forEach((x: any) => x.n++);

// March order inside each march group: colleges largest first (track guide section 04).
const marchOrder = (groups: string[]) => [...colleges.colleges]
  .sort((a: any, b: any) => groups.reduce((t, g) => t + b.counts[g], 0) - groups.reduce((t, g) => t + a.counts[g], 0)).map((c: any) => c.code);
const ORDER = { M: marchOrder(['MB', 'MG']), FB: marchOrder(['FB']), FG: marchOrder(['FG']) };
const DEGREE: Record<string, () => [string, string]> = {
  B: () => ['بكالوريوس', "Bachelor's"],
  G: () => (rnd() < 0.8 ? ['ماجستير', "Master's"] : ['دكتوراه', 'PhD']),
};
const pickupDays = ['2027-04-04', '2027-04-05', '2027-04-06', '2027-04-07', '2027-04-08'];

const out: any[] = [];
let id = 1;
const seatCounter: Record<string, number> = {};
for (const cell of cells) {
  for (let i = 0; i < cell.n; i++) {
    const female = cell.g.startsWith('F');
    const zone = `${cell.c}-${cell.g}`;
    const k = (seatCounter[zone] = (seatCounter[zone] ?? 0) + 1);
    const perRow = 12;
    const mg = female ? (cell.g === 'FB' ? 'FB' : 'FG') : 'M';
    const [degAr, degEn] = DEGREE[cell.g[1]]();
    const [majAr, majEn] = pick(MAJORS[cell.c]);
    out.push({
      graduate_id: `G57-${String(id++).padStart(4, '0')}`,
      // 9 digits: 2 + entry year (2021–2023) + 5 digits, e.g. 202180810
      student_id: `${cell.g.endsWith('G') ? pick(['2022', '2023']) : pick(['2021', '2021', '2022'])}${String(Math.floor(rnd() * 90000) + 10000)}`,
      name: `${pick(female ? FEMALE : MALE)} ${pick(FAMILY)}`,
      gender: female ? 'أنثى' : 'ذكر',
      college: colleges.colleges.find((c: any) => c.code === cell.c).name.ar,
      college_code: cell.c,
      degree: degAr, degree_en: degEn,
      major: majAr, major_en: majEn,
      march_group: { M: 'الخريجون', FB: 'الخريجات بكالوريوس', FG: 'الخريجات دراسات عليا' }[mg],
      college_order_in_march: ORDER[mg as keyof typeof ORDER].indexOf(cell.c) + 1,
      seat_zone: zone,
      seat_row: Math.ceil(k / perRow) + Math.floor(rnd() * 3) * 3,
      seat_number: ((k - 1) % perRow) + 1,
      guest_tickets: 2,
      gown_pickup_date: pick(pickupDays),
      gown_pickup_location: female ? 'مبنى ٦٠، القاعة الرئيسية' : 'مبنى ٦٨، غرفة ١-٠٠٢',
      rehearsal_date: '2027-04-14',
      ceremony_date: '2027-04-15',
      gathering_point: female ? 'مبنى 60' : 'مبنى 54',
      stadium_gate: 'البوابة الشرقية (3)',
      stadium_exit: female ? 'مخرج الخريجات' : 'مخرج الخريجين',
    });
  }
}
writeFileSync('data/graduates.json', JSON.stringify({ _note: 'FICTIONAL sample graduates for the hackathon, organizers\' field format. Names, IDs and dates are not real.', graduates: out }, null, 1));
console.log(`wrote ${out.length} graduates`);
