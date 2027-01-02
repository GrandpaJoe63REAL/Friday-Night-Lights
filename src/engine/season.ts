import { COLLEGES, CONFS, DISTRICT_WEEKS, ELIG_WEEKS, FAC_KEYS, OFFENSES, ROSTER_SIZE, ROSTER_TARGET, SPRING_WEEKS } from './data';
import { Rng, addNews, addStaffXp, addStats, autoLearn, canPlay, clamp, facAvg, facCost, g, me, minGpa, name, payroll, programLevel, record, rnd, roster, skill, statLine, tname, weeklyAp, winPct } from './core';
import { autoDepth, startersFor, teamRatings } from './depth';
import { boost, campStories, openMsgs, pushMsg, trust, weeklyEvents } from './events';
import { addPlayer, buildWorld, fillStaff, giveNumber, makeProspects, makeStaff, populate, staffPay } from './gen';
import { grow, yearlyGrowth } from './grow';
import { recruitWeek, signingDay } from './recruit';
import { GameSim } from './sim';
import type { AwardLine, Box, Game, Goal, League, Mode, Offer, PlanPart, Player, Pos, Round, Sliders, Staff, Team } from './types';
import { POSITIONS } from './types';

export const SAVE_VERSION = 1;
export const DEFAULT_SLIDERS: Sliders = { parity: 50, injuries: 50, academics: 50, transfers: 50, boosters: 50 };
export const ROUNDS: Round[] = ['District Semifinal', 'District Final', 'Regional Final', 'State Championship'];

// ---------- new game ----------
export function newLeague(o: { seed: number; coach: string; arch: string; mode: Mode; sliders: Sliders; team?: number }): League {
  const L: League = {
    v: SAVE_VERSION, seed: o.seed, rng: o.seed | 0, nextId: 1, year: 2027, phase: 'PRESEASON', week: 0, springWeek: 0, user: -1, mode: o.mode, coachName: o.coach, sliders: { ...o.sliders },
    teams: [], players: {}, prospects: [], games: [], inbox: [], news: [], market: [], xp: 0, trust: 60, heat: 0, strikes: 0, ap: 0,
    plan: { practice: 'balanced', load: 'normal', focus: [] }, goals: [], captainsSet: false, campDone: false, wrap: null, summer: null, summaries: [], legends: [],
    career: { w: 0, l: 0, titles: 0, conf: 0, seasons: 0, d1: 0 }, outOfState: false, fundraised: false, budgetLog: [], incidents: 0, favorUsed: false, portal: [],
  };
  rnd(L, (r) => {
    buildWorld(L, r);
    const by = L.teams.filter((t) => t.conf >= 0).sort((a, b) => a.prestige - b.prestige);
    L.user = o.team ?? (o.mode === 'underdog' ? by[r.int(1, 4)] : o.mode === 'powerhouse' ? by[r.int(27, 30)] : by[r.int(11, 17)]).tid;
    const t = L.teams[L.user];
    if (o.mode === 'underdog') { t.prestige = Math.min(t.prestige, 26); FAC_KEYS.forEach((k) => (t.fac[k] = r.int(1, 2))); t.community = 92; t.boosters = 66; t.size = '1A'; t.cash = 9000; }
    if (o.mode === 'powerhouse') { t.prestige = Math.max(t.prestige, 78); FAC_KEYS.forEach((k) => (t.fac[k] = r.int(6, 7))); t.boosters = 58; t.size = '6A'; t.cash = 42000; L.xp = 900; const rv = L.teams[t.rival]; for (const x of [rv, ...r.shuffle(L.teams.filter((y) => y.conf >= 0 && y !== t && y !== rv)).slice(0, 5)]) { x.prestige = Math.max(x.prestige, r.int(76, 86)); x.elo = 1500 + (x.prestige - 50) * 7; FAC_KEYS.forEach((k) => (x.fac[k] = Math.max(x.fac[k], r.int(5, 7)))); } }
    if (o.mode === 'standard') { t.cash = Math.max(t.cash, 16000); FAC_KEYS.forEach((k) => (t.fac[k] = Math.min(t.fac[k], 4))); }
    t.elo = 1500 + (t.prestige - 50) * 7; populate(L, r);
    t.staff = t.staff.filter((s) => (o.mode === 'powerhouse' ? s.role !== 'HC' : ['OC', 'DC', 'ST'].includes(s.role)));
    t.staff.push(makeStaff(r, L.nextId++, 'FA', o.mode === 'powerhouse' ? 65 : 12)); // a first-year volunteer
    t.staff.unshift(headCoach(L, r, o.arch)); if (o.mode === 'underdog') t.staff.forEach((s) => { if (s.role !== 'HC') { s.teach = Math.min(s.teach, 50); s.pay = staffPay(s); } });
    L.prospects = [...makeProspects(L, r, L.year + 1, 8), ...makeProspects(L, r, L.year + 2, 7)];
    restockMarket(L, r); startYear(L, r);
  });
  addNews(L, `${o.coach} takes over at ${tname(me(L))}.`, true);
  return L;
}
function headCoach(L: League, r: Rng, arch: string): Staff {
  const [first, ...rest] = L.coachName.trim().split(/\s+/); const s = makeStaff(r, L.nextId++, 'HC', 20, arch);
  return { ...s, first, last: rest.join(' '), lvl: 1, xp: 0, pts: 1, teach: 52, years: 99, age: 34, pay: 0, skills: { [{ 'Scheme Specialist': 'hc_teach', Developer: 'hc_dev' }[arch] ?? 'hc_cult']: 1 } };
}
function restockMarket(L: League, r: Rng) {
  L.market = []; const q = me(L).prestige;
  for (const role of ['OC', 'DC', 'ST', 'SC', 'AA'] as const) for (let i = 0; i < 4; i++) L.market.push(makeStaff(r, L.nextId++, role, clamp(q + r.norm(4, 18), 5, 99)));
  stockStudents(L, r);
}
/** Students who want the film job. Any school can get a sharp one. Also called for saves made before the job existed. */
export function stockStudents(L: League, r: Rng) { for (let i = 0; i < 5; i++) L.market.push(makeStaff(r, L.nextId++, 'FA', clamp(r.range(10, 75) + me(L).prestige * 0.25, 5, 99))); }
export function updateSave(L: League) { if (!L.market.some((x) => x.role === 'FA')) rnd(L, (r) => stockStudents(L, r)); return L; }

// ---------- weekly game plan ----------
export const PLAN_PARTS: [PlanPart, string][] = [['attack', 'How you attack'], ['stop', 'What to take away'], ['practice', 'Practice'], ['load', 'Workload']];
export const planLeft = (L: League) => PLAN_PARTS.filter(([k]) => !L.plan.did?.includes(k));
/** The user has a game this week and has not finished the plan for it. */
export const needsPlan = (L: League) => (L.phase === 'REGULAR' || L.phase === 'PLAYOFFS') && !!userGame(L) && planLeft(L).length > 0;
export function setPlanPart(L: League, k: PlanPart) { L.plan.did = [...new Set([...(L.plan.did ?? []), k])]; }
/** Every week starts from a neutral plan. Schemes, the depth chart and focus players carry over. */
function resetPlan(L: League) {
  const p = me(L).plan; Object.assign(p, { run: OFFENSES[p.off].run, tempo: 50, aggr: 50, blitz: 40, rot: 50, deep: 45, key: 'balanced' }); L.plan.practice = 'balanced'; L.plan.load = 'normal'; L.plan.did = [];
}

