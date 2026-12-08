import FamilyJourney from '@/components/journey/FamilyJourney';
import Portal from '@/components/portal/Portal';
import { demoGrads, demoPool } from '@/lib/demo';
import { colleges, contacts, flow, messages, graduates, isFemale, organizers, places, services, stadium, stations, teams, visitors } from '@/server/data/files';

// Rendered per request so a change in /data shows up immediately.
export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const all = graduates();
  // A shared family link (?g=<graduate id>) opens that graduate's journey directly, without an account.
  if (sp.g) {
    const pickSample = (f: (g: (typeof all)[number]) => boolean) => all.find(f);
    const samples = [pickSample((g) => !isFemale(g)), pickSample((g) => isFemale(g))].filter(Boolean)
      .map((g) => ({ id: g!.graduate_id, name: g!.name, label: g!.college_code }));
    const date = sp.date && !Number.isNaN(Date.parse(sp.date)) ? new Date(sp.date).toISOString() : null;
    return <FamilyJourney stations={stations()} colleges={colleges()} stadium={stadium()} samples={samples}
      initialDate={date} initialGrad={sp.g.slice(0, 40)} serverNow={new Date().toISOString()} />;
  }
  const orgs = organizers();
  // Demo hints on the login screens (all fictional): one ID on each list, one that is not.
  const demo = { grads: demoGrads(all), pool: demoPool(all), grad: all[0].student_id, notGrad: '202499999', org: orgs[0].student_id, notOrg: all[1].student_id };
  return <Portal stations={stations()} colleges={colleges()} stadium={stadium()} teams={teams()} visitors={visitors()} demo={demo} serverNow={new Date().toISOString()}
    places={places()} flow={flow()} contacts={contacts()} messages={messages()} services={services()} booklet={all.map((g) => ({ name: g.name, college_code: g.college_code, major: g.major, major_en: g.major_en as string | undefined, degree: g.degree, degree_en: g.degree_en as string | undefined, seat_zone: g.seat_zone, student_id: g.student_id }))} />;
}
