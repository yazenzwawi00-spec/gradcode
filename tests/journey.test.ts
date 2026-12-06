import { describe, expect, it } from 'vitest';
import { resolveJourney, stationsForPath, pathForAttendee, buildICS } from '../lib/journey';

const st = (code: string, start: string, end: string, paths = ['graduate']) => ({ code, starts_at: start, ends_at: end, paths, sort: 0 });
const list = [
  st('welcome', '2026-12-01T00:00:00Z', '2026-12-04T23:59:00Z', ['graduate', 'guest']),
  st('gown', '2026-12-05T06:00:00Z', '2026-12-07T12:00:00Z'),
  st('day', '2026-12-08T00:00:00Z', '2026-12-08T18:00:00Z', ['graduate', 'guest']),
];

describe('journey engine', () => {
  it('filters stations by path', () => {
    expect(stationsForPath(list, 'guest').map((s) => s.code)).toEqual(['welcome', 'day']);
  });
  it('opens at the station whose window contains now', () => {
    const r = resolveJourney(list, new Date('2026-12-06T10:00:00Z'));
    expect(r.phase).toBe('active');
    expect(r.stations[r.currentIndex].code).toBe('gown');
    expect(r.stations.map((s) => s.status)).toEqual(['done', 'current', 'upcoming']);
  });
  it('between windows, the next station is current', () => {
    const r = resolveJourney(list, new Date('2026-12-07T20:00:00Z'));
    expect(r.phase).toBe('between');
    expect(r.stations[r.currentIndex].code).toBe('day');
  });
  it('before the journey starts and after it ends', () => {
    expect(resolveJourney(list, new Date('2026-11-01T00:00:00Z')).phase).toBe('not-started');
    const end = resolveJourney(list, new Date('2027-01-01T00:00:00Z'));
    expect(end.phase).toBe('finished');
    expect(end.currentIndex).toBe(2);
  });
  it('empty journey', () => {
    expect(resolveJourney([], new Date()).phase).toBe('empty');
  });
  it('picks the right path for a ticket holder', () => {
    expect(pathForAttendee('GUEST', true)).toBe('guest');
    expect(pathForAttendee('STUDENT', true)).toBe('honors');
    expect(pathForAttendee('STUDENT', false)).toBe('graduate');
  });
  it('builds a valid calendar file', () => {
    const ics = buildICS({ uid: 'x', title: 'Ceremony, 2026', location: 'Hall; A', start: new Date('2026-12-08T13:00:00Z'), end: new Date('2026-12-08T16:00:00Z') });
    expect(ics).toContain('DTSTART:20261208T130000Z');
    expect(ics).toContain('SUMMARY:Ceremony\\, 2026');
  });
});