// ---------- year start ----------
function startYear(L: League, r: Rng) {
  L.phase = 'PRESEASON'; L.week = 0; L.springWeek = 0; L.campDone = false; L.captainsSet = false; L.incidents = 0; L.fundraised = false; L.favorUsed = false; L.wrap = null; L.plan = { practice: 'balanced', load: 'normal', focus: [] }; resetPlan(L);
  for (const t of L.teams) {
    Object.assign(t, { w: 0, l: 0, cw: 0, cl: 0, pf: 0, pa: 0, streak: 0, agg: { runs: 0, passes: 0, ry: 0, py: 0, ory: 0, opy: 0, blitz: 0, fourthGo: 0, fourth: 0 } });
    t.elo = 1500 + (t.elo - 1500) * 0.55 + (t.prestige - 50) * 7 * 0.45;
    for (const p of roster(L, t.tid)) { p.st = {}; p.gSum = 0; p.gN = 0; p.lastGrade = undefined; p.fatigue = 0; p.captain = false; p.campNote = undefined; p.prevOvr = p.ovr; p.elig = p.gpa >= minGpa(L); }
    if (t.tid !== L.user) roster(L, t.tid).filter((p) => p.grade >= 11).sort((a, b) => b.r.lea - a.r.lea).slice(0, 3).forEach((p) => (p.captain = true));
  }
  markStarters(L); makeSchedule(L, r); L.goals = makeGoals(L); L.ap = weeklyAp(L);
  pushMsg(L, { from: 'Principal', title: `Welcome to the ${L.year} season`, body: `Here is what the school and the boosters expect: ${L.goals.map((x) => x.text.toLowerCase()).join('; ')}.`, kind: 'info' });
}
function markStarters(L: League) { const s = startersFor(L, me(L)); const ids = new Set(POSITIONS.flatMap((p) => s[p].map((x) => x.id))); roster(L, L.user).forEach((p) => (p.starter = ids.has(p.id))); }

function makeSchedule(L: League, r: Rng) {
  L.games = []; const add = (week: number, a: number, b: number, type: Game['type'], note?: string) => { const flip = r.chance(0.5); L.games.push({ id: L.nextId++, week, home: flip ? b : a, away: flip ? a : b, type, played: false, hs: 0, as: 0, note }); };
  const conf = CONFS.map((_, c) => r.shuffle(L.teams.filter((t) => t.conf === c).map((t) => t.tid)));
  [[[0, 1], [2, 3]], [[0, 2], [1, 3]], [[0, 3], [1, 2]]].forEach((pairs, w) => { for (const [a, b] of pairs) { r.shuffle(conf[b]); conf[a].forEach((x, i) => add(w + 1, x, conf[b][i], 'non')); } });
  // Round robin seeded so the first pairing is the four rivalries, which are saved for the last week.
  for (const c of conf) {
    const pairs = c.filter((x) => x < L.teams[x].rival); const arr = [...pairs, ...[...pairs].reverse().map((x) => L.teams[x].rival)]; const n = arr.length;
    for (let w = 0; w < n - 1; w++) { for (let i = 0; i < n / 2; i++) add(w === 0 ? DISTRICT_WEEKS : 3 + w, arr[i], arr[n - 1 - i], 'conf'); arr.splice(1, 0, arr.pop()!); }
  }
  if (L.outOfState && programLevel(L) >= 3) {
    const gm = L.games.find((x) => x.week === 2 && (x.home === L.user || x.away === L.user))!; const other = gm.home === L.user ? gm.away : gm.home; const nat = r.shuffle(L.teams.filter((t) => t.conf < 0)); const show = programLevel(L) >= 5;
    gm.home = L.user; gm.away = nat[0].tid; if (show) gm.note = 'National Showcase, neutral site'; add(2, other, nat[1].tid, 'non');
  }
  L.games.sort((a, b) => a.week - b.week);
}
export function gamesOf(L: League, tid: number) { return L.games.filter((x) => x.home === tid || x.away === tid); }
export const userGame = (L: League) => L.games.find((x) => x.week === L.week && !x.played && (x.home === L.user || x.away === L.user));
export const nextGame = (L: League) => L.games.find((x) => !x.played && (x.home === L.user || x.away === L.user));
export const oppOf = (L: League, gm: Game, tid = L.user) => L.teams[gm.home === tid ? gm.away : gm.home];

function makeGoals(L: League): Goal[] {
  const t = me(L); const sl = (L.sliders.boosters - 50) / 50; const bump = L.mode === 'underdog' ? -1 : L.mode === 'powerhouse' ? 1 : 0;
  const rank = L.teams.filter((x) => x.conf === t.conf).sort((a, b) => teamRatings(L, b.tid).ovr - teamRatings(L, a.tid).ovr).findIndex((x) => x.tid === t.tid) + 1;
  const wins = clamp(Math.round(1.6 + t.prestige / 14 + (4.5 - rank) * 0.35 + bump * 0.7 + sl), 1, 9);
  const out: Goal[] = [{ id: 'wins', text: `Win at least ${wins} games`, who: 'Boosters', target: wins }, { id: 'gpa', text: `Keep the team GPA at ${(2.5 + t.academics / 400).toFixed(2)} or higher`, who: 'Principal', target: +(2.5 + t.academics / 400).toFixed(2) }];
  if (t.prestige >= 74) out.push({ id: 'region', text: 'Reach the regional final', who: 'Boosters', target: 3 }); else if (t.prestige >= 45) out.push({ id: 'playoffs', text: 'Make the playoffs', who: 'Boosters', target: 1 }); else out.push({ id: 'grow', text: 'Raise the team rating from camp to season\'s end', who: 'Athletic director', target: teamRatings(L, t.tid).ovr });
  out.push({ id: 'rival', text: `Beat ${L.teams[t.rival].town}`, who: 'Community', target: 1 }); return out;
}
export function goalStatus(L: League, x: Goal): { done: boolean; value: string } {
  const t = me(L);
  switch (x.id) {
    case 'wins': return { done: t.w >= x.target, value: `${t.w} of ${x.target}` };
    case 'gpa': { const v = teamGpa(L); return { done: v >= x.target, value: v.toFixed(2) }; }
    case 'playoffs': { const d = L.games.some((gm) => gm.type === 'playoff' && (gm.home === t.tid || gm.away === t.tid)); return { done: d, value: d ? 'Yes' : L.week > DISTRICT_WEEKS || L.phase === 'WRAPUP' ? 'No' : 'Not yet' }; }
    case 'region': { const d = L.games.some((gm) => gm.week >= 13 && (gm.home === t.tid || gm.away === t.tid)); return { done: d, value: d ? 'Yes' : 'Not yet' }; }
    case 'rival': { const gm = L.games.filter((y) => y.played && (y.home === t.tid ? y.away : y.home) === t.rival && (y.home === t.tid || y.away === t.tid)); const won = gm.some((y) => (y.home === t.tid) === y.hs > y.as); return { done: won, value: gm.length ? (won ? 'Won' : 'Lost') : 'Not played' }; }
    default: { const v = teamRatings(L, t.tid).ovr; return { done: v > x.target, value: `${x.target} to ${v}` }; }
  }
}
export const teamGpa = (L: League) => { const ps = roster(L, L.user); return ps.reduce((a, p) => a + p.gpa, 0) / Math.max(1, ps.length); };

