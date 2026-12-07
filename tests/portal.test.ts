import { describe, expect, it } from 'vitest';
import * as portal from '../server/services/portal';
import { graduates, organizers } from '../server/data/files';

const err = async (p: Promise<unknown>) => { try { await p; return null; } catch (e) { return (e as { code?: string }).code; } };
const base = { phone: '0551234567', first_name: 'تجربة', last_name: 'اختبار', password: 'password123' };

describe('portal accounts', () => {
  const gid = graduates()[3].student_id;
  const oid = organizers()[1].student_id;

  it('checks graduates and organizers against the data files', async () => {
    expect(await portal.check('GRAD', gid)).toMatchObject({ eligible: true, hasAccount: false });
    expect(await portal.check('GRAD', '202499999')).toMatchObject({ eligible: false });
    expect(await portal.check('ORGANIZER', gid)).toMatchObject({ eligible: false });
    expect(await err(portal.check('GRAD', '12345'))).toBe('BAD_ID');
  });

  it('signs up once, then logs in with ID and password', async () => {
    await portal.signup({ role: 'GRAD', student_id: gid, ...base });
    expect(await err(portal.signup({ role: 'GRAD', student_id: gid, ...base }))).toBe('ACCOUNT_EXISTS');
    expect(await portal.check('GRAD', gid)).toMatchObject({ hasAccount: true });
    expect(await err(portal.login('GRAD', gid, 'wrong-pass'))).toBe('BAD_LOGIN');
    const { token, account } = await portal.login('GRAD', gid, 'password123');
    expect(account.phone).toBe('966551234567');
    expect((await portal.accountFromToken(token))?.student_id).toBe(gid);
    expect(portal.profile(account).graduate?.student_id).toBe(gid);
    await portal.logout(token);
    expect(await portal.accountFromToken(token)).toBeNull();
  });

  it('resets a forgotten password only with the signup mobile', async () => {
    const { token } = await portal.login('GRAD', gid, 'password123');
    expect(await err(portal.resetPassword('GRAD', gid, '0559999999', 'newpass123'))).toBe('BAD_RESET');
    expect(await err(portal.resetPassword('GRAD', gid, '0551234567', 'short'))).toBe('WEAK_PASSWORD');
    await portal.resetPassword('GRAD', gid, '0551234567', 'newpass123');
    expect(await portal.accountFromToken(token)).toBeNull();
    expect(await err(portal.login('GRAD', gid, 'password123'))).toBe('BAD_LOGIN');
    expect((await portal.login('GRAD', gid, 'newpass123')).account.student_id).toBe(gid);
  });

  it('refuses people who are not on the list', async () => {
    expect(await err(portal.signup({ role: 'GRAD', student_id: '202499999', ...base }))).toBe('NOT_ELIGIBLE');
    expect(await err(portal.signup({ role: 'ORGANIZER', student_id: gid, ...base, team_id: 'photo' }))).toBe('NOT_ELIGIBLE');
  });

  it('organizers must pick a real team, and share chat and tasks with it', async () => {
    expect(await err(portal.signup({ role: 'ORGANIZER', student_id: oid, ...base }))).toBe('BAD_TEAM');
    await portal.signup({ role: 'ORGANIZER', student_id: oid, ...base, team_id: 'org-1' });
    const { account } = await portal.login('ORGANIZER', oid, 'password123');
    await portal.postMessage(account, '  مرحبا  ');
    const msgs = await portal.messages(account);
    expect(msgs.map((m) => [m.body, m.mine])).toEqual([['مرحبا', true]]);
    await portal.setTask(account, 'g1', true);
    expect((await portal.teamSpace(account)).done.map((d) => d.task_id)).toEqual(['g1']);
    expect(await err(portal.setTask(account, 'p1', true))).toBe('BAD_TASK'); // another team's task
  });
});

describe('demo mode', () => {
  it('opens a fictional demo graduate and organizer with no phone or password', async () => {
    const ids = portal.demoIds();
    const g = await portal.demoLogin('GRAD', ids.GRAD[0]);
    expect(g.account.role).toBe('GRAD');
    expect(await portal.accountFromToken(g.token)).not.toBeNull();
    const again = await portal.demoLogin('GRAD', ids.GRAD[0]);
    expect(again.account.id).toBe(g.account.id);
    const o = await portal.demoLogin('ORGANIZER');
    expect(o.account.team_id).toBeTruthy();
  });
  it('refuses any ID that is not a demo account', async () => {
    const real = graduates().find((x) => !portal.demoIds().GRAD.includes(x.student_id))!;
    await expect(portal.demoLogin('GRAD', real.student_id)).rejects.toMatchObject({ status: 403 });
  });
  it('is off when DEMO_MODE=off', async () => {
    process.env.DEMO_MODE = 'off';
    await expect(portal.demoLogin('GRAD')).rejects.toMatchObject({ status: 403 });
    delete process.env.DEMO_MODE;
  });
});
