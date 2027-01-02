import { DEFENSES, OFFENSES, POS_WEIGHTS } from './data';
import { canPlay, clamp, effAt, famAt, roster } from './core';
import type { GamePlan, League, Player, Pos, Team } from './types';
import { POSITIONS } from './types';

export const OFF_POS: Pos[] = ['QB', 'RB', 'WR', 'TE', 'OL'];
export const DEF_POS: Pos[] = ['DL', 'LB', 'DB'];
export const slotsFor = (plan: GamePlan): Record<Pos, number> => ({
  QB: 1, RB: 1, WR: 2, TE: 0, OL: 5, ...OFFENSES[plan.off].slots, ...DEFENSES[plan.def].slots, K: 1,
} as Record<Pos, number>);
export const IRONMAN = 35;

/** Best available order at each spot. Ironman teams (low rotation) also let stars play both ways. */
export function autoDepth(L: League, t: Team): Record<Pos, number[]> {
  const ps = roster(L, t.tid); const slots = slotsFor(t.plan); const out = {} as Record<Pos, number[]>;
  for (const pos of POSITIONS) {
    const own = ps.filter((p) => p.pos === pos).sort((a, b) => effAt(b, pos) - effAt(a, pos));
    let list = own;
    if (pos !== 'K' && pos !== 'QB') {
      const nth = own.filter(canPlay)[Math.max(0, slots[pos] - 1)];
      const bar = nth ? effAt(nth, pos) + (t.plan.rot <= IRONMAN ? 2 : 99) : 0;
      const isOff = OFF_POS.includes(pos);
      const extra = ps.filter((p) => p.pos !== pos && p.pos !== 'QB' && p.pos !== 'K' && canPlay(p) && OFF_POS.includes(p.pos) !== isOff && famAt(p, pos) >= 20 && effAt(p, pos) > bar);
      list = [...own, ...extra.slice(0, own.length < slots[pos] ? 6 : 2)].sort((a, b) => effAt(b, pos) - effAt(a, pos));
    }
    out[pos] = list.map((p) => p.id);
  }
  return out;
}
/** The coach's own order first, then everyone else at the position. */
export function depthFor(L: League, t: Team): Record<Pos, number[]> {
  const auto = autoDepth(L, t);
  for (const pos of POSITIONS) {
    const mine = t.depth[pos]?.filter((id) => L.players[id]?.tid === t.tid);
    if (mine?.length) auto[pos] = [...mine, ...roster(L, t.tid).filter((p) => p.pos === pos && !mine.includes(p.id)).sort((a, b) => b.ovr - a.ovr).map((p) => p.id)];
  }
  return auto;
}
export function startersFor(L: League, t: Team, d = depthFor(L, t)): Record<Pos, Player[]> {
  const slots = slotsFor(t.plan); const out = {} as Record<Pos, Player[]>;
  const usedO = new Set<number>(); const usedD = new Set<number>();
  for (const pos of POSITIONS) {
    const used = DEF_POS.includes(pos) ? usedD : usedO; out[pos] = [];
    for (const id of d[pos]) { if (out[pos].length >= slots[pos]) break; const p = L.players[id]; if (canPlay(p) && !used.has(id)) { out[pos].push(p); used.add(id); } }
  }
  return out;
}

const avg = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 20);
export interface Units { passO: number; runO: number; passD: number; runD: number; rush: number; block: number; st: number }
/** Turns eleven players a side into the unit ratings the play engine compares. `eff` applies fatigue in games. */
export function unitsOf(s: Record<Pos, Player[]>, plan: GamePlan, eff: (p: Player, pos: Pos) => number = effAt): Units {
  const e = (pos: Pos) => avg(s[pos].map((p) => eff(p, pos)));
  const k = (pos: Pos, key: 'rbk' | 'pbk' | 'prs' | 'cov' | 'tck') => avg(s[pos].map((p) => (p.r[key] * eff(p, pos)) / Math.max(1, p.ovr)));
  const catchers = [...s.WR.map((p) => eff(p, 'WR')), ...s.TE.map((p) => eff(p, 'TE'))];
  const legs = s.QB[0] ? (s.QB[0].r.spd + s.QB[0].r.agi) / 2 : 20;
  const qbRun = plan.off === 'Option' ? 0.2 : plan.off === 'Spread' ? 0.08 : 0.03;
  const block = 0.5 * e('OL') + 0.5 * k('OL', 'pbk');
  const rush = 0.55 * k('DL', 'prs') + 0.25 * e('DL') + 0.2 * k('LB', 'prs');
  return {
    passO: 0.46 * e('QB') + 0.34 * avg(catchers) + 0.2 * block,
    runO: (0.36 - qbRun * 0.5) * e('RB') + qbRun * legs + (0.64 - qbRun * 0.5) * (0.5 * e('OL') + 0.5 * k('OL', 'rbk')),
    passD: 0.56 * e('DB') + 0.2 * k('LB', 'cov') + 0.24 * rush,
    runD: 0.5 * e('DL') + 0.36 * e('LB') + 0.14 * k('DB', 'tck'),
    rush, block, st: e('K'),
  };
}

export function schemeFit(L: League, t: Team, plan: GamePlan = t.plan): { off: number; def: number } {
  const saved = t.plan; t.plan = plan;
  const s = startersFor(L, t); t.plan = saved;
  const fit = (pos: Pos[], needs: string[]) => {
    const ps = pos.flatMap((x) => s[x]); if (!ps.length) return 40;
    // Judge each player only on the needs his position actually uses.
    const d = ps.flatMap((p) => { const n = needs.filter((k) => POS_WEIGHTS[p.pos][k as 'spd'] || k === 'iq' || k === 'dis'); return n.length ? [avg(n.map((k) => p.r[k as 'spd'])) - p.ovr] : []; });
    return Math.round(clamp(58 + avg(d) * 6, 5, 99));
  };
  return { off: fit(OFFENSES[plan.off].fitPos, OFFENSES[plan.off].needs), def: fit(DEFENSES[plan.def].fitPos, DEFENSES[plan.def].needs) };
}
/** How many points better (or worse) a player is at what the scheme asks for than at everything else. Null when the scheme does not lean on the position. */
export function playerFit(p: Player, pos: Pos, plan: GamePlan): number | null {
  const s = OFF_POS.includes(pos) ? OFFENSES[plan.off] : DEFENSES[plan.def]; if (!s.fitPos.includes(pos)) return null;
  const n = s.needs.filter((k) => POS_WEIGHTS[pos][k as 'spd']); return n.length ? avg(n.map((k) => p.r[k as 'spd'])) - p.ovr : null;
}
/** Rating points a unit gains or loses from how well the scheme suits it and how well it is known. */
export const schemeBonus = (fit: number, fam: number) => (fit - 50) * 0.06 + (fam - 60) * 0.05;

export function teamRatings(L: League, tid: number) {
  const t = L.teams[tid]; const s = startersFor(L, t); const u = unitsOf(s, t.plan);
  const off = 0.5 * u.passO + 0.5 * u.runO; const def = 0.5 * u.passD + 0.5 * u.runD;
  return { ovr: Math.round(0.47 * off + 0.47 * def + 0.06 * u.st), off: Math.round(off), def: Math.round(def), st: Math.round(u.st), units: u };
}
