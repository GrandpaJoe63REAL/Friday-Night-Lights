import { autoLearn, me, name, rnd, roster } from './core';
import { teamRatings } from './depth';
import { nextGame, oppOf, runCamp, setCaptains } from './season';
import type { League, WeekPlan } from './types';

/** Helpers for new coaches. Nothing here runs unless the coach asks or is in a first season with tips on. */
export const learning = (L: League) => !L.tips?.off && (L.career.seasons === 0 || !!L.tips?.again);
/** The assistant who gives the tips. */
export function guide(L: League): string { const s = me(L).staff.find((x) => x.role === 'OC') ?? me(L).staff.find((x) => x.role !== 'HC' && x.role !== 'FA'); return s ? `Coach ${s.last}` : 'Your staff'; }
export const prepLeft = (L: League) => !L.campDone || roster(L, L.user).filter((p) => p.captain).length < 3 || me(L).staff.some((s) => s.pts > 0);
/** Finishes whatever is left of camp with safe choices. Anything the coach already chose stays. */
export function staffPrep(L: League): string {
  if (!L.campDone) runCamp(L, 'install');
  const caps = roster(L, L.user).filter((p) => p.captain); const more = roster(L, L.user).filter((p) => p.grade >= 11 && !p.captain).sort((a, b) => b.r.lea - a.r.lea).slice(0, 3 - caps.length);
  if (more.length) setCaptains(L, [...caps, ...more].map((p) => p.id)); rnd(L, (r) => me(L).staff.forEach((s) => autoLearn(r, s)));
  return `Camp is ready. Your captains are ${[...caps, ...more].map(name).join(', ')}.`;
}
export interface Advice { attack: 'Pound it' | 'Our usual' | 'Air it out'; stop: 'run' | 'balanced' | 'pass'; practice: WeekPlan['practice']; load: WeekPlan['load']; why: string }
/** What the staff would do against this week's opponent. */
export function advice(L: League): Advice | null {
  const g = nextGame(L); if (!g) return null; const o = oppOf(L, g); const u = teamRatings(L, o.tid).units; const m = teamRatings(L, L.user).units; const run = m.runO - u.runD; const pass = m.passO - u.passD;
  const stop = o.plan.run > 57 ? 'run' : o.plan.run < 43 ? 'pass' : 'balanced'; const legs = roster(L, L.user).filter((p) => p.starter); const tired = legs.reduce((a, p) => a + p.fatigue, 0) / Math.max(1, legs.length);
  const attack = run > pass + 4 ? 'Pound it' : pass > run + 4 ? 'Air it out' : 'Our usual'; const load = tired > 30 ? 'rest' : 'normal';
  return { attack, stop, load, practice: stop === 'run' ? 'rundef' : stop === 'pass' ? 'passdef' : attack === 'Pound it' ? 'run' : attack === 'Air it out' ? 'pass' : 'balanced',
    why: `${o.town} ${stop === 'run' ? 'likes to run' : stop === 'pass' ? 'likes to throw' : 'mixes it up'}, and ${attack === 'Pound it' ? 'our best matchup is on the ground' : attack === 'Air it out' ? 'our best matchup is through the air' : 'we match up about the same on the ground and through the air'}.${load === 'rest' ? ' Our legs are heavy, so go light this week.' : ''}` };
}
