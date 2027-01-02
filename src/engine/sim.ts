import { INJURIES, OFFENSES, DEFENSES } from './data';
import { Rng, addStats, canPlay, clamp, effAt, name, roster, skill, teach } from './core';
import { DEF_POS, depthFor, schemeBonus, schemeFit, slotsFor, unitsOf, type Units } from './depth';
import type { Box, Drive, Game, GamePlan, League, PBox, PlayLog, Player, Pos, StatKey, Stats, Team, TeamBox } from './types';
import { POSITIONS } from './types';
import { answerMoment, moment } from './moments';

export interface DecisionOption { id: string; label: string; detail: string }
export interface Decision { kind: string; title: string; prompt: string; options: DecisionOption[]; rec: string }
/** few: only the biggest calls. key: those plus coaching moments, spaced out. all: nearly every chance to coach. */
export type AskLevel = 'all' | 'key' | 'few' | 'none';
/** One answered call, kept so the coach can look back at it. `at` is the play log length when it was made. */
export interface CallNote { q: number; clk: number; ot: number; title: string; pick: string; staff: boolean; at: number; wp: number }
interface Force { depth?: 'short' | 'mid' | 'deep'; air?: number; comp?: number; int?: number; sack?: number; burst?: number }
const NONE: Stats = {};

const newBox = (): TeamBox => ({ pts: 0, q: [0, 0, 0, 0], fd: 0, plays: 0, ry: 0, ra: 0, py: 0, pc: 0, pa: 0, to: 0, sk: 0, pen: 0, penY: 0, top: 0, t3: 0, t3m: 0, t4: 0, t4m: 0, rz: 0, rztd: 0 });

interface Side {
  t: Team; plan: GamePlan; depth: Record<Pos, number[]>; box: TeamBox; tired: Map<number, number>;
  on: Record<Pos, Player[]>; u: Units; off: number; def: number; sk: (id: string) => number;
  to: number; practice: { run: number; pass: number; rund: number; passd: number; st: number }; dis: number; half2: number; bench: Set<number>;
  /** Out for the whole game by the coach's choice. */ sat: Set<number>; /** A short-lived emotional lift that fades with every snap. */ lift: number;
}
export const fgProb = (kick: number, dist: number) => clamp(1.16 - (dist - 17) * 0.0275 + (kick - 50) * 0.008 - (dist > 42 ? (dist - 42) * 0.02 : 0), 0.02, 0.97);
const s1 = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export { clock };

/**
 * Plays one game a snap at a time. The user's game stops at `decision` when a call is needed;
 * every other game runs straight through with `runAll()`.
 */
export class GameSim {
  r: Rng; s: [Side, Side]; q = 1; clk = 720; off = 0; yl = 25; dn = 1; dist = 10; poss = -1; done = false; ot = 0;
  plays: PlayLog[] = []; drives: Drive[] = []; injuries: Box['injuries'] = [];
  decision: Decision | null = null; ask: AskLevel = 'key'; userSide = -1;
  private stats = new Map<number, Stats>(); private pts = new Map<number, number>();
  private drive: Drive | null = null; private call: string | null = null; private mode: string | null = null; private defMode: string | null = null;
  private kick: { by: number; free?: boolean } | null = null; opener = 0; private asked = new Set<string>(); private rzCount = false;
  private otTurn = 0; pat: number | null = null;
  // Coaching moments (see moments.ts)
  calls: CallNote[] = []; lastAsk = -9; tossOpen = false; dinged = -1; risky = new Set<number>(); badFlag = false; sudden = false; unanswered = 0; mood = new Map<number, number>();
  oCall: string | null = null; dCall: string | null = null; stCall: string | null = null; feed: { id: number; until: number } | null = null; shadow = -1; clockPlan: 'use' | 'hold' | null = null; private uses = new Map<string, number>();

  constructor(public L: League, public game: Game, seed: number, interactive = false) {
    this.r = new Rng(seed);
    this.s = [this.side(game.home, 0), this.side(game.away, 1)];
    if (interactive) { this.ask = L.ask ?? 'key'; this.tossOpen = true; }
    if (interactive) this.userSide = game.home === L.user ? 0 : game.away === L.user ? 1 : -1;
    this.opener = this.r.chance(0.5) ? 0 : 1;
    this.kick = { by: 1 - this.opener };
    this.log('info', 0, `${this.s[this.opener].t.town} wins the toss${this.opener === this.userSide ? '.' : ' and will receive.'}`);
  }

  private side(tid: number, i: number): Side {
    const { L } = this; const t = L.teams[tid]; const mine = tid === L.user;
    const plan = { ...t.plan }; const ps = roster(L, tid);
    const fit = schemeFit(L, t); const sk = (id: string) => skill(t, id);
    const morale = ps.reduce((a, p) => a + p.morale, 0) / Math.max(1, ps.length);
    const caps = ps.filter((p) => p.captain); const lead = caps.length ? caps.reduce((a, p) => a + p.r.lea, 0) / caps.length : 45;
    const base = (morale - 65) * 0.05 + (lead - 50) * 0.02 + (teach(t) - 55) * 0.03 + sk('hc_teach') * 0.6
      + (i === 0 && !this.game.note ? 1 + t.fac.field * 0.08 : 0) + (this.game.type === 'playoff' ? sk('hc_stage') : 0);
    const pr = { run: 0, pass: 0, rund: 0, passd: 0, st: 0 };
    if (mine) {
      const p = L.plan.practice;
      if (p === 'run') pr.run = 1.5; if (p === 'pass') pr.pass = 1.5; if (p === 'rundef') pr.rund = 1.5; if (p === 'passdef') pr.passd = 1.5; if (p === 'special') pr.st = 6;
      if (p === 'balanced') { pr.run = pr.pass = pr.rund = pr.passd = 0.4; }
    } else { pr.run = pr.pass = pr.rund = pr.passd = 0.4; }
    const tired = new Map(ps.map((p) => [p.id, p.fatigue * 0.45]));
    const side: Side = {
      t, plan, depth: depthFor(L, t), box: newBox(), tired, on: {} as Side['on'], u: {} as Units,
      off: base + schemeBonus(fit.off, t.fam[plan.off] ?? 30), def: base + schemeBonus(fit.def, t.fam[plan.def] ?? 30), sk, to: 3, practice: pr,
      dis: ps.reduce((a, p) => a + p.r.dis, 0) / Math.max(1, ps.length), half2: sk('hc_adjust') * 0.9, bench: new Set(), sat: new Set(), lift: 0,
    };
    // Teenagers: every team has good and bad Fridays.
    side.off += this.r.norm(0, 2.6); side.def += this.r.norm(0, 2.6);
    // Everybody gives a powerhouse their best shot.
    const foe = L.teams[i === 0 ? this.game.away : this.game.home]; const target = foe.prestige > t.prestige ? Math.max(0, foe.prestige - 68) * 0.13 : 0; side.off += target; side.def += target;
    this.lineup(side); return side;
  }

  /** Picks who is on the field. Tired starters come out sooner on teams that rotate heavily. */
  lineup(s: Side) {
    const slots = slotsFor(s.plan); const limit = 88 - s.plan.rot * 0.5; const usedO = new Set<number>(); const usedD = new Set<number>();
    for (const pos of POSITIONS) {
      const used = DEF_POS.includes(pos) ? usedD : usedO;
      const ok = s.depth[pos].map((id) => this.L.players[id]).filter((p) => p && canPlay(p) && !used.has(p.id) && !this.injuries.some((x) => x.id === p.id));
      const fresh = pos === 'QB' || pos === 'K' ? ok.filter((p) => !s.bench.has(p.id) && !s.sat.has(p.id)) : ok.filter((p) => (s.tired.get(p.id) ?? 0) < limit && !s.bench.has(p.id) && !s.sat.has(p.id));
      const pick = [...fresh, ...ok.filter((p) => !fresh.includes(p)).sort((a, b) => +s.sat.has(a.id) - +s.sat.has(b.id))].slice(0, slots[pos]);
      if (pick.length < slots[pos]) { // out of bodies: someone plays out of position
        const spare = roster(this.L, s.t.tid).filter((p) => canPlay(p) && !used.has(p.id) && !pick.includes(p) && p.pos !== 'QB' && !this.injuries.some((x) => x.id === p.id)).sort((a, b) => effAt(b, pos) - effAt(a, pos));
        pick.push(...spare.slice(0, slots[pos] - pick.length));
      }
      pick.forEach((p) => used.add(p.id)); s.on[pos] = pick;
    }
    s.u = unitsOf(s.on, s.plan, (p, pos) => effAt(p, pos) * (1 - Math.max(0, (s.tired.get(p.id) ?? 0) - 40) * 0.0032));
  }

