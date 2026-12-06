/**
 * Demo seed. ALL DATA IS FICTIONAL (names, numbers, emails), generated with a fixed random seed
 * so every team member gets the same data. Run: npm run db:reset && npm run db:seed
 *
 * The demo ceremony is placed on the judging day (8 Dec 2026, entrance opens 4:00 PM Riyadh),
 * so "today's station" and the gate scanner behave live during the hackathon sessions.
 */
import { pool, one, tx } from '../server/db';
import { hashPassword } from '../server/lib/crypto';
import { addGuest, cancelAttendee, registerStudent } from '../server/services/tickets';
import { autoAssign, createSection } from '../server/services/seating';

// Deterministic PRNG (mulberry32) so the seed is reproducible.
let s = 20261208;
const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];
const mobile = () => '05' + String(Math.floor(rnd() * 1e8)).padStart(8, '0');
const R = (iso: string) => new Date(iso + '+03:00'); // Riyadh local time

const MALE = [['Abdullah', 'عبدالله'], ['Mohammed', 'محمد'], ['Faisal', 'فيصل'], ['Khalid', 'خالد'], ['Omar', 'عمر'], ['Yousef', 'يوسف'], ['Saud', 'سعود'], ['Turki', 'تركي'], ['Nawaf', 'نواف'], ['Fahad', 'فهد'], ['Hamad', 'حمد'], ['Ali', 'علي'], ['Ibrahim', 'إبراهيم'], ['Majed', 'ماجد'], ['Sultan', 'سلطان'], ['Rayan', 'ريان'], ['Ziyad', 'زياد'], ['Bandar', 'بندر'], ['Hussain', 'حسين'], ['Mishal', 'مشعل']];
const FEMALE = [['Noura', 'نورة'], ['Sara', 'سارة'], ['Reem', 'ريم'], ['Lama', 'لمى'], ['Hessa', 'حصة'], ['Fatimah', 'فاطمة'], ['Aljawhara', 'الجوهرة'], ['Maha', 'مها'], ['Haya', 'هيا'], ['Amal', 'أمل']];
const FAMILY = [['Al-Harbi', 'الحربي'], ['Al-Qahtani', 'القحطاني'], ['Al-Ghamdi', 'الغامدي'], ['Al-Otaibi', 'العتيبي'], ['Al-Dosari', 'الدوسري'], ['Al-Shehri', 'الشهري'], ['Al-Zahrani', 'الزهراني'], ['Al-Mutairi', 'المطيري'], ['Al-Anazi', 'العنزي'], ['Al-Shammari', 'الشمري'], ['Al-Subaie', 'السبيعي'], ['Al-Malki', 'المالكي'], ['Al-Juhani', 'الجهني'], ['Al-Rashidi', 'الرشيدي'], ['Al-Khaldi', 'الخالدي'], ['Al-Saleh', 'الصالح']];
const COLLEGES: Record<string, string[]> = {
  'College of Computing and Mathematics': ['Computer Science', 'Software Engineering', 'Information & Computer Science', 'Mathematics'],
  'College of Engineering and Physics': ['Mechanical Engineering', 'Electrical Engineering', 'Civil Engineering', 'Chemical Engineering'],
  'College of Petroleum Engineering and Geosciences': ['Petroleum Engineering', 'Geosciences'],
  'College of Business': ['Accounting', 'Finance', 'Management Information Systems', 'Marketing'],
  'College of Design and Built Environment': ['Architecture', 'Architectural Engineering', 'City & Regional Planning'],
};
const RELATIONS = ['Father', 'Mother', 'Brother', 'Sister', 'Spouse', 'Uncle', 'Aunt', 'Grandfather', 'Grandmother', 'Friend'];

