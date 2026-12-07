import { pool, one } from '../db';
import { AppError, bad } from '../lib/errors';
import { findGraduate } from '../data/files';
import type { Account } from './portal';

/** Ticket numbers are `<graduate id>-T<n>`, n = 1..6 (2 free + 1 for the rehearsal + up to 3 bought). */
export const TICKET_RE = /^(2\d{8})-T([1-6])$/;

/**
 * Gate scan. One INSERT with ON CONFLICT DO NOTHING: exactly one scan wins, every other one (same moment or later)
 * gets "already used" with the time of the first scan. No read-then-write race.
 */
export async function scanTicket(a: Account, raw: string) {
  if (a.role !== 'ORGANIZER') throw new AppError(403, 'FORBIDDEN', 'Organizers only');
  const no = raw.trim().toUpperCase().replace(/\s/g, '');
  const m = TICKET_RE.exec(no);
  if (!m || !findGraduate(m[1])) throw bad('BAD_TICKET', 'Not a ticket of this ceremony');
  const won = await one<{ scanned_at: string }>(pool,
    `INSERT INTO ticket_scans (ticket_no, scanned_by) VALUES ($1,$2) ON CONFLICT (ticket_no) DO NOTHING RETURNING scanned_at`, [no, a.id]);
  if (won) return { ok: true as const, ticket: no, at: won.scanned_at };
  const first = await one<{ scanned_at: string }>(pool, `SELECT scanned_at FROM ticket_scans WHERE ticket_no=$1`, [no]);
  return { ok: false as const, ticket: no, reason: 'USED' as const, at: first?.scanned_at ?? null };
}
