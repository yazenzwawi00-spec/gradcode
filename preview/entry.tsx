/**
 * Standalone preview build: the same Journey components, with the data files bundled in
 * and the graduate lookup answered in the browser. Used to publish a clickable preview without a server.
 */
import { createRoot } from 'react-dom/client';
import Journey from '@/components/journey/Journey';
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
const realFetch = window.fetch.bind(window);
window.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const m = url.match(/\/api\/journey\/graduate\/([^/?#]+)/);
  if (!m) return realFetch(input, init);
  const id = decodeURIComponent(m[1]).trim().toLowerCase();
  const g = grads.find((x) => String(x.graduate_id).toLowerCase() === id || String(x.student_id).toLowerCase() === id || String(x.student_id).toLowerCase() === `s${id}`);
  return g ? new Response(JSON.stringify({ ...g, female: female(g) }), { status: 200 }) : new Response('{}', { status: 404 });
}) as typeof fetch;

const pick = (f: (g: Record<string, unknown>) => boolean) => grads.find(f)!;
const samples = [
  pick((g) => !female(g) && String(g.seat_zone).endsWith('MB')),
  pick((g) => female(g) && String(g.seat_zone).endsWith('FB')),
  pick((g) => !female(g) && String(g.seat_zone).endsWith('MG') && g.college_code !== 'CEP'),
].map((g) => ({ id: String(g.graduate_id), name: String(g.name), label: String(g.college_code) }));

createRoot(document.getElementById('root')!).render(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  <Journey stations={(stationsDoc as any).stations} colleges={colleges as any} stadium={stadium as any} samples={samples}
    initialDate={null} initialGrad={null} serverNow={new Date().toISOString()} />,
);
