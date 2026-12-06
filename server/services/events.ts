import { z } from 'zod';
import { pool, one, q, tx } from '../db';
import { bad, notFound } from '../lib/errors';
import { audit, type Actor } from '../lib/audit';

export const EventInput = z.object({
  name: z.string().min(3).max(200),
  name_ar: z.string().min(2).max(200),
  academic_year: z.string().min(4).max(20),
  batch: z.string().min(1).max(50),
  venue_id: z.string().uuid(),
  starts_at: z.coerce.date(),
  entrance_opens_at: z.coerce.date(),
  registration_opens_at: z.coerce.date(),
  registration_closes_at: z.coerce.date(),
  guest_deadline: z.coerce.date(),
  max_capacity: z.coerce.number().int().positive(),
  default_guest_allowance: z.coerce.number().int().min(0).max(20),
  late_policy: z.enum(['ALLOW', 'MANUAL']),
  late_grace_minutes: z.coerce.number().int().min(0).max(600),
  brand_color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});
export type EventInput = z.infer<typeof EventInput>;
const COLS = Object.keys(EventInput.shape) as (keyof EventInput)[];

export const EVENT_STATUS = ['DRAFT', 'PUBLISHED', 'REGISTRATION_CLOSED', 'COMPLETED', 'CANCELLED'] as const;
/** Allowed status transitions (a small state machine). */
const NEXT: Record<string, string[]> = {
  DRAFT: ['PUBLISHED', 'CANCELLED'],
  PUBLISHED: ['REGISTRATION_CLOSED', 'CANCELLED', 'DRAFT'],
  REGISTRATION_CLOSED: ['PUBLISHED', 'COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export async function listEvents() {
  return q(pool, `SELECT e.*, v.name AS venue_name, v.name_ar AS venue_name_ar,
    (SELECT count(*) FROM registrations r WHERE r.event_id = e.id AND r.status='ACTIVE') AS students_registered,
    (SELECT count(*) FROM check_in_records c WHERE c.event_id = e.id) AS checked_in
    FROM events e JOIN venues v ON v.id = e.venue_id WHERE e.deleted_at IS NULL ORDER BY e.starts_at DESC`);
}

export async function getEvent(id: string) {
  const e = await one(pool, `SELECT e.*, v.name AS venue_name, v.name_ar AS venue_name_ar, v.address AS venue_address, v.map_url AS venue_map_url
    FROM events e JOIN venues v ON v.id = e.venue_id WHERE e.id = $1 AND e.deleted_at IS NULL`, [id]);
  if (!e) throw notFound('Event');
  const gates = await q(pool, 'SELECT * FROM entrance_gates WHERE venue_id = $1 ORDER BY code', [e.venue_id]);
  return { ...e, gates };
}

export async function createEvent(b: EventInput, actor: Actor) {
  const e = await one(pool, `INSERT INTO events(${COLS.join(',')}) VALUES (${COLS.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`, COLS.map((c) => b[c]));
  await audit(pool, actor, 'event.create', 'event', e.id, { name: b.name }, e.id);
  return e;
}

export async function updateEvent(id: string, b: EventInput, actor: Actor) {
  const e = await one(pool, `UPDATE events SET ${COLS.map((c, i) => `${c} = $${i + 2}`).join(', ')} WHERE id = $1 AND deleted_at IS NULL RETURNING *`, [id, ...COLS.map((c) => b[c])]);
  if (!e) throw notFound('Event');
  await audit(pool, actor, 'event.update', 'event', id, b, id);
  return e;
}

export async function setEventStatus(id: string, status: (typeof EVENT_STATUS)[number], actor: Actor) {
  return tx(async (c) => {
    const e = await one(c, 'SELECT status FROM events WHERE id = $1 FOR UPDATE', [id]);
    if (!e) throw notFound('Event');
    if (!NEXT[e.status].includes(status)) throw bad('BAD_TRANSITION', `Cannot change status from ${e.status} to ${status}`);
    await c.query('UPDATE events SET status = $2 WHERE id = $1', [id, status]);
    if (status === 'COMPLETED') await c.query(`UPDATE tickets SET status='EXPIRED' WHERE event_id=$1 AND status IN ('ACTIVE','PENDING')`, [id]);
    if (status === 'CANCELLED') await c.query(`UPDATE tickets SET status='CANCELLED' WHERE event_id=$1 AND status IN ('ACTIVE','PENDING')`, [id]);
    await audit(c, actor, 'event.status', 'event', id, { from: e.status, to: status }, id);
    return { id, status };
  });
}

export async function eventStats(eventId: string) {
  const s = await one(pool, `
  SELECT
    (SELECT count(*) FROM registrations r WHERE r.event_id = $1 AND r.status = 'ACTIVE') AS students_registered,
    (SELECT count(*) FROM students st WHERE st.deleted_at IS NULL AND st.eligibility = 'ELIGIBLE' AND st.batch = e.batch) AS students_eligible,
    (SELECT count(*) FROM attendees a WHERE a.event_id = $1 AND a.kind = 'GUEST' AND a.status = 'ACTIVE') AS guests_registered,
    (SELECT coalesce(sum(guest_allowance - guests_reserved),0) FROM registrations r WHERE r.event_id = $1 AND r.status='ACTIVE') AS invitations_pending,
    e.active_attendees AS expected,
    e.max_capacity,
    (SELECT count(*) FROM attendees a WHERE a.event_id = $1 AND a.status IN ('CANCELLED','REPLACED')) AS cancelled,
    (SELECT count(*) FROM check_in_records c WHERE c.event_id = $1) AS checked_in,
    (SELECT count(*) FROM check_in_records c JOIN attendees a ON a.id = c.attendee_id WHERE c.event_id = $1 AND a.kind = 'STUDENT') AS students_checked_in,
    (SELECT count(*) FROM check_in_records c JOIN attendees a ON a.id = c.attendee_id WHERE c.event_id = $1 AND a.kind = 'GUEST') AS guests_checked_in,
    (SELECT count(*) FROM ticket_scan_logs l WHERE l.event_id = $1 AND l.result NOT IN ('APPROVED','OVERRIDE_APPROVED')) AS rejected_scans,
    (SELECT count(*) FROM ticket_scan_logs l WHERE l.event_id = $1 AND l.result = 'ALREADY_USED') AS duplicate_scans,
    (SELECT count(*) FROM seating_assignments s WHERE s.event_id = $1 AND s.released_at IS NULL) AS seats_assigned,
    (SELECT count(*) FROM seating_assignments s WHERE s.event_id = $1 AND s.released_at IS NULL AND s.seated_at IS NOT NULL) AS seated,
    (SELECT count(*) FROM venue_seats vs JOIN venue_sections sec ON sec.id = vs.section_id WHERE sec.venue_id = e.venue_id AND NOT vs.blocked) AS seats_total
  FROM events e WHERE e.id = $1`, [eventId]);
  if (!s) throw notFound('Event');
  return { ...s, remaining: s.expected - s.checked_in, attendance_pct: s.expected ? Math.round((s.checked_in / s.expected) * 1000) / 10 : 0 };
}

/** Everything the live dashboard needs in one call (polled every few seconds). */
export async function liveDashboard(eventId: string) {
  const [stats, byGate, overTime, recent] = await Promise.all([
    eventStats(eventId),
    q(pool, `SELECT g.id, g.code, g.name, g.name_ar,
        count(*) FILTER (WHERE l.result IN ('APPROVED','OVERRIDE_APPROVED')) AS approved,
        count(*) FILTER (WHERE l.result NOT IN ('APPROVED','OVERRIDE_APPROVED')) AS rejected
      FROM entrance_gates g JOIN events e ON e.venue_id = g.venue_id AND e.id = $1
      LEFT JOIN ticket_scan_logs l ON l.gate_id = g.id AND l.event_id = $1
      GROUP BY g.id ORDER BY g.code`, [eventId]),
    q(pool, `SELECT date_bin('10 minutes', created_at, timestamptz '2000-01-01') AS bucket, count(*) AS n
      FROM check_in_records WHERE event_id = $1 GROUP BY 1 ORDER BY 1`, [eventId]),
    q(pool, `SELECT l.id, l.result, l.created_at, l.device, g.code AS gate_code, t.ticket_no, a.full_name, a.kind, u.full_name AS staff
      FROM ticket_scan_logs l LEFT JOIN entrance_gates g ON g.id = l.gate_id LEFT JOIN tickets t ON t.id = l.ticket_id
      LEFT JOIN attendees a ON a.id = t.attendee_id LEFT JOIN users u ON u.id = l.scanned_by
      WHERE l.event_id = $1 ORDER BY l.id DESC LIMIT 25`, [eventId]),
  ]);
  return { stats, byGate, overTime, recent, at: new Date().toISOString() };
}

export async function analytics(eventId: string) {
  const [regsOverTime, byCollege, byDept, guestDist, seatUse] = await Promise.all([
    q(pool, `SELECT date_trunc('day', created_at) AS day, count(*) AS n FROM registrations WHERE event_id=$1 GROUP BY 1 ORDER BY 1`, [eventId]),
    q(pool, `SELECT st.college AS label, count(DISTINCT a.id) AS expected, count(DISTINCT ci.id) AS checked_in
      FROM attendees a JOIN registrations r ON r.id = a.registration_id JOIN students st ON st.id = r.student_id
      LEFT JOIN check_in_records ci ON ci.attendee_id = a.id
      WHERE a.event_id = $1 AND a.status = 'ACTIVE' GROUP BY 1 ORDER BY 2 DESC`, [eventId]),
    q(pool, `SELECT st.department AS label, count(DISTINCT a.id) AS expected, count(DISTINCT ci.id) AS checked_in
      FROM attendees a JOIN registrations r ON r.id = a.registration_id JOIN students st ON st.id = r.student_id
      LEFT JOIN check_in_records ci ON ci.attendee_id = a.id
      WHERE a.event_id = $1 AND a.status = 'ACTIVE' GROUP BY 1 ORDER BY 2 DESC LIMIT 15`, [eventId]),
    q(pool, `SELECT guests_reserved AS guests, count(*) AS students FROM registrations WHERE event_id=$1 AND status='ACTIVE' GROUP BY 1 ORDER BY 1`, [eventId]),
    q(pool, `SELECT sec.code, sec.name, sec.name_ar, sec.kind, count(vs.id) AS seats, count(sa.id) AS assigned
      FROM venue_sections sec JOIN events e ON e.venue_id = sec.venue_id AND e.id = $1
      JOIN venue_seats vs ON vs.section_id = sec.id
      LEFT JOIN seating_assignments sa ON sa.seat_id = vs.id AND sa.event_id = $1 AND sa.released_at IS NULL
      GROUP BY sec.id ORDER BY sec.code`, [eventId]),
  ]);
  return { regsOverTime, byCollege, byDept, guestDist, seatUse };
}
