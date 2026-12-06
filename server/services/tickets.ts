import type { PoolClient } from 'pg';
import { one, q } from '../db';
import { config } from '../config';
import { decrypt, encrypt, newTicketNo, newToken, normMobile, sha256 } from '../lib/crypto';
import { audit, type Actor } from '../lib/audit';
import { AppError, bad, conflict, fromPg, notFound } from '../lib/errors';
import { notify } from '../lib/notify';

export const ticketUrl = (token: string) => `${config.PUBLIC_URL}/t/${token}`;
export const inviteUrl = (token: string) => `${config.PUBLIC_URL}/i/${token}`;

/** Wrap a DB call so constraint violations become friendly 409/400 errors. */
async function guard<T>(p: Promise<T>): Promise<T> {
  try { return await p; } catch (e) { throw fromPg(e) ?? e; }
}

async function savepoint<T>(c: PoolClient, fn: () => Promise<T>): Promise<T> {
  await c.query('SAVEPOINT sp');
  try { const r = await fn(); await c.query('RELEASE SAVEPOINT sp'); return r; }
  catch (e) { await c.query('ROLLBACK TO SAVEPOINT sp'); throw e; }
}

export async function issueTicket(c: PoolClient, attendeeId: string, eventId: string, actor: Actor | null, reason = 'issue') {
  for (let attempt = 0; attempt < 3; attempt++) {
    const token = newToken();
    try {
      const t = await savepoint(c, () => one(c, `INSERT INTO tickets(event_id, attendee_id, ticket_no, token_hash, token_enc, status)
        VALUES ($1,$2,$3,$4,$5,'ACTIVE') RETURNING id, ticket_no`,
        [eventId, attendeeId, newTicketNo(), sha256(token), encrypt(token)]));
      // Carry over the gate from the attendee's seat, if seated.
      await c.query(`UPDATE tickets t SET gate_id = g.gate_id FROM (${GATE_FOR_ATTENDEE_SQL}) g WHERE t.id = $2`, [attendeeId, t.id]);
      await audit(c, actor, `ticket.${reason}`, 'ticket', t.id, { attendee_id: attendeeId, ticket_no: t.ticket_no }, eventId);
      return { ...t, token, url: ticketUrl(token) };
    } catch (e: any) {
      if (e?.constraint === 'tickets_ticket_no_key') continue; // astronomically rare: retry with new number
      throw fromPg(e) ?? e;
    }
  }
  throw new AppError(500, 'TICKET_NO', 'Could not generate a ticket number');
}

/** Nearest gate (straight-line) to the attendee's assigned section. */
export const GATE_FOR_ATTENDEE_SQL = `
  SELECT g.id AS gate_id FROM seating_assignments sa
  JOIN venue_seats vs ON vs.id = sa.seat_id JOIN venue_sections sec ON sec.id = vs.section_id
  JOIN entrance_gates g ON g.venue_id = sec.venue_id
  WHERE sa.attendee_id = $1 AND sa.released_at IS NULL AND g.x IS NOT NULL
  ORDER BY (g.x - (sec.x + sec.w/2))^2 + (g.y - (sec.y + sec.h/2))^2 LIMIT 1`;

// No row lock here on purpose: the attendee trigger updates the event row (capacity counter),
// and a shared lock taken first would deadlock concurrent registrations on lock upgrade.
async function loadEvent(c: PoolClient, eventId: string) {
  const e = await one(c, 'SELECT * FROM events WHERE id = $1 AND deleted_at IS NULL', [eventId]);
  if (!e) throw notFound('Event');
  return e;
}