// ---------- standings ----------
export const standings = (L: League, conf: number) => L.teams.filter((t) => t.conf === conf).sort((a, b) => winPct({ w: b.cw, l: b.cl }) - winPct({ w: a.cw, l: a.cl }) || b.cw - a.cw || winPct(b) - winPct(a) || b.elo - a.elo);
export const rankings = (L: League) => L.teams.filter((t) => t.conf >= 0).sort((a, b) => b.elo - a.elo);
export const rankOf = (L: League, tid: number) => rankings(L).findIndex((t) => t.tid === tid) + 1;
/** Chance the first team beats the second, for previews. */
export function odds(L: League, a: number, b: number, homeEdge = 0): number { const x = teamRatings(L, a).ovr; const y = teamRatings(L, b).ovr; return 1 / (1 + Math.exp(-((x - y) * 0.17 + (L.teams[a].elo - L.teams[b].elo) / 520 + homeEdge * 0.16))); }

// ---------- weekly loop ----------
/** Moves out of camp and into week 1. */
export function startSeason(L: League) {
  if (L.phase !== 'PRESEASON') return; if (!L.campDone) runCamp(L, 'install'); if (!L.captainsSet) setCaptains(L, roster(L, L.user).filter((p) => p.grade >= 11).sort((a, b) => b.r.lea - a.r.lea).slice(0, 3).map((p) => p.id));
  L.phase = 'REGULAR'; L.week = 1; L.ap = weeklyAp(L); markStarters(L); addNews(L, `Week 1 is here. ${tname(me(L))} open against ${tname(oppOf(L, nextGame(L)!))}.`, true);
}
export const CAMPS = {
  install: { name: 'Install the playbook', desc: 'Both schemes are learned much faster.' }, compete: { name: 'Open competition', desc: 'More breakouts and growth, with more injury risk.' },
  condition: { name: 'Two-a-days', desc: 'Stamina and strength go up across the team.' }, bond: { name: 'Team retreat', desc: 'Morale, leadership and discipline improve.' },
} as const;
export function runCamp(L: League, kind: keyof typeof CAMPS): string[] {
  if (L.campDone) return []; L.campDone = true;
  return rnd(L, (r) => {
    const t = me(L); const ps = roster(L, L.user); const learnBy = (n: number) => { for (const k of [t.plan.off, t.plan.def]) t.fam[k] = clamp((t.fam[k] ?? 25) + n * (1 + skill(t, 'hc_teach') * 0.2), 0, 100); };
    learnBy(kind === 'install' ? 24 : 10);
    if (kind === 'compete') ps.forEach((p) => grow(r, p, r.range(0, 1.4), t)); if (kind === 'condition') ps.forEach((p) => { p.r.sta = clamp(p.r.sta + r.int(2, 6)); p.r.str = clamp(p.r.str + r.int(0, 2)); });
    if (kind === 'bond') ps.forEach((p) => { p.morale = clamp(p.morale + 9, 0, 100); p.r.dis = clamp(p.r.dis + r.int(0, 3)); p.r.lea = clamp(p.r.lea + r.int(0, 2)); });
    for (const x of L.teams) if (x.tid !== L.user) for (const k of [x.plan.off, x.plan.def]) x.fam[k] = clamp((x.fam[k] ?? 40) + 14, 0, 95);
    const out = campStories(L, r, kind); out.forEach((s) => addNews(L, s, true)); markStarters(L); return out;
  });
}
export function setCaptains(L: League, ids: number[]) { roster(L, L.user).forEach((p) => { const was = p.captain; p.captain = ids.includes(p.id); if (p.captain && !was) p.morale = clamp(p.morale + 5, 0, 100); }); L.captainsSet = ids.length > 0; }

export const gameSeed = (L: League, gm: Game) => (L.seed ^ Math.imul(gm.id, 2654435761) ^ Math.imul(L.year * 100 + gm.week, 40503)) | 0;
export const startUserGame = (L: League) => { const gm = userGame(L); return gm ? new GameSim(L, gm, gameSeed(L, gm), true) : null; };

function applyGame(L: League, gm: Game, box: Box) {
  const H = L.teams[gm.home]; const A = L.teams[gm.away]; gm.played = true; gm.hs = box.home.pts; gm.as = box.away.pts; gm.ot = box.ot || undefined; const mine = gm.home === L.user || gm.away === L.user; if (mine) gm.box = box;
  const hw = gm.hs > gm.as; const rec = (t: Team, w: boolean, pf: number, pa: number) => { if (w) t.w++; else t.l++; if (gm.type === 'conf') { if (w) t.cw++; else t.cl++; } t.pf += pf; t.pa += pa; t.streak = w ? Math.max(1, t.streak + 1) : Math.min(-1, t.streak - 1); }; rec(H, hw, gm.hs, gm.as); rec(A, !hw, gm.as, gm.hs);
  const e = 1 / (1 + Math.pow(10, (A.elo - H.elo - (gm.note ? 0 : 35)) / 400)); const k = 34 * Math.log(Math.abs(gm.hs - gm.as) + 2) * 0.6; const d = k * ((hw ? 1 : 0) - e); H.elo += d; A.elo -= d;
  const starts = new Set([H, A].flatMap((t) => { const s = startersFor(L, t); return POSITIONS.flatMap((p) => s[p].map((x) => x.id)); }));
  for (const p of box.players) { const pl = L.players[p.id]; if (!pl) continue; addStats(pl.st, { ...p.st, gp: 1, gs: starts.has(p.id) ? 1 : 0 }); pl.gSum += p.grade; pl.gN++; pl.lastGrade = p.grade; pl.fatigue = clamp(pl.fatigue + (p.st.snp ?? 0) * 0.42 * (1.35 - pl.r.sta / 130), 0, 100); if (pl.pos !== 'K') pl.fam[pl.pos] = clamp((pl.fam[pl.pos] ?? 30) + 2.5, 0, 100); }
  for (const t of [H, A]) for (const s of [t.plan.off, t.plan.def]) t.fam[s] = clamp((t.fam[s] ?? 25) + 3 * (1 + skill(t, 'hc_teach') * 0.2), 0, 100);
  for (const x of box.injuries) { const p = L.players[x.id]; if (p) p.inj = { name: x.inj.name, weeks: x.inj.weeks + 1 }; } // +1: the weekly tick happens right after the game
  if (mine) afterUserGame(L, gm);
}
function afterUserGame(L: League, gm: Game) {
  const t = me(L); const opp = oppOf(L, gm); const won = (gm.home === L.user) === gm.hs > gm.as; const my = gm.home === L.user ? gm.hs : gm.as; const th = gm.home === L.user ? gm.as : gm.hs; const p = odds(L, L.user, opp.tid); const press = 0.6 + L.sliders.boosters / 125;
  roster(L, L.user).forEach((x) => (x.morale = clamp(x.morale + (won ? 3 : -3) + (won && p < 0.4 ? 2 : 0), 0, 100)));
  boost(L, won ? 2 + (p < 0.4 ? 3 : 0) : -(p > 0.6 ? 5 : 2.2) * press); trust(L, won ? 1 : p > 0.65 ? -2 : -0.5); if (opp.tid === t.rival) boost(L, won ? 5 : -5 * press);
  const big = L.inbox.find((m) => m.kind === 'media' && m.data?.guarantee === L.week && m.year === L.year); if (big && !won) { boost(L, -5); roster(L, L.user).forEach((x) => (x.morale = clamp(x.morale - 4, 0, 100))); addNews(L, 'That guarantee did not age well.', true); }
  if (gm.home === L.user && !gm.note) { const gate = Math.round((500 + t.fac.stadium * 260 + t.community * 9 + t.boosters * 8) * (0.8 + winPct(t) * 0.5) * (gm.type === 'playoff' ? 1.6 : 1) / 10) * 10; t.cash += gate; L.budgetLog.unshift({ year: L.year, text: `Gate, vs ${opp.town}`, amt: gate }); } else if (gm.note?.startsWith('National')) { t.cash += 6000; L.budgetLog.unshift({ year: L.year, text: 'Showcase appearance fee', amt: 6000 }); }
  L.xp += won ? 14 + (gm.type === 'playoff' ? 18 : 0) + (opp.conf < 0 ? 30 : 0) : 3; L.career[won ? 'w' : 'l']++;
  for (const s of t.staff) if (addStaffXp(s, (won ? 24 : 14) + (gm.type === 'playoff' ? 10 : 0)) && s.role === 'HC') pushMsg(L, { from: 'Staff', title: 'You leveled up', body: `You are now a level ${s.lvl} coach with ${s.pts} skill point${s.pts === 1 ? '' : 's'} to spend on the Staff screen.`, kind: 'info' });
  const star = gm.box?.players.find((x) => x.id === gm.box!.potg); addNews(L, `${t.town} ${won ? 'beats' : 'falls to'} ${opp.town}, ${Math.max(my, th)}-${Math.min(my, th)}${gm.ot ? ' in overtime' : ''}.${star ? ` ${star.name}: ${statLine(star.st, star.pos)}.` : ''}`, true);
}

