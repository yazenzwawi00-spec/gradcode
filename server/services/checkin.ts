import { one, tx } from '../db';
import { sha256 } from '../lib/crypto';
import { audit } from '../lib/audit';
import { bad } from '../lib/errors';

export type ScanResult = 'APPROVED' | 'OVERRIDE_APPROVED' | 'ALREADY_USED' | 'CANCELLED' | 'REVOKED' | 'EXPIRED' | 'INVALID' | 'WRONG_EVENT' | 'EARLY' | 'LATE';
export const COLOR: Record<ScanResult, 'green' | 'red' | 'yellow'> = {
  APPROVED: 'green', OVERRIDE_APPROVED: 'green',
  ALREADY_USED: 'red', CANCELLED: 'red', REVOKED: 'red', EXPIRED: 'red', INVALID: 'red', WRONG_EVENT: 'red',
  EARLY: 'yellow', LATE: 'yellow',
};

export interface ScanInput {
  eventId: string;
  token?: string;          // raw token from QR
  ticketId?: string;       // manual lookup path
  gateId: string | null;
  device: string | null;
  userId: string;
  ip?: string;
  override?: { reason: string; allowed: boolean };   // supervisor exception
  now?: Date;              // tests only
}

/** Pull the token out of whatever the scanner read: a full ticket URL or the bare token. */
export function extractToken(raw: string): string | null {
  const s = raw.trim();
  const m = s.match(/\/t\/([A-Za-z0-9_-]{43})(?:[/?#]|$)/);
  if (m) return m[1];
  return /^[A-Za-z0-9_-]{43}$/.test(s) ? s : null;
}

/**
 * The single, atomic check-in operation.
 * 1. SELECT ... FOR UPDATE locks the ticket row, so two scanners on the same ticket run one after the other.
 * 2. The second scanner then sees status CHECKED_IN and gets "Already used".
 * 3. As a last line of defence, check_in_records.ticket_id is UNIQUE, so a second success is impossible
 *    even if this code had a bug.
 */
export async function scanTicket(inp: ScanInput) {
  const now = inp.now ?? new Date();
  if (inp.override && !inp.override.allowed) throw bad('FORBIDDEN_OVERRIDE', 'Only a supervisor can approve exceptions');
  return tx(async (c) => {
    const where = inp.token ? 't.token_hash = $1' : 't.id = $1';
    const key = inp.token ? sha256(inp.token) : inp.ticketId;
    const t = key ? await one(c, `
      SELECT t.id, t.event_id, t.status, t.ticket_no, t.checked_in_at, t.gate_id AS assigned_gate_id,
             a.id AS attendee_id, a.full_name, a.kind, a.needs_accessible,
             st.full_name AS student_name, st.student_no,
             e.name AS event_name, e.status AS event_status, e.entrance_opens_at, e.starts_at, e.late_policy, e.late_grace_minutes
      FROM tickets t JOIN attendees a ON a.id = t.attendee_id
      JOIN registrations r ON r.id = a.registration_id JOIN students st ON st.id = r.student_id
      JOIN events e ON e.id = t.event_id
      WHERE ${where} FOR UPDATE OF t`, [key]) : undefined;

    const log = async (result: ScanResult, detail?: string) => {
      await c.query(`INSERT INTO ticket_scan_logs(event_id, ticket_id, gate_id, scanned_by, device, result, detail) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [inp.eventId, t?.id ?? null, inp.gateId, inp.userId, inp.device, result, detail ?? null]);
    };
    const seat = t ? await one(c, `SELECT sec.code AS section, sec.name AS section_name, sec.name_ar AS section_name_ar, r.label AS row, vs.number AS seat
      FROM seating_assignments sa JOIN venue_seats vs ON vs.id = sa.seat_id JOIN venue_rows r ON r.id = vs.row_id
      JOIN venue_sections sec ON sec.id = vs.section_id WHERE sa.attendee_id = $1 AND sa.released_at IS NULL`, [t.attendee_id]) : null;
    const gate = t?.assigned_gate_id ? await one(c, 'SELECT code, name, name_ar FROM entrance_gates WHERE id = $1', [t.assigned_gate_id]) : null;
    const info = t ? {
      ticket_id: t.id, ticket_no: t.ticket_no, name: t.full_name, kind: t.kind, student_name: t.student_name,
      student_no: t.student_no, needs_accessible: t.needs_accessible, seat: seat ?? null, assigned_gate: gate,
    } : null;
    const done = async (result: ScanResult, extra: object = {}, detail?: string) => {
      await log(result, detail);
      return { result, color: COLOR[result], attendee: info, ...extra };
    };

    if (!t) return done('INVALID');
    if (t.event_id !== inp.eventId) return done('WRONG_EVENT', { other_event: t.event_name });
    if (t.status === 'CHECKED_IN') {
      const orig = await one(c, `SELECT ci.created_at, g.code AS gate_code, g.name AS gate_name, g.name_ar AS gate_name_ar, u.full_name AS staff
        FROM check_in_records ci LEFT JOIN entrance_gates g ON g.id = ci.gate_id LEFT JOIN users u ON u.id = ci.scanned_by WHERE ci.ticket_id = $1`, [t.id]);
      return done('ALREADY_USED', { original: orig });
    }
    if (t.status === 'CANCELLED' || t.event_status === 'CANCELLED') return done('CANCELLED');
    if (t.status === 'REVOKED') return done('REVOKED');
    if (t.status === 'EXPIRED' || t.event_status === 'COMPLETED') return done('EXPIRED');
    if (t.status !== 'ACTIVE') return done('INVALID', {}, `status ${t.status}`);

    // Scenario D / E: time rules. Never cancel the ticket, just hold for verification.
    if (!inp.override) {
      if (now < new Date(t.entrance_opens_at)) return done('EARLY', { opens_at: t.entrance_opens_at });
      const lateAfter = new Date(new Date(t.starts_at).getTime() + t.late_grace_minutes * 60_000);
      if (now > lateAfter && t.late_policy === 'MANUAL') return done('LATE', { started_at: t.starts_at });
    }

    const upd = await c.query(`UPDATE tickets SET status='CHECKED_IN', checked_in_at=$2 WHERE id=$1 AND status='ACTIVE'`, [t.id, now]);
    if (upd.rowCount !== 1) return done('ALREADY_USED'); // cannot happen under the row lock; defensive
    await c.query(`INSERT INTO check_in_records(event_id, ticket_id, attendee_id, gate_id, scanned_by, device, override_reason, created_at)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [inp.eventId, t.id, t.attendee_id, inp.gateId, inp.userId, inp.device, inp.override?.reason ?? null, now]);
    const result: ScanResult = inp.override ? 'OVERRIDE_APPROVED' : 'APPROVED';
    if (inp.override) await audit(c, { id: inp.userId, ip: inp.ip }, 'checkin.override', 'ticket', t.id, { reason: inp.override.reason }, inp.eventId);
    return done(result);
  });
}
