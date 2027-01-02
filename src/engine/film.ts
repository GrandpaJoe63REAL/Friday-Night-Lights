import { Rng, clamp, name, skill } from './core';
import type { Decision, GameSim } from './sim';
import type { League, PlayLog, Staff } from './types';

/**
 * The Student GM's numbers. `measure` plays each answer out on copies of the live game, so the odds are the
 * game's own. `filmRead` then blurs them by how good the student is, and adds the risk of each answer.
 */
export type Risk = 0 | 1 | 2;
export const RISK = ['Low risk', 'Some risk', 'High risk'] as const;
export interface Odds { label: string; p: number; /** True for a thing that goes wrong. */ bad?: boolean }
export interface OptionRead { risk: Risk; why: string; odds: Odds[]; /** Win chance after this answer, or null when it cannot be measured. */ win: number | null }
export interface FilmRead { who: Staff | null; acc: number; /** About how many points a number is usually off by. */ off: number; pick: string | null; opts: Record<string, OptionRead> }

export const studentGM = (L: League) => L.teams[L.user].staff.find((s) => s.role === 'FA') ?? null;
/** 0 to 100. `kind` is the sort of call, for the skills that only help with some of them. */
export function accuracy(L: League, kind?: 'defense' | 'kicks', late = false): number {
  const t = L.teams[L.user]; const s = studentGM(L); if (!s) return 0;
  return Math.round(clamp(s.teach * 0.75 + t.fac.film * 1.5 + skill(t, 'fa_eye') * 5 + (kind === 'defense' ? skill(t, 'fa_scout') * 8 : kind === 'kicks' ? skill(t, 'fa_chart') * 8 : 0) + (late ? skill(t, 'fa_clock') * 8 : 0), 10, 99));
}
/** The usual miss, as a share of 1. */
export const missBy = (acc: number) => 0.01 + 0.24 * (1 - acc / 100);

// ---------- the real odds ----------
interface Run { first?: PlayLog; next?: PlayLog; /** How the drive ended. */ res: string; mine: number; theirs: number; ball: boolean; yl: number }
type Test = [label: string, test: (r: Run) => boolean, bad?: true];
/** Answers that change the whole game are measured by how the matchup moves, not by one drive. */
const WHOLE = ['halftime', 'flag', 'swing', 'qb', 'ding', 'rest', 'backups'];
/** Here the numbers miss what matters most, such as an injury, so the student does not pick. */
const NO_PICK = ['toss', 'ding', 'rest', 'backups'];
const DEFENSE = ['stop', 'stand', 'lateD', 'shadow', 'clock', 'ice', 'puntd'];
const KICKS = ['fourth', 'pat', 'kickoff'];