  private log(kind: PlayLog['kind'], gain: number, text: string, big = false) {
    this.plays.push({ q: this.q, clk: this.clk, off: this.off, dn: this.dn, dist: this.dist, yl: Math.round(this.yl), text, gain, kind, hs: this.s[0].box.pts, as: this.s[1].box.pts, wp: this.winProb(), big });
  }
  st(p: Player | undefined, d: Stats, grade = 0) {
    if (!p) return; let s = this.stats.get(p.id); if (!s) this.stats.set(p.id, (s = {})); addStats(s, d);
    if (grade) this.pts.set(p.id, (this.pts.get(p.id) ?? 0) + grade);
  }
  winProb(): number {
    const [h, a] = this.s; const left = this.done || this.ot ? 1 : (4 - this.q) * 720 + this.clk;
    if (this.done) return h.box.pts > a.box.pts ? 1 : 0;
    const base = (h.u.passO + h.u.runO + h.u.passD + h.u.runD + 2 * h.off + 2 * h.def - a.u.passO - a.u.runO - a.u.passD - a.u.runD - 2 * a.off - 2 * a.def) / 4;
    // Halftime fixes, practice and a lift on the sideline all count. A lift is gone after about 25 snaps.
    const extra = (s: Side) => s.practice.run + s.practice.pass + s.practice.rund + s.practice.passd + 4 * s.lift * Math.min(1, 25 / Math.max(1, left / 24)); const str = base + (extra(h) - extra(a)) / 4;
    const ball = (this.off === 0 ? 1 : -1) * (this.yl / 100) * 2.4;
    const m = h.box.pts - a.box.pts + ball + str * 1.7 * (left / 2880);
    return 1 / (1 + Math.exp(-m / (1.2 + 7.6 * Math.sqrt(left / 2880))));
  }
  /** The user's win chance right now. */
  get myChance() { const w = this.winProb(); return this.userSide === 1 ? 1 - w : w; }
  /** A separate copy to try an answer on. Nothing done to it touches the real game, the league or the real dice. */
  fork(seed: number): GameSim {
    const f = Object.assign(Object.create(GameSim.prototype), this) as GameSim; f.r = new Rng(seed); f.ask = 'none'; f.plays = []; f.calls = []; f.drives = [...this.drives]; f.injuries = [...this.injuries];
    f.s = this.s.map((s) => ({ ...s, t: { ...s.t, agg: { ...s.t.agg } }, plan: { ...s.plan }, box: { ...s.box, q: [...s.box.q] }, tired: new Map(s.tired), on: { ...s.on }, practice: { ...s.practice }, bench: new Set(s.bench), sat: new Set(s.sat) })) as [Side, Side];
    f.stats = new Map(); f.pts = new Map(); f.mood = new Map(); f.risky = new Set(this.risky); f.asked = new Set(this.asked); f.uses = new Map(this.uses);
    f.drive = this.drive && { ...this.drive }; f.kick = this.kick && { ...this.kick }; f.feed = this.feed && { ...this.feed }; f.decision = this.decision; return f;
  }
  get kicking() { return this.kick !== null; }
  get kickBy() { return this.kick?.by ?? -1; }
  /** Rest a player for a few drives, or send him back in. */
  bench(id: number, out: boolean) { const s = this.s[this.userSide]; if (out) s.bench.add(id); else { s.bench.delete(id); s.sat.delete(id); } this.lineup(s); }
  // ---- used by moments.ts ----
  used(k: string) { return this.uses.get(k) ?? 0; }
  usedAny(k: string) { return this.uses.has(k); }
  use(k: string) { this.uses.set(k, this.used(k) + 1); }
  statsOf(id: number): Stats { return this.stats.get(id) ?? NONE; }
  note(text: string, big = false) { this.log('info', 0, text, big); }
  clockText() { return clock(this.clk); }
  get drivePlays() { return this.drive?.plays ?? 0; }
  setMode(m: string) { this.mode = m; }
  setDefMode(m: string) { this.defMode = m; }
  setToss(receive: boolean) { this.opener = receive ? this.userSide : 1 - this.userSide; this.kick = { by: 1 - this.opener }; }
  /** Walks off a penalty against the user's team without using up the down. */
  markOff(n: number) {
    const b = this.s[this.userSide].box; b.pen++; if (this.off === this.userSide) { const y = Math.min(n, Math.floor(this.yl / 2)); b.penY += y; this.yl -= y; this.dist += y; }
    else { const y = Math.min(n, Math.floor((100 - this.yl) / 2)); b.penY += y; this.yl += y; this.dn = 1; this.dist = Math.min(10, 100 - this.yl); this.O.box.fd++; }
  }
  get O() { return this.s[this.off]; }
  get D() { return this.s[1 - this.off]; }
  get lead() { return this.O.box.pts - this.D.box.pts; }
  get late() { return (this.q === 2 || this.q === 4) && this.clk <= 120; }
  spot() { const y = Math.max(1, Math.min(99, Math.round(this.yl))); return y === 50 ? 'midfield' : y < 50 ? `the ${this.O.t.abbr} ${y}` : `the ${this.D.t.abbr} ${100 - y}`; }
  downText() { if (this.pat !== null) return 'Try for the extra point'; if (this.kick) return 'Kickoff'; const n = ['1st', '2nd', '3rd', '4th'][this.dn - 1]; return `${n} & ${this.yl + this.dist >= 100 ? 'goal' : Math.max(1, Math.round(this.dist))} at ${this.spot()}`; }

