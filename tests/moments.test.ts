import { describe, expect, it } from 'vitest';
import { finishWeek, startSeason, startUserGame } from '../src/engine/season';
import type { AskLevel } from '../src/engine/sim';
import { make } from './helpers';

/** Plays one user game, cycling through every answer. */
function play(seed: number, ask: AskLevel) {
  const L = make(seed); startSeason(L); const s = startUserGame(L)!; s.ask = ask; const kinds = new Set<string>(); let n = 0;
  while (!s.done && n++ < 3000) { s.step(); const d = s.decision; if (d) { kinds.add(d.kind.split(':')[0]); expect(d.options.some((o) => o.id === d.rec), d.title).toBe(true); expect(new Set(d.options.map((o) => o.id)).size).toBe(d.options.length); s.choose(d.options[(n * 7 + seed) % d.options.length].id); } }
  expect(s.done).toBe(true); return { L, s, kinds };
}
describe('coaching moments', () => {
  it('come up often, in every flavor, and keep the box score honest', () => {
    const all = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      const { L, s, kinds } = play(seed, 'all'); kinds.forEach((k) => all.add(k)); const b = s.box();
      for (const [side, tid] of [[b.home, s.game.home], [b.away, s.game.away]] as const) { const sum = (k: 'ry' | 'ra' | 'pc' | 'pa') => b.players.filter((p) => p.tid === tid).reduce((a, p) => a + (p.st[k] ?? 0), 0); for (const k of ['ry', 'ra', 'pc', 'pa'] as const) expect(sum(k), k).toBe(side[k]); expect(side.q.reduce((a, c) => a + (c ?? 0), 0)).toBe(side.pts); }
      s.s.forEach((x) => expect(x.to).toBeGreaterThanOrEqual(0)); finishWeek(L, s); expect(L.week).toBe(2);
    }
    for (const k of ['toss', 'ding', 'flag', 'backups', 'swing', 'script', 'sudden', 'qb', 'hot', 'trick', 'third', 'clock', 'ice', 'puntd', 'shadow', 'stop', 'stand']) expect(all.has(k), k).toBe(true);
  }, 60000);
  it('follow the setting', () => {
    let few = 0; let key = 0; let every = 0;
    for (let seed = 1; seed <= 12; seed++) { expect(play(seed, 'none').s.calls.length).toBe(0); few += play(seed, 'few').s.calls.length; key += play(seed, 'key').s.calls.length; every += play(seed, 'all').s.calls.length; }
    expect(key).toBeGreaterThan(few * 1.6); expect(every).toBeGreaterThan(key * 1.4); expect(key / 12).toBeLessThan(35);
  }, 60000);
});
