import { describe, expect, it } from 'vitest';
import { buildICS, stationState, todaysStation, type JStation } from '../lib/journey';

const st = (id: string, order: number, opens: string, closes: string): JStation =>
  ({ id, order, opens_at: opens, closes_at: closes, phase: 'p', title: id, question: id, summary: '', steps: [] });
const list = [
  st('status', 1, '2027-03-21T08:00:00+03:00', '2027-03-27T23:59:00+03:00'),
  st('gown', 2, '2027-04-04T08:00:00+03:00', '2027-04-08T23:59:00+03:00'),
  st('invites', 3, '2027-04-01T08:00:00+03:00', '2027-04-10T23:59:00+03:00'),
  st('day', 4, '2027-04-15T17:00:00+03:00', '2027-04-15T22:00:00+03:00'),
];
const at = (iso: string) => new Date(iso);

describe('journey engine (organizers’ stations.json)', () => {
  it('opens on the station whose window contains today', () => {
    expect(todaysStation(list, at('2027-03-22T10:00:00+03:00'))).toEqual({ index: 0, phase: 'active' });
  });
  it('when windows overlap, the most recently opened station wins', () => {
    expect(todaysStation(list, at('2027-04-05T10:00:00+03:00')).index).toBe(1);
    expect(todaysStation(list, at('2027-04-09T10:00:00+03:00')).index).toBe(2);
  });
  it('between windows, the next station to open', () => {
    expect(todaysStation(list, at('2027-04-12T10:00:00+03:00'))).toEqual({ index: 3, phase: 'between' });
  });
  it('before the first and after the last station', () => {
    expect(todaysStation(list, at('2026-12-06T10:00:00+03:00'))).toEqual({ index: 0, phase: 'not-started' });
    expect(todaysStation(list, at('2027-06-01T10:00:00+03:00'))).toEqual({ index: 3, phase: 'finished' });
    expect(todaysStation([], at('2027-01-01T00:00:00Z')).phase).toBe('empty');
  });
  it('a station is upcoming, open or done by its own dates', () => {
    expect(stationState(list[1], at('2027-04-01T00:00:00+03:00'))).toBe('upcoming');
    expect(stationState(list[1], at('2027-04-05T00:00:00+03:00'))).toBe('open');
    expect(stationState(list[1], at('2027-04-09T00:00:00+03:00'))).toBe('done');
  });
  it('the real stations file is in order and every window is valid', async () => {
    const doc = (await import('../data/stations.json')).default as { stations: JStation[] };
    const s = doc.stations;
    expect(s.map((x) => x.order)).toEqual(s.map((_, i) => i + 1));
    for (const x of s) expect(Date.parse(x.opens_at)).toBeLessThan(Date.parse(x.closes_at));
    for (const x of s) expect(x.short && x.check && x.ask?.q && x.ask.yes && x.ask.no).toBeTruthy();
  });
});

describe('calendar file', () => {
  it('escapes text and keeps one event valid', () => {
    const ics = buildICS({ uid: 'x', title: 'Ceremony, 2026', location: 'Hall; A', start: at('2026-12-08T13:00:00Z'), end: at('2026-12-08T16:00:00Z') });
    expect(ics).toContain('DTSTART:20261208T130000Z');
    expect(ics).toContain('SUMMARY:Ceremony\\, 2026');
    expect(ics).toContain('LOCATION:Hall\\; A');
  });
  it('puts many steps in one file, each with a reminder a day before', () => {
    const ics = buildICS(list.map((s) => ({ uid: s.id, title: s.id, location: 'KFUPM', start: at(s.opens_at), end: at(s.closes_at), alarms: ['-P1D'] })));
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(4);
    expect(ics.match(/TRIGGER:-P1D/g)).toHaveLength(4);
    expect(ics.startsWith('BEGIN:VCALENDAR') && ics.endsWith('END:VCALENDAR')).toBe(true);
  });
});

import { stations as loadStations } from '../server/data/files';
describe('organizers data files', () => {
  it('stations.json loads on the real server (every task action type is allowed)', () => {
    const st = loadStations();
    expect(st.length).toBe(12);
    const pickup = st.find((x) => x.id === 'gown-pickup')!;
    // Guidance (dress, place, time) sits in the top card; the checklist keeps only real actions.
    expect((pickup as { info?: { act?: { type?: string } }[] }).info?.[0]?.act?.type).toBe('dress');
  });
});
