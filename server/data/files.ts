import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { JStation } from '@/lib/journey';
import type { CollegesDoc, StadiumDoc } from '@/lib/stadium';

/**
 * Data layer for the journey. Reads the JSON files in /data, validates them, and caches them
 * until the file changes on disk. Editing a date or a college in the file updates the site
 * on the next request, with no code change and no redeploy of code.
 */
const DIR = path.join(process.cwd(), 'data');
const cache = new Map<string, { mtime: number; value: unknown }>();

function load<T>(file: string, schema: z.ZodType<T>): T {
  const full = path.join(DIR, file);
  const mtime = statSync(full).mtimeMs;
  const hit = cache.get(file);
  if (hit && hit.mtime === mtime) return hit.value as T;
  const raw = JSON.parse(readFileSync(full, 'utf8'));
  const r = schema.safeParse(raw);
  if (!r.success) throw new Error(`data/${file} is invalid: ${JSON.stringify(r.error.flatten().fieldErrors)}`);
  cache.set(file, { mtime, value: r.data });
  return r.data;
}

const Text = z.union([z.string(), z.object({ ar: z.string(), en: z.string().optional() })]);
const Iso = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'must be an ISO date-time');
const Station = z.object({
  id: z.string(), order: z.number(), phase: Text, title: Text, question: Text,
  opens_at: Iso, closes_at: Iso, summary: Text, steps: z.array(Text).default([]),
  male: Text.optional(), female: Text.optional(), bring: z.array(Text).optional().default([]), next_deadline: Text.optional(),
  source: z.string().optional(), view: z.string().optional(),
}).passthrough();
const StationsDoc = z.union([z.array(Station), z.object({ stations: z.array(Station) }).passthrough()])
  .transform((d) => (Array.isArray(d) ? d : d.stations))
  .refine((l) => new Set(l.map((s) => s.id)).size === l.length, 'station ids must be unique');

export const Graduate = z.object({
  graduate_id: z.string(), student_id: z.string(), name: z.string(), gender: z.string(),
  college: z.string(), college_code: z.string(), degree: z.string(), major: z.string(),
  march_group: z.string(), college_order_in_march: z.coerce.number(), seat_zone: z.string(),
  seat_row: z.coerce.number(), seat_number: z.coerce.number(), guest_tickets: z.coerce.number(),
  gown_pickup_date: z.string(), gown_pickup_location: z.string(), rehearsal_date: z.string(), ceremony_date: z.string(),
  gathering_point: z.string(), stadium_gate: z.string(), stadium_exit: z.string(),
}).passthrough();
export type Graduate = z.infer<typeof Graduate>;
const GraduatesDoc = z.union([z.array(Graduate), z.object({ graduates: z.array(Graduate) }).passthrough()])
  .transform((d) => (Array.isArray(d) ? d : d.graduates));

export const stations = () => load('stations.json', StationsDoc) as JStation[];
export const graduates = () => load('graduates.json', GraduatesDoc);
export const colleges = () => load('colleges.json', z.any()) as CollegesDoc;
export const stadium = () => load('stadium.json', z.any()) as StadiumDoc;

export const isFemale = (g: Graduate) => /أنثى|female|^f$/i.test(g.gender.trim());

export function findGraduate(idRaw: string): Graduate | null {
  const id = idRaw.trim().toLowerCase();
  if (!id) return null;
  return graduates().find((g) => g.graduate_id.toLowerCase() === id || g.student_id.toLowerCase() === id || g.student_id.toLowerCase() === `s${id}`) ?? null;
}
