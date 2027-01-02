import { ARCHETYPES, CONFS, DEFENSES, DEF_LIST, FEEDERS, FEEDER_NAMES, FIRST, LAST, NATIONALS, OFFENSES, OFF_LIST, POS_WEIGHTS, ROSTER_TARGET, SCHOOLS, SIZE, SPORTS } from './data';
import { Rng, autoLearn, clamp, ovrAt, refreshOvr } from './core';
import type { FacilityKey, GamePlan, League, Player, Pos, Prospect, RatingKey, Ratings, Sliders, Staff, StaffRole, Team } from './types';
import { POSITIONS } from './types';

const BASE: Record<Pos, Partial<Record<RatingKey, number>>> = {
  // Offsets from the player's level for ratings the position does not need. Neighbouring positions stay playable.
  QB: { vis: -8, hnd: -14, cov: -10, tck: -20, acc: -4, str: -10 },
  RB: { cov: -9, tck: -10, rte: -12, prs: -20 },
  WR: { cov: -6, tck: -18, vis: -12, str: -14 },
  TE: { tck: -9, prs: -10, cov: -16, vis: -20, acc: -8 },
  OL: { tck: -10, prs: -9, spd: -26, acc: -18, cov: -36 },
  DL: { rbk: -9, pbk: -11, spd: -14, cov: -30, hnd: -26 },
  LB: { rbk: -12, vis: -10, acc: -4, agi: -5, hnd: -14 },
  DB: { hnd: -8, rte: -11, vis: -9, str: -14 },
  K: { spd: -10, str: -12 },
};
const PHYS: RatingKey[] = ['spd', 'acc', 'agi', 'str', 'sta'];
const KEYS: RatingKey[] = ['spd', 'acc', 'agi', 'str', 'sta', 'thp', 'tha', 'pkt', 'vis', 'hnd', 'rte', 'rbk', 'pbk', 'tck', 'prs', 'cov', 'kpw', 'kac', 'iq', 'cmp', 'dis', 'lea', 'coa'];

export function makePlayer(r: Rng, id: number, tid: number, pos: Pos, grade: number, level: number, room: number): Player {
  const rt = {} as Ratings;
  const w = POS_WEIGHTS[pos];
  for (const k of KEYS) {
    let v: number;
    if (w[k]) v = level + r.norm(0, 6);
    else if (BASE[pos][k] !== undefined) v = level + BASE[pos][k]! + r.norm(0, 7);
    else if (k === 'dis' || k === 'lea' || k === 'coa' || k === 'cmp' || k === 'iq') v = r.norm(k === 'lea' ? 38 : 50, 15) + (grade - 9) * 3;
    else if (PHYS.includes(k)) v = level - 6 + r.norm(0, 8);
    else v = r.range(8, 26);
    rt[k] = clamp(Math.round(v), 5, 97);
  }
  const young = (12 - grade) * (pos === 'OL' || pos === 'DL' ? 11 : 6);
  const p: Player = {
    id, tid, first: r.pick(FIRST), last: r.pick(LAST), num: 0, grade, pos,
    ht: Math.round(SIZE[pos][0] + r.norm(0, 1.6) - (grade < 10 ? 1 : 0)), wt: Math.round(SIZE[pos][1] + r.norm(0, 12) - young),
    r: rt, ovr: 0, pot: 0, we: clamp(Math.round(r.norm(55, 17)), 8, 99),
    aca: clamp(Math.round(r.norm(56, 18)), 8, 99), gpa: 0, risk: clamp(Math.round(r.norm(28, 17)), 2, 90),
    morale: Math.round(r.range(62, 82)), fatigue: 0, inj: null, elig: true, susp: 0, fam: { [pos]: clamp(60 + (grade - 9) * 14, 40, 100) },
    promises: [], st: {}, gSum: 0, gN: 0, hist: [], awards: [],
  };
  p.gpa = +clamp(1.5 + p.aca * 0.024 + r.norm(0, 0.25), 0.8, 4).toFixed(2);
  if (r.chance(0.32)) p.sport = r.pick(SPORTS);
  p.ovr = ovrAt(p, pos);
  p.pot = clamp(Math.round(p.ovr + room), p.ovr, 99);
  // Two-way kids are normal in high school, so most players know a second spot a little.
  const second = POSITIONS.filter((x) => x !== pos && x !== 'K').map((x) => ({ x, o: ovrAt(p, x) })).sort((a, b) => b.o - a.o)[0];
  if (second && r.chance(0.6)) p.fam[second.x] = Math.round(r.range(25, 70));
  return p;
}