  // ---- decisions ----
  private want(key: string, level: AskLevel = 'key'): boolean {
    if (this.userSide < 0 || this.ask === 'none' || (level === 'all' && this.ask !== 'all') || this.asked.has(key)) return false;
    this.asked.add(key); return true;
  }
  private needDecision(): Decision | null { const d = (this.tossOpen ? null : this.bigCall()) ?? moment(this); this.tossOpen = false; return d; }
  private bigCall(): Decision | null {
    if (this.userSide < 0) return null; const mineO = this.off === this.userSide; const dk = `${this.q}:${this.plays.length}`;
    if (this.kick) {
      if (this.kick.by === this.userSide && !this.kick.free && this.q === 4 && this.clk < 240 && this.s[this.userSide].box.pts < this.s[1 - this.userSide].box.pts && this.want(`ons${dk}`))
        return { kind: 'kickoff', title: 'Kickoff call', prompt: `You trail by ${this.s[1 - this.userSide].box.pts - this.s[this.userSide].box.pts} with ${clock(this.clk)} left.`, options: [
          { id: 'deep', label: 'Kick it deep', detail: `Play defense. You have ${this.s[this.userSide].to} timeouts.` }, { id: 'onside', label: 'Onside kick', detail: 'A steal if you recover it. Your offense gets right back on the field.' }], rec: this.clk < 110 ? 'onside' : 'deep' };
      return null;
    }
    if (this.pat !== null) {
      if (mineO && this.want(`pat${dk}`, this.q === 4 || this.ot ? 'key' : 'all')) {
        const d = this.lead; const two = [-2, -5, -10, 1, 5, 12].includes(d);
        return { kind: 'pat', title: 'After the touchdown', prompt: `You ${d > 0 ? `lead by ${d}` : d < 0 ? `trail by ${-d}` : 'are tied'}.`, options: [
          { id: 'kick', label: 'Kick the extra point', detail: `1 point. Your kicker is rated ${this.O.on.K[0]?.ovr ?? 20}.` }, { id: 'two', label: 'Go for two', detail: 'One play from the 3 for 2 points.' }], rec: two ? 'two' : 'kick' };
      }
      return null;
    }
    if (mineO) {
      const tiredStar = this.dn === 1 && [...this.O.on.RB, ...this.O.on.WR].filter((p) => (this.O.tired.get(p.id) ?? 0) > 62 && !this.O.bench.has(p.id)).sort((a, b) => b.ovr - a.ovr)[0];
      if (tiredStar && this.want(`tired${tiredStar.id}`)) return { kind: `rest:${tiredStar.id}`, title: 'Substitution', prompt: `${name(tiredStar)} (#${tiredStar.num}, ${tiredStar.pos}) is gassed and has his hands on his hips.`, options: [
        { id: 'sit', label: 'Rest him a few drives', detail: 'The backup comes in. He recovers.' }, { id: 'stay', label: 'Keep him in', detail: 'He plays tired, with a higher injury risk.' }], rec: this.q === 4 && Math.abs(this.lead) <= 8 ? 'stay' : 'sit' };
      if (this.dn === 4) {
        const fg = 117 - this.yl; const need = Math.max(1, Math.round(this.dist)); const key = this.dist <= 3 || this.yl >= 60 || (this.q === 4 && this.clk < 300 && this.lead < 0);
        if (this.want(`4th${dk}`, key ? 'key' : 'all')) {
          const opts: DecisionOption[] = [{ id: 'go', label: 'Go for it', detail: `Keep the drive alive. You need ${s1(need, 'yard')}.` }];
          if (fg <= 55) opts.push({ id: 'fg', label: `${Math.round(fg)}-yard field goal`, detail: `3 points. Your kicker is rated ${this.O.on.K[0]?.ovr ?? 20}.` });
          if (this.yl < 72 && !this.ot) opts.push({ id: 'punt', label: 'Punt', detail: 'Make them drive the long way.' });
          if (this.yl < 72 && this.yl > 15 && !this.ot && this.dist <= 8 && !this.used('fake')) opts.push({ id: 'fake', label: 'Fake the punt', detail: 'Nobody expects it. You can only surprise them once.' });
          if (this.dist <= 6 && !this.ot && !this.used('hard')) opts.push({ id: 'hard', label: 'Hard count', detail: 'Bark the signals and hope they jump offside. Then you choose again.' });
          const rec = this.aiFourth(0.5); return { kind: 'fourth', title: `4th & ${need}`, prompt: `Ball on ${this.spot()}. ${this.lead === 0 ? 'Tied game' : this.lead > 0 ? `You lead by ${this.lead}` : `You trail by ${-this.lead}`}, ${this.ot ? 'overtime' : `${clock(this.clk)} left in the ${['1st', '2nd', '3rd', '4th'][this.q - 1]}`}.`, options: opts, rec: opts.some((o) => o.id === rec) ? rec : 'go' };
        }
      }
      if (this.yl >= 80 && this.dn === 1 && !this.ot && this.want(`rz${this.drives.length}`)) {
        const run = this.O.u.runO + this.O.practice.run - this.D.u.runD; const pass = this.O.u.passO + this.O.practice.pass - this.D.u.passD;
        return { kind: 'redzone', title: 'Red zone', prompt: `First down at ${this.spot()}. How do you want to finish this drive?`, options: [
          { id: 'pound', label: 'Pound it', detail: `Run on most downs. Your matchup is ${run > 3 ? 'strong' : run > -3 ? 'even' : 'weak'}.` }, { id: 'mix', label: 'Stay balanced', detail: 'Keep the normal calls.' },
          { id: 'air', label: 'Throw for it', detail: `Pass on most downs. Your matchup is ${pass > 3 ? 'strong' : pass > -3 ? 'even' : 'weak'}.` }], rec: run > pass + 4 ? 'pound' : pass > run + 4 ? 'air' : 'mix' };
      }
      if (this.late && this.dn === 1 && !this.ot && this.want(`2m${this.q}`)) {
        const l = this.lead; return { kind: 'twomin', title: this.q === 2 ? 'End of the half' : 'Final two minutes', prompt: `${clock(this.clk)} left, ball on ${this.spot()}. ${l === 0 ? 'Tied.' : l > 0 ? `You lead by ${l}.` : `You trail by ${-l}.`} ${this.O.to} timeouts.`, options: [
          { id: 'hurry', label: 'Hurry up', detail: 'Throw quickly and stop the clock. More risk.' }, { id: 'normal', label: 'Normal pace', detail: 'Run the offense.' }, { id: 'milk', label: 'Run out the clock', detail: 'Keep it on the ground and inbounds.' }], rec: l > 0 && this.q === 4 ? 'milk' : l > 0 && this.yl < 30 ? 'milk' : 'hurry' };
      }
    } else if (this.q === 4 && this.clk <= 180 && this.dn === 1 && !this.ot && Math.abs(this.lead) <= 8 && this.want(`dl${this.drives.length}`)) {
      return { kind: 'lateD', title: 'Defensive stand', prompt: `${this.O.t.town} has it on ${this.spot()} with ${clock(this.clk)} left. They ${this.lead > 0 ? `lead by ${this.lead}` : this.lead < 0 ? `trail by ${-this.lead}` : 'are tied with you'}.`, options: [
        { id: 'blitz', label: 'Bring pressure', detail: 'More sacks and turnovers, and more big plays.' }, { id: 'base', label: 'Base defense', detail: 'Trust the plan.' }, { id: 'prevent', label: 'Prevent', detail: 'Give up short gains, never the deep one.' }], rec: this.lead < -3 ? 'prevent' : this.lead > 0 ? 'blitz' : 'base' };
    }
    return null;
  }
  private halftime(): Decision {
    const u = this.s[this.userSide].box; const o = this.s[1 - this.userSide].box;
    return { kind: 'halftime', title: 'Halftime', prompt: `${u.pts}-${o.pts}. They have ${o.ry} rushing and ${o.py} passing yards. You have ${u.ry} and ${u.py}.`, options: [
      { id: 'rund', label: 'Fix the run defense', detail: '+2.5 run defense in the second half.' }, { id: 'passd', label: 'Fix the pass defense', detail: '+2.5 pass defense in the second half.' },
      { id: 'off', label: 'Adjust the offense', detail: '+1.4 to the run and pass game.' }, { id: 'speech', label: 'Fire them up', detail: 'A swing on emotion: anywhere from -1 to +3 on both sides of the ball.' }], rec: u.pts + 7 < o.pts && u.ry + u.py < 130 ? 'off' : o.ry > o.py ? 'rund' : 'passd' };
  }
  choose(id: string) {
    const d = this.decision; if (!d) return; this.decision = null; const me = this.s[this.userSide];
    const pick = d.options.find((o) => o.id === id); this.calls.push({ q: this.q, clk: this.clk, ot: this.ot, title: d.title, pick: pick?.label ?? id, staff: id === d.rec, at: this.plays.length, wp: this.userSide === 0 ? this.winProb() : 1 - this.winProb() });
    this.answer(d, id, me); this.lastAsk = this.plays.length;
  }
  private answer(d: Decision, id: string, me: Side) {
    if (answerMoment(this, d.kind, id)) return;
    if (d.kind === 'halftime') {
      if (id === 'rund') me.practice.rund += 2.5; else if (id === 'passd') me.practice.passd += 2.5; else if (id === 'off') { me.practice.run += 1.4; me.practice.pass += 1.4; }
      else { const v = this.r.range(-1, 3); me.off += v; me.def += v; this.log('info', 0, v > 1 ? 'The locker room is loud. Your team sprints out for the third quarter.' : v > 0 ? 'The speech lands. Heads are up.' : 'The speech falls flat. A few players stare at the floor.'); }
    } else if (d.kind.startsWith('rest:')) { if (id === 'sit') { const p = +d.kind.slice(5); me.bench.add(p); me.tired.set(p, Math.max(20, (me.tired.get(p) ?? 0) - 12)); this.lineup(me); } }
    else if (d.kind === 'redzone' || d.kind === 'twomin') this.mode = id;
    else if (d.kind === 'lateD') this.defMode = id;
    else this.call = id;
  }

  // ---- engine ----
  runAll() { let n = 0; while (!this.done && n++ < 900) { this.step(); if (this.decision) this.choose(this.decision.rec); } }
  step() {
    if (this.done || this.decision) return;
    this.decision = this.needDecision(); if (this.decision) return;
    if (this.pat !== null) return this.doPat();
    if (this.kick) return this.doKickoff();
    this.snap();
    this.checkClock();
  }
  setPlan(p: Partial<GamePlan>) { const s = this.s[this.userSide]; const scheme = p.off || p.def; Object.assign(s.plan, p); if (scheme) this.lineup(s); }

