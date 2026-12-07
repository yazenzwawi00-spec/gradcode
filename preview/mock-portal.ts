/**
 * In-browser stand-in for /api/portal/* so the preview works without a server.
 * Same rules as server/services/portal.ts; data kept in localStorage.
 */
import orgsDoc from '@/data/organizers.json';
import teamsDoc from '@/data/teams.json';
import { applyLive, EMPTY_LIVE, type LiveAction, type LiveState } from '@/lib/live';

type Acc = { id: string; role: 'GRAD' | 'ORGANIZER'; student_id: string; phone: string; first_name: string; last_name: string; team_id: string | null; pw: string };
type Db = { accounts: Acc[]; session: string | null; msgs: Record<string, { id: number; body: string; at: string; acc: string; name: string }[]>; done: Record<string, Record<string, string>>; seq: number };
const KEY = 'gc-mock-portal';
const SEED_MSGS = (team: string) => [
  { id: 1, body: 'السلام عليكم يا شباب، البروفة يوم الأربعاء ٨:٣٠ بالاستاد 👍', at: '2027-04-10T17:10:00.000Z', acc: 'lead', name: (teamsDoc.teams.find((t) => t.id === team)?.leader ?? 'القائد') },
  { id: 2, body: 'تمام، أنا جاهز. أحد يعرف وين نستلم البطاقات؟', at: '2027-04-10T17:14:00.000Z', acc: 'm2', name: 'سعد القحطاني' },
  { id: 3, body: 'من مكتب المجلس الطلابي قبل الحفل بيوم', at: '2027-04-10T17:20:00.000Z', acc: 'lead', name: (teamsDoc.teams.find((t) => t.id === team)?.leader ?? 'القائد') },
];

const read = (): Db => { try { return { accounts: [], session: null, msgs: {}, done: {}, seq: 100, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') }; } catch { return { accounts: [], session: null, msgs: {}, done: {}, seq: 100 }; } };
const save = (d: Db) => localStorage.setItem(KEY, JSON.stringify(d));
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'content-type': 'application/json' } });
const err = (status: number, code: string, message: string) => json({ error: { code, message } }, status);
const strip = ({ pw: _p, ...a }: Acc) => a;

