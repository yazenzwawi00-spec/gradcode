import QRCode from 'qrcode';
import { pool, one, q, tx } from '../db';
import { sha256 } from '../lib/crypto';
import { AppError, bad, notFound } from '../lib/errors';
import { addGuest, cancelAttendee, ticketUrl } from './tickets';
import { journeyContent } from './journey';
import { pathForAttendee } from '@/lib/journey';
import type { z } from 'zod';
import type { GuestInput } from './attendees';

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const checkToken = (t: string) => { if (!TOKEN_RE.test(t)) throw notFound('Ticket'); return t; };

/** Ticket page data. The URL token is the only credential; nothing sequential or personal is in the QR. */
export async function publicTicket(token: string) {
  checkToken(token);
  const t = await one(pool, `SELECT t.id, t.ticket_no, t.status, t.checked_in_at, t.event_id,
      a.id AS attendee_id, a.full_name, a.kind, a.relationship, st.full_name AS student_name, st.full_name_ar AS student_name_ar, st.honors,
      g.code AS gate_code, g.name AS gate_name, g.name_ar AS gate_name_ar, g.x AS gate_x, g.y AS gate_y,
      sec.id AS section_id, sec.code AS section, sec.name AS section_name, sec.name_ar AS section_name_ar, vr.label AS row, vs.number AS seat
    FROM tickets t JOIN attendees a ON a.id = t.attendee_id JOIN registrations r ON r.id = a.registration_id
    JOIN students st ON st.id = r.student_id
    LEFT JOIN entrance_gates g ON g.id = t.gate_id
    LEFT JOIN seating_assignments sa ON sa.attendee_id = a.id AND sa.released_at IS NULL
    LEFT JOIN venue_seats vs ON vs.id = sa.seat_id LEFT JOIN venue_rows vr ON vr.id = vs.row_id LEFT JOIN venue_sections sec ON sec.id = vs.section_id
    WHERE t.token_hash = $1`, [sha256(token)]);
  if (!t) throw notFound('Ticket');
  const live = ['ACTIVE', 'CHECKED_IN', 'PENDING'].includes(t.status);
  const url = ticketUrl(token);
  // Revoked/cancelled tickets never render a QR, so an old screenshot is useless.
  const qr = live ? await QRCode.toString(url, { type: 'svg', errorCorrectionLevel: 'M', margin: 1, color: { dark: '#0b2a1d', light: '#ffffff' } }) : null;
  const journey = await journeyContent(t.event_id);
  const { event_id, attendee_id, id, ...ticket } = t;
  return { ticket: { ...ticket, url, qr }, path: pathForAttendee(t.kind, t.honors), ...journey };
}

async function regByInvite(token: string) {
  checkToken(token);
  const r = await one(pool, `SELECT r.id, r.event_id, r.status, r.guest_allowance, r.guests_reserved, st.full_name AS student_name,
      st.full_name_ar AS student_name_ar, st.student_no, st.honors, e.guest_deadline, e.status AS event_status
    FROM registrations r JOIN students st ON st.id = r.student_id JOIN events e ON e.id = r.event_id WHERE r.invite_token_hash = $1`, [sha256(token)]);
  if (!r) throw notFound('Invitation');
  return r;
}

/** The graduate's invitation page: their own ticket + their guest list, with ticket links to share. */
export async function publicInvite(token: string) {
  const r = await regByInvite(token);
  const people = await q(pool, `SELECT a.id, a.kind, a.full_name, a.relationship, a.status, a.mobile, t.ticket_no, t.status AS ticket_status, t.token_enc
    FROM attendees a LEFT JOIN tickets t ON t.attendee_id = a.id AND t.status IN ('ACTIVE','CHECKED_IN','PENDING')
    WHERE a.registration_id = $1 AND a.status = 'ACTIVE' ORDER BY a.kind DESC, a.created_at`, [r.id]);
  const { decrypt } = await import('../lib/crypto');
  const mask = (m: string | null) => (m ? m.replace(/\d(?=\d{3})/g, '•') : null);
  const journey = await journeyContent(r.event_id);
  return {
    registration: {
      status: r.status, guest_allowance: r.guest_allowance, guests_reserved: r.guests_reserved,
      student_name: r.student_name, student_name_ar: r.student_name_ar, guest_deadline: r.guest_deadline,
      can_edit: r.status === 'ACTIVE' && r.event_status === 'PUBLISHED' && new Date() <= new Date(r.guest_deadline),
    },
    people: people.map(({ token_enc, mobile, ...p }) => ({ ...p, mobile: mask(mobile), ticket_url: token_enc ? ticketUrl(decrypt(token_enc)) : null })),
    path: pathForAttendee('STUDENT', r.honors),
    ...journey,
  };
}

export async function publicAddGuest(token: string, g: z.infer<typeof GuestInput>, ip: string) {
  const r = await regByInvite(token);
  return tx(async (c) => {
    const out = await addGuest(c, r.id, g, { id: null, ip }, { enforceDeadline: true });
    return { full_name: out.attendee.full_name, ticket_no: out.ticket.ticket_no, ticket_url: out.ticket.url };
  });
}

export async function publicCancelGuest(token: string, attendeeId: string, ip: string) {
  const r = await regByInvite(token);
  if (new Date() > new Date(r.guest_deadline)) throw bad('DEADLINE_PASSED', 'The guest reservation deadline has passed. Contact the registration desk.');
  return tx(async (c) => {
    const a = await one(c, 'SELECT registration_id, kind FROM attendees WHERE id = $1', [attendeeId]);
    if (!a || a.registration_id !== r.id) throw notFound('Guest');
    if (a.kind !== 'GUEST') throw new AppError(400, 'NOT_GUEST', 'Only guests can be cancelled here');
    await cancelAttendee(c, attendeeId, 'Cancelled by graduate', { id: null, ip });
    return { ok: true };
  });
}
