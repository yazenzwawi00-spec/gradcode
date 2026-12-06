import { z } from 'zod';
import type { PoolClient } from 'pg';
import { pool, one, q, tx } from '../db';
import { bad, conflict, notFound } from '../lib/errors';
import { audit, type Actor } from '../lib/audit';

/** Give every live ticket of the event the entrance gate closest to its holder's seat. */
async function syncGates(c: PoolClient, eventId: string, attendeeId?: string) {
  await c.query(`UPDATE tickets t SET gate_id = (
      SELECT g.id FROM entrance_gates g WHERE g.venue_id = sec.venue_id AND g.x IS NOT NULL
      ORDER BY (g.x - (sec.x + sec.w/2))^2 + (g.y - (sec.y + sec.h/2))^2 LIMIT 1)
    FROM seating_assignments sa JOIN venue_seats vs ON vs.id = sa.seat_id JOIN venue_sections sec ON sec.id = vs.section_id
    WHERE t.attendee_id = sa.attendee_id AND sa.event_id = $1 AND sa.released_at IS NULL AND t.status IN ('ACTIVE','PENDING')
      ${attendeeId ? 'AND sa.attendee_id = $2' : ''}`, attendeeId ? [eventId, attendeeId] : [eventId]);
}

export async function floorPlan(eventId: string, withNames: boolean) {
  const e = await one(pool, 'SELECT id, venue_id FROM events WHERE id = $1', [eventId]);
  if (!e) throw notFound('Event');
  const [venue, sections, gates, locations, seats] = await Promise.all([
    one(pool, 'SELECT * FROM venues WHERE id = $1', [e.venue_id]),
    q(pool, `SELECT sec.*, (SELECT count(*) FROM venue_rows r WHERE r.section_id = sec.id) AS row_count,
      (SELECT count(*) FROM venue_seats s WHERE s.section_id = sec.id) AS seat_count
      FROM venue_sections sec WHERE venue_id = $1 ORDER BY code`, [e.venue_id]),
    q(pool, 'SELECT * FROM entrance_gates WHERE venue_id = $1 ORDER BY code', [e.venue_id]),
    q(pool, 'SELECT * FROM locations WHERE venue_id = $1 ORDER BY code', [e.venue_id]),
    q(pool, `SELECT vs.id, vs.section_id, r.label AS row, r.sort AS row_sort, vs.number, vs.category, vs.accessible, vs.blocked,
        sa.attendee_id, sa.seated_at, ${withNames ? 'a.full_name, a.kind,' : ''}
        CASE WHEN vs.blocked THEN 'blocked' WHEN sa.seated_at IS NOT NULL THEN 'occupied' WHEN sa.id IS NOT NULL THEN 'reserved' ELSE 'available' END AS status
      FROM venue_seats vs JOIN venue_rows r ON r.id = vs.row_id JOIN venue_sections sec ON sec.id = vs.section_id
      LEFT JOIN seating_assignments sa ON sa.seat_id = vs.id AND sa.event_id = $1 AND sa.released_at IS NULL
      LEFT JOIN attendees a ON a.id = sa.attendee_id
      WHERE sec.venue_id = $2 ORDER BY sec.code, r.sort, vs.number`, [eventId, e.venue_id]),
  ]);
  return { venue, sections, gates, locations, seats };
}

export async function assignSeat(eventId: string, attendeeId: string, seatId: string, actor: Actor) {
  return tx(async (c) => {
    const a = await one(c, `SELECT id, status, needs_accessible FROM attendees WHERE id = $1 AND event_id = $2 FOR UPDATE`, [attendeeId, eventId]);
    if (!a) throw notFound('Attendee');
    if (a.status !== 'ACTIVE') throw bad('NOT_ACTIVE', 'Attendee is not active');
    const prev = await one(c, `UPDATE seating_assignments SET released_at = now() WHERE attendee_id = $1 AND released_at IS NULL RETURNING seat_id`, [attendeeId]);
    await c.query(`INSERT INTO seating_assignments(event_id, seat_id, attendee_id, method, assigned_by) VALUES ($1,$2,$3,'MANUAL',$4)`, [eventId, seatId, attendeeId, actor.id]);
    await syncGates(c, eventId, attendeeId);
    await audit(c, actor, 'seat.assign', 'seat', seatId, { attendee_id: attendeeId, previous_seat: prev?.seat_id ?? null }, eventId);
    return { ok: true };
  });
}

export async function releaseSeat(eventId: string, attendeeId: string, actor: Actor) {
  return tx(async (c) => {
    const r = await one(c, `UPDATE seating_assignments SET released_at = now() WHERE attendee_id = $1 AND event_id = $2 AND released_at IS NULL RETURNING seat_id`, [attendeeId, eventId]);
    if (!r) throw notFound('Seat assignment');
    await c.query(`UPDATE tickets SET gate_id = NULL WHERE attendee_id = $1 AND status IN ('ACTIVE','PENDING')`, [attendeeId]);
    await audit(c, actor, 'seat.release', 'seat', r.seat_id, { attendee_id: attendeeId }, eventId);
    return { ok: true };
  });
}

