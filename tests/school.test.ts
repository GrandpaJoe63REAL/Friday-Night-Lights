import { expect, it } from 'vitest';
import { me, tname } from '../src/engine/core';
import { KNOWN, abbrOf, cleanTown, readable, schoolOf, schoolProblem, setKnown, setSchool, turfColors, venue } from '../src/engine/school';
import { check, make } from './helpers';

it('renames the school everywhere and keeps the football the same', () => {
  const L = make(7); const t = me(L); const old = tname(t); const before = JSON.stringify([t.roster, t.cash, t.prestige, t.plan]); expect(L.news.some((n) => n.text.includes(old))).toBe(true);
  setSchool(L, { ...schoolOf(t), town: '  Lincoln   High School ', mascot: 'River Kings', abbr: 'lk!', c1: '#ffffff', stadium: 'Memorial Field', turf: 'blue' });
  expect([t.town, t.mascot, t.abbr, venue(t)]).toEqual(['Lincoln', 'River Kings', 'LK', 'Memorial Field']); expect(t.c1).not.toBe('#ffffff'); expect(readable('#a8202e')).toBe('#a8202e');
  expect(L.news.some((n) => n.text.includes(old))).toBe(false); expect(L.news.some((n) => n.text.includes('Lincoln River Kings'))).toBe(true); expect(JSON.stringify([t.roster, t.cash, t.prestige, t.plan])).toBe(before); check(L); expect(turfColors(t)[0]).not.toBe(turfColors({ c1: t.c1 })[0]);
});
it('turns down names that would not work', () => {
  const L = make(7); const s = schoolOf(me(L)); const other = L.teams.find((t) => t.tid !== L.user)!; expect(schoolProblem(L, s)).toBeNull();
  for (const bad of [{ town: ' ' }, { mascot: '' }, { town: other.town.toUpperCase() }]) { expect(schoolProblem(L, { ...s, ...bad })).toBeTruthy(); setSchool(L, { ...s, ...bad }); expect(tname(me(L))).toBe(`${s.town} ${s.mascot}`); }
  expect([abbrOf('Oak Ridge'), abbrOf('Harlan'), abbrOf('North Port Bay'), cleanTown('Lincoln HS'), cleanTown('Highland')]).toEqual(['OAR', 'HAR', 'NPB', 'Lincoln', 'Highland']);
});
it('gives each reputation a different start', () => {
  const key = (k?: (typeof KNOWN)[number]['id']) => { const L = make(7); if (k) setKnown(L, k); const t = me(L); return [t.boosters, t.academics, t.community, t.cash, t.fac.weight].join(); };
  expect(key('all')).toBe(key()); expect(new Set(KNOWN.map((k) => key(k.id))).size).toBe(KNOWN.length);
});
