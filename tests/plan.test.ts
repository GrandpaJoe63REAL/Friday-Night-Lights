import { expect, it } from 'vitest';
import { finishWeek, needsPlan, planLeft, setPlanPart, startSeason } from '../src/engine/season';
import { me, roster } from '../src/engine/core';
import { OFFENSES } from '../src/engine/data';
import { make } from './helpers';

it('resets the game plan every week, but not schemes, depth or focus players', () => {
  const L = make(8); setPlanPart(L, 'attack'); startSeason(L); expect(planLeft(L).length).toBe(3); // a plan started in camp counts for week 1
  const p = me(L).plan; const id = roster(L, L.user)[0].id; const off = p.off; me(L).depth = { QB: [...me(L).roster] }; L.plan.focus = [id];
  Object.assign(p, { run: 88, tempo: 90, key: 'run', blitz: 95 }); Object.assign(L.plan, { practice: 'run', load: 'hard' }); (['stop', 'practice', 'load'] as const).forEach((k) => setPlanPart(L, k)); expect(needsPlan(L)).toBe(false);
  finishWeek(L); expect(needsPlan(L)).toBe(true); expect(planLeft(L).length).toBe(4);
  expect(p).toMatchObject({ off, run: OFFENSES[off].run, tempo: 50, key: 'balanced', blitz: 40 }); expect(L.plan).toMatchObject({ practice: 'balanced', load: 'normal', focus: [id] }); expect(me(L).depth.QB).toBeDefined();
  while (L.phase !== 'WRAPUP') finishWeek(L); expect(needsPlan(L)).toBe(false); // simming never needs a plan
});