function tests(g: GameSim, k: string, id: string): Test[] {
  const need = g.dist; const got = (r: Run) => !!r.first && (r.first.kind === 'td' || (r.first.kind !== 'turnover' && r.first.gain >= need)); const gave = (r: Run) => r.res === 'Interception' || r.res === 'Fumble';
  const score = (r: Run) => r.res === 'Touchdown' || r.res === 'Field goal';
  switch (k) {
    case 'fourth': return id === 'fg' ? [['Kick is good', (r) => r.res === 'Field goal']] : id === 'punt' ? [] : id === 'hard' ? [['They jump', (r) => (r.first?.gain ?? 0) > 0]] : [['Get the first down', got]];
    case 'pat': return [['Try is good', (r) => r.mine > 0]];
    case 'kickoff': return id === 'onside' ? [['You recover it', (r) => r.ball]] : [];
    case 'third': case 'trick': return [['First down', got], ['Sack or turnover', (r) => r.first?.kind === 'sack' || r.first?.kind === 'turnover', true]];
    case 'redzone': return [['Touchdown', (r) => r.res === 'Touchdown'], ['Turnover', gave, true]];
    case 'script': case 'sudden': case 'twomin': case 'hot': return [['Score this drive', score], ['Turnover', gave, true]];
    case 'stop': return [['You stop them', (r) => !got(r)], ['Big play', (r) => r.first?.kind === 'td' || (r.first?.kind !== 'turnover' && (r.first?.gain ?? 0) >= 15), true]];
    case 'stand': case 'lateD': case 'shadow': return [['No points', (r) => !score(r)], ['Touchdown', (r) => r.res === 'Touchdown', true]];
    case 'ice': return [['No good', (r) => r.first?.kind === 'fg' && r.theirs === 0], ...(id === 'rush' ? [['Flag, first down', (r: Run) => r.first?.kind !== 'fg', true] as Test] : [])];
    case 'puntd': return id === 'block' ? [['You block it', (r) => r.res === 'Blocked punt'], ['Flag, first down', (r) => r.first?.kind !== 'punt' && r.res !== 'Punt', true]] : [['Start past your 40', (r) => r.ball && r.yl >= 40]];
  }
  return [];
}
/** Plays one answer out on a copy: to the end of the drive, or to the final whistle late in the game. */
function tryOut(g: GameSim, id: string, seed: number, late: boolean, whole: boolean): { win: number; run: Run } {
  const f = g.fork(seed); const u = g.userSide; const [mine, theirs] = [g.s[u].box.pts, g.s[1 - u].box.pts]; const n = g.drives.length; const quick = g.pat !== null || g.kicking; f.choose(id);
  const run: Run = { res: '', mine: 0, theirs: 0, ball: false, yl: 0 }; if (whole) return { win: f.myChance, run };
  const points = () => { run.mine = f.s[u].box.pts - mine; run.theirs = f.s[1 - u].box.pts - theirs; }; let over = false; let i = 0;
  while (!f.done && i++ < 260) {
    f.step(); const calm = !f.kicking && f.pat === null; if (quick && i === 1) points();
    if (!over && (quick ? calm : f.drives.length > n)) { over = true; if (!quick) points(); run.res = f.drives[n]?.res ?? ''; run.ball = f.off === u; run.yl = f.yl; }
    if (over && !late && calm) break;
  }
  run.first = f.plays.find((p) => p.kind !== 'info'); return { win: f.myChance, run };
}
/** The true odds of every answer to the call on the screen. Slow phones get fewer tries, so the game never hangs. */
export function measure(g: GameSim, d: Decision, tries = 160, budget = 260): Record<string, { odds: Odds[]; win: number | null }> {
  const k = d.kind.split(':')[0]; if (k === 'toss') return Object.fromEntries(d.options.map((o) => [o.id, { odds: [], win: null }]));
  const late = !!g.ot || (g.q === 4 && g.clk <= 240); const whole = WHOLE.includes(k); const most = whole ? Math.min(40, tries) : late ? tries * 2 : tries; const t0 = performance.now(); let n = 0;
  const sums = d.options.map((o) => { const ts = tests(g, k, o.id); return { o, ts, hit: ts.map(() => 0), win: 0 }; });
  for (; n < most && (n < 24 || performance.now() - t0 < budget); n++) for (const x of sums) { const a = tryOut(g, x.o.id, Math.imul(g.plays.length * 1000 + n + 1, 2654435761) ^ g.game.id, late, whole); x.win += a.win; x.ts.forEach((t, j) => { if (t[1](a.run)) x.hit[j]++; }); }
  return Object.fromEntries(sums.map((x) => [x.o.id, { odds: x.ts.map(([label, , bad], j) => ({ label, p: x.hit[j] / n, ...(bad && { bad }) })), win: x.win / n }]));
}

