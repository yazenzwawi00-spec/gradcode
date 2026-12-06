import { z } from 'zod';
import { pool, one, q } from '../db';
import { notFound } from '../lib/errors';
import { inviteUrl, ticketUrl } from './tickets';
import { decrypt } from '../lib/crypto';

export const GuestInput = z.object({
  full_name: z.string().trim().min(2).max(200),
  mobile: z.string().trim().min(8).max(30),
  email: z.string().trim().email().optional().nullable().or(z.literal('').transform(() => null)),
  relationship: z.string().trim().max(60).optional().nullable(),
  needs_accessible: z.boolean().optional(),
});

const SEAT_JOIN = `LEFT JOIN seating_assignments sa ON sa.attendee_id = a.id AND sa.released_at IS NULL
  LEFT JOIN venue_seats vs ON vs.id = sa.seat_id LEFT JOIN venue_rows vr ON vr.id = vs.row_id LEFT JOIN venue_sections sec ON sec.id = vs.section_id`;
const LIVE_TICKET_JOIN = `LEFT JOIN LATERAL (SELECT * FROM tickets t WHERE t.attendee_id = a.id ORDER BY t.created_at DESC LIMIT 1) t ON true`;

export const AttendeeFilter = z.object({
  search: z.string().max(100).optional(),
  kind: z.enum(['STUDENT', 'GUEST']).optional(),
  status: z.enum(['ACTIVE', 'CANCELLED', 'REPLACED']).optional(),
  ticket_status: z.enum(['PENDING', 'ACTIVE', 'CHECKED_IN', 'CANCELLED', 'EXPIRED', 'REVOKED']).optional(),
  college: z.string().max(120).optional(),
  seated: z.enum(['yes', 'no']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(1000).default(25),
});

/**
 * Global search for staff: student ID, student or guest name, phone, ticket number,
 * or a full QR link / token pasted in.
 */
export async function listAttendees(eventId: string, f: z.infer<typeof AttendeeFilter>) {
  const w = ['a.event_id = $1'];
  const p: unknown[] = [eventId];
  const P = (v: unknown) => { p.push(v); return `$${p.length}`; };
  if (f.search) {
    const s = f.search.trim();
    const k = P(`%${s}%`);
    const digits = s.replace(/\D/g, '');
    w.push(`(a.full_name ILIKE ${k} OR st.student_no ILIKE ${k} OR st.full_name ILIKE ${k} OR st.full_name_ar ILIKE ${k} OR t.ticket_no ILIKE ${k}
      ${digits.length >= 4 ? `OR a.mobile_norm LIKE ${P('%' + digits + '%')}` : ''})`);
  }
  if (f.kind) w.push(`a.kind = ${P(f.kind)}`);
  if (f.status) w.push(`a.status = ${P(f.status)}`);
  if (f.ticket_status) w.push(`t.status = ${P(f.ticket_status)}`);
  if (f.college) w.push(`st.college = ${P(f.college)}`);
  if (f.seated === 'yes') w.push('sa.id IS NOT NULL');
  if (f.seated === 'no') w.push('sa.id IS NULL');
  const from = `FROM attendees a JOIN registrations r ON r.id = a.registration_id JOIN students st ON st.id = r.student_id
    ${LIVE_TICKET_JOIN} ${SEAT_JOIN} LEFT JOIN check_in_records ci ON ci.attendee_id = a.id
    WHERE ${w.join(' AND ')}`;
  const [{ total }] = await q(pool, `SELECT count(*) AS total ${from}`, p);
  const rows = await q(pool, `SELECT a.id, a.kind, a.full_name, a.mobile, a.email, a.relationship, a.status, a.needs_accessible, a.created_at,
      a.registration_id, st.student_no, st.full_name AS student_name, st.college, st.department,
      t.id AS ticket_id, t.ticket_no, t.status AS ticket_status,
      sec.code AS section, vr.label AS row, vs.number AS seat, sa.seated_at, ci.created_at AS checked_in_at
    ${from} ORDER BY st.full_name, a.kind DESC, a.created_at LIMIT ${f.page_size} OFFSET ${(f.page - 1) * f.page_size}`, p);
  return { total, rows, page: f.page, page_size: f.page_size };
}

export async function getRegistration(id: string) {
  const r = await one(pool, `SELECT r.*, st.student_no, st.full_name AS student_name, st.full_name_ar AS student_name_ar, st.email AS student_email,
      st.mobile AS student_mobile, st.college, st.department, st.program, st.honors, e.name AS event_name, e.name_ar AS event_name_ar
    FROM registrations r JOIN students st ON st.id = r.student_id JOIN events e ON e.id = r.event_id WHERE r.id = $1`, [id]);
  if (!r) throw notFound('Registration');
  const { invite_token_hash, invite_token_enc, ...rest } = r;
  return { ...rest, invite_url: inviteUrl(decrypt(invite_token_enc)), attendees: await registrationAttendees(id) };
}

export async function registrationAttendees(regId: string) {
  return q(pool, `SELECT a.id, a.kind, a.full_name, a.mobile, a.email, a.relationship, a.status, a.cancel_reason, a.needs_accessible, a.created_at, a.cancelled_at,
      t.id AS ticket_id, t.ticket_no, t.status AS ticket_status, sec.code AS section, sec.name AS section_name, sec.name_ar AS section_name_ar,
      vr.label AS row, vs.number AS seat, ci.created_at AS checked_in_at
    FROM attendees a ${LIVE_TICKET_JOIN} ${SEAT_JOIN} LEFT JOIN check_in_records ci ON ci.attendee_id = a.id
    WHERE a.registration_id = $1 ORDER BY a.kind DESC, a.status, a.created_at`, [regId]);
}

/** Attendee profile: info, ticket history, seat, check-in, scans and timeline. */
export async function attendeeProfile(id: string) {
  const a = await one(pool, `SELECT a.*, st.student_no, st.full_name AS student_name, st.id AS student_id, st.college, st.department,
      e.name AS event_name, e.name_ar AS event_name_ar
    FROM attendees a JOIN registrations r ON r.id = a.registration_id JOIN students st ON st.id = r.student_id JOIN events e ON e.id = a.event_id
    WHERE a.id = $1`, [id]);
  if (!a) throw notFound('Attendee');
  const [tickets, scans, timeline, seat] = await Promise.all([
    q(pool, `SELECT t.id, t.ticket_no, t.status, t.issued_at, t.checked_in_at, t.revoked_at, t.revoke_reason, g.code AS gate_code
      FROM tickets t LEFT JOIN entrance_gates g ON g.id = t.gate_id WHERE t.attendee_id = $1 ORDER BY t.created_at DESC`, [id]),
    q(pool, `SELECT l.result, l.created_at, l.device, g.code AS gate_code, u.full_name AS staff FROM ticket_scan_logs l
      JOIN tickets t ON t.id = l.ticket_id LEFT JOIN entrance_gates g ON g.id = l.gate_id LEFT JOIN users u ON u.id = l.scanned_by
      WHERE t.attendee_id = $1 ORDER BY l.id DESC`, [id]),
    q(pool, `SELECT al.action, al.data, al.created_at, u.full_name AS actor_name FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_id
      WHERE (al.entity = 'attendee' AND al.entity_id = $1) OR (al.entity IN ('ticket','seat') AND al.data->>'attendee_id' = $1::text)
      ORDER BY al.created_at DESC`, [id]),
    one(pool, `SELECT sec.code AS section, sec.name AS section_name, sec.name_ar AS section_name_ar, vr.label AS row, vs.number AS seat, sa.seated_at, sa.method
      FROM seating_assignments sa JOIN venue_seats vs ON vs.id = sa.seat_id JOIN venue_rows vr ON vr.id = vs.row_id JOIN venue_sections sec ON sec.id = vs.section_id
      WHERE sa.attendee_id = $1 AND sa.released_at IS NULL`, [id]),
  ]);
  return { ...a, tickets, scans, timeline, seat };
}

export async function ticketLink(ticketId: string) {
  const t = await one(pool, 'SELECT token_enc, status FROM tickets WHERE id = $1', [ticketId]);
  if (!t) throw notFound('Ticket');
  return { url: ticketUrl(decrypt(t.token_enc)), status: t.status };
}
