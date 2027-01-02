import { expect, it } from 'vitest';
import { BACKGROUNDS, PRESETS, VOWS, director, makeVow, startCoach } from '../src/engine/coach';
import { me, roster } from '../src/engine/core';

import { make, parseLook } from './helpers';

it('gives each background its edge and each answer its effect', () => {
  const sum = (L: ReturnType<typeof make>, k: 'morale' | 'gpa') => roster(L, L.user).reduce((a, p) => a + p[k], 0); const fam = (L: ReturnType<typeof make>) => me(L).fam[me(L).plan.off];
  for (const b of BACKGROUNDS) {
    const a = make(12); const L = make(12); startCoach(L, PRESETS[1], b.id); expect(L.coach).toMatchObject({ look: PRESETS[1], bg: b.id });
    expect(me(L).boosters > me(a).boosters).toBe(b.id === 'local'); expect(sum(L, 'morale') > sum(a, 'morale')).toBe(b.id === 'player'); expect(sum(L, 'gpa') > sum(a, 'gpa')).toBe(b.id === 'teacher'); expect(fam(L) > fam(a)).toBe(b.id === 'assistant');
  }
  for (const v of VOWS) { const L = make(12); const [b, t] = [me(L).boosters, L.trust]; makeVow(L, v.id); expect([Math.sign(me(L).boosters - b), Math.sign(L.trust - t)]).toEqual({ win: [1, -1], kids: [0, 1], time: [1, 1] }[v.id]); }
});
it('always finds the same athletic director at a school', () => { for (let s = 1; s < 30; s++) { const L = make(s); expect(director(L)).toEqual(director(L)); parseLook(director(L).look); } });
