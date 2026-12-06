import { z } from 'zod';
import { pool, one, q } from '../db';
import { config } from '../config';
import { hashPassword, newToken, sha256, verifyPassword } from '../lib/crypto';
import { AppError, bad, notFound } from '../lib/errors';
import { audit, type Actor } from '../lib/audit';
import { ROLES } from '../lib/rbac';

// A valid hash of a random password, used so unknown emails cost the same time as known ones.
let dummyHash: Promise<string> | null = null;

export async function login(email: string, password: string, meta: { ip: string; ua: string | null }) {
  const u = await one(pool, 'SELECT * FROM users WHERE email = $1 AND active', [email]);
  dummyHash ??= hashPassword(newToken());
  const ok = await verifyPassword(password, u?.password_hash ?? (await dummyHash));
  if (!u || !ok) {
    await audit(pool, { id: null, ip: meta.ip }, 'auth.login_failed', 'user', u?.id ?? null, { email });
    throw new AppError(401, 'BAD_CREDENTIALS', 'Wrong email or password');
  }
  const token = newToken();
  await pool.query(`INSERT INTO sessions(user_id, token_hash, expires_at, ip, user_agent) VALUES ($1,$2, now() + make_interval(hours => $3), $4, $5)`,
    [u.id, sha256(token), config.SESSION_HOURS, meta.ip, meta.ua]);
  await audit(pool, { id: u.id, ip: meta.ip }, 'auth.login', 'user', u.id);
  return { token, user: { id: u.id, email: u.email, full_name: u.full_name, role: u.role } };
}

export async function logout(token: string) {
  await pool.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]);
}

export const listUsers = () => q(pool, 'SELECT id, email, full_name, role, active, created_at FROM users ORDER BY role, full_name');

export const NewUser = z.object({
  email: z.string().trim().email(), full_name: z.string().trim().min(2).max(200), role: z.enum(ROLES),
  password: z.string().min(10, 'At least 10 characters').max(200),
});
export async function createUser(b: z.infer<typeof NewUser>, actor: Actor) {
  const u = await one(pool, 'INSERT INTO users(email, full_name, role, password_hash) VALUES ($1,$2,$3,$4) RETURNING id, email, full_name, role, active',
    [b.email, b.full_name, b.role, await hashPassword(b.password)]);
  await audit(pool, actor, 'user.create', 'user', u.id, { email: b.email, role: b.role });
  return u;
}

export const UserPatch = z.object({ role: z.enum(ROLES).optional(), active: z.boolean().optional(), password: z.string().min(10).max(200).optional() });
export async function updateUser(id: string, b: z.infer<typeof UserPatch>, actor: Actor) {
  if (id === actor.id && (b.active === false || (b.role && b.role !== 'SUPER_ADMIN'))) throw bad('SELF_LOCKOUT', 'You cannot demote or disable yourself');
  const u = await one(pool, `UPDATE users SET role = COALESCE($2, role), active = COALESCE($3, active), password_hash = COALESCE($4, password_hash)
    WHERE id = $1 RETURNING id, email, full_name, role, active`, [id, b.role ?? null, b.active ?? null, b.password ? await hashPassword(b.password) : null]);
  if (!u) throw notFound('User');
  // Force re-login after a security-relevant change.
  if (b.active === false || b.password || b.role) await pool.query('DELETE FROM sessions WHERE user_id = $1', [id]);
  await audit(pool, actor, 'user.update', 'user', id, { role: b.role, active: b.active, password_changed: !!b.password });
  return u;
}

export const AuditFilter = z.object({
  event_id: z.string().uuid().optional(), action: z.string().max(60).optional(), entity: z.string().max(40).optional(),
  page: z.coerce.number().int().min(1).default(1), page_size: z.coerce.number().int().min(1).max(200).default(50),
});
export async function listAudit(f: z.infer<typeof AuditFilter>) {
  const w: string[] = ['true']; const p: unknown[] = [];
  const P = (v: unknown) => { p.push(v); return `$${p.length}`; };
  if (f.event_id) w.push(`(al.event_id = ${P(f.event_id)} OR al.event_id IS NULL)`);
  if (f.action) w.push(`al.action ILIKE ${P(f.action + '%')}`);
  if (f.entity) w.push(`al.entity = ${P(f.entity)}`);
  const [{ total }] = await q(pool, `SELECT count(*) AS total FROM audit_logs al WHERE ${w.join(' AND ')}`, p);
  const rows = await q(pool, `SELECT al.id, al.action, al.entity, al.entity_id, al.data, al.ip, al.created_at, u.full_name AS actor_name, u.role AS actor_role
    FROM audit_logs al LEFT JOIN users u ON u.id = al.actor_id WHERE ${w.join(' AND ')} ORDER BY al.id DESC
    LIMIT ${f.page_size} OFFSET ${(f.page - 1) * f.page_size}`, p);
  return { total, rows };
}

export async function listNotifications(eventId: string) {
  return q(pool, `SELECT n.id, n.channel, n.to_address, n.template, n.body, n.status, n.provider, n.error, n.created_at, a.full_name
    FROM notifications n LEFT JOIN attendees a ON a.id = n.attendee_id WHERE n.event_id = $1 ORDER BY n.created_at DESC LIMIT 200`, [eventId]);
}