// ---------- the risk of each answer ----------
const LOW = 0 as const; const MID = 1 as const; const HIGH = 2 as const;
const RISKS: Record<string, Record<string, [Risk, string]>> = {
  toss: { receive: [LOW, 'They get the ball first after halftime.'], defer: [LOW, 'They get the first chance to score.'] },
  ding: { sit: [LOW, 'You play without a starter, but nobody gets hurt worse.'], play: [HIGH, 'A small injury can turn into a long one.'] },
  flag: { argue: [MID, 'You might draw a second flag and give up 15 more yards.'], settle: [LOW, 'Nothing to lose. You just pass up the spark.'] },
  backups: { in: [LOW, 'The score could tighten, so keep an eye on it.'], stay: [HIGH, 'A starter could get hurt in a game that is already decided.'] },
  swing: { timeout: [LOW, 'You will have one fewer timeout late in the half.'], fire: [HIGH, 'Yelling can backfire and make a bad stretch worse.'], calm: [MID, 'The slide may keep going.'] },
  script: { pound: [LOW, 'Short gains can leave you in third and long.'], mix: [LOW, 'No surprise for the defense.'], shot: [MID, 'Most deep balls fall incomplete, and a few get picked off.'] },
  sudden: { shot: [MID, 'An interception gives the ball right back.'], pound: [LOW, 'You let a tired defense catch its breath.'], mix: [LOW, 'You do not press your advantage.'] },
  qb: { talk: [MID, 'About 3 times in 10 it only adds pressure.'], pull: [HIGH, 'The backup is cold, and your starter will be upset.'], stick: [MID, 'The bad night could go on.'] },
  hot: { feed: [MID, 'Tired legs bring fumbles and injuries.'], decoy: [LOW, 'Your best player hardly touches the ball.'], mix: [LOW, 'You cool off your own hot hand.'] },
  trick: { flea: [HIGH, 'It takes time to set up, so sacks and interceptions go up.'], reverse: [HIGH, 'If one defender stays home, you lose yards.'], save: [LOW, 'The safeties may not be fooled later.'] },
  clock: { use: [MID, 'Your offense may get the ball with no way to stop the clock.'], hold: [HIGH, 'They can run off most of the time that is left.'] },
  shadow: { key: [LOW, 'Everyone else gets more room.'], base: [MID, 'That player keeps doing what has worked.'] },
  ice: { rush: [HIGH, 'Hit the kicker and they get a first down.'], ice: [LOW, 'You spend a timeout for a small edge.'], safe: [LOW, 'You are counting on the kicker to miss.'] },
  puntd: { block: [HIGH, 'Hit the punter and they keep the ball. You get no return either.'], return: [LOW, 'You will almost never block it this way.'] },
  kickoff: { deep: [MID, 'They can sit on the ball and run out the clock.'], onside: [HIGH, 'If they recover, they start near midfield.'] },
  halftime: { rund: [LOW, 'No help if they come out throwing.'], passd: [LOW, 'No help if they come out running.'], off: [LOW, 'Your defense stays as it was.'], speech: [MID, 'A flat speech can make both sides a little worse.'] },
  redzone: { pound: [LOW, 'Runs are easy to guess down here, so you may settle for a kick.'], mix: [LOW, 'You do not lean on your best matchup.'], air: [MID, 'Tight windows near the goal line lead to interceptions.'] },
  twomin: { hurry: [MID, 'More throws mean more turnovers, and misses leave time for them.'], normal: [LOW, 'You could run out of time.'], milk: [LOW, 'You are not likely to score.'] },
  lateD: { blitz: [HIGH, 'Beat the blitz and they can score in one play.'], base: [MID, 'You give their quarterback time.'], prevent: [MID, 'They can move down the field in short, easy gains.'] },
};
const PLAY: Record<string, [Risk, string]> = { box: [MID, 'One good throw over the top hurts you.'], cover: [MID, 'They can run for the yards they need.'], blitz: [HIGH, 'If they pick it up, there is nobody left deep.'], base: [LOW, 'It takes nothing away from them.'] };
const THIRD: Record<string, [Risk, string]> = { power: [LOW, 'Stuffed at the line, and you face fourth down.'], sticks: [MID, 'Sit in the pocket too long and it is a sack.'], screen: [LOW, 'If they do not blitz, it can go nowhere.'], draw: [LOW, 'It often comes up short, but you keep the ball.'], shot: [HIGH, 'Most deep balls miss, and this one has more sacks and interceptions.'] };

