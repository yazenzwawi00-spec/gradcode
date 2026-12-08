import { describe, expect, it } from 'vitest';
import { applyLive, EMPTY_LIVE, withDates } from '../lib/live';
import { marchQueue, myTurn } from '../lib/march';
import { colleges } from '../server/data/files';
import * as portal from '../server/services/portal';
import { getLive, updateLive } from '../server/services/live';
import { organizers } from '../server/data/files';

describe('live state', () => {
  it('reducer: broadcast, stage, crowd, counter', () => {
    let s = applyLive(EMPTY_LIVE, { type: 'broadcast', text: ' Gate 1 full ', level: 'warn' });
    expect(s.broadcast?.text).toBe('Gate 1 full');
    s = applyLive(s, { type: 'crowd', place: 'g1', level: 'busy' });
    s = applyLive(s, { type: 'checkin', delta: -5 });
    expect(s.checked_in).toBe(0);
    s = applyLive(s, { type: 'checkin', delta: 12 });
    expect([s.crowd.g1, s.checked_in, s.version]).toEqual(['busy', 12, 4]);
    expect(applyLive(s, { type: 'reset' }).broadcast).toBeNull();
  });

  it('reducer: exit waves are clamped and announce each wave', () => {
    let s = applyLive(EMPTY_LIVE, { type: 'exit_wave', n: 1 });
    expect(s.exit_wave).toBe(1);
    expect(s.messages[0].text).toContain('الدفعة 1');
    s = applyLive(s, { type: 'exit_wave', n: 99 });
    expect(s.exit_wave).toBe(5);
    s = applyLive(s, { type: 'exit_wave', n: 0 });
    expect([s.exit_wave, s.messages.length]).toEqual([0, 2]);
  });

  it('march queue: men first, largest college first; countdown to my turn', () => {
    const q = marchQueue(colleges());
    expect(q[0].group).toBe('M');
    expect(q.findIndex((x) => x.group === 'FB')).toBeGreaterThan(q.findLastIndex((x) => x.group === 'M'));
    const start = new Date('2027-04-15T18:00:00Z');
    const live = applyLive(EMPTY_LIVE, { type: 'on_stage', college: q[0].key }, start);
    const mine = q[2];
    const t = myTurn(q, live, `${mine.college}-MB`, mine.college, start);
    expect(t.state).toBe('soon');
    expect(t.ahead).toBe(2);
    expect(myTurn(q, live, `${q[0].college}-MB`, q[0].college, start).state).toBe('now');
  });

  it('only organizers change the shared state, and updates are not lost', async () => {
    const oid = organizers()[2].student_id;
    await portal.signup({ role: 'ORGANIZER', student_id: oid, phone: '0550000001', first_name: 'a', last_name: 'b', password: 'password123', team_id: 'org-2' });
    const { account } = await portal.login('ORGANIZER', oid, 'password123');
    const before = (await getLive()).checked_in;
    await Promise.all(Array.from({ length: 8 }, () => updateLive(account, { type: 'checkin', delta: 1 })));
    expect((await getLive()).checked_in).toBe(before + 8);
    await expect(updateLive({ ...account, role: 'GRAD' }, { type: 'reset' })).rejects.toThrow();
  });
});

describe('announcements history', () => {
  it('keeps every broadcast, newest first, even after it is cleared', () => {
    let s = applyLive(EMPTY_LIVE, { type: 'broadcast', text: 'Gate 3 is busy', level: 'warn' });
    s = applyLive(s, { type: 'clear_broadcast' });
    s = applyLive(s, { type: 'broadcast', text: 'Starting in 10 minutes', level: 'info' });
    expect(s.broadcast?.text).toBe('Starting in 10 minutes');
    expect(s.messages.map((m) => m.text)).toEqual(['Starting in 10 minutes', 'Gate 3 is busy']);
    expect(new Set(s.messages.map((m) => m.id)).size).toBe(2);
  });
});

describe('content editor (organizer edits without code)', () => {
  it('changes a step date and the journey reads it', () => {
    const s = applyLive(EMPTY_LIVE, { type: 'set_dates', station: 'rehearsal', opens_at: '2027-04-13T20:00:00+03:00', closes_at: '2027-04-13T23:00:00+03:00' });
    const out = withDates([{ id: 'rehearsal', opens_at: '2027-04-14T20:30:00+03:00', closes_at: '2027-04-14T22:30:00+03:00', updated_at: '2026-12-01' as string | undefined }], s.content);
    expect(out[0].opens_at).toBe('2027-04-13T17:00:00.000Z');
    expect(out[0].updated_at).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it('ignores a step that closes before it opens', () => {
    const s = applyLive(EMPTY_LIVE, { type: 'set_dates', station: 'rehearsal', opens_at: '2027-04-14T23:00:00+03:00', closes_at: '2027-04-14T20:00:00+03:00' });
    expect(s.content?.dates.rehearsal).toBeUndefined();
  });
  it('adds and removes news and FAQ', () => {
    let s = applyLive(EMPTY_LIVE, { type: 'add_news', title: 'Rehearsal moved', body: 'It is now on Tuesday.' });
    s = applyLive(s, { type: 'add_faq', q: 'Can I bring flowers?', a: 'Yes, small bouquets.' });
    expect(s.content?.news).toHaveLength(1); expect(s.content?.faq).toHaveLength(1);
    s = applyLive(s, { type: 'remove_content', kind: 'news', at: s.content!.news[0].at });
    expect(s.content?.news).toHaveLength(0);
  });
});
