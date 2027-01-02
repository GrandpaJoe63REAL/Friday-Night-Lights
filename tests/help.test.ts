import { expect, it } from 'vitest';
import { advice, learning, prepLeft, staffPrep } from '../src/engine/help';
import { me, roster } from '../src/engine/core';
import { setCaptains, startSeason } from '../src/engine/season';
import { make } from './helpers';

it('lets the staff finish camp without undoing the coach\'s choices', () => {
  for (let seed = 1; seed < 9; seed++) {
    const L = make(seed); const mine = roster(L, L.user).filter((p) => p.grade >= 11).sort((a, b) => a.r.lea - b.r.lea)[0]; setCaptains(L, [mine.id]); expect(prepLeft(L)).toBe(true); staffPrep(L);
    expect(prepLeft(L)).toBe(false); expect(L.campDone).toBe(true); expect(mine.captain).toBe(true); expect(roster(L, L.user).filter((p) => p.captain).length).toBe(3); expect(me(L).staff.every((s) => !s.pts)).toBe(true);
    startSeason(L); expect(advice(L)).toBeTruthy(); expect(learning(L)).toBe(true); L.tips = { done: [], off: true }; expect(learning(L)).toBe(false);
  }
});