/** Finishes the week: plays every remaining game, then runs players, grades, recruiting and events. */
export function finishWeek(L: League, live?: GameSim) {
  if (L.phase !== 'REGULAR' && L.phase !== 'PLAYOFFS') return;
  for (const gm of L.games.filter((x) => x.week === L.week && !x.played)) {
    const sim = live && live.game.id === gm.id ? live : new GameSim(L, gm, gameSeed(L, gm)); sim.runAll(); applyGame(L, gm, sim.box());
    for (const [id, d] of sim.mood) { const p = L.players[id]; if (p) p.morale = clamp(p.morale + d, 0, 100); }
  }
  rnd(L, (r) => {
    L.teams.forEach((t) => { if (t.conf < 0 && !gamesOf(L, t.tid).some((x) => x.week === L.week) && L.week <= DISTRICT_WEEKS) { if (r.chance(0.8)) t.w++; else t.l++; } });
    expireMsgs(L, 2); playersWeek(L, r); recruitWeek(L, r); compliance(L, r);
    const wasReg = L.phase === 'REGULAR'; L.week++;
    if (wasReg && L.week > DISTRICT_WEEKS) startPlayoffs(L); else if (L.phase === 'PLAYOFFS') nextRound(L);
    const u = me(L); u.boosters = clamp(u.boosters + (30 + u.community * 0.3 - u.boosters) * 0.04, 0, 100);
    resetPlan(L);
    if (L.phase === 'REGULAR' || L.phase === 'PLAYOFFS') { L.ap = weeklyAp(L); L.plan.focus = L.plan.focus.filter((id) => L.players[id]?.tid === L.user); weeklyEvents(L, r); markStarters(L); }
  });
}
/** Messages do not wait forever. Letting one slide costs a little trust. */
function expireMsgs(L: League, weeks: number) { for (const m of openMsgs(L)) if (L.week - m.week >= weeks) { m.outcome = 'You never answered, and the moment passed.'; if (m.kind !== 'poswitch') trust(L, -1); } }
function playersWeek(L: League, r: Rng) {
  const check = ELIG_WEEKS.includes(L.week); const cut = minGpa(L); const newlyOut: Player[] = [];
  for (const t of L.teams) {
    const mine = t.tid === L.user; const load = mine ? L.plan.load : 'normal'; const rec = (load === 'rest' ? 34 : load === 'hard' ? 17 : 25) + t.fac.training * 0.7 + skill(t, 'sc_cond') * 3; const study = skill(t, 'aa_study') * 0.02 + t.fac.classroom * 0.004; const cult = skill(t, 'hc_cult') * 0.7; const played = L.games.some((x) => x.week === L.week && x.played && (x.home === t.tid || x.away === t.tid));
    for (const p of roster(L, t.tid)) {
      p.fatigue = clamp(p.fatigue - rec, 0, 100); if (p.inj && --p.inj.weeks <= 0) { if (mine && p.starter) addNews(L, `${name(p)} is cleared to return.`, true); p.inj = null; } if (p.susp > 0 && played) p.susp--;
      const target = clamp(1.45 + p.aca * 0.025 + study * 5 + (p.study ? 0.45 * (1 + skill(t, 'aa_tutor') * 0.3) : 0), 0, 4); p.gpa = +clamp(p.gpa + (target - p.gpa) * 0.09 + study * 0.3 + r.norm(0, 0.06), 0, 4).toFixed(2);
      if (check) { const was = p.elig; p.elig = p.gpa >= cut; if (mine && was && !p.elig) newlyOut.push(p); }
      p.morale = clamp(p.morale + (66 - p.morale) * 0.05 + cult + (load === 'rest' ? 0.6 : load === 'hard' ? -0.9 : 0) + r.norm(0, 1.4) - (mine && !p.starter && p.grade === 12 && p.ovr > 48 ? 1.2 : 0), 0, 100);
      if (canPlay(p) || p.grade < 12) { let n = 0.05 + p.we * 0.0014; if (mine) { n *= load === 'hard' ? 1.5 : load === 'rest' ? 0.4 : 1; if (L.plan.practice === 'fundamentals') n += 0.12; if (L.plan.focus.includes(p.id)) n += 0.42; if (p.study) n *= 0.6; } if (p.ovr >= p.pot) n *= 0.3; if (p.inj) n = 0; if (r.chance(Math.min(1, n * 1.6))) grow(r, p, 0.6, t); }
      if (mine && (p.fam[p.pos] ?? 0) < 100) p.fam[p.pos] = clamp((p.fam[p.pos] ?? 0) + 3, 0, 100);
    }
  }
  if (newlyOut.length) pushMsg(L, { from: 'Registrar', title: 'Progress reports are out', body: `Below the ${cut.toFixed(2)} cutoff and ineligible for three weeks: ${newlyOut.map(name).join(', ')}. Study hall helps before the next check.`, kind: 'info', pids: newlyOut.map((p) => p.id) }); else if (check) pushMsg(L, { from: 'Registrar', title: 'Progress reports are out', body: 'Nobody new lost eligibility. Team GPA: ' + teamGpa(L).toFixed(2) + '.', kind: 'info' });
}
function compliance(L: League, r: Rng) {
  if (r.chance(Math.max(0, L.heat - 12) / 900)) {
    const t = me(L); L.strikes++; L.heat = clamp(L.heat - 45, 0, 100); trust(L, -14); boost(L, -8); t.prestige = clamp(t.prestige - 5); let extra = 'You lose attention points every week from now on.';
    if (L.strikes >= 2) { t.banned = true; L.career.w -= t.w; t.w = 0; t.cw = 0; extra = 'This season\'s wins are vacated, and you are banned from this year\'s playoffs.'; }
    pushMsg(L, { from: 'State athletic association', title: 'Notice of infractions', body: `Investigators found recruiting and eligibility violations in your program. Prestige falls by 5. ${extra}`, kind: 'info' }); addNews(L, `${tname(t)} hit with infractions.`, true);
  } else L.heat = Math.max(0, L.heat - 0.7);
}