  private checkClock() {
    if (this.done || this.ot || this.clk > 0) return;
    if (this.pat !== null) { this.clk = 0; return; } // the try is untimed
    if (this.q === 2) { this.endDrive('End of half'); this.newHalf(); return; }
    if (this.q === 4) {
      this.endDrive('End of game');
      if (this.s[0].box.pts !== this.s[1].box.pts) { this.finish(); return; }
      this.ot = 1; this.otTurn = 0; this.clk = 0; this.kick = null; this.log('info', 0, 'Tied after four quarters. Overtime: each team gets the ball at the 10-yard line.', true); this.startOt(this.r.int(0, 1)); return;
    }
    this.q++; this.clk = 720; this.log('info', 0, `Start of the ${this.q === 2 ? 'second' : 'fourth'} quarter.`);
  }
  private newHalf() {
    this.q = 3; this.clk = 720; this.kick = { by: this.opener }; this.off = this.opener; this.s.forEach((s) => { s.to = 3; s.off += s.half2; s.def += s.half2; s.bench.clear(); for (const [k, v] of s.tired) s.tired.set(k, v * 0.62); this.lineup(s); });
    this.log('info', 0, `Halftime: ${this.s[0].t.town} ${this.s[0].box.pts}, ${this.s[1].t.town} ${this.s[1].box.pts}.`, true);
    if (this.userSide >= 0 && this.ask !== 'none') this.decision = this.halftime();
  }
  private startOt(side: number) { this.off = side; this.yl = 90; this.dn = 1; this.dist = 10; this.mode = null; this.beginDrive(); }
  private otNext() {
    this.otTurn++;
    if (this.otTurn % 2 === 0 && this.s[0].box.pts !== this.s[1].box.pts) return this.finish();
    if (this.otTurn % 2 === 0) { this.ot++; this.log('info', 0, `Still tied. Overtime ${this.ot}.`); this.startOt(this.off); } else this.startOt(1 - this.off);
  }
  private finish() { this.done = true; this.kick = null; this.pat = null; const [h, a] = this.s; this.log('info', 0, `Final: ${h.t.town} ${h.box.pts}, ${a.t.town} ${a.box.pts}${this.ot ? ` (${this.ot > 1 ? this.ot : ''}OT)` : ''}.`, true); }
  private beginDrive() {
    this.drive = { off: this.off, q: this.ot ? 5 : this.q, clk: this.clk, start: Math.round(this.yl), end: 0, plays: 0, yds: 0, time: 0, res: '' }; this.rzCount = false; this.mode = null; this.defMode = null; this.oCall = null; this.dCall = null; this.stCall = null; if (this.off !== this.userSide) this.sudden = false;
    const n = this.drives.length; if (n % 4 === 0) this.s.forEach((s) => s.bench.clear()); this.lineup(this.s[0]); this.lineup(this.s[1]);
  }
  private endDrive(res: string) { if (!this.drive) return; const d = this.drive; d.end = Math.round(this.yl); d.res = res; d.time = Math.max(0, d.time); if (d.plays || res === 'Touchdown') this.drives.push(d); this.drive = null; }
  private give(to: number, yl: number) { if (this.ot) return this.otNext(); this.off = to; this.yl = clamp(yl, 1, 99); this.dn = 1; this.dist = Math.min(10, 100 - this.yl); this.beginDrive(); }
  private score(side: number, n: number) { const b = this.s[side].box; b.pts += n; if (side === this.userSide) this.unanswered = 0; else this.unanswered += n; if (this.ot) { b.q[3 + this.ot] = (b.q[3 + this.ot] ?? 0) + n; this.s[1 - side].box.q[3 + this.ot] ??= 0; } else b.q[this.q - 1] += n; }

  private burn(sec: number) {
    if (this.ot) return; const t = Math.min(sec, this.clk); this.clk -= t; this.O.box.top += t; if (this.drive) this.drive.time += t;
  }
  private runoff(stops: boolean) {
    const O = this.O; const D = this.D; const mercy = this.q >= 3 && Math.abs(this.lead) >= 35;
    let s = this.r.range(5, 8);
    if (!stops || mercy) {
      const hurry = this.mode === 'hurry' || (this.late && this.lead < 0 && this.q === 4 && this.mode !== 'normal' && this.mode !== 'milk');
      let gap = hurry ? this.r.range(9, 15) : this.mode === 'milk' || (this.q === 4 && this.lead > 0 && this.clk < 420) ? this.r.range(34, 40) : 37 - O.plan.tempo * 0.17 + this.r.range(-3, 3);
      const plan = this.off !== this.userSide ? this.clockPlan : null; // the coach decides when to spend timeouts on defense
      if (!mercy && (plan ? plan === 'use' && this.clk < 240 : this.late) && this.q === 4 && this.lead > 0 && D.to > 0 && this.lead <= 16) { D.to--; gap = 1; this.log('info', 0, `Timeout, ${D.t.town}. ${D.to} left.`); }
      else if (!mercy && this.late && hurry && O.to > 0 && this.clk < 60) { O.to--; gap = 1; }
      s += gap;
    }
    this.burn(s);
  }
  private tire(s: Side, onO: boolean, heavy: Player[]) {
    const rate = 0.62 * (0.8 + s.plan.tempo * 0.004) * (1 - s.sk('sc_cond') * 0.09); const on = new Set<number>();
    for (const pos of POSITIONS) if (pos !== 'K' && DEF_POS.includes(pos) !== onO) for (const p of s.on[pos]) { on.add(p.id); s.tired.set(p.id, clamp((s.tired.get(p.id) ?? 0) + rate * (1.35 - p.r.sta / 130) + (heavy.includes(p) ? 1.5 : 0), 0, 100)); this.st(p, { snp: 1 }); }
    for (const [k, v] of s.tired) if (!on.has(k)) s.tired.set(k, Math.max(0, v - 0.6));
  }
  private hurt(s: Side, who: Player[]) {
    for (const p of who) {
      const sl = this.L.sliders.injuries / 50; const mine = s.t.tid === this.L.user;
      const rate = 0.0042 * sl * (1.25 - s.t.fac.training * 0.05) * (1 - s.sk('sc_inj') * 0.1) * (1 + (s.tired.get(p.id) ?? 0) / 110) * (1.2 - s.t.equip * 0.1) * (mine && this.L.plan.load === 'hard' ? 1.2 : 1) * (this.risky.has(p.id) ? 4 : 1);
      if (mine && this.userSide >= 0 && this.dinged < 0 && this.used('ding') < 2 && this.asksMoments && !this.risky.has(p.id) && this.r.chance(rate * 0.9)) { this.use('ding'); this.dinged = p.id; }
      if (!this.r.chance(rate) || this.injuries.some((x) => x.id === p.id)) continue;
      const k = this.r.weighted(INJURIES, (x) => x.w); const inj = { name: k.name, weeks: this.r.int(k.min, k.max) };
      this.injuries.push({ id: p.id, tid: s.t.tid, name: name(p), inj }); this.log('info', 0, `${name(p)} (${s.t.abbr}) is hurt and walks off. ${inj.weeks > 5 ? 'It looks serious.' : ''}`.trim(), true); this.lineup(s);
    }
  }
  private pickTackler(kind: 'run' | 'short' | 'deep'): Player | undefined {
    const w = { run: { DL: 1.1, LB: 1.6, DB: 0.6 }, short: { DL: 0.15, LB: 1.3, DB: 1.4 }, deep: { DL: 0, LB: 0.3, DB: 2 } }[kind] as Record<string, number>;
    const c = DEF_POS.flatMap((pos) => this.D.on[pos].map((p) => ({ p, w: w[pos] * (20 + p.r.tck) }))); return c.length ? this.r.weighted(c, (x) => x.w).p : undefined;
  }
  private get asksMoments() { return this.ask === 'key' || this.ask === 'all'; }
  units() {
    const O = this.O; const D = this.D; const red = this.yl >= 80; const q4 = this.q === 4 && !this.ot;
    let o = O.off + O.lift + (red ? O.sk('oc_red') * 1.2 : 0) + (this.late ? O.sk('oc_2min') * 2 : 0);
    const d = D.def + D.lift + (red ? D.sk('dc_wall') * 1.2 : 0) + (q4 ? D.sk('dc_close') * 1.2 : 0);
    if (red) o -= 1;
    const dd = DEFENSES[D.plan.def]; const key = D.plan.key; const lean = O.plan.run > 58 ? 'run' : O.plan.run < 42 ? 'pass' : 'balanced';
    const film = 1 + D.t.fac.film * 0.13; const kr = key === 'run' ? film : key === 'pass' ? -film : 0; const right = key === 'balanced' ? 0 : key === lean ? 0.5 : -0.4;
    return {
      run: O.u.runO + o + O.practice.run + O.sk('oc_run') * 1.1 - (D.u.runD + d + D.practice.rund + D.sk('dc_run') * 1.1 + dd.run + kr + right),
      pass: O.u.passO + o + O.practice.pass + O.sk('oc_pass') * 1.1 - (D.u.passD + d + D.practice.passd + D.sk('dc_cov') * 1.1 + dd.pass - kr + right),
      rush: D.u.rush - O.u.block,
    };
  }
  private goProb() { const u = this.units(); const e = Math.max(u.run, u.pass); return clamp(0.74 - this.dist * 0.052 + e * 0.012, 0.05, 0.9); }
  private fakeProb() { return clamp(0.6 - this.dist * 0.035 + this.O.sk('st_cov') * 0.03 + this.O.practice.st * 0.01, 0.2, 0.7); }
  private kickProb(d: number) { const k = this.O.on.K[0]; const late = this.q === 4 && this.clk < 300; return clamp(fgProb(k ? k.ovr : 20, d) + this.O.sk('st_kick') * 0.04 + (late ? this.O.sk('st_ice') * 0.05 - 0.04 : 0) + this.O.practice.st * 0.005, 0.02, 0.98); }
  aiFourth(aggr: number): string {
    const fg = 117 - this.yl; const p = this.goProb(); const l = this.lead; const end = this.q === 4;
    if (this.ot) return l < -3 || (l < 0 && this.otTurn % 2 === 1 && l !== -3) ? 'go' : this.otTurn % 2 === 1 || p < 0.6 ? 'fg' : 'go';
    if (end && this.clk < 240 && l < 0) { if (l >= -3 && fg <= 45) return 'fg'; if (this.clk < 170 || this.yl > 40 || l < -8) return 'go'; }
    if (end && l > 0 && l <= 2 && fg < 40) return 'fg';
    const kp = this.kickProb(fg); const bar = 0.72 - aggr * 0.28 - (this.yl > 50 ? 0.08 : 0) - (this.yl > 60 && kp < 0.5 ? 0.12 : 0) + (this.yl < 40 ? 0.25 : 0);
    if (p > bar && this.dist < 8) return 'go';
    if (fg <= 52 && kp > 0.42) return 'fg';
    return this.yl > 68 ? (kp > 0.3 ? 'fg' : 'go') : 'punt';
  }