export function mockPortal(path: string, method: string, body: Record<string, unknown>, findGrad: (id: string) => Record<string, unknown> | null) {
  const d = read();
  const me = d.accounts.find((a) => a.id === d.session) ?? null;
  const eligible = (role: string, id: string) => (role === 'GRAD' ? !!findGrad(id) : orgsDoc.organizers.some((o) => o.student_id === id));
  const profile = (a: Acc) => ({ account: strip(a), graduate: a.role === 'GRAD' ? findGrad(a.student_id) : null });
  const [p, qs] = path.split('?');
  switch (`${method} ${p}`) {
    case 'POST check': {
      const id = String(body.id ?? '');
      if (!/^2\d{8}$/.test(id)) return err(400, 'BAD_ID', 'Student ID is 9 digits and starts with 2');
      const ok = eligible(String(body.role), id);
      const parts = body.role === 'GRAD' && ok ? String(findGrad(id)?.name ?? '').trim().split(/\s+/) : [];
      return json({ id, eligible: ok, hasAccount: ok && d.accounts.some((a) => a.role === body.role && a.student_id === id), first_name: parts[0] || null, last_name: parts.length > 1 ? parts[parts.length - 1] : null });
    }
    case 'POST signup': {
      const id = String(body.student_id);
      if (!eligible(String(body.role), id)) return err(403, 'NOT_ELIGIBLE', 'Not on the list');
      if (d.accounts.some((a) => a.role === body.role && a.student_id === id)) return err(409, 'ACCOUNT_EXISTS', 'Account exists');
      const nm = body.role === 'GRAD' ? String(findGrad(id)?.name ?? '').trim().split(/\s+/) : [];
      d.accounts.push({ id: `acc-${++d.seq}`, role: body.role as Acc['role'], student_id: id, phone: String(body.phone), first_name: nm[0] || String(body.first_name).trim(), last_name: nm.length > 1 ? nm[nm.length - 1] : String(body.last_name).trim(), team_id: (body.team_id as string) ?? null, pw: String(body.password) });
      save(d); return json({ ok: true });
    }
    case 'POST login': {
      const a = d.accounts.find((x) => x.role === body.role && x.student_id === body.id && x.pw === body.password);
      if (!a) return err(401, 'BAD_LOGIN', 'Wrong ID or password');
      d.session = a.id; save(d); return json(profile(a));
    }
    case 'POST demo': {
      // Demo mode: fictional demo accounts only, no phone or password.
      const role = body.role === 'ORGANIZER' ? 'ORGANIZER' : 'GRAD';
      const id = String(body.id ?? (role === 'ORGANIZER' ? orgsDoc.organizers[0].student_id : ''));
      if (!eligible(role, id)) return err(403, 'NOT_DEMO', 'Not a demo account');
      let a = d.accounts.find((x) => x.role === role && x.student_id === id);
      if (!a) {
        const nm = role === 'GRAD' ? String(findGrad(id)?.name ?? '').trim().split(/\s+/) : ['منظم', 'تجريبي'];
        a = { id: `acc-${++d.seq}`, role, student_id: id, phone: '0500000000', first_name: nm[0] || 'تجريبي', last_name: nm[nm.length - 1] || 'تجريبي', team_id: role === 'ORGANIZER' ? teamsDoc.teams[0].id : null, pw: Math.random().toString(36) };
        d.accounts.push(a);
      }
      d.session = a.id; save(d); return json(profile(a));
    }
    case 'POST reset': {
      const tail = (x: unknown) => String(x ?? '').replace(/\D/g, '').slice(-9);
      const a = d.accounts.find((x) => x.role === body.role && x.student_id === body.id && tail(x.phone) === tail(body.phone));
      if (String(body.password ?? '').length < 8) return err(400, 'WEAK_PASSWORD', 'Password too short');
      if (!a) return err(401, 'BAD_RESET', 'ID and mobile do not match');
      a.pw = String(body.password); save(d); return json({ ok: true });
    }
    case 'POST logout': d.session = null; save(d); return json({ ok: true });
    case 'GET me': return json(me ? profile(me) : { account: null, graduate: null });
  }
  if (!me || !me.team_id) return err(me ? 403 : 401, 'FORBIDDEN', 'Organizers only');
  const team = me.team_id;
  d.msgs[team] ??= SEED_MSGS(team);
  d.done[team] ??= {};
  const name = `${me.first_name} ${me.last_name}`;
  switch (`${method} ${p}`) {
    case 'GET team': {
      const members = [name, ...new Set(d.msgs[team].filter((m) => m.acc !== me.id).map((m) => m.name))];
      return json({ done: Object.entries(d.done[team]).map(([task_id, by]) => ({ task_id, by })), members });
    }
    case 'GET team/messages': {
      const after = Number(new URLSearchParams(qs).get('after')) || 0;
      return json(d.msgs[team].filter((m) => m.id > after).map((m) => ({ id: String(m.id), body: m.body, at: m.at, name: m.name, mine: m.acc === me.id })));
    }
    case 'POST team/messages':
      d.msgs[team].push({ id: ++d.seq, body: String(body.body).slice(0, 500), at: new Date().toISOString(), acc: me.id, name }); save(d); return json({ ok: true });
    case 'POST team/tasks':
      if (body.done) d.done[team][String(body.task_id)] = name; else delete d.done[team][String(body.task_id)];
      save(d); return json({ ok: true });
  }
  return err(404, 'NOT_FOUND', 'Not found');
}

/** /api/live in the preview: same reducer as the server, state in localStorage so two tabs stay in sync. */
export function mockLive(method: string, body: LiveAction | null) {
  const KEY_LIVE = 'gc-mock-live';
  let cur: LiveState = EMPTY_LIVE;
  try { cur = { ...EMPTY_LIVE, ...JSON.parse(localStorage.getItem(KEY_LIVE) ?? '{}') }; } catch { /* empty */ }
  if (method === 'GET') return json(cur);
  const d = read();
  const me = d.accounts.find((a) => a.id === d.session);
  if (!me || me.role !== 'ORGANIZER') return err(403, 'FORBIDDEN', 'Organizers only');
  const next = applyLive(cur, body!);
  localStorage.setItem(KEY_LIVE, JSON.stringify(next));
  return json(next);
}