/** Expected rating by grade and program strength. The parity slider squeezes or stretches the gap between programs. */
export const levelFor = (prestige: number, grade: number, sl: Sliders) =>
  36 + (grade - 9) * 6.2 + (prestige - 50) * (0.10 + sl.parity * 0.0024);
export const roomFor = (r: Rng, grade: number) => Math.max(0, r.norm((12 - grade) * 7.5 + 1, 5));

export function giveNumber(L: { players: Record<number, Player>; teams: Team[] }, p: Player, r: Rng, want?: number) {
  const used = new Set(L.teams[p.tid].roster.filter((x) => x !== p.id).map((x) => L.players[x]?.num));
  if (want && !used.has(want)) { p.num = want; return; }
  const span: Record<Pos, [number, number]> = { QB: [1, 19], RB: [20, 45], WR: [1, 19], TE: [80, 89], OL: [50, 79], DL: [50, 99], LB: [30, 59], DB: [1, 39], K: [1, 49] };
  for (let i = 0; i < 60; i++) { const n = r.int(...span[p.pos]); if (!used.has(n)) { p.num = n; return; } }
  for (let n = 1; n < 100; n++) if (!used.has(n)) { p.num = n; return; }
}

export function makeStaff(r: Rng, id: number, role: StaffRole, quality: number, arch?: string): Staff {
  const a = arch ? ARCHETYPES[role].find((x) => x.name === arch)! : r.pick(ARCHETYPES[role]);
  const lvl = clamp(Math.round(1 + quality / 18 + r.norm(0, 1)), 1, 8);
  const s: Staff = {
    id, first: r.pick(FIRST), last: r.pick(LAST), role, arch: a.name, age: r.int(26, 62), lvl, xp: r.int(0, 60), pts: lvl, skills: {},
    pay: 0, years: r.int(1, 3), teach: clamp(Math.round(34 + quality * 0.4 + r.norm(0, 8)), 20, 95),
  };
  // A Student GM is a teenager who leaves at graduation. "Teaching" is their film IQ.
  if (role === 'FA') { s.age = r.int(15, 17); s.years = 18 - s.age; s.lvl = s.pts = clamp(Math.round(quality / 25 + r.norm(0.6, 0.7)), 1, 5); s.teach = clamp(Math.round(22 + quality * 0.62 + r.norm(0, 7)), 15, 95); }
  autoLearn(r, s);
  s.pay = staffPay(s);
  return s;
}
export const staffPay = (s: Staff) => s.role === 'HC' ? 0 : s.role === 'FA' ? 200 + s.lvl * 100 : Math.round((1800 + s.lvl * 900 + s.teach * 26) / 100) * 100;

export function styleOf(p: Team['pers']): string {
  const a = p.aggr > 0.62 ? 'Gambler' : p.aggr < 0.38 ? 'Conservative' : 'Balanced';
  const b = p.recruit > p.develop ? 'recruiter' : 'developer';
  const c = p.discipline > 0.6 ? 'strict' : p.discipline < 0.35 ? 'lenient' : '';
  return `${a} ${b}${c ? `, ${c}` : ''}`;
}
export function makePlan(r: Rng, pers: Team['pers']): GamePlan {
  const off = r.pick(OFF_LIST);
  return {
    off, def: r.pick(DEF_LIST), run: clamp(Math.round(OFFENSES[off].run + r.norm(0, 5)), 15, 90), tempo: Math.round(r.range(25, 75)),
    aggr: Math.round(15 + pers.aggr * 70), blitz: Math.round(clamp(20 + pers.aggr * 40 + r.norm(0, 8), 5, 90)),
    rot: Math.round(r.range(20, 80)), deep: Math.round(r.range(25, 65)), key: 'balanced',
  };
}

