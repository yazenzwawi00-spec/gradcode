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
  short: Text.optional(), check: Text.optional(),
  tasks: z.array(z.object({ text: Text, how: Text.optional(), act: z.object({ type: z.enum(['link', 'map', 'detail', 'calendar', 'form', 'inbox', 'image', 'route', 'video', 'dress', 'photo']), url: z.string().optional(), place: z.string().optional(), form: z.enum(['record', 'size', 'guests', 'invite', 'photo']).optional() }).optional() }).passthrough()).optional(),
  info: z.array(z.object({ k: Text, v: Text, act: z.object({ type: z.enum(['map', 'detail', 'image', 'route', 'video', 'dress', 'calendar']), url: z.string().optional(), place: z.string().optional() }).optional() })).optional(),
  label: Text.optional(), icon: z.string().optional(), stage: z.enum(['before', 'during', 'after']).optional(), optional: Text.optional(),
  ask: z.object({ q: Text, yes: Text, no: Text, how: z.array(z.object({ type: z.enum(['link', 'map', 'detail', 'calendar']), label: Text, url: z.string().url().optional() })).optional() }).optional(),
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
  const id = normId(idRaw);
  if (!id) return null;
  return graduates().find((g) => normId(g.graduate_id) === id || normId(g.student_id) === id) ?? null;
}

/** Student IDs may be written with or without the organizers' leading "s"; spaces and dashes are ignored. */
export const normId = (v: string) => v.trim().toLowerCase().replace(/[\s-]/g, '').replace(/^s(?=\d)/, '');

// ── Portal data: organizers allowed to sign up, their teams, and the visitor guide ──
const OrganizersDoc = z.object({ organizers: z.array(z.object({ student_id: z.string(), team_hint: z.string().optional() })) });
const Task = z.object({ id: z.string(), title: Text, when: z.string(), where: Text.optional() });
export const TeamsDoc = z.object({
  teams: z.array(z.object({ id: z.string(), name: Text, leader: z.string(), color: z.string(), icon: z.string(), about: Text, tasks: z.array(Task) })),
  schedule: z.array(z.object({ at: z.string(), title: Text, place: Text, teams: z.array(z.string()) })),
  notes: z.array(Text),
});
export type TeamsDoc = z.infer<typeof TeamsDoc>;
export const organizers = () => load('organizers.json', OrganizersDoc).organizers;
export const teams = () => load('teams.json', TeamsDoc);
export const visitors = () => load('visitors.json', z.any());
export const isOrganizer = (id: string) => organizers().some((o) => normId(o.student_id) === normId(id));
export const places = () => load('places.json', z.any());
export const services = () => load('services.json', z.object({ services: z.array(z.object({ id: z.string(), icon: z.string(), name: Text, places: z.array(z.string()), tip: Text.optional(), tips: z.array(Text).optional() })) }));
export const flow = () => load('flow.json', z.any());
export const faq = () => load('faq.json', z.object({ faq: z.array(z.object({ q: Text, a: Text }).passthrough()) }).passthrough());
const Contact = z.object({ id: z.string(), icon: z.string(), name: Text, for: Text, url: z.string().url().optional(), email: z.string().email().optional(), phone: z.string().optional(), sample: z.boolean().optional() });
export const messages = () => load('messages.json', z.object({ from: Text, messages: z.array(z.object({ id: z.string(), at: Iso, station: z.string().optional(), text: Text })) }).passthrough());
export const contacts = () => load('contacts.json', z.object({ contacts: z.array(Contact), emails: z.object({ title: Text, tips: z.array(Text) }).optional() }).passthrough());
