/**
 * Portal for graduates and organizers: eligibility check, sign-up, login, team space.
 * Eligibility comes from the data files; accounts, sessions, chat and task ticks live in Postgres.
 */
import { pool, one, q } from '../db';
import { hashPassword, newToken, normMobile, sha256, verifyPassword } from '../lib/crypto';
import { AppError, bad, conflict } from '../lib/errors';
import { findGraduate, graduates, isFemale, isOrganizer, normId, organizers, teams } from '../data/files';
import { demoGrads, demoPool } from '@/lib/demo';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { config, HAS_DB } from '../config';

/*
 * Sessions. With a real database a session is a random token stored hashed in portal_sessions.
 * Without one (in-memory fallback on a serverless host), each request may reach a different server instance with its
 * own memory, so the session is a signed token that carries the account itself, and the account row is re-created
 * on whichever instance reads it.
 */
const SECRET = config.SESSION_SECRET ?? 'gradcode-demo-session-v1';
const sign = (body: string) => createHmac('sha256', SECRET).update(body).digest('base64url');
async function newSession(a: Account, days: number): Promise<string> {
  let token = newToken();
  if (!HAS_DB) {
    const body = Buffer.from(JSON.stringify({ a, exp: Date.now() + days * 86400_000, n: token.slice(0, 8) })).toString('base64url');
    token = `m.${body}.${sign(body)}`;
  }
  await q(pool, `INSERT INTO portal_sessions (token_hash, account_id, expires_at) VALUES ($1,$2, now() + make_interval(days => $3))`, [sha256(token), a.id, days]);
  return token;
}
async function memorySession(token: string): Promise<Account | null> {
  const [, body, mac] = token.split('.');
  if (!body || !mac) return null;
  const want = Buffer.from(sign(body)); const got = Buffer.from(mac);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const { a, exp } = JSON.parse(Buffer.from(body, 'base64url').toString()) as { a: Account; exp: number };
  if (Date.now() > exp) return null;
  // This instance knows the account: then its own session list decides (logout and password reset revoke here).
  if (await one(pool, `SELECT 1 FROM portal_accounts WHERE id=$1`, [a.id])) {
    return (await one(pool, `SELECT 1 FROM portal_sessions WHERE token_hash=$1 AND expires_at > now()`, [sha256(token)])) ? a : null;
  }
  await q(pool, `INSERT INTO portal_accounts (id, role, student_id, phone, first_name, last_name, password_hash, team_id)
    VALUES ($1,$2,$3,$4,$5,$6,'none',$7) ON CONFLICT DO NOTHING`, [a.id, a.role, a.student_id, a.phone, a.first_name, a.last_name, a.team_id]);
  await q(pool, `INSERT INTO portal_sessions (token_hash, account_id, expires_at) VALUES ($1,$2,to_timestamp($3::double precision / 1000)) ON CONFLICT DO NOTHING`, [sha256(token), a.id, exp]).catch(() => {});
  return a;
}

export type PortalRole = 'GRAD' | 'ORGANIZER';
export interface Account { id: string; role: PortalRole; student_id: string; phone: string; first_name: string; last_name: string; team_id: string | null }
const SESSION_DAYS = 14;
export const PORTAL_COOKIE = 'gc_portal';


/** Step 1: is this ID on the list, and does it already have an account? */
export async function check(role: PortalRole, rawId: string) {
  const id = normId(rawId);
  if (!/^2\d{8}$/.test(id)) throw bad('BAD_ID', 'Student ID is 9 digits and starts with 2');
  const eligible = role === 'GRAD' ? !!findGraduate(id) : isOrganizer(id);
  if (!eligible) return { id, eligible: false, hasAccount: false, first_name: null, last_name: null };
  const acc = await one(pool, `SELECT 1 FROM portal_accounts WHERE role=$1 AND student_id=$2`, [role, id]);
  // Graduates: the name comes from the list, so sign-up does not ask for it again.
  const parts = role === 'GRAD' ? (findGraduate(id)?.name ?? '').trim().split(/\s+/) : [];
  return { id, eligible: true, hasAccount: !!acc, first_name: parts[0] || null, last_name: parts.length > 1 ? parts[parts.length - 1] : null };
}