  private snap() {
    const O = this.O; const D = this.D; const r = this.r; if (!this.drive) this.beginDrive();
    if (this.dn === 4) {
      O.t.agg.fourth++; const c = this.call ?? this.aiFourth(O.plan.aggr / 100); this.call = null;
      if (c === 'hard') return this.hardCount(); if (c === 'punt') return this.punt(); if (c === 'fg') return this.fieldGoal(); if (c === 'fake') return this.fakePunt();
      O.box.t4++; O.t.agg.fourthGo++; this.log('info', 0, `${O.t.town} is going for it on 4th & ${Math.max(1, Math.round(this.dist))}.`);
    }
    if (this.yl >= 80 && !this.rzCount) { this.rzCount = true; O.box.rz++; }
    // penalties
    const flag = 0.058 * (1.3 - (O.dis + D.dis) / 340) * (1 - (O.sk('hc_straight') + D.sk('hc_straight')) * 0.06);
    const oc = this.oCall; const dc = this.dCall ?? this.defMode; if (!oc && r.chance(flag)) return this.penalty();
    this.oCall = null; this.dCall = null; this.s.forEach((s) => (s.lift *= 0.96));
    const u = this.units(); if (dc === 'box') { u.run -= 10; u.pass += 9; } if (dc === 'cover') { u.pass -= 7; u.run += 12; } if (this.mode === 'decoy') u.pass += 6;
    const blitz = dc === 'blitz' ? (this.dCall === null && this.defMode !== 'blitz' ? 170 : 78) : this.defMode === 'prevent' ? 8 : D.plan.blitz; const prevent = this.defMode === 'prevent';
    // run or pass
    let run = O.plan.run / 100 + 0.07;
    if (this.dn === 3 || this.dn === 4) run += this.dist <= 2 ? 0.25 : this.dist >= 7 ? -0.42 : -0.12; if (this.dn === 2 && this.dist >= 9) run -= 0.1;
    if (this.q === 4 && !this.ot) { if (this.lead > 8) run += 0.2; if (this.lead < -8) run -= 0.3; if (this.clk < 240 && this.lead < 0) run -= 0.35; if (this.clk < 240 && this.lead > 0) run += 0.35; }
    if (this.mode === 'pound') run += 0.3; if (this.mode === 'air') run -= 0.32; if (this.mode === 'milk') run = 0.96; if (this.mode === 'hurry') run -= 0.4;
    const hot = this.feed && this.off === this.userSide && this.feed.until > this.drives.length ? this.L.players[this.feed.id] : null; if (hot) run += hot.pos === 'RB' ? 0.15 : -0.15;
    O.box.plays++; this.drive!.plays++; const third = this.dn === 3; if (third) O.box.t3++;
    const isBlitz = r.chance(blitz / 170); if (isBlitz) D.t.agg.blitz++;
    if (oc) {
      if (oc === 'power') return this.runPlay({ run: u.run + 2 }, isBlitz, 'power');
      if (oc === 'reverse') return this.runPlay(u, false, 'reverse');
      if (oc === 'draw') return this.runPlay({ run: u.run + (isBlitz ? 12 : 4) }, false, 'draw');
      const f: Force = oc === 'sticks' ? { depth: this.dist > 7 ? 'mid' : 'short', air: this.dist + r.range(-1, 2), comp: this.dist > 7 ? -0.012 * (this.dist - 8) : -0.02 * Math.max(0, this.dist - 2) }
        : oc === 'screen' ? { depth: 'short', air: r.range(-3, 1), comp: 0.11, int: -0.012, sack: 0.35, burst: isBlitz ? 0.3 : 0.07 }
        : oc === 'flea' ? { depth: 'deep', comp: 0.1, int: 0.03, sack: 1.8 } : oc === 'shot+' ? { depth: 'deep', comp: 0.07 } : { depth: 'deep', comp: this.dn === 3 && this.dist <= 3 ? 0.07 : 0, sack: 1.15 };
      return this.passPlay(u, isBlitz, prevent, f, oc === 'flea' ? 'Flea flicker! ' : oc === 'screen' ? 'Screen pass. ' : '');
    }
    if (r.chance(clamp(run, 0.05, 0.96))) this.runPlay(u, isBlitz); else this.passPlay(u, isBlitz, prevent);
  }

  private gain(y: number): 'td' | 'safety' | 'ok' { this.yl += y; if (this.yl >= 100) { this.yl = 100; return 'td'; } if (this.yl <= 0) { this.yl = 0; return 'safety'; } return 'ok'; }

