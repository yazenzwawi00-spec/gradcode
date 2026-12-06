/**
 * Guest tickets in the portal: a graduate invites family (up to guest_tickets from graduates.json),
 * each guest gets a QR link, and the gate team scans it once.
 */
import { pool, one, q, tx } from '../db';
import { decrypt, encrypt, newTicketNo, newToken, normMobile, sha256 } from '../lib/crypto';
import { AppError, bad, conflict, notFound } from '../lib/errors';
import { findGraduate, isFemale } from '../data/files';
import type { Account } from './portal';

export const SCANNER_TEAMS = ['org-1', 'org-3'];
const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;
const CODE_RE = /^GC-[2-9A-HJ-NP-Z]{4}-[2-9A-HJ-NP-Z]{4}$/;

const allowance = (a: Account) => findGraduate(a.student_id)?.guest_tickets ?? 0;

export async function listTickets(a: Account) {
  if (a.role !== 'GRAD') throw new AppError(403, 'FORBIDDEN', 'Graduates only');
  const rows = await q<{ id: string; guest_name: string; mobile: string; relation: string | null; code: string; token_enc: string; used_at: string | null; used_gate: string | null }>(pool,
    `SELECT id, guest_name, mobile, relation, code, token_enc, used_at, used_gate FROM portal_tickets WHERE account_id=$1 AND status='ACTIVE' ORDER BY created_at`, [a.id]);
  return { allowance: allowance(a), tickets: rows.map(({ token_enc, ...r }) => ({ ...r, token: decrypt(token_enc) })) };
}

export async function addTicket(a: Account, input: { guest_name: string; mobile: string; relation?: string | null }) {
  if (a.role !== 'GRAD') throw new AppError(403, 'FORBIDDEN', 'Graduates only');
  const mobile = normMobile(input.mobile);
  if (!/^9665\d{8}$/.test(mobile)) throw bad('BAD_PHONE', 'Mobile number must be a Saudi number like 05xxxxxxxx');
  const max = allowance(a);
  return tx(async (c) => {
    // Lock the graduate's row so two parallel requests cannot both take the last ticket.
    await c.query(`SELECT 1 FROM portal_accounts WHERE id=$1 FOR UPDATE`, [a.id]);
    const { rows: [{ n }] } = await c.query(`SELECT count(*)::int AS n FROM portal_tickets WHERE account_id=$1 AND status='ACTIVE'`, [a.id]);
    if (n >= max) throw conflict('ALLOWANCE_EXCEEDED', `You can invite ${max} guests`, { max });
    const token = newToken();
    try {
      await c.query(`INSERT INTO portal_tickets (account_id, guest_name, mobile, relation, code, token_hash, token_enc) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
        [a.id, input.guest_name.trim(), mobile, input.relation?.trim() || null, newTicketNo(), sha256(token), encrypt(token)]);
    } catch (e) {
      if ((e as { constraint?: string }).constraint === 'portal_tickets_one_per_mobile') throw conflict('DUPLICATE_GUEST', 'This mobile number already has a ticket');
      throw e;
    }
    return { token };
  });
}

export async function cancelTicket(a: Account, id: string) {
  const r = await one(pool, `UPDATE portal_tickets SET status='CANCELLED' WHERE id=$1 AND account_id=$2 AND status='ACTIVE' AND used_at IS NULL RETURNING id`, [id, a.id]);
  if (!r) throw conflict('CANNOT_CANCEL', 'Ticket not found or already used');
}

/** What the guest sees when opening their link. The token is the only credential. */
export async function publicTicket(token: string) {
  if (!TOKEN_RE.test(token)) throw notFound('Ticket');
  const t = await one(pool, `SELECT t.guest_name, t.relation, t.code, t.status, t.used_at, t.used_gate, a.student_id
    FROM portal_tickets t JOIN portal_accounts a ON a.id=t.account_id WHERE t.token_hash=$1`, [sha256(token)]);
  if (!t) throw notFound('Ticket');
  const g = findGraduate(t.student_id);
  return {
    guest_name: t.guest_name, relation: t.relation, code: t.status === 'ACTIVE' ? t.code : null, status: t.status, used_at: t.used_at, used_gate: t.used_gate,
    graduate: g ? { name: g.name, college: g.college, college_code: g.college_code, female: isFemale(g) } : null,
  };
}

/** Pull a token or a typed code out of whatever the camera read. */
export function extract(raw: string): { token?: string; code?: string } {
  const s = raw.trim();
  const m = s.match(/\/t\/([A-Za-z0-9_-]{43})/) ?? s.match(/^([A-Za-z0-9_-]{43})$/);
  if (m) return { token: m[1] };
  const c = s.toUpperCase().replace(/\s/g, '').replace(/^GC-?/, '').replace(/-/g, '');
  if (c.length === 8) { const code = `GC-${c.slice(0, 4)}-${c.slice(4)}`; if (CODE_RE.test(code)) return { code }; }
  return {};
}

/** One scan. The conditional UPDATE makes entry single-use even with two gates scanning the same QR at once. */
export async function scan(a: Account, raw: string, gate: string) {
  if (a.role !== 'ORGANIZER' || !SCANNER_TEAMS.includes(a.team_id ?? '')) throw new AppError(403, 'FORBIDDEN', 'Gate teams only');
  const { token, code } = extract(raw);
  const where = token ? 'token_hash=$1' : 'code=$1';
  const key = token ? sha256(token) : code;
  let result: 'OK' | 'ALREADY_USED' | 'CANCELLED' | 'INVALID' = 'INVALID';
  let t: { id: string; guest_name: string; relation: string | null; used_at: string | null; used_gate: string | null; student_id: string } | undefined;
  if (key) {
    t = await one(pool, `UPDATE portal_tickets t SET used_at=now(), used_gate=$2, used_by=$3 FROM portal_accounts a
      WHERE a.id=t.account_id AND t.${where} AND t.status='ACTIVE' AND t.used_at IS NULL
      RETURNING t.id, t.guest_name, t.relation, t.used_at, t.used_gate, a.student_id`, [key, gate, a.id]);
    if (t) result = 'OK';
    else {
      t = await one(pool, `SELECT t.id, t.guest_name, t.relation, t.used_at, t.used_gate, t.status, a.student_id FROM portal_tickets t JOIN portal_accounts a ON a.id=t.account_id WHERE t.${where}`, [key]);
      if (t) result = (t as unknown as { status: string }).status === 'CANCELLED' ? 'CANCELLED' : 'ALREADY_USED';
    }
  }
  await q(pool, `INSERT INTO portal_scan_logs (ticket_id, scanner_id, gate, result) VALUES ($1,$2,$3,$4)`, [t?.id ?? null, a.id, gate, result]);
  const g = t ? findGraduate(t.student_id) : null;
  return { result, guest_name: t?.guest_name ?? null, relation: t?.relation ?? null, used_at: t?.used_at ?? null, used_gate: t?.used_gate ?? null, graduate: g?.name ?? null };
}

export async function gateStats(a: Account) {
  if (!SCANNER_TEAMS.includes(a.team_id ?? '')) throw new AppError(403, 'FORBIDDEN', 'Gate teams only');
  const r = await one<{ inside: number; issued: number }>(pool,
    `SELECT count(*) FILTER (WHERE used_at IS NOT NULL)::int AS inside, count(*)::int AS issued FROM portal_tickets WHERE status='ACTIVE'`);
  return r!;
}