export async function signup(input: { role: PortalRole; student_id: string; phone: string; first_name: string; last_name: string; password: string; team_id?: string | null }) {
  const id = normId(input.student_id);
  const c = await check(input.role, id);
  if (!c.eligible) throw new AppError(403, 'NOT_ELIGIBLE', input.role === 'GRAD' ? 'Not on the graduates list' : 'Not on the organizers list');
  if (input.role === 'GRAD' && c.first_name) { input = { ...input, first_name: c.first_name, last_name: c.last_name ?? input.last_name }; }
  if (!input.first_name.trim() || !input.last_name.trim()) throw bad('NAME_REQUIRED', 'First and last name are required');
  const phone = normMobile(input.phone);
  if (!/^9665\d{8}$/.test(phone)) throw bad('BAD_PHONE', 'Mobile number must be a Saudi number like 05xxxxxxxx');
  if (input.password.length < 8) throw bad('WEAK_PASSWORD', 'Password must be at least 8 characters');
  let team: string | null = null;
  if (input.role === 'ORGANIZER') {
    team = input.team_id ?? null;
    if (!team || !teams().teams.some((t) => t.id === team)) throw bad('BAD_TEAM', 'Choose your team');
  }
  try {
    const acc = await one<Account>(pool,
      `INSERT INTO portal_accounts (role, student_id, phone, first_name, last_name, password_hash, team_id)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, role, student_id, phone, first_name, last_name, team_id`,
      [input.role, id, phone, input.first_name.trim(), input.last_name.trim(), await hashPassword(input.password), team]);
    return acc!;
  } catch (e) {
    if ((e as { constraint?: string }).constraint === 'portal_one_account') throw conflict('ACCOUNT_EXISTS', 'An account already exists for this ID, please log in');
    throw e;
  }
}

export async function login(role: PortalRole, rawId: string, password: string) {
  const id = normId(rawId);
  const row = await one<Account & { password_hash: string }>(pool, `SELECT * FROM portal_accounts WHERE role=$1 AND student_id=$2`, [role, id]);
  // Same error for unknown ID and wrong password.
  if (!row || !(await verifyPassword(password, row.password_hash))) throw new AppError(401, 'BAD_LOGIN', 'Wrong ID or password');
  const token = await newSession(strip(row), SESSION_DAYS);
  return { token, account: strip(row), maxAge: SESSION_DAYS * 86400 };
}

export async function logout(token: string | undefined) {
  if (token) await q(pool, `DELETE FROM portal_sessions WHERE token_hash=$1`, [sha256(token)]);
}

export async function accountFromToken(token: string | undefined): Promise<Account | null> {
  if (!token) return null;
  if (token.startsWith('m.')) return HAS_DB ? null : memorySession(token);
  return (await one<Account>(pool,
    `SELECT a.id, a.role, a.student_id, a.phone, a.first_name, a.last_name, a.team_id
     FROM portal_sessions s JOIN portal_accounts a ON a.id = s.account_id WHERE s.token_hash=$1 AND s.expires_at > now()`, [sha256(token)])) ?? null;
}

/** What the signed-in person sees: a graduate gets their journey record, an organizer their team. */
export function profile(a: Account) {
  if (a.role === 'GRAD') {
    const g = findGraduate(a.student_id);
    return { account: a, graduate: g ? { ...g, female: isFemale(g) } : null };
  }
  return { account: a, graduate: null };
}

export async function teamSpace(a: Account) {
  if (a.role !== 'ORGANIZER' || !a.team_id) throw new AppError(403, 'FORBIDDEN', 'Organizers only');
  const done = await q<{ task_id: string; by: string; done_at: string }>(pool,
    `SELECT d.task_id, a.first_name || ' ' || a.last_name AS by, d.done_at FROM team_task_done d JOIN portal_accounts a ON a.id=d.account_id WHERE d.team_id=$1`, [a.team_id]);
  const members = await q<{ name: string }>(pool, `SELECT first_name || ' ' || last_name AS name FROM portal_accounts WHERE team_id=$1 ORDER BY created_at`, [a.team_id]);
  return { done, members: members.map((m) => m.name) };
}

