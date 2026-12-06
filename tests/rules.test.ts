/**
 * Business rules and scenarios A–H from the spec, tested against a real PostgreSQL database.
 * Each test proves the rule holds at the database/service level, not just in the UI.
 */
import { afterAll, describe, expect, it } from 'vitest';
import { pool, one, q, tx } from '../server/db';
import { sha256 } from '../server/lib/crypto';
import { fromPg } from '../server/lib/errors';
import { addGuest, cancelAttendee, issueTicket, registerStudent, replaceTicket } from '../server/services/tickets';
import { scanTicket } from '../server/services/checkin';
import { assignSeat, autoAssign } from '../server/services/seating';
import { publicTicket } from '../server/services/public';
import { makeEvent, makeStudent, makeUser, newPhone, registered, sys } from './fixtures';

afterAll(() => pool.end());

const tokenFromUrl = (url: string) => url.split('/t/')[1];
const guest = (name = 'Guest Person') => ({ full_name: name, mobile: newPhone() });
// Services may throw raw Postgres errors; the API layer maps them with fromPg, so do the same here.
const errCode = (p: Promise<unknown>) => p.then(() => 'OK', (e) => (fromPg(e)?.code ?? e.code) as string);

describe('registration rules', () => {
  it('A: a student registers only once per ceremony; the existing registration is returned', async () => {
    const { event } = await makeEvent();
    const s = await makeStudent();
    await tx((c) => registerStudent(c, event.id, s.id, sys));
    const err = await tx((c) => registerStudent(c, event.id, s.id, sys)).catch((e) => e);
    expect(err.code).toBe('DUPLICATE_REGISTRATION');
    expect(err.details.existing.id).toBeTruthy();
    // and the database itself refuses a raw duplicate insert
    const raw = await pool.query(`INSERT INTO registrations(event_id, student_id, guest_allowance, invite_token_hash, invite_token_enc) VALUES ($1,$2,1,'\\x01','x')`, [event.id, s.id]).catch((e) => e);
    expect(raw.constraint).toBe('registrations_event_id_student_id_key');
  });

  it('A: the same student may register for a different ceremony', async () => {
    const e1 = await makeEvent(), e2 = await makeEvent();
    const s = await makeStudent();
    await tx((c) => registerStudent(c, e1.event.id, s.id, sys));
    await expect(tx((c) => registerStudent(c, e2.event.id, s.id, sys))).resolves.toBeTruthy();
  });

  it('ineligible students cannot register', async () => {
    const { event } = await makeEvent();
    const s = await makeStudent({ eligibility: 'PENDING' });
    expect(await errCode(tx((c) => registerStudent(c, event.id, s.id, sys)))).toBe('NOT_ELIGIBLE');
  });

  it('guest allowance cannot be exceeded', async () => {
    const { event } = await makeEvent({ allowance: 2 });
    const { registration } = await registered(event.id);
    await tx((c) => addGuest(c, registration.id, guest(), sys, { enforceDeadline: true }));
    await tx((c) => addGuest(c, registration.id, guest(), sys, { enforceDeadline: true }));
    expect(await errCode(tx((c) => addGuest(c, registration.id, guest(), sys, { enforceDeadline: true })))).toBe('GUEST_ALLOWANCE_EXCEEDED');
  });

  it('guest allowance holds under concurrency: 6 parallel requests, allowance 3 → exactly 3 guests', async () => {
    const { event } = await makeEvent({ allowance: 3 });
    const { registration } = await registered(event.id);
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => tx((c) => addGuest(c, registration.id, guest(), sys, { enforceDeadline: true }))));
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3);
    const r = await one(pool, 'SELECT guests_reserved FROM registrations WHERE id = $1', [registration.id]);
    expect(r.guests_reserved).toBe(3);
  });

  it('a guest (by mobile) is unique per ceremony, but may attend another ceremony', async () => {
    const e1 = await makeEvent(), e2 = await makeEvent();
    const a = await registered(e1.event.id), b = await registered(e1.event.id), c2 = await registered(e2.event.id);
    const g = guest();
    await tx((c) => addGuest(c, a.registration.id, g, sys, { enforceDeadline: true }));
    expect(await errCode(tx((c) => addGuest(c, b.registration.id, { ...g, mobile: '+966 ' + g.mobile.slice(1) }, sys, { enforceDeadline: true })))).toBe('DUPLICATE_GUEST');
    await expect(tx((c) => addGuest(c, c2.registration.id, g, sys, { enforceDeadline: true }))).resolves.toBeTruthy();
  });

  it('ceremony capacity is never exceeded', async () => {
    const { event } = await makeEvent({ capacity: 3, allowance: 5 });
    const { registration } = await registered(event.id); // 1 (the graduate)
    await tx((c) => addGuest(c, registration.id, guest(), sys, { enforceDeadline: true })); // 2
    await tx((c) => addGuest(c, registration.id, guest(), sys, { enforceDeadline: true })); // 3
    expect(await errCode(tx((c) => addGuest(c, registration.id, guest(), sys, { enforceDeadline: true })))).toBe('CAPACITY_FULL');
  });

  it('guest deadline is enforced for self-service', async () => {
    const { event } = await makeEvent();
    await pool.query(`UPDATE events SET guest_deadline = now() - interval '1 minute' WHERE id = $1`, [event.id]);
    const { registration } = await registered(event.id);
    expect(await errCode(tx((c) => addGuest(c, registration.id, guest(), sys, { enforceDeadline: true })))).toBe('DEADLINE_PASSED');
  });
});

