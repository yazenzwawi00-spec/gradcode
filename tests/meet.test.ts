import { describe, expect, it } from 'vitest';
import * as portal from '../server/services/portal';
import { familyFor, shareLocation, stopSharing } from '../server/services/meet';
import { findGraduate } from '../server/data/files';
import { bearing, direction, distanceM } from '../lib/meet';

describe('meet your family', () => {
  it('shows a graduate only their own family, and stops when the family stops', async () => {
    const me = (await portal.demoLogin('GRAD')).account;
    const g = findGraduate(me.student_id)!.graduate_id;
    await shareLocation({ g, guest: `${g}-T1`, name: 'أمي', lat: 26.3074, lng: 50.1505, acc: 12 });
    await shareLocation({ g, guest: `${g}-T1`, name: 'أمي', lat: 26.3075, lng: 50.1506 }); // an update replaces, no history
    const fam = (await familyFor(me)).family;
    expect(fam).toHaveLength(1);
    expect(fam[0]).toMatchObject({ name: 'أمي', lat: 26.3075 });

    const other = (await portal.demoLogin('GRAD', portal.demoIds().GRAD.find((x) => x !== me.student_id))).account;
    expect((await familyFor(other)).family).toHaveLength(0);

    await stopSharing(g, `${g}-T1`);
    expect((await familyFor(me)).family).toHaveLength(0);
  });
  it('refuses an unknown invitation and organizers', async () => {
    await expect(shareLocation({ g: '299999999', guest: 'x', name: 'x', lat: 1, lng: 1 })).rejects.toMatchObject({ status: 404 });
    const org = (await portal.demoLogin('ORGANIZER')).account;
    await expect(familyFor(org)).rejects.toMatchObject({ status: 403 });
  });
  it('gives distance and direction in words', () => {
    const a = { lat: 26.3077, lng: 50.1517 }, b = { lat: 26.3074, lng: 50.1505 };
    expect(Math.round(distanceM(a, b))).toBeGreaterThan(100);
    expect(direction(bearing(a, b), true)).toBe('الغرب');
  });
});