  /** The share of touches the coach asked for, or that the defense takes away. */
  private touches(p: Player) { return (this.off === this.userSide && this.feed?.id === p.id ? (this.feed.until > this.drives.length ? 3 : this.mode === 'decoy' ? 0.4 : 1) : 1) * (this.off !== this.userSide && this.shadow === p.id ? 0.6 : 1); }
  private runPlay(u: { run: number }, blitz: boolean, how?: 'power' | 'draw' | 'reverse') {
    const O = this.O; const D = this.D; const r = this.r; const qb = O.on.QB[0]; const off = O.plan.off;
    const qbShare = off === 'Option' ? 0.36 : off === 'Spread' ? 0.2 : off === 'Air Raid' ? 0.15 : 0.07;
    const fast = how === 'reverse' ? [...O.on.WR].sort((a, b) => b.r.spd - a.r.spd)[0] : undefined;
    const c = fast ? fast : (!how && r.chance(qbShare)) || !O.on.RB.length ? qb : r.weighted(O.on.RB, (p) => Math.pow(Math.max(10, effAt(p, 'RB')), 2) * (O.on.RB[0] === p ? 2 : 1) * this.touches(p));
    if (!c) return this.passPlay({ pass: 0, rush: 0 }, blitz, false);
    if (this.off !== this.userSide && this.shadow >= 0) u = { run: u.run + (this.shadow === c.id ? -12 : 3) };
    const clk = this.q === 4 && this.lead > 0 ? 1 + O.sk('oc_clock') * 0.05 : 1;
    let y = r.norm((how === 'reverse' ? 1.6 : 3.3) + u.run * 0.1 + (blitz ? -0.4 : 0), how === 'power' ? 2 : how === 'reverse' ? 4.6 : 3.1) * clk;
    const burst = clamp(0.085 + u.run * 0.0035 + (c.r.spd - 50) * 0.0014 + (blitz ? 0.03 : 0), 0.02, 0.26) * (how === 'power' ? 0.4 : how === 'reverse' ? 2.4 : 1);
    if (r.chance(burst)) y += r.range(4, 12) + (r.chance(0.32 + (c.r.spd - 50) * 0.006) ? r.range(8, 55) : 0);
    y = Math.round(clamp(y, -6, 99)); const tk = this.pickTackler(y > 9 ? 'deep' : 'run'); y = Math.min(y, Math.ceil(100 - this.yl)); y = Math.max(y, -Math.ceil(this.yl));
    this.tire(O, true, [c]); this.tire(D, false, tk ? [tk] : []);
    O.t.agg.runs++; O.t.agg.ry += y; D.t.agg.ory += y; O.box.ra++; O.box.ry += y; this.drive!.yds += y;
    this.st(c, { ra: 1, ry: y }, (y - 3.6) * 0.75); O.on.OL.forEach((p) => this.st(p, r.chance(0.05 * p.r.str / 50) && y > 3 ? { pan: 1 } : {}, (y - 3.6) * 0.16 + (p.ovr - 48) * 0.006));
    D.on.DL.concat(D.on.LB).forEach((p) => this.st(p, {}, (3.6 - y) * 0.09));
    const nm = name(c); const where = how === 'power' ? 'powers ahead' : how === 'draw' ? 'on the draw' : how === 'reverse' ? 'takes the reverse' : r.pick(['up the middle', 'off left tackle', 'off right tackle', 'around the left end', 'around the right end', 'on the counter', off === 'Option' && c === qb ? 'on the keeper' : 'on the sweep', off === 'Wing-T' ? 'on the buck sweep' : 'through the B gap']);
    const res = this.gain(y);
    if (res === 'td') return this.touchdown(c, `${nm} ${where} for ${y} yard${y === 1 ? '' : 's'}. TOUCHDOWN!`, y, { rtd: 1 });
    if (r.chance(0.014 * (1.3 - c.r.hnd / 170) * (1 - O.sk('oc_ball') * 0.1) * (1 + D.sk('dc_hawk') * 0.1) * (1 + D.plan.aggr * 0.002))) {
      if (tk) this.st(tk, { tk: 1, ff: 1 }, 7); this.st(c, { fum: 1 }, -9); const rec = this.pickTackler('short'); this.st(rec, { fr: 1 }, 5); O.box.to++; this.runoff(true);
      return this.turnover(`${nm} FUMBLES after ${y} yards. ${rec ? name(rec) : D.t.town} recovers for ${D.t.town}!`, r.chance(0.06) ? rec : undefined, y, 'Fumble');
    }
    if (tk) this.st(tk, y < 0 ? { tk: 1, tfl: 1 } : { tk: 1 }, y < 0 ? 4 : y < 4 ? 1.8 : 0.4);
    if (res === 'safety') return this.safety(`${nm} is dropped in the end zone. SAFETY!`);
    const oob = r.chance(0.12); this.after(y, 'run', `${nm} ${where} for ${y === 0 ? 'no gain' : y < 0 ? `a loss of ${-y}` : `${y} yard${y === 1 ? '' : 's'}`}${tk && r.chance(0.6) ? `, tackled by ${tk.first[0]}. ${tk.last}` : ''}.`, oob); this.hurt(O, [c]); if (tk) this.hurt(D, [tk]);
  }

  private passPlay(u: { pass: number; rush: number }, blitz: boolean, prevent: boolean, f: Force = {}, lead = '') {
    const O = this.O; const D = this.D; const r = this.r; const qb = O.on.QB[0]; if (!qb) { this.after(0, 'pass', 'Incomplete.', true); return; }
    O.t.agg.passes++; this.tire(O, true, [qb]); this.tire(D, false, []);
    const sackP = clamp(0.06 + u.rush * 0.0016 + (blitz ? 0.055 + D.sk('dc_blitz') * 0.01 : 0) - (qb.r.pkt - 50) * 0.0011, 0.015, 0.24) * (1 + D.sk('dc_blitz') * 0.05) * (prevent ? 0.5 : 1) * (f.sack ?? 1);
    if (r.chance(sackP)) {
      const y = Math.max(-r.int(3, 10), -Math.ceil(this.yl)); const c = [...D.on.DL.map((p) => ({ p, w: p.r.prs * 1.5 })), ...D.on.LB.map((p) => ({ p, w: p.r.prs * (blitz ? 1.5 : 0.7) }))]; const k = c.length ? r.weighted(c, (x) => x.w).p : undefined;
      this.st(qb, { sk: 1 }, -2.5); this.st(k, { tk: 1, tfl: 1, sck: 1 }, 7); O.on.OL.forEach((p) => this.st(p, {}, -1.4)); O.box.sk++; O.box.py += y; O.t.agg.py += y; this.drive!.yds += y;
      if (this.gain(y) === 'safety') return this.safety(`${name(qb)} is sacked in the end zone${k ? ` by ${name(k)}` : ''}. SAFETY!`);
      this.after(y, 'sack', `${lead}${name(qb)} is SACKED${k ? ` by ${name(k)}` : ''} for a loss of ${-y}.`, false); this.hurt(O, [qb]); return;
    }
    const tg = [...O.on.WR.map((p) => ({ p, pos: 'WR' as Pos, w: 1.5 })), ...O.on.TE.map((p) => ({ p, pos: 'TE' as Pos, w: 1.1 })), ...O.on.RB.map((p) => ({ p, pos: 'RB' as Pos, w: 0.4 }))].filter((x) => x.p !== qb);
    if (!tg.length) { this.after(0, 'pass', 'Thrown away.', true); return; }
    const T = r.weighted(tg, (x) => x.w * Math.pow(Math.max(10, effAt(x.p, x.pos)), 1.6) * this.touches(x.p)); const w = T.p;
    const sh = this.off !== this.userSide && this.shadow >= 0 ? (this.shadow === w.id ? -0.12 : 0.025) : 0;
    const deepP = clamp(O.plan.deep / 260 + (this.mode === 'hurry' ? 0.06 : 0) - (this.yl > 80 ? 0.15 : 0), 0.03, 0.45); const depth = f.depth ? f.depth : r.chance(deepP) ? 'deep' : r.chance(0.4) ? 'mid' : 'short';
    const air = f.air !== undefined ? f.air : depth === 'deep' ? r.range(20, 42) : depth === 'mid' ? r.range(9, 18) : r.range(0, 7);
    const comp = clamp({ short: 0.67, mid: 0.52, deep: 0.31 }[depth] + u.pass * 0.0095 + (effAt(w, T.pos) - 50) * 0.002 + (depth === 'deep' ? (qb.r.thp - 50) * 0.003 : 0) + (blitz ? -0.03 : 0) + (prevent ? (depth === 'deep' ? -0.16 : 0.12) : 0) + (f.comp ?? 0) + sh, 0.08, 0.92);
    const cover = this.pickTackler(depth === 'short' ? 'short' : 'deep'); O.box.pa++; this.st(w, { tgt: 1 });
    const intP = clamp({ short: 0.021, mid: 0.038, deep: 0.062 }[depth] - u.pass * 0.0011 - (qb.r.cmp - 50) * 0.0003 + (f.int ?? 0), 0.006, 0.14) * (1 - O.sk('oc_ball') * 0.1) * (1 + D.sk('dc_hawk') * 0.1);
    if (r.chance(intP)) {
      this.st(qb, { pa: 1, pin: 1 }, -10); this.st(cover, { int: 1 }, 12); O.box.to++; this.yl = Math.min(99, this.yl + air); this.runoff(true);
      return this.turnover(`${lead}${name(qb)} is INTERCEPTED by ${cover ? name(cover) : D.t.town}!`, r.chance(0.11) ? cover : undefined, 0, 'Interception');
    }
    if (!r.chance(comp)) {
      const pd = r.chance(0.34); this.st(qb, { pa: 1 }, -0.9); if (pd) this.st(cover, { pd: 1 }, 2.4); else if (r.chance(0.2)) this.st(w, {}, -1.5);
      this.after(0, 'pass', `${lead}${name(qb)} throws ${depth === 'deep' ? 'deep' : depth === 'mid' ? 'over the middle' : 'short'} for ${name(w)}. ${pd && cover ? `Broken up by ${name(cover)}.` : r.pick(['Incomplete.', 'Overthrown.', 'Dropped.', 'Out of bounds.'])}`, true); return;
    }
    let y = Math.round(air + Math.max(0, r.norm(depth === 'short' ? 4.2 : 3, 3) + (w.r.spd - 50) * 0.04)); if (r.chance(0.05 + (w.r.spd - 50) * 0.002 + (blitz ? 0.03 : 0) + (f.burst ?? 0))) y += r.int(8, 45);
    y = Math.min(y, Math.ceil(100 - this.yl)); this.st(qb, { pa: 1, pc: 1, py: y }, 0.7 + y * 0.14); this.st(w, { rec: 1, rcy: y }, 1.3 + y * 0.17); this.st(cover, {}, -0.4 - y * 0.05); O.on.OL.forEach((p) => this.st(p, {}, 0.25 + (p.ovr - 48) * 0.006));
    O.box.pc++; O.box.py += y; O.t.agg.py += y; D.t.agg.opy += y; this.drive!.yds += y;
    const desc = `${lead}${name(qb)} ${depth === 'deep' ? 'goes deep to' : depth === 'mid' ? 'finds' : 'dumps it to'} ${name(w)}`;
    if (this.gain(y) === 'td') { this.st(qb, { ptd: 1 }, 6); return this.touchdown(w, `${desc} for ${y} yard${y === 1 ? '' : 's'}. TOUCHDOWN!`, y, { rctd: 1 }); }
    const tk = this.pickTackler(depth === 'short' ? 'short' : 'deep'); this.st(tk, { tk: 1 }, 0.5); this.after(y, 'pass', `${desc} for ${y} yard${y === 1 ? '' : 's'}.`, r.chance(this.mode === 'hurry' ? 0.45 : 0.22)); this.hurt(O, [w]); if (tk) this.hurt(D, [tk]);
  }

