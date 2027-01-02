import { expect } from 'vitest';
import { LOOKS } from '../src/engine/coach';
import type { CoachLook } from '../src/engine/types';
import { DEFAULT_SLIDERS, advance, newLeague, takeJob } from '../src/engine/season';
import { answer, openMsgs } from '../src/engine/events';
import type { League, Mode } from '../src/engine/types';

export const make = (seed: number, mode: Mode = 'standard') => newLeague({ seed, coach: 'Test Coach', arch: 'Developer', mode, sliders: DEFAULT_SLIDERS });
export function check(L: League) {
  const seen = new Set<number>();
  for (const t of L.teams) for (const id of t.roster) {
    const p = L.players[id]; expect(p, `player ${id}`).toBeDefined(); expect(p.tid).toBe(t.tid); expect(seen.has(id)).toBe(false); seen.add(id);
    for (const v of [p.ovr, p.pot, p.gpa, p.morale, p.fatigue, ...Object.values(p.r)]) expect(Number.isFinite(v)).toBe(true);
    expect(p.pot).toBeGreaterThanOrEqual(p.ovr);
  }
  expect(Object.keys(L.players).length).toBe(seen.size);
}
export function playYear(L: League) {
  const y = L.year; let n = 0;
  while (L.year === y && n++ < 40) {
    if (L.wrap?.fired) takeJob(L, L.wrap.jobs[0]);
    for (const m of openMsgs(L)) answer(L, m.id, m.options![n % m.options!.length].id);
    advance(L);
  }
  expect(L.year).toBe(y + 1); expect(L.phase).toBe('PRESEASON');
}

export function longRun(seed: number, mode: Mode) {
  const L = make(seed, mode);
  for (let i = 0; i < 8; i++) {
    playYear(L); check(L);
    // A save must survive the trip to storage: JSON turns NaN and Infinity into null.
    JSON.stringify(L, (k, v) => { if (typeof v === 'number') expect(Number.isFinite(v), k).toBe(true); return v; });
  }
  expect(L.summaries.length).toBe(8); expect(new Set(L.summaries.map((s) => s.champ)).size).toBeGreaterThan(1);
}

/** Checks that every part of a look is one the portrait can draw. */
export function parseLook(l: CoachLook) { for (const k of ['hair', 'beard', 'eyes', 'hat', 'top'] as const) expect(LOOKS[k] as readonly string[]).toContain(l[k]); expect(LOOKS.skin[l.skin]).toBeDefined(); expect(LOOKS.hairC[l.hairC]).toBeDefined(); }