/** Seating attendance: the person is actually sitting in the seat (separate from gate check-in). */
export async function markSeated(eventId: string, attendeeId: string, actor: Actor) {
  const r = await one(pool, `UPDATE seating_assignments SET seated_at = now(), seated_by = $3
    WHERE attendee_id = $1 AND event_id = $2 AND released_at IS NULL AND seated_at IS NULL RETURNING seat_id`, [attendeeId, eventId, actor.id]);
  if (!r) throw bad('NOT_ASSIGNED', 'No open seat assignment, or already marked seated');
  await audit(pool, actor, 'seat.seated', 'seat', r.seat_id, { attendee_id: attendeeId }, eventId);
  return { ok: true };
}

export async function setSeatBlocked(eventId: string, seatId: string, blocked: boolean, actor: Actor) {
  if (blocked && await one(pool, `SELECT 1 FROM seating_assignments WHERE seat_id = $1 AND released_at IS NULL`, [seatId]))
    throw conflict('SEAT_TAKEN', 'Release the seat before blocking it');
  const r = await one(pool, 'UPDATE venue_seats SET blocked = $2 WHERE id = $1 RETURNING id', [seatId, blocked]);
  if (!r) throw notFound('Seat');
  await audit(pool, actor, blocked ? 'seat.block' : 'seat.unblock', 'seat', seatId, {}, eventId);
  return { ok: true };
}

interface FreeSeat { id: string; section_id: string; kind: string; row_sort: number; row: string; number: number; category: string; accessible: boolean; cx: number; cy: number }

/**
 * Automatic seating:
 * - graduates: student sections, honors first, then by college → department → name (classmates sit together)
 * - guests: all guests of one student sit together in the same row when possible,
 *   in the guest section closest to their graduate; guests who need accessible seats get accessible seats
 * - VIP seats are never auto-assigned
 * Runs under an advisory lock so two admins can't auto-assign the same event at once.
 */
