import { z } from 'zod';
import { pool, one, q } from '../db';
import { notFound } from '../lib/errors';
import { audit, type Actor } from '../lib/audit';

/** The event shown on the public site: the next upcoming published ceremony (or the most recent one). */
export async function publicEventId(): Promise<string> {
  const e = await one(pool, `SELECT id FROM events WHERE deleted_at IS NULL AND status IN ('PUBLISHED','REGISTRATION_CLOSED','COMPLETED')
    ORDER BY (starts_at > now() - interval '7 days') DESC, abs(extract(epoch FROM starts_at - now())) LIMIT 1`);
  if (!e) throw notFound('Published ceremony');
  return e.id;
}

export async function journeyContent(eventId: string) {
  const event = await one(pool, `SELECT e.id, e.name, e.name_ar, e.starts_at, e.entrance_opens_at, e.status, e.brand_color, e.timezone,
      v.name AS venue_name, v.name_ar AS venue_name_ar, v.address AS venue_address, v.map_url AS venue_map_url
    FROM events e JOIN venues v ON v.id = e.venue_id WHERE e.id = $1 AND e.deleted_at IS NULL`, [eventId]);
  if (!event) throw notFound('Event');
  const paths = await q(pool, 'SELECT code, name, name_ar, blurb, blurb_ar, icon FROM journey_paths WHERE event_id = $1 ORDER BY sort', [eventId]);
  const stations = await q(pool, `SELECT s.id, s.code, s.grp, s.sort, s.title, s.title_ar, s.what, s.what_ar, s.when_text, s.when_text_ar,
      s.where_text, s.where_text_ar, s.starts_at, s.ends_at, s.action, s.action_label, s.action_label_ar, s.action_payload, s.tips,
      coalesce((SELECT array_agg(p.code ORDER BY p.sort) FROM station_paths sp JOIN journey_paths p ON p.id = sp.path_id WHERE sp.station_id = s.id), '{}') AS paths,
      CASE WHEN l.id IS NULL THEN NULL ELSE json_build_object('code', l.code, 'kind', l.kind, 'name', l.name, 'name_ar', l.name_ar, 'x', l.x, 'y', l.y, 'map_query', l.map_query) END AS location
    FROM stations s LEFT JOIN locations l ON l.id = s.location_id WHERE s.event_id = $1 ORDER BY s.starts_at, s.sort`, [eventId]);
  return { event, paths, stations };
}

export const StationText = z.object({
  title: z.string().min(2).max(120), title_ar: z.string().min(2).max(120),
  what: z.string().min(2).max(400), what_ar: z.string().min(2).max(400),
  when_text: z.string().max(120), when_text_ar: z.string().max(120),
  where_text: z.string().max(120), where_text_ar: z.string().max(120),
  starts_at: z.coerce.date(), ends_at: z.coerce.date(),
}).refine((s) => s.starts_at <= s.ends_at, { message: 'Window ends before it starts', path: ['ends_at'] });

/** Organizers edit station content; the public site changes immediately, no code deploy. */
export async function updateStation(stationId: string, b: z.infer<typeof StationText>, actor: Actor) {
  const s = await one(pool, `UPDATE stations SET title=$2, title_ar=$3, what=$4, what_ar=$5, when_text=$6, when_text_ar=$7,
    where_text=$8, where_text_ar=$9, starts_at=$10, ends_at=$11 WHERE id=$1 RETURNING id, event_id`,
    [stationId, b.title, b.title_ar, b.what, b.what_ar, b.when_text, b.when_text_ar, b.where_text, b.where_text_ar, b.starts_at, b.ends_at]);
  if (!s) throw notFound('Station');
  await audit(pool, actor, 'journey.station_update', 'station', stationId, b, s.event_id);
  return s;
}