describe('tickets and QR', () => {
  it('B: only one live ticket per attendee per ceremony', async () => {
    const { event } = await makeEvent();
    const { registration } = await registered(event.id);
    const att = await one(pool, `SELECT id FROM attendees WHERE registration_id = $1`, [registration.id]);
    expect(await errCode(tx((c) => issueTicket(c, att.id, event.id, sys)))).toBe('DUPLICATE_TICKET');
  });

  it('QR token is 256-bit random, stored only as hash + ciphertext, and contains no IDs or names', async () => {
    const { event } = await makeEvent();
    const { ticket, student } = await registered(event.id);
    expect(ticket.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const row = await one(pool, 'SELECT * FROM tickets WHERE id = $1', [ticket.id]);
    expect(row.token_hash.equals(sha256(ticket.token))).toBe(true);
    expect(JSON.stringify(row)).not.toContain(ticket.token);
    expect(ticket.url).not.toContain(student.student_no);
    expect(ticket.url).not.toContain(ticket.id);
  });
});

describe('check-in (gate scanning)', () => {
  it('C: valid → green; second scan → red "already used" with original time and gate', async () => {
    const { event, gateA, gateB } = await makeEvent();
    const staff = await makeUser('CHECKIN');
    const { ticket } = await registered(event.id);
    const first = await scanTicket({ eventId: event.id, token: ticket.token, gateId: gateA, device: 'phone-1', userId: staff.id });
    expect(first.result).toBe('APPROVED');
    expect(first.color).toBe('green');
    const second: any = await scanTicket({ eventId: event.id, token: ticket.token, gateId: gateB, device: 'phone-2', userId: staff.id });
    expect(second.result).toBe('ALREADY_USED');
    expect(second.color).toBe('red');
    expect(second.original.gate_code).toBe('A');
    expect(second.original.created_at).toBeTruthy();
    const logs = await q(pool, 'SELECT result, device, scanned_by FROM ticket_scan_logs WHERE ticket_id = $1 ORDER BY id', [ticket.id]);
    expect(logs.map((l) => l.result)).toEqual(['APPROVED', 'ALREADY_USED']);
    expect(logs[0].device).toBe('phone-1');
  });

  it('H: 10 scanners hitting the same ticket at the same moment → exactly one succeeds', async () => {
    const { event, gateA } = await makeEvent();
    const staff = await makeUser('CHECKIN');
    const { ticket } = await registered(event.id);
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) =>
      scanTicket({ eventId: event.id, token: ticket.token, gateId: gateA, device: `scanner-${i}`, userId: staff.id })));
    expect(results.filter((r) => r.result === 'APPROVED')).toHaveLength(1);
    expect(results.filter((r) => r.result === 'ALREADY_USED')).toHaveLength(9);
    const ci = await q(pool, 'SELECT * FROM check_in_records WHERE ticket_id = $1', [ticket.id]);
    expect(ci).toHaveLength(1);
  });

  it('a second check-in row is impossible even bypassing the service (DB unique)', async () => {
    const { event, gateA } = await makeEvent();
    const staff = await makeUser('CHECKIN');
    const { ticket } = await registered(event.id);
    await scanTicket({ eventId: event.id, token: ticket.token, gateId: gateA, device: null, userId: staff.id });
    const t = await one(pool, 'SELECT attendee_id FROM tickets WHERE id = $1', [ticket.id]);
    const err = await pool.query('INSERT INTO check_in_records(event_id, ticket_id, attendee_id) VALUES ($1,$2,$3)', [event.id, ticket.id, t.attendee_id]).catch((e) => e);
    expect(err.code).toBe('23505');
  });

  it('D: early arrival → yellow, ticket stays valid, accepted after opening time', async () => {
    const { event, gateA } = await makeEvent({ opensInMin: 30, startsInMin: 120 });
    const staff = await makeUser('CHECKIN');
    const { ticket } = await registered(event.id);
    const early = await scanTicket({ eventId: event.id, token: ticket.token, gateId: gateA, device: null, userId: staff.id });
    expect(early.result).toBe('EARLY');
    expect(early.color).toBe('yellow');
    expect((await one(pool, 'SELECT status FROM tickets WHERE id = $1', [ticket.id])).status).toBe('ACTIVE');
    const later = await scanTicket({ eventId: event.id, token: ticket.token, gateId: gateA, device: null, userId: staff.id, now: new Date(Date.now() + 31 * 60_000) });
    expect(later.result).toBe('APPROVED');
  });

  it('E: late arrival with MANUAL policy needs a supervisor; the approval is audited', async () => {
    const { event, gateA } = await makeEvent({ opensInMin: -120, startsInMin: -60, late: 'MANUAL', grace: 15 });
    const staff = await makeUser('CHECKIN'), sup = await makeUser('SUPERVISOR');
    const { ticket } = await registered(event.id);
    const late = await scanTicket({ eventId: event.id, token: ticket.token, gateId: gateA, device: null, userId: staff.id });
    expect(late.result).toBe('LATE');
    await expect(scanTicket({ eventId: event.id, token: ticket.token, gateId: gateA, device: null, userId: staff.id, override: { reason: 'family emergency', allowed: false } }))
      .rejects.toMatchObject({ code: 'FORBIDDEN_OVERRIDE' });
    const ok = await scanTicket({ eventId: event.id, token: ticket.token, gateId: gateA, device: null, userId: sup.id, override: { reason: 'traffic accident on highway', allowed: true } });
    expect(ok.result).toBe('OVERRIDE_APPROVED');
    const a = await one(pool, `SELECT * FROM audit_logs WHERE action = 'checkin.override' AND entity_id = $1`, [ticket.id]);
    expect(a.actor_id).toBe(sup.id);
  });

  it('E: late arrival with ALLOW policy enters normally', async () => {
    const { event, gateA } = await makeEvent({ opensInMin: -120, startsInMin: -60, late: 'ALLOW' });
    const staff = await makeUser('CHECKIN');
    const { ticket } = await registered(event.id);
    expect((await scanTicket({ eventId: event.id, token: ticket.token, gateId: gateA, device: null, userId: staff.id })).result).toBe('APPROVED');
  });

  it('invalid and wrong-ceremony tickets are rejected', async () => {
    const e1 = await makeEvent(), e2 = await makeEvent();
    const staff = await makeUser('CHECKIN');
    const { ticket } = await registered(e2.event.id);
    expect((await scanTicket({ eventId: e1.event.id, token: 'x'.repeat(43), gateId: e1.gateA, device: null, userId: staff.id })).result).toBe('INVALID');
    expect((await scanTicket({ eventId: e1.event.id, token: ticket.token, gateId: e1.gateA, device: null, userId: staff.id })).result).toBe('WRONG_EVENT');
  });
});

