/**
 * «التقِ بأهلك» (meet your family): family members share their live location from their invite page, and only their
 * graduate reads it. Sharing ends by itself after the ceremony night, and a family member can stop it at any time.
 */
import { pool, q } from '../db';
import { AppError } from '../lib/errors';
import { findGraduate } from '../data/files';
import type { Account } from './portal';

/** Sharing stops counting at the end of the ceremony night (03:00 the next morning, Riyadh time). */
export function shareExpiry(ceremonyDate: string) {
  const d = new Date(`${ceremonyDate}T03:00:00+03:00`); d.setUTCDate(d.getUTCDate() + 1); return d;
}

export async function shareLocation(input: { g: string; guest: string; name: string; lat: number; lng: number; acc?: number }) {
  const grad = findGraduate(input.g);
  if (!grad) throw new AppError(404, 'NOT_FOUND', 'Unknown invitation');
  const exp = shareExpiry(grad.ceremony_date);
  if (Date.now() > exp.getTime()) throw new AppError(410, 'SHARING_ENDED', 'Location sharing ended after the ceremony');
  await q(pool, `INSERT INTO meet_locations (graduate_id, guest, name, lat, lng, accuracy_m, updated_at, expires_at)
    VALUES ($1,$2,$3,$4,$5,$6, now(), $7)
    ON CONFLICT (graduate_id, guest) DO UPDATE SET name=EXCLUDED.name, lat=EXCLUDED.lat, lng=EXCLUDED.lng, accuracy_m=EXCLUDED.accuracy_m, updated_at=now()`,
  [grad.graduate_id, input.guest, input.name, input.lat, input.lng, input.acc == null ? null : Math.round(input.acc), exp.toISOString()]);
  return { ok: true, expires_at: exp.toISOString() };
}

export async function stopSharing(g: string, guest: string) {
  const grad = findGraduate(g);
  if (grad) await q(pool, `DELETE FROM meet_locations WHERE graduate_id=$1 AND guest=$2`, [grad.graduate_id, guest]);
  return { ok: true };
}

/** The graduate's own family positions (never anyone else's). */
export async function familyFor(a: Account) {
  if (a.role !== 'GRAD') throw new AppError(403, 'FORBIDDEN', 'Graduates only');
  const grad = findGraduate(a.student_id);
  if (!grad) return { family: [] };
  const rows = await q<{ guest: string; name: string; lat: number; lng: number; accuracy_m: number | null; updated_at: string }>(pool,
    `SELECT guest, name, lat, lng, accuracy_m, updated_at FROM meet_locations WHERE graduate_id=$1 AND expires_at > now() ORDER BY updated_at DESC`, [grad.graduate_id]);
  return { family: rows.map((r) => ({ ...r, updated_at: new Date(r.updated_at).toISOString() })) };
}