export function makeTeam(r: Rng, tid: number, conf: number, raw: (typeof SCHOOLS)[number], prestige: number): Team {
  const f = () => clamp(Math.round(prestige / 14 + r.norm(0, 0.9)), 1, conf < 0 ? 10 : 9);
  const pers = { aggr: r.next(), recruit: r.next(), develop: r.next(), discipline: r.next() };
  const plan = makePlan(r, pers);
  return {
    tid, town: raw[0], mascot: raw[1], abbr: raw[2], c1: raw[3], c2: raw[4], conf,
    size: `${clamp(Math.round(1 + prestige / 19 + r.norm(0, 0.8)), 1, 6)}A`, prestige: Math.round(prestige), academics: Math.round(r.range(35, 85)),
    community: Math.round(r.range(40, 90)), boosters: Math.round(r.range(45, 65)),
    fac: { weight: f(), training: f(), film: f(), field: f(), classroom: f(), stadium: f() } as Record<FacilityKey, number>,
    cash: Math.round(r.range(6000, 14000) + prestige * 150), pers, style: styleOf(pers), plan,
    fam: { [plan.off]: 75, [plan.def]: 75 }, staff: [], roster: [], depth: {},
    w: 0, l: 0, cw: 0, cl: 0, pf: 0, pa: 0, streak: 0, elo: 1500 + (prestige - 50) * 7, rival: tid ^ 1, hist: [],
    agg: { runs: 0, passes: 0, ry: 0, py: 0, ory: 0, opy: 0, blitz: 0, fourthGo: 0, fourth: 0 }, equip: 2,
  };
}

export function fillStaff(L: League, r: Rng, t: Team, roles: StaffRole[] = ['HC', 'OC', 'DC', 'ST', 'SC', 'AA']) {
  for (const role of roles) if (!t.staff.some((s) => s.role === role)) t.staff.push(makeStaff(r, L.nextId++, role, t.prestige));
  // Coordinators coach the scheme they know.
  const oc = t.staff.find((s) => s.role === 'OC'); const dc = t.staff.find((s) => s.role === 'DC');
  const oa = oc && ARCHETYPES.OC.find((a) => a.name === oc.arch)?.off; const da = dc && ARCHETYPES.DC.find((a) => a.name === dc.arch)?.def;
  if (t.tid !== L.user) {
    if (oa && !oa.includes(t.plan.off) && r.chance(0.7)) { t.plan.off = r.pick(oa); t.plan.run = OFFENSES[t.plan.off].run; t.fam[t.plan.off] ??= 55; }
    if (da && !da.includes(t.plan.def) && r.chance(0.7)) { t.plan.def = r.pick(da); t.fam[t.plan.def] ??= 55; }
  }
}

export function fillRoster(L: League, r: Rng, t: Team) {
  for (const pos of POSITIONS) for (let i = 0; i < ROSTER_TARGET[pos]; i++) {
    const grade = r.weighted([9, 10, 11, 12], (x) => [3, 3, 2.7, 2.5][x - 9]);
    addPlayer(L, r, t, pos, grade);
  }
}
export function addPlayer(L: League, r: Rng, t: Team, pos: Pos, grade: number, adj = 0): Player {
  const p = makePlayer(r, L.nextId++, t.tid, pos, grade, levelFor(t.prestige, grade, L.sliders) + r.norm(adj, 5.5), roomFor(r, grade));
  L.players[p.id] = p; t.roster.push(p.id); giveNumber(L, p, r); return p;
}

