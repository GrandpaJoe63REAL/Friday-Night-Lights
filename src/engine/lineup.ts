import { canPlay, clamp, effAt, me } from './core';
import { DEF_POS, depthFor, startersFor } from './depth';
import { switchPos } from './grow';
import { LOOKS } from './coach';
import type { CoachLook, Defense, GamePlan, League, Offense, Player, Pos } from './types';

/** One place on the field. `i` is the starter number at the position, and `col` is where the card starts on a 12-column row (a card is 2 wide). */
export interface Spot { id: string; name: string; pos: Pos; i: number; row: number; col: number }
export type Side = 'off' | 'def' | 'st';
const s = (id: string, name: string, pos: Pos, i: number, row: number, col: number): Spot => ({ id, name, pos, i, row, col });
const line = (from: number) => [s('LT', 'Left tackle', 'OL', 0, 1, from), s('LG', 'Left guard', 'OL', 1, 1, from + 2), s('C', 'Center', 'OL', 2, 1, from + 4), s('RG', 'Right guard', 'OL', 3, 1, from + 6), s('RT', 'Right tackle', 'OL', 4, 1, from + 8)];
const te = s('TE', 'Tight end', 'TE', 0, 1, 11); const qb = (col: number) => s('QB', 'Quarterback', 'QB', 0, 2, col);
const wr = (i: number, col: number) => s(`WR${i + 1}`, i < 2 ? `Wide receiver ${i + 1}` : `Slot receiver ${i - 1}`, 'WR', i, 2, col);
const wide = [...line(2), wr(0, 1), wr(2, 3), qb(5), s('RB', 'Running back', 'RB', 0, 2, 7), wr(3, 9), wr(1, 11)];
const OFF: Record<Offense, Spot[]> = {
  'Spread': wide, 'Air Raid': wide,
  'Power I': [...line(1), te, wr(0, 1), s('HB', 'Halfback', 'RB', 0, 2, 3), qb(5), s('FB', 'Fullback', 'RB', 1, 2, 7), wr(1, 11)],
  'Wing-T': [...line(1), te, wr(0, 1), s('HB', 'Halfback', 'RB', 0, 2, 3), qb(5), s('FB', 'Fullback', 'RB', 1, 2, 7), s('WB', 'Wingback', 'RB', 2, 2, 11)],
  'Option': [...line(2), wr(0, 1), s('LSB', 'Left slotback', 'RB', 1, 2, 3), qb(5), s('BB', 'B-back', 'RB', 0, 2, 7), s('RSB', 'Right slotback', 'RB', 2, 2, 9), wr(1, 11)],
};
const dl4 = [s('LE', 'Left end', 'DL', 0, 1, 3), s('DT1', 'Left tackle', 'DL', 1, 1, 5), s('DT2', 'Right tackle', 'DL', 2, 1, 7), s('RE', 'Right end', 'DL', 3, 1, 9)];
const dl3 = [s('LE', 'Left end', 'DL', 0, 1, 4), s('NT', 'Nose tackle', 'DL', 1, 1, 6), s('RE', 'Right end', 'DL', 2, 1, 8)];
const lb3 = [s('WLB', 'Weak-side linebacker', 'LB', 0, 2, 3), s('MLB', 'Middle linebacker', 'LB', 1, 2, 6), s('SLB', 'Strong-side linebacker', 'LB', 2, 2, 9)];
const db4 = [s('CB1', 'Cornerback 1', 'DB', 0, 3, 1), s('FS', 'Free safety', 'DB', 1, 3, 5), s('SS', 'Strong safety', 'DB', 2, 3, 7), s('CB2', 'Cornerback 2', 'DB', 3, 3, 11)];
const db5 = [s('CB1', 'Cornerback 1', 'DB', 0, 3, 1), s('FS', 'Free safety', 'DB', 1, 3, 4), s('SS', 'Strong safety', 'DB', 2, 3, 6), s('NB', 'Nickel back', 'DB', 4, 3, 8), s('CB2', 'Cornerback 2', 'DB', 3, 3, 11)];
const DEF: Record<Defense, Spot[]> = {
  '4-3': [...dl4, ...lb3, ...db4],
  '3-4': [...dl3, s('LOLB', 'Left outside linebacker', 'LB', 0, 2, 2), s('LILB', 'Left inside linebacker', 'LB', 1, 2, 5), s('RILB', 'Right inside linebacker', 'LB', 2, 2, 7), s('ROLB', 'Right outside linebacker', 'LB', 3, 2, 10), ...db4],
  '3-3-5': [...dl3, ...lb3, ...db5],
  '4-2-5': [...dl4, s('WLB', 'Weak-side linebacker', 'LB', 0, 2, 4), s('MLB', 'Middle linebacker', 'LB', 1, 2, 8), ...db5],
};
export const spotsFor = (plan: GamePlan, side: Side): Spot[] => (side === 'off' ? OFF[plan.off] : side === 'def' ? DEF[plan.def] : [s('K', 'Kicker', 'K', 0, 1, 6)]);

export const sideOfSpot = (x: Spot): Side => (x.pos === 'K' ? 'st' : DEF_POS.includes(x.pos) ? 'def' : 'off');