export async function autoAssign(eventId: string, actor: Actor) {
  return tx(async (c) => {
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [eventId]);
    const e = await one(c, 'SELECT venue_id FROM events WHERE id = $1', [eventId]);
    if (!e) throw notFound('Event');
    const free: FreeSeat[] = await q(c, `SELECT vs.id, vs.section_id, sec.kind, r.sort AS row_sort, r.label AS row, vs.number, vs.category, vs.accessible,
        (sec.x + sec.w/2)::float AS cx, (sec.y + sec.h/2)::float AS cy
      FROM venue_seats vs JOIN venue_rows r ON r.id = vs.row_id JOIN venue_sections sec ON sec.id = vs.section_id
      WHERE sec.venue_id = $1 AND NOT vs.blocked AND vs.category <> 'VIP'
        AND NOT EXISTS (SELECT 1 FROM seating_assignments sa WHERE sa.seat_id = vs.id AND sa.event_id = $2 AND sa.released_at IS NULL)
      ORDER BY sec.code, r.sort, vs.number`, [e.venue_id, eventId]);
    const taken = new Set<string>();
    const out: { seat: string; attendee: string }[] = [];
    const take = (s: FreeSeat, attendee: string) => { taken.add(s.id); out.push({ seat: s.id, attendee }); };

    // 1) Graduates
    const students = await q(c, `SELECT a.id, a.needs_accessible, st.honors FROM attendees a JOIN registrations r ON r.id = a.registration_id
      JOIN students st ON st.id = r.student_id
      WHERE a.event_id = $1 AND a.kind='STUDENT' AND a.status='ACTIVE'
        AND NOT EXISTS (SELECT 1 FROM seating_assignments sa WHERE sa.attendee_id = a.id AND sa.released_at IS NULL)
      ORDER BY st.honors DESC, st.college, st.department, st.full_name`, [eventId]);
    const studentSeats = free.filter((s) => s.category === 'STUDENT');
    let skipped = 0;
    for (const st of students) {
      const pool_ = st.needs_accessible ? free.filter((s) => s.category === 'ACCESSIBLE' || (s.category === 'STUDENT' && s.accessible)) : studentSeats;
      const seat = pool_.find((s) => !taken.has(s.id));
      if (seat) take(seat, st.id); else skipped++;
    }

    // Where is each graduate sitting (now or already)? Used to seat their family nearby.
    const gradPos = new Map<string, { cx: number; cy: number }>();
    for (const r of await q(c, `SELECT a.registration_id, (sec.x + sec.w/2)::float AS cx, (sec.y + sec.h/2)::float AS cy
      FROM seating_assignments sa JOIN attendees a ON a.id = sa.attendee_id JOIN venue_seats vs ON vs.id = sa.seat_id
      JOIN venue_sections sec ON sec.id = vs.section_id WHERE sa.event_id = $1 AND sa.released_at IS NULL AND a.kind='STUDENT'`, [eventId]))
      gradPos.set(r.registration_id, { cx: r.cx, cy: r.cy });
    const seatById = new Map(free.map((s) => [s.id, s]));
    const attReg = new Map((await q(c, `SELECT id, registration_id FROM attendees WHERE event_id=$1 AND kind='STUDENT'`, [eventId])).map((r) => [r.id, r.registration_id]));
    for (const o of out) { const s = seatById.get(o.seat)!; gradPos.set(attReg.get(o.attendee), { cx: s.cx, cy: s.cy }); }

    // 2) Guests, grouped by graduate
    const guests = await q(c, `SELECT a.id, a.registration_id, a.needs_accessible FROM attendees a
      WHERE a.event_id = $1 AND a.kind='GUEST' AND a.status='ACTIVE'
        AND NOT EXISTS (SELECT 1 FROM seating_assignments sa WHERE sa.attendee_id = a.id AND sa.released_at IS NULL)
      ORDER BY a.registration_id, a.created_at`, [eventId]);
    const groups = new Map<string, typeof guests>();
    for (const g of guests) (groups.get(g.registration_id) ?? groups.set(g.registration_id, []).get(g.registration_id)!).push(g);
    const guestSeats = free.filter((s) => s.category === 'GUEST');
    const accessibleSeats = free.filter((s) => s.category === 'ACCESSIBLE');
    // Largest families first: they are hardest to keep together.
    const ordered = [...groups.entries()].sort((a, b) => b[1].length - a[1].length);
    let together = 0;
    for (const [regId, members] of ordered) {
      const pos = gradPos.get(regId) ?? { cx: 0, cy: 0 };
      const needAcc = members.filter((m) => m.needs_accessible);
      const regular = members.filter((m) => !m.needs_accessible);
      for (const m of needAcc) {
        const s = accessibleSeats.filter((x) => !taken.has(x.id)).sort((a, b) => dist(a, pos) - dist(b, pos))[0] ?? guestSeats.find((x) => !taken.has(x.id));
        if (s) take(s, m.id); else skipped++;
      }
      if (!regular.length) continue;
      const block = findBlock(guestSeats, taken, regular.length, pos);
      if (block) { block.forEach((s, i) => take(s, regular[i].id)); together++; }
      else {
        const near = guestSeats.filter((x) => !taken.has(x.id)).sort((a, b) => dist(a, pos) - dist(b, pos) || a.row_sort - b.row_sort || a.number - b.number);
        regular.forEach((m, i) => (near[i] ? take(near[i], m.id) : skipped++));
      }
    }

    for (const o of out) {
      await c.query(`INSERT INTO seating_assignments(event_id, seat_id, attendee_id, method, assigned_by) VALUES ($1,$2,$3,'AUTO',$4)`, [eventId, o.seat, o.attendee, actor.id]);
    }
    await syncGates(c, eventId);
    const summary = { assigned: out.length, families_together: together, families: groups.size, not_seated: skipped };
    await audit(c, actor, 'seat.auto_assign', 'event', eventId, summary, eventId);
    return summary;
  });
}

const dist = (s: { cx: number; cy: number }, p: { cx: number; cy: number }) => (s.cx - p.cx) ** 2 + (s.cy - p.cy) ** 2;

/** Find `n` consecutive free seats in one row, preferring sections near the graduate. */
function findBlock(seats: FreeSeat[], taken: Set<string>, n: number, pos: { cx: number; cy: number }) {
  const rows = new Map<string, FreeSeat[]>();
  for (const s of seats) if (!taken.has(s.id)) (rows.get(`${s.section_id}|${s.row}`) ?? rows.set(`${s.section_id}|${s.row}`, []).get(`${s.section_id}|${s.row}`)!).push(s);
  let best: FreeSeat[] | null = null, bestScore = Infinity;
  for (const row of rows.values()) {
    row.sort((a, b) => a.number - b.number);
    for (let i = 0; i + n <= row.length; i++) {
      if (row[i + n - 1].number - row[i].number !== n - 1) continue;
      const score = dist(row[i], pos) * 1000 + row[i].row_sort * 10 + row[i].number / 100;
      if (score < bestScore) { bestScore = score; best = row.slice(i, i + n); }
      break; // first fitting run in this row is the closest to the aisle start
    }
  }
  return best;
}