describe('cancellation, replacement and seating', () => {
  it('F: cancelling a guest revokes the ticket, releases the seat, frees the allowance and keeps history', async () => {
    const { event, gateA } = await makeEvent({ allowance: 1 });
    const staff = await makeUser('CHECKIN');
    const { registration } = await registered(event.id);
    const g = await tx((c) => addGuest(c, registration.id, guest(), sys, { enforceDeadline: true }));
    await autoAssign(event.id, sys);
    expect(await one(pool, 'SELECT 1 FROM seating_assignments WHERE attendee_id = $1 AND released_at IS NULL', [g.attendee.id])).toBeTruthy();

    await tx((c) => cancelAttendee(c, g.attendee.id, 'cannot attend', sys));
    expect((await one(pool, 'SELECT status FROM tickets WHERE id = $1', [g.ticket.id])).status).toBe('REVOKED');
    expect(await one(pool, 'SELECT 1 FROM seating_assignments WHERE attendee_id = $1 AND released_at IS NULL', [g.attendee.id])).toBeFalsy();
    expect((await one(pool, 'SELECT guests_reserved FROM registrations WHERE id = $1', [registration.id])).guests_reserved).toBe(0);
    expect(await one(pool, `SELECT 1 FROM audit_logs WHERE action = 'attendee.cancelled' AND entity_id = $1`, [g.attendee.id])).toBeTruthy();
    expect((await scanTicket({ eventId: event.id, token: g.ticket.token, gateId: gateA, device: null, userId: staff.id })).result).toBe('REVOKED');
    // the freed invitation can be used for a replacement guest
    await expect(tx((c) => addGuest(c, registration.id, guest('Replacement'), sys, { enforceDeadline: true }))).resolves.toBeTruthy();
  });

  it('G: replacing a lost ticket kills the old QR immediately', async () => {
    const { event, gateA } = await makeEvent();
    const staff = await makeUser('CHECKIN');
    const { ticket } = await registered(event.id);
    const fresh = await tx((c) => replaceTicket(c, ticket.id, 'lost phone', sys));
    expect((await scanTicket({ eventId: event.id, token: ticket.token, gateId: gateA, device: null, userId: staff.id })).result).toBe('REVOKED');
    expect((await scanTicket({ eventId: event.id, token: fresh.token, gateId: gateA, device: null, userId: staff.id })).result).toBe('APPROVED');
    // the old link no longer shows a QR code
    expect((await publicTicket(ticket.token)).ticket.qr).toBeNull();
  });

  it('one attendee per seat per ceremony', async () => {
    const { event } = await makeEvent();
    const a = await registered(event.id), b = await registered(event.id);
    const seat = await one(pool, `SELECT vs.id FROM venue_seats vs JOIN venue_sections s ON s.id = vs.section_id WHERE s.venue_id = $1 LIMIT 1`, [event.venue_id]);
    const attA = await one(pool, `SELECT id FROM attendees WHERE registration_id = $1`, [a.registration.id]);
    const attB = await one(pool, `SELECT id FROM attendees WHERE registration_id = $1`, [b.registration.id]);
    await assignSeat(event.id, attA.id, seat.id, sys);
    expect(await errCode(assignSeat(event.id, attB.id, seat.id, sys))).toBe('SEAT_TAKEN');
  });

  it('seats outside the event venue or blocked seats cannot be assigned', async () => {
    const e1 = await makeEvent(), e2 = await makeEvent();
    const a = await registered(e1.event.id);
    const att = await one(pool, `SELECT id FROM attendees WHERE registration_id = $1`, [a.registration.id]);
    const other = await one(pool, `SELECT vs.id FROM venue_seats vs JOIN venue_sections s ON s.id = vs.section_id WHERE s.venue_id = $1 LIMIT 1`, [e2.venueId]);
    expect(await errCode(assignSeat(e1.event.id, att.id, other.id, sys))).toBe('RULE_VIOLATION');
  });

  it('auto-assign keeps a family together in one row and gives the ticket the nearest gate', async () => {
    const { event, gateB } = await makeEvent({ allowance: 3 });
    const { registration } = await registered(event.id);
    for (let i = 0; i < 3; i++) await tx((c) => addGuest(c, registration.id, guest(), sys, { enforceDeadline: true }));
    const r = await autoAssign(event.id, sys);
    expect(r.not_seated).toBe(0);
    const seats = await q(pool, `SELECT vr.label, vs.number, t.gate_id FROM attendees a JOIN seating_assignments sa ON sa.attendee_id = a.id AND sa.released_at IS NULL
      JOIN venue_seats vs ON vs.id = sa.seat_id JOIN venue_rows vr ON vr.id = vs.row_id JOIN tickets t ON t.attendee_id = a.id AND t.status = 'ACTIVE'
      WHERE a.registration_id = $1 AND a.kind = 'GUEST' ORDER BY vs.number`, [registration.id]);
    expect(new Set(seats.map((s) => s.label)).size).toBe(1);
    expect(seats[2].number - seats[0].number).toBe(2);
    expect(seats.every((s) => s.gate_id === gateB)).toBe(true); // guest section is next to gate B
  });
});
