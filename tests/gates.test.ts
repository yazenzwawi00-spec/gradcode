import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import stadium from '../data/stadium.json';
import places from '../data/places.json';
import seats from '../data/seats.json';
import { graduates } from '../server/data/files';

// One source for gate names: data/stadium.json. Every other file and the campus map must use the same words.
const names = new Set(stadium.gates.map((g) => g.name.ar));
const namesEn = new Set(stadium.gates.map((g) => g.name.en));

describe('gate names come from one source', () => {
  it('graduates, seats and places use the stadium.json gate names', () => {
    for (const g of graduates()) expect(names).toContain((g as { stadium_gate: string }).stadium_gate);
    for (const v of Object.values(seats.gates)) expect(names).toContain(v);
    for (const s of seats.sections) expect(names).toContain(s.gateAr);
    for (const p of places.places.filter((x) => x.type === 'gate')) { expect(names).toContain(p.name.ar); expect(namesEn).toContain(p.name.en); }
  });
  it('the campus map names stadium gates the same way, and calls road gates "campus gates"', () => {
    const html = readFileSync('public/campus-3d/index.html', 'utf8');
    for (const n of names) expect(html).toContain(n);
    expect(html).not.toMatch(/\{ar:'بوابة [١-٥]'/);
    const data = readFileSync('public/campus-3d/campus-data.js', 'utf8');
    expect(data).not.toMatch(/"بوابة [١-٥]/);
  });
  it('no old gate wording is left in the data', () => {
    for (const f of ['stations', 'visitors', 'flow', 'places', 'guest-checklist', 'faq']) {
      expect(readFileSync(`data/${f}.json`, 'utf8')).not.toMatch(/البوابة (الغربية|الشمالية|الشرقية|الجنوبية)|(West|North|East|South) Gate/);
    }
  });
});
