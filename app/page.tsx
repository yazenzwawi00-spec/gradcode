import Journey from '@/components/journey/Journey';
import { colleges, graduates, isFemale, stadium, stations } from '@/server/data/files';

// Rendered per request so a change in /data shows up immediately.
export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const all = graduates();
  // Three sample graduates for the demo picker: a man, a woman, and a postgraduate.
  const pickSample = (f: (g: (typeof all)[number]) => boolean) => all.find(f);
  const samples = [
    pickSample((g) => !isFemale(g) && g.seat_zone.endsWith('MB')),
    pickSample((g) => isFemale(g) && g.seat_zone.endsWith('FB')),
    pickSample((g) => !isFemale(g) && g.seat_zone.endsWith('MG') && g.college_code !== 'CEP'),
  ].filter(Boolean).map((g) => ({ id: g!.graduate_id, name: g!.name, label: g!.college_code }));
  const date = sp.date && !Number.isNaN(Date.parse(sp.date)) ? new Date(sp.date).toISOString() : null;
  return (
    <Journey stations={stations()} colleges={colleges()} stadium={stadium()} samples={samples}
      initialDate={date} initialGrad={sp.g?.slice(0, 40) ?? null} serverNow={new Date().toISOString()} />
  );
}
