import { RECRUIT_ACTIONS, ROSTER_TARGET, SPRING_WEEKS, type RecruitAction } from './data';
import { Rng, addNews, clamp, me, name, programLevel, rnd, skill, tname, winPct } from './core';
import { baseInterest } from './gen';
import type { League, PlayerPromise, Prospect } from './types';

export const absWeek = (L: League) => (L.phase === 'SPRING' ? 100 + L.springWeek : L.week);
/** Which prospects the program can reach at its current level. */
export function inReach(L: League, p: Prospect): boolean {
  const lvl = programLevel(L); const c = me(L).conf;
  if (p.classYear > L.year + 1 && lvl < 4) return false;
  if (p.home === c || p.legacyTid === L.user) return true;
  if (lvl >= 5) return true;
  return lvl >= 3 && Math.floor(p.home / 2) === Math.floor(c / 2);
}
export const interest = (L: League, p: Prospect, tid = L.user) => Math.round(p.suitors[tid] ?? baseInterest(L, p, L.teams[tid]) * 0.3);
/** What scouting has told you: a range that narrows as the prospect is scouted. */
export function scoutRange(L: League, p: Prospect, v: number): [number, number] {
  const err = Math.max(0, Math.round((100 - p.scouted) * 0.13 - me(L).fac.film * 0.3)); const skew = ((p.id * 7919) % 7) - 3;
  return [clamp(v - err + Math.round((skew * err) / 8)), clamp(v + err + Math.round((skew * err) / 8))];
}
export function canRecruit(L: League, p: Prospect, a: RecruitAction): string | null {
  const x = RECRUIT_ACTIONS[a];
  if (p.committed !== null) return 'Already committed';
  if (L.phase === 'WRAPUP' || L.phase === 'SUMMER') return 'Not open right now';
  if (L.ap < x.cost) return 'Not enough attention points';
  if (x.once && p.used[a] !== undefined) return 'Already done';
  if (!x.once && a !== 'scout' && p.used[a] === absWeek(L)) return 'Done this week';
  if (a === 'scout' && p.scouted >= 100) return 'Fully scouted';
  if (a === 'gameday' && L.phase !== 'REGULAR' && L.phase !== 'PLAYOFFS') return 'Only during the season';
  return null;
}
export function recruit(L: League, p: Prospect, a: RecruitAction): string {
  const no = canRecruit(L, p, a); if (no) return no;
  const x = RECRUIT_ACTIONS[a]; const t = me(L); L.ap -= x.cost; p.used[a] = absWeek(L); const times = (p.used[`${a}#`] ?? 0) + 1; p.used[`${a}#`] = times;
  return rnd(L, (r) => {
    if (a === 'scout') { p.scouted = Math.min(100, p.scouted + 25 + t.fac.film * 2); return `Scouted ${name(p)}.`; }
    let gain = x.gain * (0.75 + baseInterest(L, p, t) / 180 + r.range(-0.15, 0.2)) * (x.once ? 1 : Math.pow(0.8, times - 1)); // the fifth call home is not news
    if (a === 'camp') p.scouted = Math.min(100, p.scouted + 35);
    if (a === 'visit') p.scouted = Math.min(100, p.scouted + 20);
    if (a === 'gameday') gain *= 0.7 + winPct(t) * 0.5 + t.fac.stadium * 0.05;
    p.suitors[L.user] = clamp(interest(L, p) + gain, 0, 130);
    const said = maybeCommit(L, p, r); return said ?? `${name(p)}: +${Math.round(gain)} interest.`;
  });
}
export function promise(L: League, p: Prospect, pr: Omit<PlayerPromise, 'year'>): string {
  if (p.committed !== null || p.promises.some((x) => x.kind === pr.kind)) return 'Already promised';
  p.promises.push({ ...pr, year: L.year + 1 });
  const gain = pr.kind === 'playing' ? 9 + p.prefs.playing * 9 : pr.kind === 'position' ? 8 : 5;
  p.suitors[L.user] = clamp(interest(L, p) + gain, 0, 130);
  return rnd(L, (r) => maybeCommit(L, p, r)) ?? `${name(p)} liked hearing that. +${Math.round(gain)} interest.`;
}
/** Rule-breaking. It works, and it builds the case against you. */
export function bend(L: League, p: Prospect, kind: 'favor' | 'transcript'): string {
  if (p.used[kind] !== undefined || p.committed !== null) return 'Already done';
  p.used[kind] = absWeek(L); L.heat = clamp(L.heat + (kind === 'favor' ? 20 : 16), 0, 100);
  if (kind === 'transcript') { p.gpa = Math.max(p.gpa, 2.4); return `${name(p)}'s transcript now clears admissions. Somebody could notice.`; }
  p.suitors[L.user] = clamp(interest(L, p) + 26, 0, 130); return rnd(L, (r) => maybeCommit(L, p, r)) ?? `A booster found ${p.first}'s family a rental near school. +26 interest, and a paper trail.`;
}
function commit(L: League, p: Prospect, tid: number) {
  p.committed = tid;
  if (tid === L.user) addNews(L, `${name(p)}, a ${p.stars}-star ${p.pos} from ${p.feeder}, commits to ${tname(me(L))}.`, true);
  else if (p.stars >= 5 || (p.suitors[L.user] ?? 0) > 45) addNews(L, `${p.stars}-star ${p.pos} ${name(p)} picks ${tname(L.teams[tid])}.`);
}
function maybeCommit(L: League, p: Prospect, r: Rng): string | null {
  if (p.classYear > L.year + 1) return null;
  const s = Object.entries(p.suitors).map(([k, v]) => [+k, v] as const).sort((a, b) => b[1] - a[1]); if (!s.length) return null;
  const lead = s[0][1] - (s[1]?.[1] ?? 0); if (s[0][1] < 78 || lead < 6) return null;
  if (!r.chance(clamp(0.1 + lead * 0.012 + (s[0][1] - 78) * 0.012, 0, 0.8))) return null;
  commit(L, p, s[0][0]); return s[0][0] === L.user ? `${name(p)} COMMITS to you!` : `${name(p)} just committed to ${tname(L.teams[s[0][0]])}.`;
}
/** Rival schools work the phones every week. */
export function recruitWeek(L: League, r: Rng) {
  for (const p of L.prospects) {
    if (p.committed !== null) continue; const mine = p.suitors[L.user] ?? 0; const chased = mine > 30 && Math.max(...Object.values(p.suitors)) === mine;
    const mult = (p.classYear > L.year + 1 ? 0.3 : 1) * (chased ? 1.25 + me(L).prestige / 160 : 1); // rivals gang up on whoever leads, most of all on a powerhouse
    for (const k of Object.keys(p.suitors)) {
      const tid = +k; const t = L.teams[tid]; if (tid === L.user) { p.suitors[tid] = Math.max(0, p.suitors[tid] - 0.6); continue; }
      const push = (1.1 + t.pers.recruit * 2.2) * (0.6 + baseInterest(L, p, t) / 100) * (0.55 + p.stars * 0.13) + (t.w + t.l > 0 ? (winPct(t) - 0.5) * 1.4 : 0);
      p.suitors[tid] = clamp(p.suitors[tid] + push * r.range(0.4, 1.5) * mult, 0, 120);
    }
    if (L.phase === 'SPRING' || L.week >= 4) maybeCommit(L, p, r);
  }
}
/** Enrollment day: everyone still undecided picks a school. */
export function signingDay(L: League, r: Rng) {
  const load = new Map<number, number>();
  for (const p of L.prospects) if (p.committed !== null) load.set(p.committed, (load.get(p.committed) ?? 0) + 1);
  for (const p of L.prospects.filter((x) => x.classYear === L.year + 1).sort((a, b) => b.stars - a.stars)) {
    if (p.committed !== null) continue;
    const s = Object.entries(p.suitors).map(([k, v]) => ({ tid: +k, v })).filter((x) => (load.get(x.tid) ?? 0) < (x.tid === L.user ? 14 : 8));
    const min = Math.max(...s.map((x) => x.v), 0) - 14;
    const tid = s.length ? r.weighted(s, (x) => (x.v < min ? 0 : Math.pow(x.v + 1, 3))).tid : r.pick(L.teams.filter((t) => t.conf === p.home)).tid;
    commit(L, p, tid); load.set(tid, (load.get(tid) ?? 0) + 1);
  }
}
export const signees = (L: League) => L.prospects.filter((p) => p.committed === L.user && p.classYear === L.year + 1);
export const needs = (L: League) => Object.fromEntries(Object.entries(ROSTER_TARGET).map(([pos, n]) => [pos, n - me(L).roster.filter((id) => { const p = L.players[id]; return p.pos === pos && (p.grade < 12 || L.phase === 'SPRING'); }).length - signees(L).filter((p) => p.pos === pos).length]));
export { SPRING_WEEKS, skill };