// ---------- playoffs ----------
function startPlayoffs(L: League) {
  L.phase = 'PLAYOFFS'; const t = me(L);
  CONFS.forEach((c, i) => {
    const s = standings(L, i); addNews(L, `${tname(s[0])} win the ${c} conference title.`, s[0].tid === L.user); if (s[0].tid === L.user) { L.career.conf++; L.xp += 40; }
    const q = s.filter((x) => !x.banned).slice(0, 4); for (const [a, b] of [[0, 3], [1, 2]]) L.games.push({ id: L.nextId++, week: 11, home: q[a].tid, away: q[b].tid, type: 'playoff', round: ROUNDS[0], played: false, hs: 0, as: 0 });
  });
  const inn = L.games.some((x) => x.week === 11 && (x.home === t.tid || x.away === t.tid)); pushMsg(L, { from: 'Athletic director', title: inn ? 'You are in the playoffs' : 'The season is over', body: inn ? 'Win or go home from here.' : t.banned ? 'The ban keeps you out of the bracket.' : 'You missed the bracket this year. You can keep recruiting while the playoffs finish.', kind: 'info' });
}
const winner = (x: Game) => (x.hs > x.as ? x.home : x.away);
function nextRound(L: League) {
  const last = L.games.filter((x) => x.week === L.week - 1 && x.type === 'playoff'); const w = last.map(winner);
  if (last.some((x) => x.home === L.user || x.away === L.user) && w.includes(L.user)) addNews(L, `${tname(me(L))} advance to the ${ROUNDS[L.week - 11] ?? 'winner\'s circle'}!`, true);
  if (w.length === 1) { L.phase = 'WRAPUP'; wrapUp(L); return; }
  for (let i = 0; i < w.length; i += 2) { const [a, b] = [w[i], w[i + 1]].sort((x, y) => L.teams[y].elo - L.teams[x].elo); L.games.push({ id: L.nextId++, week: L.week, home: a, away: b, type: 'playoff', round: ROUNDS[L.week - 11], played: false, hs: 0, as: 0, note: w.length === 2 ? 'Neutral site, State Stadium' : undefined }); }
}

