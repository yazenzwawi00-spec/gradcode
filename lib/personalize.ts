import { num, type Lang } from './i18n';
import { en } from './en';

/** The graduate record as the client sees it (organizers' fields). */
export interface Grad {
  graduate_id: string; student_id: string; name: string; gender: string; female: boolean;
  college: string; college_code: string; degree: string; major: string;
  march_group: string; college_order_in_march: number; seat_zone: string; seat_row: number; seat_number: number;
  guest_tickets: number; gown_pickup_date: string; gown_pickup_location: string; rehearsal_date: string; ceremony_date: string;
  gathering_point: string; stadium_gate: string; stadium_exit: string;
  degree_en?: string; major_en?: string;
}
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
      { icon: '🧭', label: L('منطقتك', 'Zone'), value: g.seat_zone },
      { icon: '↔️', label: L('الصف', 'Row'), value: num(g.seat_row, lang) },
      { icon: '💺', label: L('المقعد', 'Seat'), value: num(g.seat_number, lang) },
    ],
    certificate: [
      { icon: '🚩', label: L('مجموعتك', 'Your group'), value: en(g.march_group, lang) },
      { icon: '🔢', label: L('ترتيب كليتك', 'College order'), value: num(g.college_order_in_march, lang) },
    ],
    after: [{ icon: '🚶', label: L('مخرجك', 'Your exit'), value: en(g.stadium_exit, lang) }],
  };
  return F[stationId] ?? [];
}