export async function registerStudent(c: PoolClient, eventId: string, studentId: string, actor: Actor, allowance?: number) {
  const e = await loadEvent(c, eventId);
  if (['COMPLETED', 'CANCELLED'].includes(e.status)) throw bad('EVENT_CLOSED', 'This ceremony is closed');
  const s = await one(c, 'SELECT * FROM students WHERE id = $1 AND deleted_at IS NULL', [studentId]);
  if (!s) throw notFound('Student');
  if (s.eligibility !== 'ELIGIBLE') throw bad('NOT_ELIGIBLE', 'Student is not eligible for graduation');

  // Scenario A: second registration → reject and show the existing one (DB unique index is the real guard).
  const existing = await one(c, 'SELECT id, status, created_at FROM registrations WHERE event_id = $1 AND student_id = $2', [eventId, studentId]);
  if (existing?.status === 'ACTIVE') throw conflict('DUPLICATE_REGISTRATION', 'This student is already registered for this ceremony', { existing });

  const token = newToken();
  let reg;
  if (existing) { // re-activate a cancelled registration instead of creating a second one
    reg = await one(c, `UPDATE registrations SET status='ACTIVE', cancelled_at=NULL, guest_allowance=$2, invite_token_hash=$3, invite_token_enc=$4
      WHERE id=$1 RETURNING *`, [existing.id, allowance ?? e.default_guest_allowance, sha256(token), encrypt(token)]);
    await guard(c.query(`UPDATE attendees SET status='ACTIVE', cancelled_at=NULL, cancel_reason=NULL WHERE registration_id=$1 AND kind='STUDENT'`, [reg.id]));
  } else {
    reg = await guard(one(c, `INSERT INTO registrations(event_id, student_id, guest_allowance, invite_token_hash, invite_token_enc, created_by)
      VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`, [eventId, studentId, allowance ?? e.default_guest_allowance, sha256(token), encrypt(token), actor.id]));
    await guard(c.query(`INSERT INTO attendees(event_id, registration_id, kind, full_name, mobile, mobile_norm, email)
      VALUES ($1,$2,'STUDENT',$3,$4,$5,$6)`, [eventId, reg.id, s.full_name, s.mobile, s.mobile ? normMobile(s.mobile) : null, s.email]));
  }
  const att = await one(c, `SELECT id FROM attendees WHERE registration_id = $1 AND kind = 'STUDENT'`, [reg.id]);
  const ticket = await issueTicket(c, att.id, eventId, actor);
  await audit(c, actor, existing ? 'registration.reactivate' : 'registration.create', 'registration', reg.id,
    { registration_id: reg.id, student_no: s.student_no, guest_allowance: reg.guest_allowance }, eventId);
  await notify(c, { template: 'invitation', eventId, attendeeId: att.id, email: s.email, mobile: s.mobile,
    vars: { name: s.full_name, event: e.name_ar, link: inviteUrl(token) } });
  return { registration: reg, invite_url: inviteUrl(token), ticket };
}

export interface GuestInput { full_name: string; mobile: string; email?: string | null; relationship?: string | null; needs_accessible?: boolean }

