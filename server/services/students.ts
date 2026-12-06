import { z } from 'zod';
import { pool, one, q, tx } from '../db';
import { bad, notFound } from '../lib/errors';
import { audit, type Actor } from '../lib/audit';
import { parseCsv } from '../lib/csvparse';

export const StudentInput = z.object({
  student_no: z.string().trim().regex(/^[A-Za-z0-9-]{3,20}$/, 'Letters, digits and dashes, 3 to 20 characters'),
  full_name: z.string().trim().min(2).max(200),
  full_name_ar: z.string().trim().max(200).optional().nullable(),
  email: z.string().trim().email(),
  mobile: z.string().trim().max(30).optional().nullable(),
  college: z.string().trim().min(1).max(120),
  department: z.string().trim().min(1).max(120),
  program: z.string().trim().min(1).max(120),
  batch: z.string().trim().min(1).max(50),
  eligibility: z.enum(['ELIGIBLE', 'PENDING', 'INELIGIBLE']).default('ELIGIBLE'),
  honors: z.boolean().default(false),
});
export type StudentInput = z.infer<typeof StudentInput>;
const COLS = Object.keys(StudentInput.shape) as (keyof StudentInput)[];

export const StudentFilter = z.object({
  search: z.string().max(100).optional(),
  college: z.string().max(120).optional(),
  department: z.string().max(120).optional(),
  eligibility: z.enum(['ELIGIBLE', 'PENDING', 'INELIGIBLE']).optional(),
  event_id: z.string().uuid().optional(),
  registered: z.enum(['yes', 'no']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().int().min(1).max(500).default(25),
});
export type StudentFilter = z.infer<typeof StudentFilter>;

function where(f: StudentFilter) {
  const w = ['s.deleted_at IS NULL'];
  const p: unknown[] = [];
  const P = (v: unknown) => { p.push(v); return `$${p.length}`; };
  if (f.search) { const k = P(`%${f.search}%`); w.push(`(s.student_no ILIKE ${k} OR s.full_name ILIKE ${k} OR s.full_name_ar ILIKE ${k} OR s.email ILIKE ${k} OR s.mobile ILIKE ${k})`); }
  if (f.college) w.push(`s.college = ${P(f.college)}`);
  if (f.department) w.push(`s.department = ${P(f.department)}`);
  if (f.eligibility) w.push(`s.eligibility = ${P(f.eligibility)}`);
  let join = '';
  if (f.event_id) {
    join = `LEFT JOIN registrations r ON r.student_id = s.id AND r.event_id = ${P(f.event_id)}`;
    if (f.registered === 'yes') w.push(`r.status = 'ACTIVE'`);
    if (f.registered === 'no') w.push(`(r.id IS NULL OR r.status <> 'ACTIVE')`);
  }
  return { sql: w.join(' AND '), join, p };
}

export async function listStudents(f: StudentFilter) {
  const { sql, join, p } = where(f);
  const regCols = f.event_id ? ', r.id AS registration_id, r.status AS registration_status, r.guest_allowance, r.guests_reserved' : '';
  const [{ total }] = await q(pool, `SELECT count(*) AS total FROM students s ${join} WHERE ${sql}`, p);
  const rows = await q(pool, `SELECT s.* ${regCols} FROM students s ${join} WHERE ${sql} ORDER BY s.full_name
    LIMIT ${f.page_size} OFFSET ${(f.page - 1) * f.page_size}`, p);
  return { total, rows, page: f.page, page_size: f.page_size };
}

export async function exportStudents(f: StudentFilter, actor: Actor) {
  const { sql, join, p } = where(f);
  const regCols = f.event_id ? ', r.status AS registration_status, r.guest_allowance, r.guests_reserved' : '';
  const rows = await q(pool, `SELECT ${COLS.map((c) => 's.' + c).join(',')} ${regCols} FROM students s ${join} WHERE ${sql} ORDER BY s.student_no`, p);
  await audit(pool, actor, 'student.export', 'student', null, { filters: f, count: rows.length });
  return rows;
}

export async function facets() {
  return {
    colleges: (await q(pool, 'SELECT DISTINCT college FROM students WHERE deleted_at IS NULL ORDER BY 1')).map((r) => r.college),
    departments: await q(pool, 'SELECT DISTINCT college, department FROM students WHERE deleted_at IS NULL ORDER BY 1,2'),
  };
}

/** Possible duplicates: same normalized name, or same mobile, under different student IDs. */
export async function duplicates() {
  return q(pool, `SELECT 'name' AS reason, lower(regexp_replace(full_name,'\\s+',' ','g')) AS key,
      json_agg(json_build_object('id',id,'student_no',student_no,'full_name',full_name,'email',email)) AS students
    FROM students WHERE deleted_at IS NULL GROUP BY 2 HAVING count(*) > 1
    UNION ALL
    SELECT 'mobile', regexp_replace(mobile,'\\D','','g'),
      json_agg(json_build_object('id',id,'student_no',student_no,'full_name',full_name,'email',email))
    FROM students WHERE deleted_at IS NULL AND coalesce(mobile,'') <> '' GROUP BY 2 HAVING count(*) > 1`);
}

export async function getStudent(id: string) {
  const s = await one(pool, 'SELECT * FROM students WHERE id = $1 AND deleted_at IS NULL', [id]);
  if (!s) throw notFound('Student');
  const registrations = await q(pool, `SELECT r.id, r.event_id, r.status, r.guest_allowance, r.guests_reserved, r.created_at, r.cancelled_at,
    e.name AS event_name, e.name_ar AS event_name_ar, e.starts_at FROM registrations r JOIN events e ON e.id = r.event_id
    WHERE r.student_id = $1 ORDER BY e.starts_at DESC`, [id]);
  const regIds = registrations.map((r) => r.id as string);
  const history = await q(pool, `SELECT a.id, a.action, a.entity, a.entity_id, a.data, a.created_at, u.full_name AS actor_name
    FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_id
    WHERE (a.entity = 'student' AND a.entity_id = $1) OR (a.data->>'registration_id' = ANY($2::text[]))
    ORDER BY a.created_at DESC LIMIT 200`, [id, regIds]);
  return { ...s, registrations, history };
}

export async function createStudent(b: StudentInput, actor: Actor) {
  const s = await one(pool, `INSERT INTO students(${COLS.join(',')}) VALUES (${COLS.map((_, i) => '$' + (i + 1)).join(',')}) RETURNING *`, COLS.map((c) => b[c] ?? null));
  await audit(pool, actor, 'student.create', 'student', s.id, { student_no: b.student_no });
  return s;
}

export async function updateStudent(id: string, b: StudentInput, actor: Actor) {
  return tx(async (c) => {
    const before = await one(c, 'SELECT * FROM students WHERE id = $1 AND deleted_at IS NULL FOR UPDATE', [id]);
    if (!before) throw notFound('Student');
    const s = await one(c, `UPDATE students SET ${COLS.map((k, i) => `${k} = $${i + 2}`).join(', ')} WHERE id = $1 RETURNING *`, [id, ...COLS.map((k) => b[k] ?? null)]);
    const changed = Object.fromEntries(COLS.filter((k) => String(before[k] ?? '') !== String(s[k] ?? '')).map((k) => [k, { from: before[k], to: s[k] }]));
    await audit(c, actor, 'student.update', 'student', id, { changed });
    return s;
  });
}

export const BulkInput = z.object({
  ids: z.array(z.string().uuid()).min(1).max(5000),
  set: z.object({ eligibility: z.enum(['ELIGIBLE', 'PENDING', 'INELIGIBLE']).optional(), batch: z.string().min(1).max(50).optional() })
    .refine((s) => Object.keys(s).length > 0, 'Nothing to update'),
});
export async function bulkUpdate(b: z.infer<typeof BulkInput>, actor: Actor) {
  return tx(async (c) => {
    const r = await c.query(`UPDATE students SET eligibility = COALESCE($2, eligibility), batch = COALESCE($3, batch)
      WHERE id = ANY($1::uuid[]) AND deleted_at IS NULL`, [b.ids, b.set.eligibility ?? null, b.set.batch ?? null]);
    await audit(c, actor, 'student.bulk_update', 'student', null, { count: r.rowCount, set: b.set, ids: b.ids });
    return { updated: r.rowCount };
  });
}

/** CSV import: validates every line first, then upserts by student_no in ONE transaction (all or nothing). */
export async function importStudents(csvText: string, dryRun: boolean, actor: Actor) {
  const rows = parseCsv(csvText);
  if (!rows.length) throw bad('EMPTY_FILE', 'The file has no data rows');
  const errors: { line: number; error: string }[] = [];
  const valid: StudentInput[] = [];
  const seenNo = new Map<string, number>(), seenEmail = new Map<string, number>();
  rows.forEach((r, i) => {
    const line = i + 2;
    const parsed = StudentInput.safeParse({ ...r, honors: /^(1|true|yes|نعم)$/i.test(r.honors ?? ''),
      eligibility: (r.eligibility || 'ELIGIBLE').toUpperCase(), mobile: r.mobile || null, full_name_ar: r.full_name_ar || null });
    if (!parsed.success) { errors.push({ line, error: Object.entries(parsed.error.flatten().fieldErrors).map(([k, v]) => `${k}: ${v}`).join('; ') }); return; }
    const s = parsed.data;
    const em = s.email.toLowerCase();
    if (seenNo.has(s.student_no)) { errors.push({ line, error: `duplicate student_no (also on line ${seenNo.get(s.student_no)})` }); return; }
    if (seenEmail.has(em)) { errors.push({ line, error: `duplicate email (also on line ${seenEmail.get(em)})` }); return; }
    seenNo.set(s.student_no, line); seenEmail.set(em, line);
    valid.push(s);
  });
  if (errors.length || dryRun) return { ok: errors.length === 0, rows: rows.length, valid: valid.length, errors, applied: false };
  return tx(async (c) => {
    let created = 0, updated = 0;
    for (const s of valid) {
      const r = await one(c, `INSERT INTO students(${COLS.join(',')}) VALUES (${COLS.map((_, i) => '$' + (i + 1)).join(',')})
        ON CONFLICT (student_no) DO UPDATE SET ${COLS.filter((k) => k !== 'student_no').map((k) => `${k} = EXCLUDED.${k}`).join(', ')}, deleted_at = NULL
        RETURNING (xmax = 0) AS inserted`, COLS.map((k) => s[k] ?? null));
      if (r.inserted) created++; else updated++;
    }
    await audit(c, actor, 'student.import', 'student', null, { created, updated });
    return { ok: true, rows: rows.length, valid: valid.length, errors, applied: true, created, updated };
  });
}

export async function deleteStudent(id: string, actor: Actor) {
  if (await one(pool, `SELECT 1 FROM registrations WHERE student_id = $1 AND status = 'ACTIVE'`, [id])) throw bad('HAS_REGISTRATION', 'Cancel the student registration first');
  await pool.query('UPDATE students SET deleted_at = now() WHERE id = $1', [id]); // soft delete keeps history
  await audit(pool, actor, 'student.delete', 'student', id);
  return { ok: true };
}
