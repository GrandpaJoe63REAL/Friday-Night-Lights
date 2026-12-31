import { describe, expect, it } from 'vitest';
import { finishWeek, gamesOf, rankings, startSeason, startSpring, startUserGame, takeJob } from '../src/engine/season';
import { roster, me, minGpa, canPlay } from '../src/engine/core';
import { recruit } from '../src/engine/recruit';
import { GameSim } from '../src/engine/sim';
import { effAt } from '../src/engine/core';
import { switchPos } from '../src/engine/grow';
import { teamRatings } from '../src/engine/depth';

import { make } from './helpers';

describe('league', () => {
  it('gives every school ten games against different opponents, ending with rivals', () => {
    const L = make(5);
    for (const t of L.teams.filter((x) => x.conf >= 0)) {
      const gs = gamesOf(L, t.tid); expect(gs.length).toBe(10); expect(new Set(gs.map((x) => x.week)).size).toBe(10);
      expect(new Set(gs.map((x) => x.home + x.away - t.tid)).size).toBe(10);
    }
    for (const x of L.games.filter((y) => y.week === 10)) expect(L.teams[x.home].rival).toBe(x.away);
  });
  it('is reproducible from a seed', () => { const a = make(9); const b = make(9); startSeason(a); startSeason(b); finishWeek(a); finishWeek(b); expect(JSON.stringify(a)).toBe(JSON.stringify(b)); });
});

describe('game engine', () => {
  it('adds up: quarters, drives, player and team stats', () => {
    const L = make(11); startSeason(L);
    for (let i = 0; i < 120; i++) {
      const gm = L.games[i % L.games.length]; const s = new GameSim(L, gm, i * 77 + 1); s.runAll(); const b = s.box(); expect(s.done).toBe(true); expect(b.home.pts).not.toBe(b.away.pts);
      for (const [side, tid] of [[b.home, gm.home], [b.away, gm.away]] as const) {
        expect(side.q.reduce((a, c) => a + (c ?? 0), 0)).toBe(side.pts); const ps = b.players.filter((p) => p.tid === tid); const sum = (k: 'ry' | 'pc' | 'pa' | 'ra') => ps.reduce((a, p) => a + (p.st[k] ?? 0), 0);
        expect(sum('ry')).toBe(side.ry); expect(sum('pc')).toBe(side.pc); expect(ps.reduce((a, p) => a + (p.st.rec ?? 0), 0)).toBe(side.pc);
      }
      expect(Math.round(b.home.top + b.away.top)).toBeLessThanOrEqual(2880);
    }
  });
  it('stops for the coach and accepts every kind of answer', () => {
    const kinds = new Set<string>();
    for (let seed = 1; seed < 14; seed++) { const L = make(seed); startSeason(L); const s = startUserGame(L)!; s.ask = 'all'; let n = 0; while (!s.done && n++ < 2000) { s.step(); if (s.decision) { kinds.add(s.decision.kind.split(':')[0]); s.choose(s.decision.options[n % s.decision.options.length].id); } } expect(s.done).toBe(true); finishWeek(L, s); expect(L.week).toBe(2); expect(me(L).w + me(L).l).toBe(1); }
    for (const k of ['fourth', 'redzone', 'twomin', 'halftime', 'pat']) expect(kinds.has(k), k).toBe(true);
  });
  it('rewards better teams', () => { const L = make(21); startSeason(L); const rk = [...L.teams].filter((t) => t.conf >= 0).sort((a, b) => teamRatings(L, b.tid).ovr - teamRatings(L, a.tid).ovr); let w = 0; for (let i = 0; i < 60; i++) { const s = new GameSim(L, { ...L.games[0], home: rk[2].tid, away: rk[28].tid }, i); s.runAll(); if (s.s[0].box.pts > s.s[1].box.pts) w++; } expect(w).toBeGreaterThan(50); });
});

describe('rules', () => {
  it('keeps ineligible, hurt and suspended players off the field', () => { const L = make(31); startSeason(L); const qb = roster(L, L.user).filter((p) => p.pos === 'QB').sort((a, b) => b.ovr - a.ovr)[0]; qb.elig = false; const s = startUserGame(L)!; s.ask = 'none'; s.runAll(); expect(s.box().players.some((p) => p.id === qb.id)).toBe(false); expect(canPlay(qb)).toBe(false); });
  it('sidelines players under the GPA cutoff at progress reports', () => { const L = make(32); startSeason(L); while (L.week < 4) finishWeek(L); for (const p of roster(L, L.user)) expect(p.elig).toBe(p.gpa >= minGpa(L)); });
  it('charges a learning penalty for a new position', () => { const L = make(33); const p = roster(L, L.user).find((x) => x.pos === 'RB')!; const b = effAt(p, 'DB'); p.fam.DB = 0; switchPos(p, 'DB'); expect(effAt(p, 'DB')).toBeLessThan(p.ovr); p.fam.DB = 100; expect(effAt(p, 'DB')).toBeGreaterThan(b - 1); });
  it('spends attention points and lifts interest', () => { const L = make(34); startSeason(L); const p = L.prospects.find((x) => x.home === me(L).conf && x.classYear === L.year + 1)!; const ap = L.ap; const i = p.suitors[L.user] ?? 0; recruit(L, p, 'visit'); expect(L.ap).toBe(ap - 5); expect(p.suitors[L.user]).toBeGreaterThan(i); });
  it('will not start spring for a fired coach', () => { const L = make(35); startSeason(L); L.goals = [{ id: 'wins', text: 'Win 99', who: 'Boosters', target: 99 }]; while (L.phase !== 'WRAPUP') { L.trust = 0; finishWeek(L); } expect(L.wrap!.fired).toBe(true); startSpring(L); expect(L.phase).toBe('WRAPUP'); takeJob(L, L.wrap!.jobs[0]); startSpring(L); expect(L.phase).toBe('SPRING'); expect(me(L).staff[0].role).toBe('HC'); });
  it('ranks 32 schools', () => expect(rankings(make(36)).length).toBe(32));
});
