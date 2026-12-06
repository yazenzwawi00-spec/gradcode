import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { config } from '../config';

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number, opts: object) => Promise<Buffer>;
// Checked when first used, so the journey (which needs no tokens) deploys without it.
function key() {
  if (process.env.NODE_ENV === 'production' && /^0+$/.test(config.TOKEN_KEY)) throw new Error('TOKEN_KEY must be set to a random 64-char hex string in production');
  return Buffer.from(config.TOKEN_KEY, 'hex');
}

/** 256-bit random token, URL safe. Unguessable: 2^256 possibilities. */
export const newToken = () => randomBytes(32).toString('base64url');
export const sha256 = (s: string) => createHash('sha256').update(s).digest();

/** AES-256-GCM so tokens can be re-sent to their owner, but a DB leak alone does not reveal them. */
export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(plain, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString('base64url')).join('.');
}
export function decrypt(enc: string): string {
  const [iv, tag, body] = enc.split('.').map((p) => Buffer.from(p, 'base64url'));
  const d = createDecipheriv('aes-256-gcm', key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString('utf8');
}

/** Random ticket number like GC-7K3M-9QXA. Alphabet avoids 0/O/1/I confusion. */
const ALPHA = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export function newTicketNo(): string {
  const b = randomBytes(8);
  const s = [...b].map((x) => ALPHA[x % 32]).join('');
  return `GC-${s.slice(0, 4)}-${s.slice(4)}`;
}

// Password hashing with scrypt (memory-hard). Format: scrypt$N$salt$hash
const N = 16384;
export async function hashPassword(pw: string): Promise<string> {
  const salt = randomBytes(16);
  const h = await scrypt(pw, salt, 64, { N, r: 8, p: 1 });
  return `scrypt$${N}$${salt.toString('base64')}$${h.toString('base64')}`;
}
export async function verifyPassword(pw: string, stored: string): Promise<boolean> {
  const [alg, n, salt, hash] = stored.split('$');
  if (alg !== 'scrypt') return false;
  const expected = Buffer.from(hash, 'base64');
  const h = await scrypt(pw, Buffer.from(salt, 'base64'), expected.length, { N: Number(n), r: 8, p: 1 });
  return timingSafeEqual(h, expected);
}

export const normMobile = (m: string) => {
  let d = m.replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('05') && d.length === 10) d = '966' + d.slice(1); // Saudi local → international
  return d;
};
