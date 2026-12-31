import { expect, it } from 'vitest';
import { startSeason } from '../src/engine/season';
import { GameSim } from '../src/engine/sim';
import { pose, sceneOf, spotOf, wx } from '../src/ui/choreo';
import { make } from './helpers';

it('acts out every kind of play on the field, and ends where the engine says', () => {
  const L = make(21); startSeason(L); const kinds = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const g = new GameSim(L, L.games[i % L.games.length], i * 91 + 5);
    while (!g.done) {
      const n = g.plays.length; const before = spotOf(g); g.step(); const p = g.plays.slice(n).find((x) => x.kind !== 'info'); const s = p && sceneOf(p, before, g); if (!p || !s) continue; kinds.add(s.kind);
      for (const t of [0, 0.1, 0.35, 0.5, 0.7, 0.9, 1]) { const w = pose(s, t); expect(w.o.length + w.d.length).toBe(22); for (const q of [...w.o, ...w.d, w.ball]) { if (!(q.x > -45 && q.x < 165 && q.y > -15 && q.y < 68)) throw new Error(`${s.kind} at ${t}: ${JSON.stringify(q)} ${p.text}`); } }
      if ((s.kind === 'run' || s.kind === 'pass') && s.ok && p.kind !== 'conv') { expect(Math.abs(s.from - before.los)).toBeLessThan(1.01); /* the log keeps whole yards */ if (s.ok) expect(Math.abs(pose(s, 1).ball.x - (p.kind === 'td' ? wx(p.off, 104) : wx(p.off, p.yl)))).toBeLessThan(0.51); }
    }
  }
  for (const k of ['run', 'pass', 'sack', 'pick', 'fumble', 'kickoff', 'punt', 'fg', 'flag']) expect([...kinds]).toContain(k);
});