/** Puts `b` where `a` is. A player already on the list trades places; a new one pushes `a` down to first backup. */
export function swapIn(ids: number[], a: number, b: number, starters: number): number[] {
  const n = [...ids]; const i = n.indexOf(a); const j = n.indexOf(b);
  if (i < 0) return [...n.filter((x) => x !== b).slice(0, starters), b, ...n.filter((x) => x !== b).slice(starters)];
  if (j >= 0) { [n[i], n[j]] = [n[j], n[i]]; return n; }
  n[i] = b; n.splice(Math.max(i + 1, Math.min(starters, n.length)), 0, a); return n;
}

/** Every starter's rating in the state, by position, lowest first. */
export function stateStarters(L: League): Record<Pos, number[]> {
  const out = {} as Record<Pos, number[]>;
  for (const t of L.teams) { const st = startersFor(L, t); for (const k of Object.keys(st) as Pos[]) (out[k] ??= []).push(...st[k].map((p) => effAt(p, k))); }
  for (const k of Object.keys(out) as Pos[]) out[k].sort((a, b) => a - b); return out;
}
const CUTS: [number, string][] = [[0.96, 'A+'], [0.89, 'A'], [0.81, 'A-'], [0.72, 'B+'], [0.62, 'B'], [0.52, 'B-'], [0.42, 'C+'], [0.32, 'C'], [0.22, 'C-'], [0.14, 'D+'], [0.06, 'D']];
/** A school grade for one spot: how the starter compares with everyone in the state who starts at the position. */
export function spotGrade(v: number, all: number[]): string { if (!all?.length) return 'C'; const pct = (all.filter((x) => x < v).length + all.filter((x) => x === v).length / 2) / all.length; return CUTS.find(([c]) => pct >= c)?.[1] ?? 'F'; }

/** A player's face. Worked out from the player's id, so it stays the same for all four years and never needs saving. */
export function playerLook(L: League, p: Player): CoachLook {
  let h = (L.seed ^ Math.imul(p.id + 11, 2654435761)) >>> 0; const r = () => { h = (Math.imul(h ^ (h >>> 15), 1597334677) + 12345) >>> 0; return (h >>> 4) / 2 ** 28; }; r();
  const hair = LOOKS.hair[Math.floor(r() * 7)]; const beard = r() < (clamp(p.grade, 9, 12) - 9) * 0.13 ? (['stubble', 'mustache', 'goatee'] as const)[Math.floor(r() * 3)] : 'none';
  return { skin: Math.floor(r() * 6), hair, hairC: Math.floor(r() * r() * 5), beard, eyes: 'none', hat: 'none', top: 'polo' };
}

/** Where a player sits on the depth chart, and what changes if they sit out. */
export interface Role {
  /** Every spot the player starts at. Hurt or suspended players show the spot they would have. */
  starts: Spot[];
  /** For players who do not start: their place in line behind the starters, and the starter they are closest to replacing. */
  backup?: { pos: Pos; line: number; ahead?: Player; spot?: Spot };
  /** True when the player cannot play right now. */
  out: boolean;
  /** Who comes off the bench when this player is out, for each position. */
  next: { pos: Pos; p: Player }[];
}
const withPlayer = (L: League, p: Player): League => ({ ...L, players: { ...L.players, [p.id]: p } });
export function roleOf(L: League, p: Player): Role {
  const t = me(L); const well = withPlayer(L, { ...p, inj: null, elig: true, susp: 0 }); const d = depthFor(well, t); const st = startersFor(well, t, d);
  const spots = [...spotsFor(t.plan, 'off'), ...spotsFor(t.plan, 'def'), ...spotsFor(t.plan, 'st')]; const starts = spots.filter((x) => st[x.pos][x.i]?.id === p.id);
  const without = startersFor(withPlayer(L, { ...p, inj: null, elig: false, susp: 0 }), t); const next: Role['next'] = [];
  for (const pos of new Set(starts.map((x) => x.pos))) { const was = new Set(st[pos].map((x) => x.id)); const sub = without[pos].find((x) => !was.has(x.id)); if (sub) next.push({ pos, p: sub }); }
  const role: Role = { starts, out: !canPlay(p), next }; if (starts.length) return role;
  const on = new Set(st[p.pos].map((x) => x.id)); const line = d[p.pos].filter((id) => !on.has(id)).indexOf(p.id) + 1; const ahead = [...st[p.pos]].sort((a, b) => effAt(a, p.pos) - effAt(b, p.pos))[0];
  role.backup = { pos: p.pos, line, ahead, spot: spots.find((x) => x.pos === p.pos && st[x.pos][x.i] === ahead) ?? spots.find((x) => x.pos === p.pos) }; return role;
}
/** The same player after learning a new position, without moving anyone for real. */
export function roleIfMoved(L: League, p: Player, pos: Pos): { role: Role; p: Player } {
  const q: Player = { ...p, fam: { ...p.fam } }; switchPos(q, pos); q.fam[pos] = Math.max(q.fam[pos] ?? 0, 55); return { p: q, role: roleOf(withPlayer(L, q), q) };
}