/** Adds a guest. Allowance, capacity and duplicate rules are enforced by DB constraints and triggers. */
export async function addGuest(c: PoolClient, registrationId: string, g: GuestInput, actor: Actor, opts: { enforceDeadline: boolean }) {
  // Lock the registration row: guests of the same graduate are added one at a time.
  const reg = await one(c, 'SELECT r.*, s.full_name AS student_name FROM registrations r JOIN students s ON s.id = r.student_id WHERE r.id = $1 FOR UPDATE OF r', [registrationId]);
  if (!reg) throw notFound('Registration');
  if (reg.status !== 'ACTIVE') throw bad('REGISTRATION_CANCELLED', 'This registration is cancelled');
  const e = await loadEvent(c, reg.event_id);
  if (['COMPLETED', 'CANCELLED'].includes(e.status)) throw bad('EVENT_CLOSED', 'This ceremony is closed');
  if (opts.enforceDeadline) {
    if (e.status !== 'PUBLISHED') throw bad('REGISTRATION_CLOSED', 'Guest registration is not open');
    if (new Date() > new Date(e.guest_deadline)) throw bad('DEADLINE_PASSED', 'The guest reservation deadline has passed');
  }
  const mobileNorm = normMobile(g.mobile);
  if (mobileNorm.length < 8) throw bad('INVALID_MOBILE', 'Invalid mobile number');
  const dup = await one(c, `SELECT a.full_name, s.student_no FROM attendees a JOIN registrations r ON r.id = a.registration_id JOIN students s ON s.id = r.student_id
    WHERE a.event_id = $1 AND a.mobile_norm = $2 AND a.kind='GUEST' AND a.status='ACTIVE'`, [e.id, mobileNorm]);
  if (dup) throw conflict('DUPLICATE_GUEST', 'A guest with this mobile number is already registered for this ceremony', { same_student: dup.student_no });
  const a = await guard(one(c, `INSERT INTO attendees(event_id, registration_id, kind, full_name, mobile, mobile_norm, email, relationship, needs_accessible)
    VALUES ($1,$2,'GUEST',$3,$4,$5,$6,$7,$8) RETURNING *`,
    [e.id, registrationId, g.full_name.trim(), g.mobile.trim(), mobileNorm, g.email || null, g.relationship || null, !!g.needs_accessible]));
  const ticket = await issueTicket(c, a.id, e.id, actor);
  await audit(c, actor, 'attendee.add_guest', 'attendee', a.id, { registration_id: registrationId, full_name: a.full_name }, e.id);
  await notify(c, { template: 'ticket', eventId: e.id, attendeeId: a.id, email: a.email, mobile: a.mobile,
    vars: { name: a.full_name, student: reg.student_name, event: e.name_ar, link: ticket.url } });
  return { attendee: a, ticket };
}

/** Scenario F: cancel → revoke ticket, release seat, counters drop via trigger, history kept. */
export async function cancelAttendee(c: PoolClient, attendeeId: string, reason: string, actor: Actor, newStatus: 'CANCELLED' | 'REPLACED' = 'CANCELLED') {
  const a = await one(c, 'SELECT * FROM attendees WHERE id = $1 FOR UPDATE', [attendeeId]);
  if (!a) throw notFound('Attendee');
  if (a.status !== 'ACTIVE') throw bad('NOT_ACTIVE', 'Already cancelled');
  if (await one(c, 'SELECT 1 FROM check_in_records WHERE attendee_id = $1', [attendeeId])) throw bad('ALREADY_CHECKED_IN', 'Attendee already entered the venue');
  await c.query(`UPDATE attendees SET status=$2, cancelled_at=now(), cancel_reason=$3 WHERE id=$1`, [attendeeId, newStatus, reason]);
  const revoked = await q(c, `UPDATE tickets SET status='REVOKED', revoked_at=now(), revoke_reason=$2 WHERE attendee_id=$1 AND status IN ('ACTIVE','PENDING') RETURNING id`, [attendeeId, reason]);
  const seats = await q(c, `UPDATE seating_assignments SET released_at=now() WHERE attendee_id=$1 AND released_at IS NULL RETURNING seat_id`, [attendeeId]);
  await audit(c, actor, `attendee.${newStatus.toLowerCase()}`, 'attendee', attendeeId,
    { registration_id: a.registration_id, reason, revoked_tickets: revoked.map((t) => t.id), released_seats: seats.map((s) => s.seat_id) }, a.event_id);
  return a;
}

export async function replaceGuest(c: PoolClient, attendeeId: string, g: GuestInput, reason: string, actor: Actor) {
  const old = await cancelAttendee(c, attendeeId, reason, actor, 'REPLACED');
  if (old.kind !== 'GUEST') throw bad('NOT_GUEST', 'Only guests can be replaced');
  const r = await addGuest(c, old.registration_id, g, actor, { enforceDeadline: false });
  await c.query('UPDATE attendees SET replaced_by_id = $2 WHERE id = $1', [attendeeId, r.attendee.id]);
  return r;
}

