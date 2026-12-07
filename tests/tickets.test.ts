import { describe, expect, it } from 'vitest';
import * as portal from '../server/services/portal';
import { scanTicket } from '../server/services/tickets';
import { graduates } from '../server/data/files';

describe('gate ticket scan', () => {
  it('lets exactly one of many simultaneous scans in', async () => {
    const org = (await portal.demoLogin('ORGANIZER')).account;
    const no = `${graduates()[5].student_id}-T1`;
    const res = await Promise.all(Array.from({ length: 8 }, () => scanTicket(org, no)));
    expect(res.filter((r) => r.ok)).toHaveLength(1);
    expect(res.filter((r) => !r.ok).every((r) => !r.ok && r.reason === 'USED' && r.at)).toBe(true);
  });
  it('refuses a made-up ticket and non-organizers', async () => {
    const org = (await portal.demoLogin('ORGANIZER')).account;
    await expect(scanTicket(org, '299999999-T1')).rejects.toMatchObject({ status: 400 });
    await expect(scanTicket(org, `${graduates()[5].student_id}-T9`)).rejects.toMatchObject({ status: 400 });
    const grad = (await portal.demoLogin('GRAD')).account;
    await expect(scanTicket(grad, `${graduates()[6].student_id}-T1`)).rejects.toMatchObject({ status: 403 });
  });
});