async function main() {
  const actor = { id: null, ip: 'seed' };
  console.log('users…');
  const pw = await hashPassword('GradCode2026!');
  const users: [string, string, string][] = [
    ['admin@gradcode.test', 'Super Admin', 'SUPER_ADMIN'], ['events@gradcode.test', 'Event Admin', 'EVENT_ADMIN'],
    ['registration@gradcode.test', 'Registration Desk', 'REGISTRATION'], ['gate@gradcode.test', 'Gate Staff', 'CHECKIN'],
    ['gate2@gradcode.test', 'Gate Staff 2', 'CHECKIN'], ['seating@gradcode.test', 'Seating Usher', 'SEATING'], ['supervisor@gradcode.test', 'Event Supervisor', 'SUPERVISOR'],
  ];
  for (const [email, name, role] of users) await pool.query('INSERT INTO users(email, full_name, role, password_hash) VALUES ($1,$2,$3,$4)', [email, name, role, pw]);
  const admin = await one(pool, `SELECT id FROM users WHERE email='events@gradcode.test'`);
  const staff = { id: admin.id, ip: 'seed' };

  console.log('notification templates…');
  const T: [string, string, string, string | null, string][] = [
    ['invitation', 'SMS', 'ar', null, 'مبروك {{name}}! دعوتك لحفل {{event}} جاهزة. سجّل ضيوفك واحصل على تذكرتك: {{link}}'],
    ['invitation', 'EMAIL', 'ar', 'دعوة {{event}}', 'مرحبًا {{name}}،\nمبروك تخرجك! من هذا الرابط تجد تذكرتك وتسجّل ضيوفك: {{link}}'],
    ['invitation', 'SMS', 'en', null, 'Congratulations {{name}}! Your invitation to {{event}} is ready. Register your guests: {{link}}'],
    ['ticket', 'SMS', 'ar', null, '{{name}}، {{student}} دعاك لحفل {{event}}. تذكرتك ومقعدك هنا: {{link}}'],
    ['ticket', 'EMAIL', 'ar', 'تذكرتك لحفل {{event}}', '{{name}}، دعاك {{student}} لحضور الحفل. تذكرتك الرقمية: {{link}}'],
    ['ticket', 'SMS', 'en', null, '{{name}}, {{student}} invited you to {{event}}. Your ticket and seat: {{link}}'],
    ['ticket_replaced', 'SMS', 'ar', null, '{{name}}، أُصدرت لك تذكرة جديدة لحفل {{event}}. التذكرة القديمة لم تعد صالحة: {{link}}'],
    ['ticket_replaced', 'SMS', 'en', null, '{{name}}, a new ticket was issued for {{event}}. Your old ticket no longer works: {{link}}'],
  ];
  for (const t of T) await pool.query('INSERT INTO notification_templates(code, channel, lang, subject, body) VALUES ($1,$2,$3,$4,$5)', t);

  console.log('venue…');
  const venueId = await tx(async (c) => {
    const v = await one(c, `INSERT INTO venues(name, name_ar, address, map_url, width, height) VALUES
      ('University Stadium (sample layout)', 'ملعب الجامعة (مخطط تجريبي)', 'University campus, Dhahran', 'https://maps.google.com/?q=university+stadium+dhahran', 1000, 700) RETURNING id`);
    const sec = (code: string, name: string, name_ar: string, kind: any, x: number, y: number, w: number, h: number, rows = 0, seats_per_row = 0) =>
      createSection(c, v.id, { code, name, name_ar, kind, x, y, w, h, rows, seats_per_row });
    await sec('STAGE', 'Main stage', 'المنصة الرئيسية', 'STAGE', 330, 20, 340, 70);
    await sec('VIP', 'VIP & faculty', 'كبار الضيوف وأعضاء هيئة التدريس', 'VIP', 360, 105, 280, 45, 2, 20);
    await sec('S1', 'Graduates West', 'الخريجون - غرب', 'STUDENT', 190, 165, 300, 200, 10, 18);
    await sec('S2', 'Graduates East', 'الخريجون - شرق', 'STUDENT', 510, 165, 300, 200, 10, 18);
    await sec('AC', 'Accessible seating', 'مقاعد ذوي الإعاقة', 'ACCESSIBLE', 830, 165, 70, 200, 6, 4);
    await sec('CORR', 'Main walkway', 'الممر الرئيسي', 'CORRIDOR', 20, 378, 960, 14);
    await sec('G1', 'Family stand West', 'مدرج العائلات - غرب', 'GUEST', 20, 400, 300, 230, 14, 20);
    await sec('G2', 'Family stand Center', 'مدرج العائلات - وسط', 'GUEST', 350, 400, 300, 230, 14, 20);
    await sec('G3', 'Family stand East', 'مدرج العائلات - شرق', 'GUEST', 680, 400, 300, 230, 14, 20);
    await sec('DESK', 'Help & registration desk', 'مكتب المساعدة والتسجيل', 'DESK', 40, 110, 110, 40);
    await sec('EXW', 'Emergency exit', 'مخرج طوارئ', 'EMERGENCY_EXIT', 0, 280, 14, 60);
    await sec('EXE', 'Emergency exit', 'مخرج طوارئ', 'EMERGENCY_EXIT', 986, 280, 14, 60);
    await sec('RST', 'Backstage (staff only)', 'خلف المنصة (للمنظمين)', 'RESTRICTED', 690, 20, 110, 70);
    const gates: [string, string, string, number, number][] = [
      ['A', 'Gate A · Graduates West', 'البوابة A · الخريجون غرب', 120, 0], ['B', 'Gate B · Graduates East', 'البوابة B · الخريجون شرق', 880, 0],
      ['C', 'Gate C · Families West', 'البوابة C · العائلات غرب', 170, 700], ['D', 'Gate D · Families East', 'البوابة D · العائلات شرق', 830, 700],
    ];
    for (const [code, name, name_ar, x, y] of gates)
      await c.query('INSERT INTO entrance_gates(venue_id, code, name, name_ar, x, y) VALUES ($1,$2,$3,$4,$5,$6)', [v.id, code, name, name_ar, x, y]);
    const locs: [string, string, string, string, number | null, number | null, string][] = [
      ['B204', 'building', 'Student Center, Building 204', 'مركز الطلاب، مبنى ٢٠٤', null, null, 'Student Center Building 204'],
      ['PK-G', 'parking', 'Guest parking (south)', 'مواقف الضيوف (جنوب)', 500, 690, 'University stadium parking'],
      ['PK-S', 'parking', 'Graduates parking (north)', 'مواقف الخريجين (شمال)', 500, 5, 'University stadium north parking'],
      ['DESK', 'desk', 'Help desk at Gate A', 'مكتب المساعدة عند البوابة A', 95, 130, ''],
    ];
    for (const [code, kind, name, name_ar, x, y, mq] of locs)
      await c.query('INSERT INTO locations(venue_id, code, kind, name, name_ar, x, y, map_query) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [v.id, code, kind, name, name_ar, x, y, mq]);
    return v.id as string;
  });

  console.log('event + journey…');
  const ev = await one(pool, `INSERT INTO events(name, name_ar, academic_year, batch, venue_id, starts_at, entrance_opens_at, registration_opens_at,
    registration_closes_at, guest_deadline, max_capacity, default_guest_allowance, late_policy, late_grace_minutes, status, brand_color)
    VALUES ('Graduation Ceremony 2026 (demo)', 'حفل التخرج ٢٠٢٦ (تجريبي)', '2025/2026', 'Fall 2026', $1, $2, $3, $4, $5, $6, 1500, 3, 'MANUAL', 20, 'PUBLISHED', '#0b5d3b')
    RETURNING id`, [venueId, R('2026-12-08T19:00:00'), R('2026-12-08T16:00:00'), R('2026-11-20T08:00:00'), R('2026-12-07T23:59:00'), R('2026-12-07T23:59:00')]);
  const eventId = ev.id as string;
  // A second ceremony shows that ceremonies never mix data.
  await pool.query(`INSERT INTO events(name, name_ar, academic_year, batch, venue_id, starts_at, entrance_opens_at, registration_opens_at,
    registration_closes_at, guest_deadline, max_capacity, default_guest_allowance, status) VALUES
    ('Graduation Ceremony 2027 (spring, draft)', 'حفل التخرج ٢٠٢٧ (الربيع، مسودة)', '2026/2027', 'Spring 2027', $1, $2, $3, $4, $5, $5, 1500, 2, 'DRAFT')`,
    [venueId, R('2027-05-20T19:00:00'), R('2027-05-20T16:00:00'), R('2027-04-01T08:00:00'), R('2027-05-10T23:59:00')]);

  const paths: [string, string, string, string, string, string][] = [
    ['graduate', 'Graduate', 'خريج', "I'm graduating this term", 'أنا أتخرج هذا الفصل', '🎓'],
    ['honors', 'Honor graduate', 'خريج متفوق', "I'm graduating with honors", 'أنا من مرتبة الشرف', '🏅'],
    ['guest', 'Family & guests', 'أسرة وضيوف', "I'm attending as a guest", 'أحضر الحفل ضيفًا', '👨‍👩‍👧'],
  ];
  const pathId: Record<string, string> = {};
  for (const [i, p] of paths.entries()) pathId[p[0]] = (await one(pool, `INSERT INTO journey_paths(event_id, code, name, name_ar, blurb, blurb_ar, icon, sort)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, [eventId, ...p, i])).id;
  const loc = async (code: string) => (await one(pool, 'SELECT id FROM locations WHERE venue_id=$1 AND code=$2', [venueId, code]))?.id ?? null;

  type St = { code: string; grp: string; paths: string[]; start: string; end: string; title: [string, string]; what: [string, string]; when: [string, string]; where: [string, string]; loc?: string; action: string; label?: [string, string]; payload?: object; tips?: [string, string][] };
  const stations: St[] = [
    { code: 'welcome', grp: 'welcome', paths: ['graduate', 'honors'], start: '2026-11-20T08:00', end: '2026-12-04T23:59',
      title: ['Welcome to your graduation journey', 'أهلًا بك في رحلة التخرج'], what: ['Open your invitation and register up to 3 guests so we can prepare their seats.', 'افتح دعوتك وسجّل حتى ٣ ضيوف لنجهّز مقاعدهم.'],
      when: ['Until 7 December', 'حتى ٧ ديسمبر'], where: ['Online, on this page', 'من هذه الصفحة'], action: 'ticket', label: ['Open my invitation', 'افتح دعوتي'],
      tips: [['Each guest gets a personal ticket. Tickets cannot be shared.', 'كل ضيف يحصل على تذكرة شخصية لا تُشارك.'], ['You can change a guest until the deadline.', 'تقدر تغيّر الضيف قبل الموعد النهائي.']] },
    { code: 'welcome-guest', grp: 'welcome', paths: ['guest'], start: '2026-11-20T08:00', end: '2026-12-04T23:59',
      title: ['You are invited!', 'أنت مدعو!'], what: ['Your graduate will register you and send your personal ticket link.', 'خريجك سيسجّلك ويرسل لك رابط تذكرتك الشخصية.'],
      when: ['Until 7 December', 'حتى ٧ ديسمبر'], where: ['On your phone', 'على جوالك'], action: 'none',
      tips: [['Save the ticket link. You will need it at the gate.', 'احفظ رابط التذكرة، ستحتاجه عند البوابة.']] },
    { code: 'gown', grp: 'gown', paths: ['graduate', 'honors'], start: '2026-12-05T09:00', end: '2026-12-07T15:00',
      title: ['Pick up your graduation gown', 'استلم زي التخرج'], what: ['Collect your gown and cap from the Student Center. Bring your university ID.', 'استلم الروب والقبعة من مركز الطلاب. أحضر بطاقتك الجامعية.'],
      when: ['5 to 7 Dec, 9 AM to 3 PM', '٥ إلى ٧ ديسمبر، ٩ ص إلى ٣ م'], where: ['Student Center, Building 204', 'مركز الطلاب، مبنى ٢٠٤'], loc: 'B204', action: 'map', label: ['Directions', 'الاتجاهات'],
      tips: [['Try it on before you leave.', 'جرّب المقاس قبل ما تطلع.'], ['Honor graduates collect their stole here too.', 'طلاب مرتبة الشرف يستلمون الوشاح من نفس المكان.']] },
    { code: 'honors-rehearsal', grp: 'gown', paths: ['honors'], start: '2026-12-07T15:00', end: '2026-12-07T18:00',
      title: ['Honor graduates rehearsal', 'بروفة المتفوقين'], what: ['Attend the rehearsal to learn the order for walking on stage.', 'احضر البروفة لتعرف ترتيب الصعود للمنصة.'],
      when: ['7 Dec, 4 PM', '٧ ديسمبر، ٤ م'], where: ['Main stadium, Gate A', 'الملعب الرئيسي، البوابة A'], action: 'calendar', label: ['Add to calendar', 'أضف للتقويم'],
      payload: { start: '2026-12-07T16:00:00+03:00', minutes: 90 }, tips: [['No gown needed for the rehearsal.', 'ما تحتاج الروب في البروفة.']] },
    { code: 'guest-ticket', grp: 'guest_guide', paths: ['guest'], start: '2026-12-05T00:00', end: '2026-12-07T23:59',
      title: ['Your ticket is ready', 'تذكرتك جاهزة'], what: ['Save your ticket on your phone and check your gate and seat.', 'احفظ تذكرتك في جوالك وتأكد من بوابتك ومقعدك.'],
      when: ['Before ceremony day', 'قبل يوم الحفل'], where: ['On your phone', 'على جوالك'], action: 'ticket', label: ['Show my ticket', 'اعرض تذكرتي'],
      tips: [['One ticket per person, it works only once.', 'تذكرة لكل شخص، وتُستخدم مرة وحدة.'], ['Add the ceremony to your calendar.', 'أضف الحفل لتقويمك.']] },
    { code: 'ceremony-arrival', grp: 'ceremony_day', paths: ['graduate', 'honors'], start: '2026-12-08T00:00', end: '2026-12-08T21:30',
      title: ['Ceremony day: arrival', 'يوم الحفل: الوصول'], what: ['Come in gown and cap. Enter through your gate and go straight to your seat.', 'تعال بالروب والقبعة. ادخل من بوابتك واتجه مباشرة لمقعدك.'],
      when: ['Gates open 4:00 PM · ceremony 7:00 PM', 'البوابات تفتح ٤:٠٠ م · الحفل ٧:٠٠ م'], where: ['University stadium, your gate', 'ملعب الجامعة، بوابتك'], loc: 'PK-S', action: 'ticket', label: ['Show my ticket', 'اعرض تذكرتي'],
      tips: [['Gates close at 7:20 PM.', 'البوابات تُغلق ٧:٢٠ م.'], ["Don't bring large bags.", 'لا تحضر حقائب كبيرة.']] },
    { code: 'guest-day', grp: 'guest_guide', paths: ['guest'], start: '2026-12-08T00:00', end: '2026-12-08T21:30',
      title: ['Guest guide for ceremony day', 'دليل الضيف يوم الحفل'], what: ['Park in the guest lot, enter from the gate on your ticket and show your QR.', 'اركن في مواقف الضيوف، ادخل من البوابة المكتوبة في تذكرتك واعرض رمز QR.'],
      when: ['Doors open 4:00 PM', 'الأبواب تفتح ٤:٠٠ م'], where: ['University stadium, south gates', 'ملعب الجامعة، البوابات الجنوبية'], loc: 'PK-G', action: 'ticket', label: ['Show my ticket', 'اعرض تذكرتي'],
      tips: [['An accessible entrance is at Gate B.', 'المدخل المهيأ لذوي الإعاقة عند البوابة B.'], ['Help desk is next to Gate A.', 'مكتب المساعدة بجانب البوابة A.']] },
    { code: 'after', grp: 'after', paths: ['graduate', 'honors', 'guest'], start: '2026-12-08T21:30', end: '2026-12-31T23:59',
      title: ['Congratulations! After the ceremony', 'مبروك! ما بعد الحفل'], what: ['Official photos will be shared here. Return the gown within a week.', 'الصور الرسمية ستُنشر هنا. أعد الروب خلال أسبوع.'],
      when: ['Until 31 December', 'حتى ٣١ ديسمبر'], where: ['Online', 'عبر الإنترنت'], action: 'none' },
  ];
  for (const [i, st] of stations.entries()) {
    const r = await one(pool, `INSERT INTO stations(event_id, code, grp, sort, title, title_ar, what, what_ar, when_text, when_text_ar, where_text, where_text_ar,
      starts_at, ends_at, location_id, action, action_label, action_label_ar, action_payload, tips)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20) RETURNING id`,
      [eventId, st.code, st.grp, i, ...st.title, ...st.what, ...st.when, ...st.where, R(st.start), R(st.end), st.loc ? await loc(st.loc) : null, st.action,
        st.label?.[0] ?? null, st.label?.[1] ?? null, JSON.stringify(st.payload ?? {}), JSON.stringify((st.tips ?? []).map(([en, ar]) => ({ en, ar })))]);
    for (const p of st.paths) await pool.query('INSERT INTO station_paths(station_id, path_id) VALUES ($1,$2)', [r.id, pathId[p]]);
  }

  console.log('students…');
  const students: { id: string; family: string[] }[] = [];
  const colleges = Object.keys(COLLEGES);
  for (let i = 0; i < 300; i++) {
    const female = rnd() < 0.3;
    const first = pick(female ? FEMALE : MALE), father = pick(MALE), fam = pick(FAMILY);
    const college = colleges[i % 5];
    const st = await one(pool, `INSERT INTO students(student_no, full_name, full_name_ar, email, mobile, college, department, program, batch, eligibility, honors)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Fall 2026',$9,$10) RETURNING id`,
      [`2021${String(10001 + i * 7)}`, `${first[0]} ${father[0]} ${fam[0]}`, `${first[1]} ${father[1]} ${fam[1]}`, `s2021${10001 + i * 7}@student.example.edu`,
        mobile(), college, pick(COLLEGES[college]), 'B.Sc.', i % 23 === 0 ? 'PENDING' : 'ELIGIBLE', rnd() < 0.12]);
    students.push({ id: st.id, family: fam });
  }

  console.log('registrations + guests…');
  let guests = 0;
  for (const [i, st] of students.entries()) {
    if (i % 23 === 0 || i % 17 === 5) continue; // not eligible yet / not registered yet
    const reg = await tx((c) => registerStudent(c, eventId, st.id, staff));
    const n = rnd() < 0.08 ? 0 : rnd() < 0.15 ? 1 : rnd() < 0.3 ? 2 : 3;
    for (let g = 0; g < n; g++) {
      const female = rnd() < 0.5, first = pick(female ? FEMALE : MALE);
      await tx((c) => addGuest(c, reg.registration.id, {
        full_name: `${first[0]} ${st.family[0]}`, mobile: mobile(), relationship: pick(RELATIONS), needs_accessible: rnd() < 0.02,
      }, staff, { enforceDeadline: false })).then(() => guests++).catch(() => {});
    }
  }
  console.log(`  ${guests} guests`);

  console.log('seating…');
  console.log(' ', await autoAssign(eventId, staff));

  console.log('cancellations (history)…');
  const cancel = (await pool.query(`SELECT id FROM attendees WHERE event_id=$1 AND kind='GUEST' ORDER BY created_at LIMIT 12`, [eventId])).rows;
  for (const a of cancel) await tx((c) => cancelAttendee(c, a.id, 'Guest can no longer attend', staff));

  console.log('done. Staff logins (password GradCode2026!):', users.map((u) => u[0]).join(', '));
  await pool.end();
}

main().catch((e) => { console.error(e); process.exit(1); });