/** Scenario G: lost ticket → revoke old QR immediately and issue a new one, atomically. */
export async function replaceTicket(c: PoolClient, ticketId: string, reason: string, actor: Actor) {
  const t = await one(c, 'SELECT * FROM tickets WHERE id = $1 FOR UPDATE', [ticketId]);
  if (!t) throw notFound('Ticket');
  if (t.status === 'CHECKED_IN') throw bad('ALREADY_CHECKED_IN', 'Ticket already used for entry');
  if (t.status !== 'ACTIVE' && t.status !== 'PENDING') throw bad('NOT_ACTIVE', 'Only an active ticket can be replaced');
  await c.query(`UPDATE tickets SET status='REVOKED', revoked_at=now(), revoke_reason=$2 WHERE id=$1`, [ticketId, reason]);
  const nt = await issueTicket(c, t.attendee_id, t.event_id, actor, 'replace');
  await c.query('UPDATE tickets SET replaced_by_id=$2 WHERE id=$1', [ticketId, nt.id]);
  const a = await one(c, 'SELECT a.*, e.name_ar FROM attendees a JOIN events e ON e.id = a.event_id WHERE a.id = $1', [t.attendee_id]);
  await notify(c, { template: 'ticket_replaced', eventId: t.event_id, attendeeId: a.id, email: a.email, mobile: a.mobile,
    vars: { name: a.full_name, event: a.name_ar, link: nt.url } });
  return nt;
}

export async function cancelRegistration(c: PoolClient, regId: string, reason: string, actor: Actor) {
  const r = await one(c, 'SELECT * FROM registrations WHERE id = $1 FOR UPDATE', [regId]);
  if (!r) throw notFound('Registration');
  if (r.status !== 'ACTIVE') throw bad('NOT_ACTIVE', 'Already cancelled');
  const atts = await q(c, `SELECT id FROM attendees WHERE registration_id=$1 AND status='ACTIVE' ORDER BY kind DESC`, [regId]); // guests first
  for (const a of atts) await cancelAttendee(c, a.id, reason, actor);
  await c.query(`UPDATE registrations SET status='CANCELLED', cancelled_at=now() WHERE id=$1`, [regId]);
  await audit(c, actor, 'registration.cancel', 'registration', regId, { registration_id: regId, reason }, r.event_id);
  return { ok: true };
}

export const tokenOf = (t: { token_enc: string }) => decrypt(t.token_enc);

export async function setAllowance(c: PoolClient, regId: string, allowance: number, actor: Actor) {
  const r = await one(c, 'SELECT * FROM registrations WHERE id = $1 FOR UPDATE', [regId]);
  if (!r) throw notFound('Registration');
  if (allowance < r.guests_reserved) throw bad('BELOW_RESERVED', `Already ${r.guests_reserved} guests registered. Cancel guests first.`);
  await guard(c.query('UPDATE registrations SET guest_allowance = $2 WHERE id = $1', [regId, allowance]));
  await audit(c, actor, 'registration.allowance', 'registration', regId, { registration_id: regId, from: r.guest_allowance, to: allowance }, r.event_id);
  return { ok: true };
}

/** Resend = same ticket, same QR (no invalidation). Use replaceTicket for a lost ticket. */
export async function resendTicket(c: PoolClient, ticketId: string, actor: Actor) {
  const t = await one(c, `SELECT t.*, a.full_name, a.email, a.mobile, a.kind, e.name_ar, st.full_name AS student_name
    FROM tickets t JOIN attendees a ON a.id = t.attendee_id JOIN events e ON e.id = t.event_id
    JOIN registrations r ON r.id = a.registration_id JOIN students st ON st.id = r.student_id WHERE t.id = $1`, [ticketId]);
  if (!t) throw notFound('Ticket');
  if (t.status !== 'ACTIVE') throw bad('NOT_ACTIVE', 'Only active tickets can be resent');
  const url = ticketUrl(decrypt(t.token_enc));
  await notify(c, { template: 'ticket', eventId: t.event_id, attendeeId: t.attendee_id, email: t.email, mobile: t.mobile,
    vars: { name: t.full_name, student: t.student_name, event: t.name_ar, link: url } });
  await audit(c, actor, 'ticket.resend', 'ticket', ticketId, { attendee_id: t.attendee_id }, t.event_id);
  return { ok: true, url };
}