export async function messages(a: Account, afterId = 0) {
  if (!a.team_id) throw new AppError(403, 'FORBIDDEN', 'Organizers only');
  return q<{ id: string; body: string; at: string; name: string; mine: boolean }>(pool,
    `SELECT m.id, m.body, m.created_at AS at, p.first_name || ' ' || p.last_name AS name, (m.account_id = $2) AS mine
     FROM team_messages m JOIN portal_accounts p ON p.id = m.account_id
     WHERE m.team_id=$1 AND m.id > $3 ORDER BY m.id DESC LIMIT 100`, [a.team_id, a.id, afterId]).then((r) => r.reverse());
}

export async function postMessage(a: Account, body: string) {
  if (!a.team_id) throw new AppError(403, 'FORBIDDEN', 'Organizers only');
  const text = body.trim().slice(0, 500);
  if (!text) throw bad('EMPTY', 'Message is empty');
  await q(pool, `INSERT INTO team_messages (team_id, account_id, body) VALUES ($1,$2,$3)`, [a.team_id, a.id, text]);
}

export async function setTask(a: Account, taskId: string, done: boolean) {
  const team = teams().teams.find((t) => t.id === a.team_id);
  if (!team || !team.tasks.some((t) => t.id === taskId)) throw bad('BAD_TASK', 'Unknown task');
  if (done) await q(pool, `INSERT INTO team_task_done (team_id, task_id, account_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING`, [team.id, taskId, a.id]);
  else await q(pool, `DELETE FROM team_task_done WHERE team_id=$1 AND task_id=$2`, [team.id, taskId]);
}

function strip(r: Account & { password_hash?: string }): Account {
  const { password_hash: _p, ...rest } = r as Account & { password_hash?: string; created_at?: string };
  delete (rest as { created_at?: string }).created_at;
  return rest;
}

/** Forgot password: the ID and the mobile used at signup must match, then the password is replaced and old sessions end. */
export async function resetPassword(role: PortalRole, rawId: string, rawPhone: string, password: string) {
  const id = normId(rawId);
  const phone = normMobile(rawPhone);
  if (password.length < 8) throw bad('WEAK_PASSWORD', 'Password must be at least 8 characters');
  const row = await one<{ id: string }>(pool, `SELECT id FROM portal_accounts WHERE role=$1 AND student_id=$2 AND phone=$3`, [role, id, phone]);
  if (!row) throw new AppError(401, 'BAD_RESET', 'ID and mobile do not match an account');
  await q(pool, `UPDATE portal_accounts SET password_hash=$2 WHERE id=$1`, [row.id, await hashPassword(password)]);
  await q(pool, `DELETE FROM portal_sessions WHERE account_id=$1`, [row.id]);
  return { ok: true };
}

/**
 * Demo mode: enter as one of the fictional demo graduates or the first demo organizer, with no phone or password.
 * Only those listed IDs work (never a real one), sessions last one day, and DEMO_MODE=off turns it off on the real day.
 */
export function demoIds() {
  return { GRAD: [...new Set([...demoGrads(graduates() as never).map((g) => g.id), ...demoPool(graduates() as never).map((g) => g.id)])], ORGANIZER: [organizers()[0]?.student_id].filter(Boolean) as string[] };
}
export async function demoLogin(role: PortalRole, rawId?: string) {
  if (process.env.DEMO_MODE === 'off') throw new AppError(403, 'DEMO_OFF', 'Demo mode is off');
  const ids = demoIds()[role];
  const id = normId(rawId ?? ids[0] ?? '');
  if (!ids.includes(id)) throw new AppError(403, 'NOT_DEMO', 'Not a demo account');
  let row = await one<Account>(pool, `SELECT id, role, student_id, phone, first_name, last_name, team_id FROM portal_accounts WHERE role=$1 AND student_id=$2`, [role, id]);
  if (!row) {
    const parts = role === 'GRAD' ? (findGraduate(id)?.name ?? '').trim().split(/\s+/) : ['منظم', 'تجريبي'];
    row = await signup({ role, student_id: id, phone: '0500000000', first_name: parts[0] || 'تجريبي', last_name: parts[parts.length - 1] || 'تجريبي', password: newToken(), team_id: role === 'ORGANIZER' ? teams().teams[0]?.id : null });
  }
  const token = await newSession(row, 1);
  return { token, account: row, maxAge: 86400 };
}