export function riskOf(g: GameSim, d: Decision, id: string): [Risk, string] {
  const k = d.kind.split(':')[0]; const own = g.yl < 50; const fg = 117 - g.yl; const need = Math.round(g.dist); const chase = g.q === 4 && g.lead < 0 && g.clk < 240;
  if (k === 'fourth') {
    if (id === 'go') return [chase ? MID : own || need > 4 ? HIGH : need <= 2 ? MID : g.yl > 60 ? MID : HIGH, chase ? 'Miss and the game may be over, but so may giving the ball away.' : own ? `Miss and they start at ${g.spot()}, already close to scoring.` : fg <= 45 ? 'Miss and you walk away from a field goal try.' : 'Miss and they take over with a short field.'];
    if (id === 'fg') return [fg <= 30 ? LOW : fg <= 42 ? MID : HIGH, fg <= 30 ? 'Short kicks rarely miss. You give up on a touchdown.' : `A miss from ${Math.round(fg)} gives them the ball where you kicked it.`];
    if (id === 'punt') return [chase ? HIGH : LOW, chase ? 'You may not see the ball again.' : 'You give up the ball, but they have a long way to go.'];
    if (id === 'hard') return [LOW, 'If nobody jumps you lose 5 yards and still have to choose.'];
    return [HIGH, 'If they sniff it out, they take over right here.'];
  }
  if (k === 'pat') return id === 'kick' ? [LOW, 'Only one point, which may leave you chasing later.'] : [HIGH, 'It fails more often than it works, and you get nothing.'];
  if (k === 'third') return THIRD[id]; if (k === 'stop' || k === 'stand') return PLAY[id];
  return RISKS[k]?.[id] ?? [MID, 'Hard to say how this one goes.'];
}

/** What the coach sees: risk for every answer, and the student's version of the odds. */
export function filmRead(g: GameSim, d: Decision, truth = measure(g, d)): FilmRead {
  const k = d.kind.split(':')[0]; const who = studentGM(g.L); const late = !!g.ot || ((g.q === 2 || g.q === 4) && g.clk <= 300); const acc = accuracy(g.L, DEFENSE.includes(k) ? 'defense' : KICKS.includes(k) ? 'kicks' : undefined, late); const sd = missBy(acc);
  // The same call always gets the same mistakes, so looking twice does not help.
  const r = new Rng(Math.imul(g.game.id + 1, 40503) ^ Math.imul(g.plays.length + 7, 2654435761) ^ g.L.seed); for (let i = 0; i < 3; i++) r.next();
  const blur = (p: number, by: number) => clamp(p + clamp(r.norm(0, by), -2.2 * by, 2.2 * by), 0.01, 0.99); const opts: FilmRead['opts'] = {};
  for (const o of d.options) { const t = truth[o.id]; const [risk, why] = riskOf(g, d, o.id); opts[o.id] = { risk, why, odds: t.odds.map((x) => ({ ...x, p: blur(x.p, sd * (x.p < 0.12 || x.p > 0.88 ? 0.5 : 1)) })), win: t.win === null ? null : blur(t.win, sd * 0.3) }; }
  const best = NO_PICK.includes(k) || !who ? null : d.options.reduce((a, o) => ((opts[o.id].win ?? 0) > (opts[a.id].win ?? 0) ? o : a)).id;
  return { who, acc, off: Math.max(1, Math.round(sd * 100)), pick: best, opts };
}
/** With nobody on film, the coach goes by feel. */
export const gut = (p: number) => (p > 0.68 ? 'Likely' : p > 0.42 ? 'Could go either way' : p > 0.2 ? 'Less likely than not' : 'A long shot');
export const byline = (r: FilmRead) => (r.who ? `${name(r.who)}'s numbers. Accuracy ${r.acc}%, so most are within ${r.off} point${r.off === 1 ? '' : 's'}.` : '');