// ---------- wrap-up ----------
export const awardScore = (L: League, p: Player) => { const s = p.st; const t = L.teams[p.tid]; return (p.gN ? p.gSum / p.gN : 0) * 0.55 + p.ovr * 0.55 + winPct(t) * 8 + (g(s, 'py') * 0.012 + g(s, 'ry') * 0.018 + g(s, 'rcy') * 0.018 + (g(s, 'ptd') + g(s, 'rtd') + g(s, 'rctd')) * 0.7 - g(s, 'pin') * 0.8 + g(s, 'sck') * 1.2 + g(s, 'int') * 2.2 + g(s, 'tk') * 0.12) * 0.5; };
export function resultOf(L: League, tid: number): string {
  const po = L.games.filter((x) => x.type === 'playoff' && x.played && (x.home === tid || x.away === tid)); if (!po.length) return 'Missed playoffs';
  const last = po[po.length - 1]; if (last.round === 'State Championship') return winner(last) === tid ? 'State champions' : 'State runner-up'; return winner(last) === tid ? `Playing on` : `Lost ${last.round}`;
}
function wrapUp(L: League) {
  const t = me(L); const yr = L.year; const all = Object.values(L.players).filter((p) => p.gN >= 5 && L.teams[p.tid].conf >= 0).map((p) => ({ p, s: awardScore(L, p) })).sort((a, b) => b.s - a.s);
  const awards: AwardLine[] = []; const give = (nm: string, x?: { p: Player }, note?: string) => { if (!x) return; awards.push({ name: nm, pid: x.p.id, pname: name(x.p), tid: x.p.tid, pos: x.p.pos, note: note ?? statLine(x.p.st, x.p.pos) }); x.p.awards.push({ year: yr, name: nm }); };
  const offp: Pos[] = ['QB', 'RB', 'WR', 'TE']; const defp: Pos[] = ['DL', 'LB', 'DB'];
  const mr = all.filter((x) => x.p.grade === 12)[0]; give('Mr. Football', mr); give('Offensive Player of the Year', all.find((x) => offp.includes(x.p.pos) && x !== mr)); give('Defensive Player of the Year', all.find((x) => defp.includes(x.p.pos) && x !== mr)); give('Lineman of the Year', all.find((x) => x.p.pos === 'OL')); give('Freshman of the Year', all.find((x) => x.p.grade === 9));
  give('Academic All-State Captain', all.filter((x) => x.p.gpa >= 3.7).sort((a, b) => b.s - a.s)[0], undefined);
  const final = L.games.find((x) => x.round === 'State Championship')!; const champ = winner(final); const run = champ === final.home ? final.away : final.home;
  const allConf: AwardLine[] = []; const slots: Record<Pos, number> = { QB: 1, RB: 2, WR: 3, TE: 1, OL: 5, DL: 4, LB: 3, DB: 4, K: 1 };
  CONFS.forEach((_, c) => { for (const pos of POSITIONS) { const list = all.filter((x) => x.p.pos === pos && L.teams[x.p.tid].conf === c); [0, 1].forEach((team) => list.slice(slots[pos] * team, slots[pos] * (team + 1)).forEach((x) => { const nm = `All-Conference ${team ? '2nd' : '1st'} team`; x.p.awards.push({ year: yr, name: nm }); if (c === t.conf) allConf.push({ name: nm, pid: x.p.id, pname: name(x.p), tid: x.p.tid, pos, note: statLine(x.p.st, pos) }); })); } });
  // college offers
  const offers: Offer[] = rnd(L, (r) => roster(L, L.user).filter((p) => p.grade === 12).map((p) => {
    const v = p.ovr + (p.gN ? (p.gSum / p.gN - 65) * 0.2 : -3) + t.prestige * 0.05 + skill(t, 'aa_college') + p.awards.length * 0.7 + r.norm(0, 2.5); if (p.gpa < 2.2) return null; const lv = v >= 82 ? 0 : v >= 75 ? 1 : v >= 68 ? 2 : v >= 61 ? 3 : v >= 54 ? 4 : -1; if (lv < 0) return null; const level = Object.keys(COLLEGES)[lv];
    return { pid: p.id, name: name(p), pos: p.pos, ovr: p.ovr, college: r.pick(COLLEGES[level]), level, gpa: p.gpa, full: lv <= 2 || (lv === 3 && r.chance(0.4)) };
  }).filter((x): x is Offer => !!x)).sort((a, b) => Object.keys(COLLEGES).indexOf(a.level) - Object.keys(COLLEGES).indexOf(b.level));
  offers.forEach((o) => { if (o.full) L.career.d1++; });
  const goals = L.goals.map((x) => ({ ...x, ...goalStatus(L, x) })); const from = t.prestige; const press = 0.6 + L.sliders.boosters / 125; const notes: string[] = [];
  goals.forEach((x) => { if (x.who === 'Principal' || x.who === 'Athletic director') trust(L, x.done ? 6 : -7); else { boost(L, x.done ? 6 : -7 * press); trust(L, x.done ? 3 : -4 * press); } });
  // promises
  const games = Math.max(1, t.w + t.l); const mostSnaps = Math.max(...roster(L, L.user).map((p) => g(p.st, 'snp')), 1);
  for (const p of roster(L, L.user)) for (const pr of p.promises.filter((x) => x.year === yr)) {
    const kept = pr.kind === 'playing' ? g(p.st, 'snp') >= mostSnaps * 0.35 || !!p.inj : pr.kind === 'position' ? p.pos === pr.pos : p.num === pr.num; if (!kept) { p.morale = clamp(p.morale - 28, 0, 100); p.brokenPromise = true; t.prestige = clamp(t.prestige - 0.8); notes.push(`Broken promise to ${name(p)} (${pr.kind === 'playing' ? 'playing time' : pr.kind === 'position' ? `playing ${pr.pos}` : `wearing #${pr.num}`}).`); }
  }
  // prestige for everyone
  for (const x of L.teams.filter((y) => y.conf >= 0)) {
    const res = resultOf(L, x.tid); const bonus = res === 'State champions' ? 7 : res === 'State runner-up' ? 5 : res === 'Lost Regional Final' ? 3.5 : res === 'Lost District Final' ? 2 : res === 'Lost District Semifinal' ? 1 : 0; x.prestige = clamp(x.prestige + (winPct(x) * 100 - x.prestige) * 0.09 + bonus - (x.prestige > 60 ? 1.5 : 0), 8, 99);
    x.academics = clamp(x.academics + (x.tid === L.user ? (teamGpa(L) - 2.75) * 5 : 0)); x.hist.push({ year: yr, w: x.w, l: x.l, cw: x.cw, cl: x.cl, prestige: Math.round(x.prestige), result: res, confTitle: standings(L, x.conf)[0] === x, state: x.tid === champ, vacated: !!x.banned, coach: x.tid === L.user ? L.coachName : name(x.staff.find((s) => s.role === 'HC') ?? { first: 'Vacant', last: '' }) });
  }
  t.prestige = clamp(t.prestige + Math.min(2, offers.filter((x) => x.full).length * 0.5)); const res = resultOf(L, L.user);
  const xpLines: string[] = []; let xp = 0; const gx = (n: number, s: string) => { if (n > 0) { xp += Math.round(n); xpLines.push(`+${Math.round(n)} ${s}`); } };
  gx(goals.filter((x) => x.done).length * 25, 'goals met'); gx(offers.filter((x) => x.full).length * 15, 'scholarships'); gx({ 'State champions': 250, 'State runner-up': 140, 'Lost Regional Final': 90, 'Lost District Final': 50, 'Lost District Semifinal': 25 }[res] ?? 0, 'playoff run'); gx(teamGpa(L) >= 3 ? 40 : 0, 'team GPA of 3.0 or better'); gx(L.incidents === 0 ? 40 : 0, 'no discipline incidents'); gx(awards.filter((a) => a.tid === L.user).length * 20, 'state awards'); gx(allConf.filter((a) => a.tid === L.user).length * 4, 'all-conference players'); const lvl = programLevel(L); L.xp += xp; if (programLevel(L) > lvl) notes.push(`Program level up! You are now level ${programLevel(L)}.`);
  L.career.seasons++; if (champ === L.user) L.career.titles++;
  addStaffXp(t.staff[0], 40 + goals.filter((x) => x.done).length * 15);
  L.summaries.push({ year: yr, champ, runner: run, score: `${Math.max(final.hs, final.as)}-${Math.min(final.hs, final.as)}`, mrFootball: mr ? name(mr.p) : '', mrTid: mr?.p.tid ?? -1, myRec: record(t), myResult: res, myTid: L.user, awards, offers });
  const fired = L.trust <= 14 || (t.boosters <= 8 && L.trust < 35);
  const jobs = rnd(L, (r) => { const c = r.shuffle(L.teams.filter((x) => x.conf >= 0 && x.tid !== L.user && (fired ? x.prestige < Math.max(42, t.prestige) : x.prestige > t.prestige + 6 && x.prestige < t.prestige + 24 && winPct(x) < 0.62))); return fired ? c.slice(0, 3) : res.startsWith('State') || winPct(t) > 0.7 ? c.slice(0, 2) : []; }).map((x) => x.tid);
  L.wrap = { awards, allConf, offers, goals, prestigeFrom: Math.round(from), prestigeTo: Math.round(t.prestige), xp, xpLines, notes, fired, jobs, retired: [] };
  if (fired && !jobs.length) L.wrap.jobs = rankings(L).slice(-3).filter((x) => x.tid !== L.user).map((x) => x.tid);
  addNews(L, `${tname(L.teams[champ])} are state champions, ${L.summaries[L.summaries.length - 1].score} over ${L.teams[run].town}.`, champ === L.user); if (mr) addNews(L, `${name(mr.p)} of ${L.teams[mr.p.tid].town} is Mr. Football.`, mr.p.tid === L.user); void games;
}
/** Leave for another school. The old program hires a replacement. */
export function takeJob(L: League, tid: number) {
  if (!L.wrap?.jobs.includes(tid)) return; rnd(L, (r) => {
    const old = me(L); const hc = old.staff.find((s) => s.role === 'HC')!; old.staff = old.staff.filter((s) => s !== hc); old.depth = {}; const t = L.teams[tid]; t.staff = t.staff.filter((s) => s.role !== 'HC'); t.staff.unshift(hc); L.user = tid; t.depth = {};
    fillStaff(L, r, old); L.xp = Math.max(0, Math.round(t.prestige * 16 - 500)); const slots = ['HC', 'OC', 'DC', 'ST', ...(programLevel(L) >= 2 ? ['SC'] : []), ...(programLevel(L) >= 3 ? ['AA'] : [])]; t.staff = t.staff.filter((s) => slots.includes(s.role)); L.trust = 62; t.boosters = 58; L.heat = 0; L.strikes = 0; t.cash = Math.max(t.cash, 15000); L.budgetLog = [];
    addNews(L, `${L.coachName} leaves ${old.town} to coach ${tname(t)}.`, true); if (L.wrap) { L.wrap.fired = false; L.wrap.jobs = []; }
  });
}

// ---------- spring ----------
export function startSpring(L: League) {
  if (L.phase !== 'WRAPUP' || L.wrap?.fired) return; expireMsgs(L, 0); rnd(L, (r) => {
    const t = me(L); L.phase = 'SPRING'; L.springWeek = 1; L.plan.focus = [];
    for (const x of L.teams) for (const p of roster(L, x.tid)) p.hist.push({ year: L.year, grade: p.grade, tid: p.tid, pos: p.pos, ovr: p.ovr, st: { ...p.st }, gradeAvg: p.gN ? Math.round(p.gSum / p.gN) : 0 });
    // graduation
    for (const x of L.teams) { const gone = roster(L, x.tid).filter((p) => p.grade >= 12); if (x.tid === L.user) gone.forEach((p) => legend(L, p)); x.roster = x.roster.filter((id) => L.players[id].grade < 12); gone.forEach((p) => delete L.players[p.id]); x.depth = {}; }
    // money
    const inc: [string, number][] = [['District budget', 13000 + +t.size[0] * 3400], ['Booster club', Math.round((t.boosters * (110 + t.prestige)) * (1 + skill(t, 'hc_town') * 0.08) / 100) * 100], ['Staff stipends', -payroll(t)]]; inc.forEach(([text, amt]) => { t.cash += amt; L.budgetLog.unshift({ year: L.year, text, amt }); });
    // staff carousel
    for (const s of t.staff) { if (s.role === 'HC') continue; s.years--; s.age++; }
    const grad = t.staff.find((s) => s.role === 'FA' && s.years <= 0); if (grad) { t.staff = t.staff.filter((s) => s !== grad); addNews(L, `Student GM ${name(grad)} graduates. ${t.town} needs a new one.`, true); }
    const hot = t.staff.filter((s) => s.role !== 'HC' && s.role !== 'FA' && s.lvl >= 3 && s.years > 0).sort((a, b) => b.lvl - a.lvl)[0];
    if (hot && r.chance(0.18 + winPct(t) * 0.4)) { const to = r.pick(L.teams.filter((x) => x.tid !== L.user && x.conf >= 0 && x.prestige > 45)); const raise = Math.round((hot.pay * r.range(0.25, 0.5)) / 100) * 100; pushMsg(L, { from: 'Job market', title: `${tname(to)} want ${name(hot)}`, body: `Your ${hot.role} (level ${hot.lvl}) has an offer from ${tname(to)}.`, kind: 'poach', tid: to.tid, data: { sid: hot.id, raise }, options: [{ id: 'match', label: `Give a $${raise.toLocaleString()} raise`, detail: 'He stays.' }, { id: 'talk', label: 'Sell him on the program', detail: 'Depends on your prestige and job security.' }, { id: 'go', label: 'Let him go', detail: 'You will need a new coach.' }] }); }
    for (const x of L.teams) if (x.tid !== L.user) {
      if (x.conf >= 0 && winPct(x) < 0.25 && r.chance(0.3)) { x.staff = []; fillStaff(L, r, x); x.pers = { aggr: r.next(), recruit: r.next(), develop: r.next(), discipline: r.next() }; addNews(L, `${tname(x)} hire ${name(x.staff[0])} as head coach.`); }
      x.staff.forEach((s) => { addStaffXp(s, 120 + winPct(x) * 160); autoLearn(r, s); if (s.lvl > 9 && r.chance(0.3)) { x.staff = x.staff.filter((y) => y !== s); } }); fillStaff(L, r, x); const k = r.pick(FAC_KEYS); if (r.chance(0.35 + x.prestige / 250) && x.fac[k] < 2 + x.prestige / 12) x.fac[k]++;
    }
    restockMarket(L, r);
    // transfers who want in, and players who want out
    L.portal = []; const rate = L.sliders.transfers / 50; for (let i = 0; i < 6; i++) if (r.chance(0.12 * rate + t.prestige / 260)) { const src = r.pick(L.teams.filter((x) => x.conf >= 0 && x.tid !== L.user)); const c = roster(L, src.tid).filter((p) => p.grade < 12 && p.morale < 74 && p.ovr > 34 && !L.portal.some((y) => y.pid === p.id)); if (c.length) { const p = r.pick(c); L.portal.push({ pid: p.id, why: r.pick(['His family is moving into your district.', 'He wants a better scheme fit.', 'He lost his starting job.', 'He wants to play with his cousin.', 'He is looking for a stronger school.']) }); } }
    for (const p of roster(L, L.user).filter((x) => x.morale < 42).sort((a, b) => a.morale - b.morale).slice(0, 3)) if (r.chance(0.7 * Math.min(1.3, rate))) pushMsg(L, { from: name(p), title: `${p.first} is thinking of leaving`, body: `${name(p)} (${p.pos}, ${p.ovr} OVR) is unhappy${p.brokenPromise ? ' about a broken promise' : ''} and may transfer this summer.`, kind: 'unhappy', pid: p.id, options: [{ id: 'talk', label: 'Have a long talk', detail: 'Your coaching level helps.' }, { id: 'promise', label: 'Promise playing time', detail: 'He stays. You must deliver next season.' }, { id: 'let', label: 'Let him go', detail: 'He leaves this summer.' }] });
    L.ap = weeklyAp(L);
  });
}
function legend(L: League, p: Player) {
  const tot = {}; p.hist.filter((h) => h.tid === L.user).forEach((h) => addStats(tot, h.st)); const score = p.ovr + p.awards.length * 4 + p.hist.length; const o = L.wrap?.offers.find((x) => x.pid === p.id); if (score < 68) return; const yrs = p.hist.filter((h) => h.tid === L.user).map((h) => h.year);
  L.legends.push({ pid: p.id, name: name(p), pos: p.pos, num: p.num, years: yrs.length > 1 ? `${yrs[0]}-${String(yrs[yrs.length - 1]).slice(2)}` : `${yrs[0] ?? L.year}`, ovr: p.ovr, line: statLine(tot, p.pos), college: o ? o.college : '', tid: L.user, score }); L.legends.sort((a, b) => b.score - a.score); L.legends.length = Math.min(L.legends.length, 60);
}
export function springWeek(L: League) {
  if (L.phase !== 'SPRING') return; rnd(L, (r) => recruitWeek(L, r)); L.springWeek++; if (L.springWeek > SPRING_WEEKS) startSummer(L); else L.ap = weeklyAp(L);
}
export function acceptTransfer(L: League, pid: number) {
  const x = L.portal.find((y) => y.pid === pid); const p = L.players[pid]; if (!x || !p) return; L.teams[p.tid].roster = L.teams[p.tid].roster.filter((id) => id !== pid); p.tid = L.user; me(L).roster.push(pid); p.morale = 74; rnd(L, (r) => giveNumber(L, p, r)); L.portal = L.portal.filter((y) => y !== x); addNews(L, `${name(p)} (${p.pos}, ${p.ovr}) transfers in to ${me(L).town}.`, true);
}
export function hire(L: League, id: number): string {
  const s = L.market.find((x) => x.id === id); const t = me(L); if (!s) return ''; if (t.staff.some((x) => x.role === s.role)) return `Release your current ${s.role === 'FA' ? 'Student GM' : s.role} first.`; if (t.cash < s.pay * 0.25) return 'You cannot cover the signing stipend.'; const fee = Math.round(s.pay * 0.25); t.cash -= fee; L.budgetLog.unshift({ year: L.year, text: `Signed ${name(s)}`, amt: -fee }); if (s.role !== 'FA') s.years = 3; t.staff.push(s); L.market = L.market.filter((x) => x !== s); addNews(L, `${t.town} hires ${name(s)} (${s.arch}) as ${s.role === 'FA' ? 'Student GM' : s.role}.`, true); return `${name(s)} joins the staff.`;
}
export function resign(L: League, id: number): string { const s = me(L).staff.find((x) => x.id === id); if (!s || s.role === 'FA') return ''; s.pay = Math.max(s.pay, staffPay(s)); s.years = 3; return `${name(s)} commits to three more years at $${s.pay.toLocaleString()}.`; }
export function release(L: League, id: number) { const t = me(L); const s = t.staff.find((x) => x.id === id); if (!s || s.role === 'HC') return; t.staff = t.staff.filter((x) => x !== s); if (s.years > 0 && s.role !== 'FA') { const f = Math.round(s.pay * 0.3); t.cash -= f; L.budgetLog.unshift({ year: L.year, text: `Released ${name(s)}`, amt: -f }); } }
export function upgrade(L: League, k: (typeof FAC_KEYS)[number], cap: number): string { const t = me(L); const c = facCost(t.fac[k]); if (t.fac[k] >= cap) return 'Your program level caps this facility.'; if (t.cash < c) return 'Not enough money.'; t.cash -= c; t.fac[k]++; L.budgetLog.unshift({ year: L.year, text: `Upgraded ${k} to level ${t.fac[k]}`, amt: -c }); return 'Upgrade complete.'; }
export const EQUIP = [{ n: 'Hand-me-downs', c: 0 }, { n: 'Reconditioned', c: 2500 }, { n: 'New', c: 6500 }, { n: 'Top of the line', c: 12000 }];
export function buyEquip(L: League, lvl: number): string { const t = me(L); const c = EQUIP[lvl].c; if (lvl <= t.equip) return ''; if (t.cash < c) return 'Not enough money.'; t.cash -= c; t.equip = lvl; L.budgetLog.unshift({ year: L.year, text: `${EQUIP[lvl].n} equipment`, amt: -c }); return `${EQUIP[lvl].n} equipment ordered.`; }
export function fundraise(L: League): string { if (L.fundraised) return ''; L.fundraised = true; const t = me(L); const amt = rnd(L, (r) => Math.round((1500 + t.community * 32 + t.boosters * 22 + r.range(-600, 900)) / 100) * 100); t.cash += amt; roster(L, L.user).forEach((p) => (p.fatigue = clamp(p.fatigue + 5, 0, 100))); L.budgetLog.unshift({ year: L.year, text: 'Fundraising drive', amt }); return `The town came through with $${amt.toLocaleString()}.`; }
export function teacherFavor(L: League, p: Player): string { p.elig = true; p.gpa = Math.max(p.gpa, minGpa(L)); L.heat = clamp(L.heat + 20, 0, 100); return `${name(p)} is eligible again. That paper trail could come back.`; }

// ---------- summer ----------
function startSummer(L: League) {
  rnd(L, (r) => {
    L.phase = 'SUMMER'; const t = me(L); const left: string[] = []; const joined: string[] = [];
    for (const m of openMsgs(L)) m.outcome = m.kind === 'poach' ? 'You never answered, so he left.' : 'You never answered.';
    for (const m of L.inbox.filter((x) => x.kind === 'poach' && x.year === L.year && x.outcome === 'You never answered, so he left.')) t.staff = t.staff.filter((s) => s.id !== m.data!.sid);
    for (const s of t.staff.filter((x) => x.role !== 'HC' && x.years <= 0)) { left.push(`Coach ${name(s)} (${s.role})`); } t.staff = t.staff.filter((s) => s.role === 'HC' || s.years > 0);
    // players who leave
    for (const p of roster(L, L.user).filter((x) => x.morale < 36)) if (r.chance(((40 - p.morale) / 40) * (L.sliders.transfers / 50) * 0.8 + (p.morale <= 6 ? 0.6 : 0))) { const to = r.pick(L.teams.filter((x) => x.conf >= 0 && x.tid !== L.user)); left.push(`${name(p)} (${p.pos}, ${p.ovr}) to ${to.town}`); t.roster = t.roster.filter((id) => id !== p.id); p.tid = to.tid; to.roster.push(p.id); p.morale = 65; p.promises = []; giveNumber(L, p, r); }
    // growth
    const gains: { id: number; from: number; to: number }[] = [];
    for (const x of L.teams) for (const p of roster(L, x.tid)) { const from = p.ovr; const last = p.hist[p.hist.length - 1]; let n = yearlyGrowth(L, r, p, x, last ? g(last.st, 'snp') : 0); if (p.sport === 'Track') { p.r.spd = clamp(p.r.spd + 1); p.r.acc = clamp(p.r.acc + 1); n *= 0.92; } if (p.sport === 'Wrestling') { p.r.str = clamp(p.r.str + 2); p.r.tck = clamp(p.r.tck + 1); n *= 0.92; } if (p.sport === 'Basketball') { p.r.agi = clamp(p.r.agi + 1); p.r.hnd = clamp(p.r.hnd + 1); n *= 0.92; } if (p.sport === 'Baseball') { p.r.thp = clamp(p.r.thp + 2); n *= 0.92; } grow(r, p, n, x); p.grade++; p.wt += p.pos === 'OL' || p.pos === 'DL' ? r.int(5, 14) : r.int(2, 8); if (p.grade === 10 && r.chance(0.6)) p.ht++; if (p.inj) { p.inj.weeks -= 26; if (p.inj.weeks <= 0) p.inj = null; else if (p.tid === L.user) left.push(`${name(p)} is still rehabbing (${p.inj.weeks} weeks)`); } p.susp = 0; p.brokenPromise = false; p.fatigue = 0; p.morale = clamp(p.morale + 6, 0, 100); if (x.tid === L.user) gains.push({ id: p.id, from, to: p.ovr }); }
    // enrollment
    signingDay(L, r); const signed: number[] = [];
    for (const pr of L.prospects.filter((x) => x.classYear === L.year + 1)) { const tid = pr.committed!; const x = L.teams[tid]; if (tid === L.user && pr.gpa < 1.6) { left.push(`${name(pr)} did not qualify academically`); continue; } const { home: _h, feeder: _f, stars: _s, scouted: _c, suitors: _u, prefs: _p, committed: _m, legacyTid: _l, used: _d, classYear: _y, ...rest } = pr; const p: Player = { ...rest, tid, grade: 9 }; const spare = x.roster.length >= ROSTER_SIZE + 8 && tid !== L.user; if (spare) continue; L.players[p.id] = p; x.roster.push(p.id); const j = p.promises.find((q) => q.kind === 'jersey'); giveNumber(L, p, r, j?.num); p.morale = 80; if (tid === L.user) { signed.push(p.id); joined.push(name(p)); } }
    let walk = 0; for (const x of L.teams) { for (const pos of POSITIONS) { const have = () => roster(L, x.tid).filter((p) => p.pos === pos).length; while (have() < ROSTER_TARGET[pos] - (pos === 'QB' || pos === 'K' ? 0 : 1)) { addPlayer(L, r, x, pos, r.chance(0.8) ? 9 : 10, -1.5); if (x.tid === L.user) walk++; } } }
    for (const x of L.teams) if (x.tid !== L.user && x.conf >= 0 && r.chance(0.12)) { const best = Object.keys(OFFENSES)[r.int(0, 4)] as keyof typeof OFFENSES; if (best !== x.plan.off) { x.plan.off = best; x.plan.run = clamp(OFFENSES[best].run + r.int(-5, 5)); x.fam[best] = 45; } }
    L.prospects = L.prospects.filter((x) => x.classYear > L.year + 1); L.prospects.forEach((p) => { grow(r, p, r.range(3, 6)); p.grade = 8; }); L.prospects.push(...makeProspects(L, r, L.year + 3, 7));
    for (const x of L.teams) { x.fam = Object.fromEntries(Object.entries(x.fam).map(([k, v]) => [k, k === x.plan.off || k === x.plan.def ? Math.max(40, v - 18) : Math.max(0, v - 25)])); if (x.tid !== L.user) x.banned = false; } t.equip = Math.max(0, t.equip - 1); t.banned = false; L.portal = [];
    L.summer = { signed, gains: gains.sort((a, b) => b.to - b.from - (a.to - a.from)), left, joined, walkons: walk }; void facAvg;
  });
}
export function startNextYear(L: League) { if (L.phase !== 'SUMMER') return; L.year++; rnd(L, (r) => startYear(L, r)); L.summer = null; }

/** One click forward for the big button: picks the sensible next step for the phase. */
export function advance(L: League) {
  switch (L.phase) {
    case 'PRESEASON': return startSeason(L); case 'REGULAR': case 'PLAYOFFS': return finishWeek(L); case 'WRAPUP': return startSpring(L); case 'SPRING': return springWeek(L); case 'SUMMER': return startNextYear(L);
  }
}
export { autoDepth, winner };