/** Eighth graders from every conference's feeder schools. `years` ahead = 1 creates 7th graders. */
export function makeProspects(L: League, r: Rng, classYear: number, grade: 7 | 8): Prospect[] {
  const out: Prospect[] = [];
  for (let conf = 0; conf < CONFS.length; conf++) {
    const locals = L.teams.filter((t) => t.conf === conf);
    for (let i = 0; i < 42; i++) {
      const pos = r.weighted(POSITIONS, (x) => ROSTER_TARGET[x]);
      const talent = r.norm(0, 1);
      const p = makePlayer(r, L.nextId++, -1, pos, grade, 37 + talent * 6 - (grade === 7 ? 4 : 0), Math.max(4, 22 + talent * 5 + r.norm(0, 7)));
      const w = () => 0.4 + r.next();
      const pr: Prospect = {
        ...p, home: conf, feeder: `${r.pick(FEEDER_NAMES)} ${r.pick(FEEDERS)}`, stars: 1, scouted: 20, suitors: {}, committed: null, used: {}, classYear,
        prefs: { winning: w(), facilities: w(), academics: w(), playing: w(), proximity: w() },
      };
      const value = pr.pot * 0.65 + pr.ovr * 0.35 + r.norm(0, 3);
      pr.stars = value > 69 ? 5 : value > 62 ? 4 : value > 54 ? 3 : value > 47 ? 2 : 1;
      if (r.chance(0.12)) { const t = r.pick(locals); pr.legacy = true; pr.legacyTid = t.tid; }
      const pool = L.teams.filter((t) => t.conf >= 0);
      for (let k = r.int(3, 5); k > 0; k--) {
        const t = r.weighted(pool, (x) => (pr.suitors[x.tid] !== undefined ? 0 : (x.conf === conf ? 9 : 0.35) * (0.4 + x.prestige / 60) * (0.6 + x.pers.recruit)));
        pr.suitors[t.tid] = Math.round(r.range(4, 14) + baseInterest(L, pr, t) * 0.35);
      }
      if (pr.legacyTid !== undefined) pr.suitors[pr.legacyTid] = (pr.suitors[pr.legacyTid] ?? 6) + 16;
      out.push(pr);
    }
  }
  return out;
}

/** 0-100: how good a match the school is before anyone picks up the phone. */
export function baseInterest(L: League, p: Prospect, t: Team): number {
  const need = clamp(60 - t.roster.filter((id) => L.players[id]?.pos === p.pos && L.players[id].grade < 12).length * 7, 5, 95);
  const last = t.hist[t.hist.length - 1];
  const wins = t.w + t.l ? (t.w / (t.w + t.l)) * 100 : last ? (last.w / Math.max(1, last.w + last.l)) * 100 : t.prestige;
  const v = {
    winning: 0.5 * wins + 0.5 * t.prestige, facilities: Object.values(t.fac).reduce((a, b) => a + b, 0) / 0.6,
    academics: t.academics, playing: need, proximity: t.conf === p.home ? 85 : 25,
  };
  let s = 0; let w = 0;
  for (const k of Object.keys(p.prefs) as (keyof typeof v)[]) { s += v[k] * p.prefs[k]; w += p.prefs[k]; }
  return s / w;
}

export function buildWorld(L: League, r: Rng) {
  SCHOOLS.forEach((raw, i) => L.teams.push(makeTeam(r, i, Math.floor(i / 8), raw, clamp(r.norm(50, 14), 22, 86))));
  NATIONALS.forEach((raw, i) => L.teams.push(makeTeam(r, SCHOOLS.length + i, -1, raw, 88 + i * 2)));
}
export function populate(L: League, r: Rng) {
  for (const t of L.teams) { fillStaff(L, r, t); fillRoster(L, r, t); }
}
export { DEFENSES, refreshOvr };
