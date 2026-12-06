import { pool, one, tx } from '../server/db';
import { hashPassword } from '../server/lib/crypto';
import { createSection } from '../server/services/seating';
import { registerStudent } from '../server/services/tickets';
import type { Role } from '../server/lib/rbac';

let n = 0;
const uid = () => `${Date.now().toString(36)}${(n++).toString(36)}`;

export async function makeUser(role: Role = 'EVENT_ADMIN') {
  return one(pool, 'INSERT INTO users(email, full_name, role, password_hash) VALUES ($1,$2,$3,$4) RETURNING *',
    [`${role.toLowerCase()}-${uid()}@t.test`, `Test ${role}`, role, await hashPassword('test-password-123')]);
}

/** A small venue (1 student section, 1 guest section, 2 gates) and a published event whose doors are open now. */
export async function makeEvent(opts: { capacity?: number; allowance?: number; opensInMin?: number; startsInMin?: number; late?: 'ALLOW' | 'MANUAL'; grace?: number } = {}) {
  return tx(async (c) => {
    const v = await one(c, `INSERT INTO venues(name, name_ar) VALUES ('Test hall','قاعة') RETURNING id`);
    await createSection(c, v.id, { code: 'S', name: 'Students', name_ar: 'طلاب', kind: 'STUDENT', x: 0, y: 0, w: 100, h: 100, rows: 2, seats_per_row: 10 });
    await createSection(c, v.id, { code: 'G', name: 'Guests', name_ar: 'ضيوف', kind: 'GUEST', x: 0, y: 200, w: 100, h: 100, rows: 3, seats_per_row: 10 });
    const gA = await one(c, `INSERT INTO entrance_gates(venue_id, code, name, name_ar, x, y) VALUES ($1,'A','Gate A','البوابة A',0,0) RETURNING id`, [v.id]);
    const gB = await one(c, `INSERT INTO entrance_gates(venue_id, code, name, name_ar, x, y) VALUES ($1,'B','Gate B','البوابة B',0,300) RETURNING id`, [v.id]);
    const now = Date.now(), m = 60_000;
    const e = await one(c, `INSERT INTO events(name, name_ar, academic_year, batch, venue_id, starts_at, entrance_opens_at, registration_opens_at,
      registration_closes_at, guest_deadline, max_capacity, default_guest_allowance, late_policy, late_grace_minutes, status)
      VALUES ('Test ceremony','حفل',  '2026', 'T', $1, $2, $3, now() - interval '10 days', now() + interval '10 days', now() + interval '10 days', $4, $5, $6, $7, 'PUBLISHED') RETURNING *`,
      [v.id, new Date(now + (opts.startsInMin ?? 60) * m), new Date(now + (opts.opensInMin ?? -30) * m), opts.capacity ?? 1000, opts.allowance ?? 3, opts.late ?? 'MANUAL', opts.grace ?? 15]);
    return { event: e, venueId: v.id as string, gateA: gA.id as string, gateB: gB.id as string };
  });
}

export async function makeStudent(extra: Partial<{ eligibility: string; honors: boolean }> = {}) {
  const id = uid();
  return one(pool, `INSERT INTO students(student_no, full_name, email, mobile, college, department, program, batch, eligibility, honors)
    VALUES ($1,$2,$3,$4,'Computing','CS','B.Sc.','T',$5,$6) RETURNING *`,
    [`S${id}`.slice(0, 20), `Student ${id}`, `${id}@s.test`, '0500000000', extra.eligibility ?? 'ELIGIBLE', extra.honors ?? false]);
}

export const sys = { id: null, ip: 'test' };

export async function registered(eventId: string) {
  const s = await makeStudent();
  const r = await tx((c) => registerStudent(c, eventId, s.id, sys));
  return { student: s, ...r };
}

let phone = 10000000;
export const newPhone = () => `05${(phone++).toString().padStart(8, '0')}`;