  private after(y: number, kind: PlayLog['kind'], text: string, stops: boolean) {
    const third = this.dn === 3; const fourth = this.dn === 4; const first = y >= this.dist; const big = Math.abs(y) >= 18 || kind === 'sack'; this.log(kind, y, text, big); this.runoff(stops);
    if (first) { this.O.box.fd++; if (third) this.O.box.t3m++; if (fourth) this.O.box.t4m++; this.dn = 1; this.dist = Math.min(10, 100 - this.yl); return; }
    this.dist -= y; this.dn++;
    if (this.dn > 4) { this.log('turnover', 0, `Stopped! ${this.D.t.town} takes over on downs.`, true); this.endDrive('Downs'); this.give(1 - this.off, 100 - this.yl); }
  }
  private penalty() {
    const r = this.r; const o = r.chance(clamp(0.56 - (this.O.dis - this.D.dis) * 0.012, 0.25, 0.8)); const s = o ? this.O : this.D;
    const k = o ? r.pick([['False start', 5], ['Holding', 10], ['Illegal formation', 5], ['Delay of game', 5]] as const) : r.pick([['Offside', 5], ['Pass interference', 15], ['Holding', 10], ['Face mask', 15], ['Roughing the passer', 15]] as const);
    let y: number = k[1]; if (o) y = Math.min(y, Math.floor(this.yl / 2)); else y = Math.min(y, Math.floor((100 - this.yl) / 2)); s.box.pen++; s.box.penY += y;
    if (s === this.s[this.userSide] && y >= 10) this.badFlag = true;
    this.log('pen', o ? -y : y, `Flag: ${k[0]}, ${s.t.town}. ${y} yards.`);
    if (o) { this.yl -= y; this.dist += y; } else { this.yl += y; this.dist -= y; if (this.dist <= 0 || y >= 15) { this.dn = 1; this.dist = Math.min(10, 100 - this.yl); this.O.box.fd++; } }
    this.burn(4);
  }
  private touchdown(p: Player, text: string, y: number, d: Stats) {
    if (this.dn === 3) this.O.box.t3m++; if (this.dn === 4) this.O.box.t4m++; this.O.box.fd++;
    if (this.rzCount) this.O.box.rztd++; this.score(this.off, 6); this.st(p, d, 6); this.log('td', y, text, true); this.runoff(true); this.endDrive('Touchdown');
    const l = this.lead; if ((this.q === 4 && this.clk <= 0 && l > 0) || (this.ot && this.otTurn % 2 === 1 && l > 0)) return this.finish();
    this.pat = this.off;
  }
  private doPat() {
    const l = this.lead; const two = this.call ? this.call === 'two' : this.q === 4 || this.ot ? [-2, -5, -10, 1, 5, 12].includes(l) : this.r.chance(this.O.plan.aggr / 900 + (this.O.on.K[0]?.ovr ?? 20) < 30 ? 0.12 : 0.02);
    this.call = null; const side = this.off; const k = this.O.on.K[0];
    if (two) { const u = this.units(); const ok = this.r.chance(clamp(0.41 + Math.max(u.run, u.pass) * 0.01, 0.15, 0.75)); if (ok) this.score(side, 2); this.log('conv', 0, ok ? 'Two-point try is GOOD!' : 'Two-point try fails.', true); }
    else { const ok = this.r.chance(this.kickProb(20)); if (ok) this.score(side, 1); this.st(k, { xpa: 1, xpm: ok ? 1 : 0 }, ok ? 1.2 : -6); this.log('conv', 0, `Extra point by ${k ? name(k) : 'the kicker'} is ${ok ? 'good' : 'NO GOOD'}.`); }
    this.pat = null; if (this.ot) return this.otNext(); this.kick = { by: side }; if (this.clk <= 0) this.checkAfterScore();
  }
  private checkAfterScore() { if (this.q === 2) { this.kick = null; this.newHalf(); } else if (this.q === 4) { this.kick = null; this.checkClock(); } else { this.q++; this.clk = 720; this.log('info', 0, `Start of the ${this.q === 2 ? 'second' : 'fourth'} quarter.`); } }
  private turnover(text: string, ret: Player | undefined, y: number, res: string) {
    const to = 1 - this.off; this.log('turnover', y, text, true); this.endDrive(res);
    if (this.ot) return this.otNext();
    if (ret) { this.off = to; this.yl = 100; this.score(to, 6); this.st(ret, { dtd: 1 }, 8); this.log('td', 0, `${name(ret)} takes it all the way back. TOUCHDOWN, ${this.O.t.town}!`, true); this.pat = to; this.dn = 1; return; }
    if (to === this.userSide) this.sudden = true;
    const spot = 100 - this.yl; this.give(to, spot <= 1 ? 20 : clamp(spot + this.r.int(0, 14), 1, 95));
  }
  private safety(text: string) { this.score(1 - this.off, 2); this.log('info', 0, text, true); this.runoff(true); this.endDrive('Safety'); this.kick = { by: this.off, free: true }; if (this.clk <= 0) this.checkAfterScore(); }
  /** Try to draw the defense offside. It costs five yards when they hold still, and the down is not used up. */
  private hardCount() {
    this.O.t.agg.fourth--; this.use('hard'); const ok = this.r.chance(clamp(0.26 + (50 - this.D.dis) * 0.004, 0.1, 0.45)); const s = ok ? this.D : this.O; const y = ok ? Math.min(5, Math.floor((100 - this.yl) / 2)) : Math.min(5, Math.floor(this.yl / 2)); s.box.pen++; s.box.penY += y;
    this.log('pen', ok ? y : -y, ok ? `They JUMP! Offside, ${s.t.town}. ${y} yards.` : `Nobody moves. Delay of game, ${s.t.town}. ${y} yards.`, ok);
    this.yl += ok ? y : -y; this.dist += ok ? -y : y; if (this.dist <= 0) { this.dn = 1; this.dist = Math.min(10, 100 - this.yl); this.O.box.fd++; } this.burn(4);
  }
  private fakePunt() {
    const O = this.O; const r = this.r; this.use('fake'); const c = O.on.RB[0] ?? O.on.K[0]; const ok = r.chance(this.fakeProb()); O.box.t4++; O.t.agg.fourthGo++; O.box.plays++; this.drive!.plays++;
    const y = Math.max(-Math.ceil(this.yl) + 1, Math.min(99 - Math.round(this.yl), ok ? Math.ceil(this.dist) + r.int(0, 14) : Math.ceil(this.dist) - r.int(1, 5)));
    O.t.agg.runs++; O.t.agg.ry += y; this.D.t.agg.ory += y; O.box.ra++; O.box.ry += y; this.drive!.yds += y; this.st(c, { ra: 1, ry: y }, ok ? 5 : -1); this.gain(y);
    this.after(y, 'run', `FAKE PUNT! ${c ? name(c) : 'The up-back'} takes the snap for ${y > 0 ? `${y} yard${y === 1 ? '' : 's'}` : 'no gain'}.`, false);
  }
  /** Running into the kicker keeps the drive alive. */
  private roughed(p: number) { if (!this.stCall || !this.r.chance(p)) return false; this.stCall = null; this.log('info', 0, `Flag: roughing the kicker, ${this.D.t.town}. First down.`, true); this.markOff(15); return true; }
  private punt() {
    const O = this.O; const D = this.D; const r = this.r; const k = O.on.K[0]; let y = Math.round(clamp(r.norm(31 + ((k?.r.kpw ?? 30) - 40) * 0.2 + O.sk('st_kick') * 1.5, 7), 8, 62));
    const sc = this.stCall; if (sc === 'block' && this.roughed(0.07)) return; this.stCall = null;
    if (r.chance(sc === 'block' ? 0.083 : 0.012)) { this.log('punt', 0, `The punt is BLOCKED by ${D.t.town}!`, true); this.runoff(true); this.endDrive('Blocked punt'); return this.give(1 - this.off, clamp(100 - this.yl + 8, 1, 97)); }
    const land = this.yl + y; let spot: number; let txt: string;
    if (land >= 100) { spot = 20; y = Math.round(100 - this.yl); txt = 'into the end zone for a touchback'; } else {
      const ret = r.chance(sc === 'block' ? 0 : sc === 'return' ? 0.65 : 0.5) ? Math.round(Math.max(0, r.norm((sc === 'return' ? 9 : 7) + D.sk('st_ret') * 2 - O.sk('st_cov') * 2 + D.practice.st * 0.4, 6))) : 0; spot = clamp(100 - land + ret, 1, 99); txt = ret > 0 ? `returned ${ret} yards` : r.pick(['fair catch', 'downed by the coverage team']);
      if (ret && r.chance(0.008 + D.sk('st_ret') * 0.004)) { const p = this.returner(D); this.st(k, { pun: 1, puy: y }); this.runoff(true); this.endDrive('Punt'); this.off = 1 - this.off; this.yl = 100; this.score(this.off, 6); this.st(p, { krtd: 1 }, 14); this.log('td', 0, `${p ? name(p) : D.t.town} returns the punt all the way! TOUCHDOWN!`, true); this.pat = this.off; return; }
    }
    this.st(k, { pun: 1, puy: y }, (y - 33) * 0.25); this.log('punt', y, `${k ? name(k) : 'Punt'} punts ${y} yards, ${txt}.`); this.runoff(true); this.endDrive('Punt'); this.give(1 - this.off, spot);
  }
  private returner(s: Side) { return [...s.on.RB, ...s.on.WR, ...s.on.DB].sort((a, b) => b.r.spd - a.r.spd)[0] as Player | undefined; }
  private fieldGoal() {
    const d = Math.round(117 - this.yl); const k = this.O.on.K[0]; const sc = this.stCall; if (sc === 'rush' && this.roughed(0.083)) return; this.stCall = null; const blocked = sc === 'rush' && this.r.chance(0.07); const ok = !blocked && this.r.chance(this.kickProb(d) - (sc === 'ice' ? 0.05 : 0)); this.st(k, { fga: 1, fgm: ok ? 1 : 0 }, ok ? 3 + d * 0.12 : -5); if (ok) this.score(this.off, 3);
    this.log('fg', 0, `${k ? name(k) : 'The kicker'} from ${d} yards... ${blocked ? 'BLOCKED!' : ok ? 'GOOD!' : this.r.pick(['wide left.', 'wide right.', 'short.'])}`, true); this.runoff(true); this.endDrive(ok ? 'Field goal' : 'Missed FG');
    if (this.ot) return this.otNext(); if (ok) { this.kick = { by: this.off }; if (this.clk <= 0) this.checkAfterScore(); } else this.give(1 - this.off, Math.max(20, 100 - this.yl + 7));
  }
  private doKickoff() {
    const by = this.kick!.by; const free = this.kick!.free; this.kick = null; const K = this.s[by]; const R = this.s[1 - by]; const r = this.r; const k = K.on.K[0]; const down = K.box.pts - R.box.pts;
    const on = this.call ? this.call === 'onside' : !free && this.q === 4 && down < 0 && down >= -16 && this.clk < 120; this.call = null; this.off = by;
    if (on) { const ok = r.chance(0.18 + K.sk('st_cov') * 0.02); this.log('kickoff', 0, ok ? `Onside kick... ${K.t.town} RECOVERS!` : `Onside kick... recovered by ${R.t.town}.`, true); this.burn(4); this.give(ok ? by : 1 - by, ok ? 48 : 54); this.checkClock(); return; }
    const pow = (k?.r.kpw ?? 30) + r.norm(0, 14); this.off = 1 - by;
    if (!free && pow > 66) { this.log('kickoff', 0, `${k ? name(k) : 'Kickoff'} booms it into the end zone. Touchback.`); return this.give(1 - by, 20); }
    const p = this.returner(R); const start = Math.round(clamp((free ? 26 : 13) - pow * 0.12 + 4, 1, 40)); let ret = Math.round(Math.max(4, r.norm(17 + ((p?.r.spd ?? 50) - 50) * 0.12 + R.sk('st_ret') * 2 - K.sk('st_cov') * 2 + R.practice.st * 0.5 - K.practice.st * 0.4, 6)));
    if (r.chance(0.03)) ret += r.int(12, 45); const td = r.chance(0.006 + R.sk('st_ret') * 0.003); this.st(p, { kry: ret }, (ret - 17) * 0.2); this.burn(r.int(5, 9));
    if (td) { this.yl = 100; this.dn = 1; this.score(1 - by, 6); this.st(p, { krtd: 1 }, 14); this.log('td', 0, `${p ? name(p) : R.t.town} takes the kickoff ALL THE WAY! TOUCHDOWN!`, true); this.pat = 1 - by; return; }
    this.log('kickoff', ret, `${k ? name(k) : 'Kickoff'} kicks off. ${p ? name(p) : 'Return'} brings it back ${ret} yards.`, ret > 35); this.give(1 - by, start + ret); this.checkClock();
  }

