import { num, tx, type Lang, type Text } from './i18n';
import { en } from './en';

/** The graduate record as the client sees it (organizers' fields). */
export interface Grad {
  graduate_id: string; student_id: string; name: string; gender: string; female: boolean;
  college: string; college_code: string; degree: string; major: string;
  march_group: string; college_order_in_march: number; seat_zone: string; seat_row: number; seat_number: number;
  guest_tickets: number; gown_pickup_date: string; gown_pickup_location: string; rehearsal_date: string; ceremony_date: string;
  gathering_point: string; stadium_gate: string; stadium_exit: string;
  degree_en?: string; major_en?: string;
  /** University housing building, if the graduate lives on campus (from the housing record). */
  housing_building?: string;
  /** Recorded by the organizers when the graduate's card is scanned at the rehearsal (undefined = no list yet). */
  rehearsal_attended?: boolean;
}
/** A seat zone code like "CEP-MB" in words a graduate understands: "قسم الهندسة والفيزياء · بكالوريوس". */
export function seatZoneName(g: Pick<Grad, 'seat_zone' | 'college' | 'college_code'>, lang: Lang) {
  const grp = g.seat_zone?.split('-').pop() ?? '';
  const pg = grp === 'MG' || grp === 'FG';
  if (lang !== 'ar') return `${g.college_code} section · ${pg ? 'Postgraduate' : "Bachelor's"}`;
  return `قسم ${g.college.replace(/^كلية\s+/, '')} · ${pg ? 'دراسات عليا' : 'بكالوريوس'}`;
}
/** Graduates have no numbered seat: they sit freely within their college's section on the field. */
export const seatLine = (g: Grad, lang: Lang) => lang === 'ar' ? `${seatZoneName(g, lang)} (جلوس حر داخل القسم)` : `${seatZoneName(g, lang)} (free seating within the section)`;
export interface Fact { icon: string; label: string; value: string }

const fmtDate = (iso: string, lang: Lang) => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-arab' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Riyadh' }).format(new Date(`${iso}T12:00:00+03:00`));

/** Personal facts to show on each station, linking the graduate's record to the station (organizers: "link graduate data to station content"). */
export function personalFacts(stationId: string, g: Grad | null, lang: Lang): Fact[] {
  if (!g) return [];
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const F: Record<string, Fact[]> = {
    status: [
      { icon: '🎓', label: L('الحالة', 'Status'), value: L('مدرج في قائمة الخريجين', 'On the graduation list') },
      { icon: '🏛️', label: L('الكلية', 'College'), value: en(g.college, lang) },
      { icon: '📘', label: L('التخصص', 'Major'), value: lang === 'en' && g.major_en ? `${g.major_en} · ${g.degree_en}` : `${g.major} · ${g.degree}` },
    ],
    'gown-appointment': [{ icon: '📅', label: L('يوم استلامك', 'Your pickup day'), value: fmtDate(g.gown_pickup_date, lang) }],
    'gown-pickup': [
      { icon: '📅', label: L('يومك', 'Your day'), value: fmtDate(g.gown_pickup_date, lang) },
      { icon: '📍', label: L('المكان', 'Where'), value: en(g.gown_pickup_location, lang) },
    ],
    invitations: [{ icon: '🎟️', label: L('دعواتك', 'Your invitations'), value: L(`${num(g.guest_tickets, lang)} دعوات`, `${g.guest_tickets} invitations`) }],
    rehearsal: [
      { icon: '📅', label: L('البروفة', 'Rehearsal'), value: `${fmtDate(g.rehearsal_date, lang)} · ${L('٨:٣٠ م', '8:30 PM')}` },
      { icon: '📍', label: L('تجمّعك', 'Your gathering point'), value: en(g.gathering_point, lang) },
    ],
    parking: [{ icon: '🅿️', label: L('أقرب موقف لتجمعك', 'Closest lot to your gathering'), value: g.female ? L('موقف ٦٠', 'Lot 60') : L('موقف ٥٤', 'Lot 54') }],
    buses: [{ icon: '🚌', label: L('انزل عند', 'Get off at'), value: L('مبنى ٦٠ ثم امشِ إلى ', 'Building 60, then walk to ') + en(g.gathering_point, lang) }],
    'route-to-gate': [
      { icon: '📍', label: L('تجمّعك', 'Gather at'), value: en(g.gathering_point, lang) },
      { icon: '🚪', label: L('بوابتك', 'Your gate'), value: en(g.stadium_gate, lang) },
    ],
    seating: [
      { icon: '🧭', label: L('قسمك', 'Your section'), value: seatZoneName(g, lang) },
      { icon: '💺', label: L('الجلوس', 'Seating'), value: L('حر داخل قسم كليتك', 'Free within your college section') },
    ],
    march: [
      { icon: '🚩', label: L('مجموعتك', 'Your group'), value: en(g.march_group, lang) },
      { icon: '🔢', label: L('ترتيب كليتك', 'College order'), value: num(g.college_order_in_march, lang) },
    ],
    after: [{ icon: '🚶', label: L('مخرجك', 'Your exit'), value: en(g.stadium_exit, lang) }],
  };
  return F[stationId] ?? [];
}

/**
 * The three things a graduate needs on every step, personalised from their record:
 * when, where, and what to bring. Station text is the fallback (data/stations.json `when`/`where`/`bring`).
 */
export function keyFacts(s: { id: string; when?: Text; where?: Text; where_m?: Text; where_f?: Text; bring?: Text[] }, g: Grad | null, lang: Lang) {
  const L = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  let when = s.when ? tx(s.when, lang) : '';
  let where = tx((g?.female ? s.where_f : s.where_m) ?? s.where ?? '', lang);
  if (g) {
    if (s.id === 'gown-appointment' || s.id === 'gown-pickup') {
      when = fmtDate(g.gown_pickup_date, lang) + (s.id === 'gown-pickup' ? L('، من ٩:٠٠ ص إلى ٣:٠٠ م', ', 9 AM to 3 PM') : '');
      where = en(g.gown_pickup_location, lang);
    }
    if (s.id === 'rehearsal') when = `${fmtDate(g.rehearsal_date, lang)}${L('، ٨:٣٠ إلى ١٠:٣٠ م', ', 8:30 to 10:30 PM')}`;
    if (s.id === 'route-to-gate') where = en(g.gathering_point, lang);
    if (s.id === 'seating') where = seatLine(g, lang);
    if (s.id === 'march') where = L(`${en(g.march_group, lang)} · كليتك رقم ${num(g.college_order_in_march, lang)} بالترتيب`, `${en(g.march_group, lang)} · your college walks ${g.college_order_in_march}${['st', 'nd', 'rd'][g.college_order_in_march - 1] ?? 'th'}`);
    if (s.id === 'after') where = en(g.stadium_exit, lang);
  }
  const bring = (s.bring ?? []).map((b) => tx(b, lang)).join('، ');
  return { when, where, bring: lang === 'en' ? bring.replace(/،/g, ',') : bring };
}
