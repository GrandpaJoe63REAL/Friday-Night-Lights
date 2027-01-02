import { expect, it } from 'vitest';
import { me } from '../src/engine/core';
import { DEF_LIST, OFF_LIST } from '../src/engine/data';
import { depthFor, slotsFor, startersFor } from '../src/engine/depth';
import { playerLook, spotGrade, spotsFor, stateStarters, swapIn } from '../src/engine/lineup';
import { make } from './helpers';

it('gives all eleven starters a card of their own in every scheme', () => {
  const L = make(5); const plan = me(L).plan;
  for (const [side, list] of [['off', OFF_LIST], ['def', DEF_LIST]] as const) for (const k of list) {
    const p = { ...plan, [side]: k }; const spots = spotsFor(p, side); const slots = slotsFor(p); expect(spots.length).toBe(11); expect(new Set(spots.map((x) => x.id)).size).toBe(11);
    for (const pos of new Set(spots.map((x) => x.pos))) expect(spots.filter((x) => x.pos === pos).map((x) => x.i).sort()).toEqual([...Array(slots[pos]).keys()]);
    for (const row of [1, 2, 3]) { const c = spots.filter((x) => x.row === row).map((x) => x.col).sort((a, b) => a - b); c.forEach((x, i) => { expect(x).toBeLessThanOrEqual(11); if (i) expect(x - c[i - 1], `${k} row ${row}`).toBeGreaterThanOrEqual(2); }); }
  }
});
it('swaps players without losing anyone', () => {
  expect(swapIn([1, 2, 3, 4], 1, 4, 2)).toEqual([4, 2, 3, 1]); expect(swapIn([1, 2, 3, 4], 2, 1, 2)).toEqual([2, 1, 3, 4]); expect(swapIn([1, 2, 3, 4], 1, 9, 2)).toEqual([9, 2, 1, 3, 4]); expect(swapIn([5], 5, 9, 1)).toEqual([9, 5]); expect(swapIn([], -1, 9, 1)).toEqual([9]);
  const L = make(5); const t = me(L); const d = depthFor(L, t); const st = startersFor(L, t, d); const sub = d.OL.find((id) => !st.OL.some((p) => p.id === id))!;
  t.depth.OL = swapIn(d.OL, st.OL[3].id, sub, 5); expect(startersFor(L, t).OL.map((p) => p.id)).toEqual(st.OL.map((p, i) => (i === 3 ? sub : p.id)));
});
it('grades a starter against the state and keeps faces steady', () => {
  const L = make(5); const all = stateStarters(L); const q = all.QB; expect(q.length).toBeGreaterThan(20); expect(spotGrade(99, q)).toBe('A+'); expect(spotGrade(1, q)).toBe('F'); expect(spotGrade(q[Math.floor(q.length / 2)], q)).toMatch(/[BC]/);
  const p = L.players[me(L).roster[0]]; expect(playerLook(L, p)).toEqual(playerLook(L, p));
});
