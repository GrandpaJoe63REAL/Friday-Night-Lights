import { describe, expect, it } from 'vitest';
import { accuracy, filmRead, measure, missBy, riskOf, studentGM } from '../src/engine/film';
import { me, staffSlots } from '../src/engine/core';
import { advance, hire, release, startSeason, startUserGame, updateSave } from '../src/engine/season';
import { unfinished } from '../src/engine/todo';
import { staffPrep } from '../src/engine/help';
import { answer, openMsgs } from '../src/engine/events';
import { make, playYear } from './helpers';

const grade = (L: ReturnType<typeof make>, q: number) => { const s = studentGM(L)!; s.teach = q; s.skills = q > 80 ? { fa_eye: 3, fa_scout: 3, fa_chart: 3, fa_clock: 3 } : {}; };
describe('the Student GM', () => {
  it('reads every call without touching the real game, and is closer to the truth when better', () => {
    const kinds = new Set<string>(); const miss = { weak: 0, sharp: 0 }; let n = 0;
    for (let seed = 1; seed <= 14; seed++) {
      const L = make(seed); startSeason(L); const g = startUserGame(L)!; const plain = startUserGame(L)!; g.ask = plain.ask = 'all'; let i = 0;
      while (!g.done && i++ < 3000) {
        g.step(); plain.step(); const d = g.decision; if (!d) continue; kinds.add(d.kind.split(':')[0]);
        const before = JSON.stringify(L); const truth = measure(g, d, 6); if (i % 9 === 0) expect(JSON.stringify(L) === before).toBe(true);
        for (const q of ['weak', 'sharp'] as const) { grade(L, q === 'weak' ? 25 : 95); const r = filmRead(g, d, truth); expect(filmRead(g, d, truth)).toEqual(r);
          for (const o of d.options) { const x = r.opts[o.id]; expect(x.why.length, `${d.kind} ${o.id}`).toBeGreaterThan(10); expect(riskOf(g, d, o.id)[1], `${d.kind} ${o.id}`).not.toMatch(/Hard to say/); x.odds.forEach((y, j) => { expect(y.p).toBeGreaterThan(0); expect(y.p).toBeLessThan(1); miss[q] += Math.abs(y.p - truth[o.id].odds[j].p); if (q === 'weak') n++; }); } }
        const id = d.options[(i * 7 + seed) % d.options.length].id; g.choose(id); plain.choose(id);
      }
      expect(g.plays).toEqual(plain.plays);
    }
    expect(miss.sharp / n).toBeLessThan(0.05); expect(miss.weak / n).toBeGreaterThan(miss.sharp / n * 3); expect(kinds.size).toBeGreaterThan(18);
  }, 90000);
  it('can be hired, let go and graduates', () => {
    const L = make(5); expect(studentGM(L)).toBeTruthy(); expect(staffSlots(L)).toContain('FA'); const low = accuracy(L);
    release(L, studentGM(L)!.id); expect(accuracy(L)).toBe(0); expect(unfinished(L).some((x) => x.text.includes('Student GM'))).toBe(true);
    const best = L.market.filter((x) => x.role === 'FA').sort((a, b) => b.teach - a.teach)[0]; hire(L, best.id); expect(studentGM(L)!.id).toBe(best.id); expect(accuracy(L)).toBeGreaterThan(low); expect(missBy(accuracy(L))).toBeLessThan(missBy(low)); expect(best.years).toBeLessThanOrEqual(3);
    for (let i = 0; i < 3; i++) playYear(L); expect(me(L).staff.some((s) => s.id === best.id)).toBe(false);
  });
  it('joins saves made before the job existed', () => { const L = make(6); me(L).staff = me(L).staff.filter((s) => s.role !== 'FA'); L.market = L.market.filter((s) => s.role !== 'FA'); updateSave(L); expect(L.market.filter((s) => s.role === 'FA').length).toBeGreaterThan(2); startSeason(L); const g = startUserGame(L)!; while (!g.decision) g.step(); expect(filmRead(g, g.decision, measure(g, g.decision, 3)).who).toBeNull(); });
});
it('the to-do box empties as the work gets done', () => {
  const L = make(7); expect(unfinished(L).length).toBeGreaterThan(1); staffPrep(L); for (const m of openMsgs(L)) answer(L, m.id, m.options![0].id);
  expect(unfinished(L)).toEqual([]); advance(L); expect(unfinished(L).map((x) => x.route)).toContain('gameplan');
});
