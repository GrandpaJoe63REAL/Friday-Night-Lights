import { ARCHETYPES, LEVELS, POS_WEIGHTS, SKILLS, SIZE, MAX_RANK } from './data';
import type { League, Player, Pos, RatingKey, Staff, StaffRole, Stats, StatKey, Team } from './types';
import { POSITIONS } from './types';

export const clamp = (v: number, lo = 0, hi = 99) => Math.max(lo, Math.min(hi, v));

/** Seeded random numbers. `next` advances whatever state holder it is given, so a saved league stays reproducible. */
export class Rng {
  constructor(public s: number) {}
  next() {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) { return a + (b - a) * this.next(); }
  int(a: number, b: number) { return Math.floor(this.range(a, b + 1)); }
  chance(p: number) { return this.next() < p; }
  norm(mean = 0, sd = 1) { return mean + sd * Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(2 * Math.PI * this.next()); }
  pick<T>(a: readonly T[]): T { return a[Math.floor(this.next() * a.length)]; }
  weighted<T>(a: readonly T[], w: (x: T) => number): T {
    const ws = a.map((x) => Math.max(0, w(x)));
    let r = this.next() * ws.reduce((x, y) => x + y, 0);
    for (let i = 0; i < a.length; i++) { r -= ws[i]; if (r <= 0) return a[i]; }
    return a[a.length - 1];
  }
  shuffle<T>(a: T[]): T[] { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
}
/** Runs `fn` with the league's random state and stores the advanced state back. */
export function rnd<T>(L: League, fn: (r: Rng) => T): T { const r = new Rng(L.rng); const out = fn(r); L.rng = r.s; return out; }

export function ovrAt(p: Pick<Player, 'r' | 'wt'>, pos: Pos): number {
  let s = 0; let w = 0;
  for (const [k, v] of Object.entries(POS_WEIGHTS[pos])) { s += p.r[k as RatingKey] * v; w += v; }
  let o = s / w;
  if (pos === 'OL' || pos === 'DL') o -= clamp((SIZE[pos][1] - 25 - p.wt) * 0.12, 0, 8); // too light for the line
  return clamp(Math.round(o), 1, 99);
}
export const famAt = (p: Player, pos: Pos) => p.fam[pos] ?? 0;
/** Rating the player actually plays at: being new to a position costs up to 18%. */
export const effAt = (p: Player, pos: Pos) => ovrAt(p, pos) * (0.82 + 0.0018 * famAt(p, pos));
export const refreshOvr = (p: Player) => { p.ovr = ovrAt(p, p.pos); p.pot = Math.max(p.pot, p.ovr); };
export const bestPositions = (p: Player) => POSITIONS.map((pos) => ({ pos, ovr: ovrAt(p, pos), eff: Math.round(effAt(p, pos)) })).sort((a, b) => b.eff - a.eff);

export const roster = (L: League, tid: number): Player[] => L.teams[tid].roster.map((id) => L.players[id]);
export const me = (L: League): Team => L.teams[L.user];
export const name = (p: { first: string; last: string }) => `${p.first} ${p.last}`;
export const tname = (t: Pick<Team, 'town' | 'mascot'>) => `${t.town} ${t.mascot}`;
export const canPlay = (p: Player) => !p.inj && p.elig && p.susp <= 0;
export const status = (p: Player) => p.inj ? `Out: ${p.inj.name} (${p.inj.weeks} wk)` : !p.elig ? 'Ineligible' : p.susp > 0 ? `Suspended (${p.susp})` : 'Available';
export const gradeName = (g: number) => ({ 7: '7th', 8: '8th', 9: 'Fr', 10: 'So', 11: 'Jr', 12: 'Sr' } as Record<number, string>)[g] ?? String(g);
export const gradeLong = (g: number) => ({ 7: '7th grader', 8: '8th grader', 9: 'Freshman', 10: 'Sophomore', 11: 'Junior', 12: 'Senior' } as Record<number, string>)[g] ?? String(g);
export const height = (i: number) => `${Math.floor(i / 12)}'${i % 12}"`;

export const staffOf = (t: Team, role: StaffRole) => t.staff.find((s) => s.role === role);
export function skill(t: Team, id: string): number {
  for (const s of t.staff) if (s.skills[id]) return s.skills[id];
  return 0;
}
/** How well the coaches teach. The Student GM watches film and does not coach, so they never count here. */
export const teach = (t: Team) => { const c = t.staff.filter((s) => s.role !== 'FA'); return c.length ? c.reduce((a, s) => a + s.teach, 0) / c.length : 35; };
export function canLearn(s: Staff, id: string): boolean {
  const list = SKILLS[s.role]; const i = list.findIndex((k) => k.id === id);
  if (i < 0 || s.pts < 1 || (s.skills[id] ?? 0) >= MAX_RANK) return false;
  return i === 0 || list[i - 1].branch !== list[i].branch || (s.skills[list[i - 1].id] ?? 0) > 0;
}
export function learn(s: Staff, id: string): boolean { if (!canLearn(s, id)) return false; s.skills[id] = (s.skills[id] ?? 0) + 1; s.pts--; return true; }
export function addStaffXp(s: Staff, n: number): boolean {
  s.xp += n; let up = false;
  while (s.xp >= s.lvl * 100) { s.xp -= s.lvl * 100; s.lvl++; s.pts++; s.teach = clamp(s.teach + (s.role === 'FA' ? 5 : 1.5), 0, 95); up = true; }
  return up;
}
/** Non-player staff and AI staff spend their points at random, leaning toward their archetype. */
export function autoLearn(r: Rng, s: Staff) {
  let guard = 30;
  while (s.pts > 0 && guard-- > 0) {
    const opts = SKILLS[s.role].filter((k) => canLearn(s, k.id)); if (!opts.length) break;
    const arch = ARCHETYPES[s.role].find((a) => a.name === s.arch);
    learn(s, r.weighted(opts, (k) => (arch?.skills.includes(k.id) ? 4 : 1)).id);
  }
}

export const programLevel = (L: League) => { let l = 0; LEVELS.forEach((x, i) => { if (L.xp >= x.xp) l = i; }); return l + 1; };
export const facCap = (L: League) => Math.min(10, 2 + 2 * programLevel(L));
export const facAvg = (t: Team) => Object.values(t.fac).reduce((a, b) => a + b, 0) / 6;
export const facCost = (lvl: number) => Math.round((3500 * Math.pow(lvl + 1, 1.35)) / 500) * 500;
export const payroll = (t: Team) => t.staff.reduce((a, s) => a + s.pay, 0);
export const money = (n: number) => `${n < 0 ? '-' : ''}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
export const staffSlots = (L: League): StaffRole[] => { const l = programLevel(L); return ['OC', 'DC', 'ST', ...(l >= 2 ? ['SC'] : []), ...(l >= 3 ? ['AA'] : []), 'FA'] as StaffRole[]; };
export const weeklyAp = (L: League) => Math.round(10 + me(L).prestige / 20 + (programLevel(L) >= 6 ? 3 : 0) + (L.phase === 'SPRING' ? 5 : 0) - L.strikes * 2);

export function addStats(a: Stats, b: Stats) { for (const k in b) { const key = k as StatKey; a[key] = (a[key] ?? 0) + (b[key] ?? 0); } }
export const g = (s: Stats, k: StatKey) => s[k] ?? 0;
export const isPastPhase = (L: League) => L.phase === 'WRAPUP' || L.phase === 'SPRING' || L.phase === 'SUMMER';
export const record = (t: { w: number; l: number }) => `${t.w}-${t.l}`;
export const winPct = (t: { w: number; l: number }) => (t.w + t.l ? t.w / (t.w + t.l) : 0);
export const minGpa = (L: League) => +(1.7 + L.sliders.academics * 0.006).toFixed(2); // slider 50 -> 2.0

export function addNews(L: League, text: string, mine = false) {
  L.news.unshift({ year: L.year, week: L.week, text, mine }); if (L.news.length > 140) L.news.length = 140;
}
/** Short stat line for a player, by position. */
export function statLine(s: Stats, pos: Pos): string {
  const parts: string[] = [];
  if (g(s, 'pa') > 3) parts.push(`${g(s, 'pc')}/${g(s, 'pa')}, ${g(s, 'py')} pass yds, ${g(s, 'ptd')} TD, ${g(s, 'pin')} INT`);
  if (g(s, 'ra') > 2 || (pos === 'RB' && g(s, 'ra'))) parts.push(`${g(s, 'ra')} car, ${g(s, 'ry')} yds, ${g(s, 'rtd')} TD`);
  if (g(s, 'rec') > 0) parts.push(`${g(s, 'rec')} rec, ${g(s, 'rcy')} yds, ${g(s, 'rctd')} TD`);
  if (g(s, 'tk') > 0) parts.push(`${g(s, 'tk')} tkl${g(s, 'sck') ? `, ${g(s, 'sck')} sacks` : ''}${g(s, 'int') ? `, ${g(s, 'int')} INT` : ''}`);
  if (g(s, 'fga') || g(s, 'xpa')) parts.push(`${g(s, 'fgm')}/${g(s, 'fga')} FG, ${g(s, 'xpm')}/${g(s, 'xpa')} XP`);
  if (!parts.length && pos === 'OL' && g(s, 'snp')) parts.push(`${g(s, 'snp')} snaps, ${g(s, 'pan')} pancakes`);
  return parts.slice(0, 3).join(' · ') || (g(s, 'gp') ? `${g(s, 'gp')} games` : 'No stats yet');
}
