/**
 * Standalone preview build: the same Journey components, with the data files bundled in
 * and the graduate lookup answered in the browser. Used to publish a clickable preview without a server.
 */
import { createRoot } from 'react-dom/client';
import FamilyJourney from '@/components/journey/FamilyJourney';
import Portal from '@/components/portal/Portal';
import MotionProvider from '@/components/motion/MotionProvider';
import { mockLive, mockPortal } from './mock-portal';
import placesDoc from '@/data/places.json';
import { demoGrads, demoPool } from '@/lib/demo';
import servicesDoc from '@/data/services.json';
import flowDoc from '@/data/flow.json';
import contactsDoc from '@/data/contacts.json';
import messagesDoc from '@/data/messages.json';
import teamsDoc from '@/data/teams.json';
import visitorsDoc from '@/data/visitors.json';
import orgsDoc from '@/data/organizers.json';
import stationsDoc from '@/data/stations.json';
import gradsDoc from '@/data/graduates.json';
import colleges from '@/data/colleges.json';
import stadium from '@/data/stadium.json';

// Storage may be blocked in a sandboxed frame: fall back to memory.
try { localStorage.setItem('gc-test', '1'); localStorage.removeItem('gc-test'); } catch {
  const m = new Map<string, string>();
  Object.defineProperty(window, 'localStorage', { value: { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, String(v)), removeItem: (k: string) => m.delete(k) } });
}
const grads = (gradsDoc as { graduates: Record<string, unknown>[] }).graduates;
const female = (g: Record<string, unknown>) => /أنثى|female/i.test(String(g.gender));
function findGrad(raw: string) {
  const id = raw.trim().toLowerCase().replace(/[\s-]/g, '');
  const g = grads.find((x) => String(x.graduate_id).toLowerCase().replace(/[\s-]/g, '') === id || String(x.student_id) === id);
  return g ? { ...g, female: female(g) } : null;
}
const realFetch = window.fetch.bind(window);
window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  if (/\/api\/live(\?|$)/.test(url)) return mockLive(init?.method ?? 'GET', init?.body ? JSON.parse(String(init.body)) : null);
  if (/\/api\/tickets\/scan$/.test(url)) {
    // Same rule as the server: each ticket in once (kept in this browser for the preview).
    const no = String(JSON.parse(String(init?.body ?? '{}')).ticket ?? '').trim().toUpperCase().replace(/\s/g, '');
    const m = /^(2\d{8})-T([1-6])$/.exec(no);
    if (!m || !findGrad(m[1])) return new Response(JSON.stringify({ error: { code: 'BAD_TICKET' } }), { status: 400 });
    const used = JSON.parse(localStorage.getItem('gc-scans') ?? '{}') as Record<string, string>;
    if (used[no]) return new Response(JSON.stringify({ ok: false, ticket: no, reason: 'USED', at: used[no] }), { status: 200 });
    used[no] = new Date().toISOString(); localStorage.setItem('gc-scans', JSON.stringify(used));
    return new Response(JSON.stringify({ ok: true, ticket: no, at: used[no] }), { status: 200 });
  }
  const pm = url.match(/\/api\/portal\/(.+)$/);
  if (pm) return mockPortal(pm[1], init?.method ?? 'GET', init?.body ? JSON.parse(String(init.body)) : {}, findGrad);
  const m = url.match(/\/api\/journey\/graduate\/([^/?#]+)/);
  if (!m) return realFetch(input, init);
  const g = findGrad(decodeURIComponent(m[1]));
  return g ? new Response(JSON.stringify(g), { status: 200 }) : new Response('{}', { status: 404 });
}) as typeof fetch;

const pick = (f: (g: Record<string, unknown>) => boolean) => grads.find(f)!;
const samples = [
  pick((g) => !female(g) && String(g.seat_zone).endsWith('MB')),
  pick((g) => female(g) && String(g.seat_zone).endsWith('FB')),
  pick((g) => !female(g) && String(g.seat_zone).endsWith('MG') && g.college_code !== 'CEP'),
].map((g) => ({ id: String(g.graduate_id), name: String(g.name), label: String(g.college_code) }));

const shared = new URLSearchParams(location.search).get('g');
const demo = { grads: demoGrads(grads as any), pool: demoPool(grads as any), grad: String(grads[0].student_id), notGrad: '202499999', org: orgsDoc.organizers[0].student_id, notOrg: String(grads[1].student_id) };
createRoot(document.getElementById('root')!).render(<><MotionProvider />{shared
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  ? <FamilyJourney stations={(stationsDoc as any).stations} colleges={colleges as any} stadium={stadium as any} samples={samples}
    initialDate={null} initialGrad={shared} serverNow={new Date().toISOString()} />
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  : <Portal stations={(stationsDoc as any).stations} colleges={colleges as any} stadium={stadium as any} teams={teamsDoc as any} visitors={visitorsDoc as any}
    demo={demo} serverNow={new Date().toISOString()} places={placesDoc as any} flow={flowDoc as any} contacts={contactsDoc as any} messages={messagesDoc as any} services={servicesDoc as any}
    booklet={grads.map((g) => ({ name: String(g.name), college_code: String(g.college_code), major: String(g.major), major_en: g.major_en as string, degree: String(g.degree), degree_en: g.degree_en as string, seat_zone: String(g.seat_zone), student_id: String(g.student_id) }))} />}</>,
);
