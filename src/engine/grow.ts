import { POS_WEIGHTS } from './data';
import { Rng, clamp, refreshOvr, skill, teach } from './core';
import type { League, Player, Pos, RatingKey, Team } from './types';

const PHYS: RatingKey[] = ['spd', 'acc', 'agi', 'str', 'sta'];
/** Raises a player's ratings by about `n` overall points, weighted to what the position uses. */
export function grow(r: Rng, p: Player, n: number, t?: Team) {
  const w = POS_WEIGHTS[p.pos]; const sc = t ? skill(t, 'sc_str') * 0.08 : 0; const sp = t ? skill(t, 'sc_spd') * 0.1 : 0;
  const bump = (k: RatingKey, v: number) => { const f = Math.floor(v); p.r[k] = clamp(p.r[k] + f + (r.chance(v - f) ? 1 : 0), 3, 99); };
  for (const k in p.r) {
    const key = k as RatingKey; let v = w[key] ? n * r.range(0.65, 1.4) : n * r.range(0, 0.45);
    if (PHYS.includes(key)) v *= 0.85 + sc + (key === 'spd' || key === 'acc' ? sp : 0);
    bump(key, v);
  }
  refreshOvr(p);
}
/** Yearly growth in overall points: age, work ethic, coaching, facilities, playing time and how far there is to go. */
export function yearlyGrowth(L: League, r: Rng, p: Player, t: Team, snaps: number): number {
  const base = [6.4, 5.4, 4.4][Math.min(2, Math.max(0, p.grade - 9))];
  const gap = p.pot - p.ovr; const sk = (id: string) => skill(t, id);
  const mult = 0.62 + p.we * 0.0052 + (p.r.coa - 50) * 0.003 + (teach(t) - 55) * 0.004 + (t.fac.weight - 4) * 0.018 + (t.fac.field - 4) * 0.012
    + Math.min(snaps, 500) * 0.0004 + (t.tid === L.user ? 0 : (t.pers.develop - 0.5) * 0.14)
    + sk('hc_dev') * 0.05 + (gap > 14 ? sk('hc_pot') * 0.06 : 0) + (p.grade <= 10 ? sk('hc_young') * 0.05 : 0);
  let g = base * mult * clamp(0.35 + gap / 16, 0.3, 1.45) + r.norm(0, 1.8);
  if (r.chance(0.045)) g += r.range(4, 9); // late bloomer
  if (p.inj && p.inj.weeks > 8) g -= 3;
  return Math.max(-3, g);
}
export function switchPos(p: Player, pos: Pos) {
  p.fam[p.pos] = Math.max(p.fam[p.pos] ?? 0, 60); p.pos = pos; p.fam[pos] ??= 15;
  const gap = p.pot - p.ovr; refreshOvr(p); p.pot = clamp(p.ovr + gap, p.ovr, 99);
}