// ── Venue layout editing (sections) ──
export const SectionInput = z.object({
  code: z.string().trim().regex(/^[A-Za-z0-9-]{1,10}$/),
  name: z.string().trim().min(1).max(80),
  name_ar: z.string().trim().min(1).max(80),
  kind: z.enum(['STUDENT', 'GUEST', 'FAMILY', 'VIP', 'ACCESSIBLE', 'STAGE', 'ENTRANCE', 'EXIT', 'EMERGENCY_EXIT', 'CORRIDOR', 'DESK', 'RESTRICTED']),
  x: z.coerce.number(), y: z.coerce.number(), w: z.coerce.number().positive(), h: z.coerce.number().positive(),
  rows: z.coerce.number().int().min(0).max(60).default(0),
  seats_per_row: z.coerce.number().int().min(0).max(100).default(0),
});
const SEATED_KINDS: Record<string, string> = { STUDENT: 'STUDENT', GUEST: 'GUEST', FAMILY: 'GUEST', VIP: 'VIP', ACCESSIBLE: 'ACCESSIBLE' };
export const rowLabel = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : 'A' + String.fromCharCode(65 + i - 26));

export async function createSection(c: PoolClient, venueId: string, b: z.infer<typeof SectionInput>) {
  const sec = await one(c, `INSERT INTO venue_sections(venue_id, code, name, name_ar, kind, x, y, w, h) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [venueId, b.code, b.name, b.name_ar, b.kind, b.x, b.y, b.w, b.h]);
  const cat = SEATED_KINDS[b.kind];
  if (cat && b.rows && b.seats_per_row) {
    for (let r = 0; r < b.rows; r++) {
      const row = await one(c, 'INSERT INTO venue_rows(section_id, label, sort) VALUES ($1,$2,$3) RETURNING id', [sec.id, rowLabel(r), r]);
      await c.query(`INSERT INTO venue_seats(row_id, section_id, number, category, accessible)
        SELECT $1, $2, n, $3, $4 FROM generate_series(1, $5) n`, [row.id, sec.id, cat, cat === 'ACCESSIBLE', b.seats_per_row]);
    }
  }
  return sec;
}

export async function addSection(eventId: string, b: z.infer<typeof SectionInput>, actor: Actor) {
  return tx(async (c) => {
    const e = await one(c, 'SELECT venue_id FROM events WHERE id = $1', [eventId]);
    if (!e) throw notFound('Event');
    const sec = await createSection(c, e.venue_id, b);
    await audit(c, actor, 'venue.section_create', 'venue_section', sec.id, b, eventId);
    return sec;
  });
}

export const Geometry = z.object({ x: z.coerce.number(), y: z.coerce.number(), w: z.coerce.number().positive(), h: z.coerce.number().positive() });
export async function moveSection(sectionId: string, g: z.infer<typeof Geometry>, actor: Actor) {
  const s = await one(pool, 'UPDATE venue_sections SET x=$2, y=$3, w=$4, h=$5 WHERE id=$1 RETURNING *', [sectionId, g.x, g.y, g.w, g.h]);
  if (!s) throw notFound('Section');
  await audit(pool, actor, 'venue.section_move', 'venue_section', sectionId, g);
  return s;
}

export async function deleteSection(sectionId: string, actor: Actor) {
  return tx(async (c) => {
    if (await one(c, `SELECT 1 FROM seating_assignments sa JOIN venue_seats vs ON vs.id = sa.seat_id WHERE vs.section_id = $1 AND sa.released_at IS NULL`, [sectionId]))
      throw conflict('SECTION_IN_USE', 'Seats in this section are assigned. Release them first.');
    if (await one(c, `SELECT 1 FROM seating_assignments sa JOIN venue_seats vs ON vs.id = sa.seat_id WHERE vs.section_id = $1`, [sectionId]))
      throw conflict('SECTION_HAS_HISTORY', 'Seats in this section have assignment history and cannot be deleted. Block them instead.');
    const s = await one(c, 'DELETE FROM venue_sections WHERE id = $1 RETURNING code', [sectionId]);
    if (!s) throw notFound('Section');
    await audit(c, actor, 'venue.section_delete', 'venue_section', sectionId, s);
    return { ok: true };
  });
}

export async function exportLayout(eventId: string) {
  const fp = await floorPlan(eventId, false);
  return {
    format: 'gradcode-venue@1', venue: { name: fp.venue.name, name_ar: fp.venue.name_ar, width: fp.venue.width, height: fp.venue.height },
    gates: fp.gates.map(({ code, name, name_ar, x, y }) => ({ code, name, name_ar, x, y })),
    sections: fp.sections.map((s) => ({ code: s.code, name: s.name, name_ar: s.name_ar, kind: s.kind, x: s.x, y: s.y, w: s.w, h: s.h,
      rows: fp.seats.filter((x) => x.section_id === s.id).reduce((acc: Record<string, number>, x) => ({ ...acc, [x.row]: Math.max(acc[x.row] ?? 0, x.number) }), {}) })),
  };
}