  /** Live player lines, best grade first. */
  playerBox(): PBox[] {
    const out: PBox[] = [];
    for (const s of this.s) {
      const opp = s === this.s[0] ? this.s[1] : this.s[0]; const def = opp.box; const dGood = (26 - def.pts) * 0.25;
      for (const p of roster(this.L, s.t.tid)) {
        const st = this.stats.get(p.id); if (!st || (!(st.snp ?? 0) && Object.keys(st).length < 1)) continue; const snp = st.snp ?? 0; if (snp < 4 && !Object.keys(st).some((k) => k !== 'snp')) continue;
        const isD = DEF_POS.includes(p.pos); const x = this.pts.get(p.id) ?? 0; const soft = Math.sign(x) * Math.pow(Math.abs(x), 0.82);
        out.push({ id: p.id, tid: s.t.tid, name: name(p), pos: p.pos, num: p.num, st, grade: Math.round(clamp(63 + soft * (isD ? 1.5 : 1.25) + (isD ? dGood : 0) + (p.ovr - 48) * 0.12, 25, 99)) });
      }
    }
    return out.sort((a, b) => b.grade - a.grade);
  }
  box(): Box {
    const players = this.playerBox(); const win = this.s[0].box.pts >= this.s[1].box.pts ? this.s[0].t.tid : this.s[1].t.tid;
    const val = (p: PBox) => p.grade + (p.tid === win ? 6 : 0) + (p.st.ptd ?? 0) * 2 + ((p.st.py ?? 0) + (p.st.ry ?? 0) + (p.st.rcy ?? 0)) * 0.03 + ((p.st.rtd ?? 0) + (p.st.rctd ?? 0)) * 2;
    return { home: this.s[0].box, away: this.s[1].box, players, drives: this.drives, plays: this.plays, injuries: this.injuries, potg: [...players].sort((a, b) => val(b) - val(a))[0]?.id ?? -1, ot: this.ot };
  }
  tiredness(id: number) { for (const s of this.s) if (s.tired.has(id)) return Math.round(s.tired.get(id)!); return 0; }
}
export const leadersOf = (ps: PBox[], tid: number, k: StatKey) => ps.filter((p) => p.tid === tid && (p.st[k] ?? 0) > 0).sort((a, b) => (b.st[k] ?? 0) - (a.st[k] ?? 0))[0];
export { OFFENSES };
