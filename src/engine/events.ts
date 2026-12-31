import { Rng, addNews, canPlay, clamp, me, name, rnd, roster, skill, tname, minGpa, effAt, addStaffXp } from './core';
import { grow, switchPos } from './grow';
import { POSITIONS } from './types';
import type { League, Msg, MsgOption, Player, Pos } from './types';

export const pushMsg = (L: League, m: Omit<Msg, 'id' | 'year' | 'week'>) => { L.inbox.unshift({ id: L.nextId++, year: L.year, week: L.week, ...m }); if (L.inbox.length > 90) L.inbox = L.inbox.filter((x, i) => i < 70 || (x.options && !x.outcome)); };
export const openMsgs = (L: League) => L.inbox.filter((m) => m.options && !m.outcome);
const o = (id: string, label: string, detail: string): MsgOption => ({ id, label, detail });
const mor = (p: Player, n: number) => { p.morale = clamp(p.morale + n, 0, 100); };
const team = (L: League, n: number) => roster(L, L.user).forEach((p) => mor(p, n));
const boost = (L: League, n: number) => { const t = me(L); t.boosters = clamp(t.boosters + (n < 0 ? n * (1 - skill(t, 'hc_town') * 0.15) : n), 0, 100); };
const trust = (L: League, n: number) => { L.trust = clamp(L.trust + n, 0, 100); };

interface Ev { kind: string; w: number; pick: (L: League, r: Rng) => Omit<Msg, 'id' | 'year' | 'week' | 'kind'> | null }
const star = (L: League, r: Rng, f: (p: Player) => boolean = () => true) => { const c = roster(L, L.user).filter((p) => canPlay(p) && f(p)).sort((a, b) => b.ovr - a.ovr).slice(0, 16); return c.length ? r.pick(c) : null; };

const EVENTS: Ev[] = [
  { kind: 'incident', w: 10, pick: (L, r) => {
    const ps = roster(L, L.user).filter(canPlay); const p = r.weighted(ps, (x) => Math.pow(x.risk * (1.4 - x.r.dis / 130), 2)); if (!p) return null; const damp = 1 - (skill(me(L), 'hc_straight') + skill(me(L), 'aa_char')) * 0.12; if (!r.chance(damp)) return null;
    const what = r.pick(['skipped two classes and lied about it', 'got into a shoving match in the cafeteria', 'posted trash talk about the principal', 'was caught at a party Saturday night', 'mouthed off to an assistant in front of the team', 'missed curfew the night before practice']); L.incidents++;
    return { from: 'Assistant principal', title: `${name(p)} is in trouble`, body: `${name(p)} (${p.pos}, ${p.ovr} OVR) ${what}. The team knows. What do you do?`, pid: p.id, options: [o('bench', 'Suspend for a game', 'Discipline improves, and the staff notices.'), o('run', 'Extra running', 'A middle road.'), o('ignore', 'Let it go', 'He plays. Others learn they can get away with it.')] };
  } },
  { kind: 'parent', w: 6, pick: (L, r) => {
    const p = star(L, r, (x) => !x.starter && x.grade >= 11) ?? null; if (!p) return null;
    return { from: `${p.last} family`, title: 'A parent wants a word', body: `${p.first}'s parents are waiting at your truck. They want to know why their ${p.grade === 12 ? 'senior' : 'junior'} is not playing more.`, pid: p.id, options: [o('listen', 'Hear them out', 'Costs you time, calms things down.'), o('honest', 'Tell them the truth', 'He has to earn it. Works better on a hard worker.'), o('promise', 'Promise more snaps', 'They leave happy. You will be held to it.')] };
  } },
  { kind: 'booster', w: 5, pick: (L, r) => {
    const amt = r.pick([2500, 4000, 6000]); const p = star(L, r, (x) => !x.starter); if (!p) return null;
    return { from: 'Booster club president', title: 'A check with a string attached', body: `A local car dealer will write a $${amt.toLocaleString()} check. He also mentions that his nephew, ${name(p)}, ought to be starting.`, pid: p.id, data: { amt }, options: [o('take', 'Take the check and the nephew', 'Money now. The locker room will notice.'), o('polite', 'Take the check, promise nothing', 'Might work. Might insult him.'), o('refuse', 'Turn it down', 'The administration respects it.')] };
  } },
  { kind: 'sport', w: 5, pick: (L, r) => {
    const p = star(L, r, (x) => !!x.sport); if (!p) return null;
    return { from: `${p.sport} coach`, title: `${p.sport} wants ${p.first}, too`, body: `The ${p.sport!.toLowerCase()} coach wants ${name(p)} at early workouts this month. ${p.first} loves both sports.`, pid: p.id, options: [o('share', 'Share him', 'Happier player and better athlete, with tired legs this week.'), o('focus', 'Ask him to focus on football', 'More football growth if he agrees. He may resent it.')] };
  } },
  { kind: 'teacher', w: 6, pick: (L, r) => {
    const c = roster(L, L.user).filter((p) => p.gpa < minGpa(L) + 0.35 && !p.study); if (!c.length) return null; const p = r.pick(c);
    return { from: 'English department', title: `${p.first} is slipping in class`, body: `${name(p)} has a ${p.gpa.toFixed(2)} GPA. The cutoff is ${minGpa(L).toFixed(2)}. His teacher offers after-school help, during practice.`, pid: p.id, options: [o('tutor', 'Send him to tutoring', 'GPA rises now. He practices less this week.'), o('hall', 'Assign study hall for good', 'A slow, steady climb and slower football growth.'), o('fix', 'Ask for a better grade', 'Breaks the rules. Raises compliance heat.')] };
  } },
  { kind: 'playhurt', w: 5, pick: (L, r) => {
    const c = roster(L, L.user).filter((p) => p.inj && p.inj.weeks === 1).sort((a, b) => b.ovr - a.ovr).slice(0, 4); if (!c.length) return null; const p = r.pick(c);
    return { from: 'Athletic trainer', title: `${p.first} says he can go`, body: `${name(p)} is a week away from being cleared (${p.inj!.name.toLowerCase()}), and he is begging to play Friday.`, pid: p.id, options: [o('hold', 'Hold him out', 'He heals fully.'), o('play', 'Let him play', 'He is available, but could make it much worse.')] };
  } },
  { kind: 'media', w: 5, pick: (L, r) => { void r; return { from: 'The Gazette', title: 'Friday-night preview', body: 'The local paper wants a quote about this week\'s game. The whole town will read it.', options: [o('humble', 'Praise the opponent', 'Keeps everyone level.'), o('fire', 'Guarantee a win', 'Players and boosters love it. Losing will hurt.'), o('kids', 'Talk about the kids', 'Good for the school\'s name.')] }; } },
  { kind: 'leader', w: 4, pick: (L, r) => {
    const p = roster(L, L.user).filter((x) => x.captain)[0] ?? star(L, r, (x) => x.r.lea > 60); if (!p) return null;
    return { from: name(p), title: 'A players-only meeting', body: `${name(p)} asks for the locker room to himself for twenty minutes. No coaches.`, pid: p.id, options: [o('yes', 'Give them the room', 'Depends on his leadership.'), o('no', 'Keep the schedule', 'Practice as planned.')] };
  } },
  { kind: 'scoutvisit', w: 4, pick: (L, r) => {
    const p = star(L, r, (x) => x.grade >= 11 && x.ovr >= 60); if (!p) return null;
    return { from: 'College coach', title: `A college coach is here for ${p.first}`, body: `A college assistant drove in to see ${name(p)} practice. He would like to see him in open space.`, pid: p.id, options: [o('show', 'Build practice around him', 'Great for him and the program\'s name. Less team work.'), o('normal', 'Run your practice', 'He sees a well-run program.')] };
  } },
  { kind: 'fundraiser', w: 3, pick: () => ({ from: 'Team parents', title: 'Pancake breakfast', body: 'The team parents want to run a pancake breakfast on Saturday morning. They need the players to serve.', options: [o('do', 'All hands on deck', '+$1,800 and happy boosters. Slightly tired legs.'), o('skip', 'Rest the players', 'Recovery comes first.')] }) },
  { kind: 'prank', w: 3, pick: (L) => ({ from: 'Night custodian', title: 'Somebody painted the field', body: `${tname(L.teams[me(L).rival])} colors, at midfield, in four-foot letters. Your players want payback.`, options: [o('stop', 'Shut it down', 'Discipline first.'), o('wink', '"I did not see anything"', 'Morale jumps. It could blow back.'), o('film', 'Put it on the locker room wall', 'Fuel for later.')] }) },
];

export function weeklyEvents(L: League, r: Rng) {
  if (openMsgs(L).length > 4) return; const n = r.chance(0.35) ? 2 : r.chance(0.8) ? 1 : 0; const seen = new Set(L.inbox.filter((m) => m.year === L.year && L.week - m.week < 3).map((m) => m.kind));
  for (let i = 0; i < n; i++) { const c = EVENTS.filter((e) => !seen.has(e.kind)); if (!c.length) return; const e = r.weighted(c, (x) => x.w); seen.add(e.kind); const m = e.pick(L, r); if (m) pushMsg(L, { ...m, kind: e.kind }); }
}

export function answer(L: League, id: number, opt: string): string {
  const m = L.inbox.find((x) => x.id === id); if (!m || m.outcome || !m.options?.some((x) => x.id === opt)) return '';
  m.outcome = rnd(L, (r) => resolve(L, m, opt, r)); return m.outcome;
}
function resolve(L: League, m: Msg, a: string, r: Rng): string {
  const p = m.pid !== undefined ? L.players[m.pid] : undefined; const t = me(L); if (m.pid !== undefined && (!p || p.tid !== L.user) && m.kind !== 'portalin') return 'He is no longer with the program.';
  switch (m.kind) {
    case 'incident':
      if (a === 'bench') { p!.susp = 1; mor(p!, -8); p!.r.dis = clamp(p!.r.dis + 6); roster(L, L.user).forEach((x) => { x.r.dis = clamp(x.r.dis + (r.chance(0.3) ? 1 : 0)); }); trust(L, 2); return `${p!.first} sits this week. The message lands.`; }
      if (a === 'run') { p!.r.dis = clamp(p!.r.dis + 2); mor(p!, -3); return `${p!.first} runs until the lights go off. Practice is quiet the next day.`; }
      p!.risk = clamp(p!.risk + 8); roster(L, L.user).forEach((x) => { if (r.chance(0.25)) x.r.dis = clamp(x.r.dis - 2, 5); }); trust(L, -4); return `Nothing happens to ${p!.first}, and everyone sees it.`;
    case 'parent':
      if (a === 'listen') { mor(p!, 6); L.ap = Math.max(0, L.ap - 1); return 'Forty minutes later, they shake your hand. You lost an attention point.'; }
      if (a === 'honest') { if (r.chance(p!.we / 100)) { mor(p!, 4); p!.we = clamp(p!.we + 4); return `${p!.first} was listening. He is first in line at the next practice.`; } mor(p!, -10); boost(L, -2); return 'They leave angry and call a friend on the school board.'; }
      p!.promises.push({ kind: 'playing', year: L.year }); mor(p!, 14); return 'They drive off smiling. Now you have to find him snaps (35% of the season).';
    case 'booster':
      if (a === 'take') { t.cash += +m.data!.amt; boost(L, 5); team(L, -3); L.heat = clamp(L.heat + 6, 0, 100); p!.promises.push({ kind: 'playing', year: L.year }); return `The check clears. ${p!.first} expects to play, and his teammates know why.`; }
      if (a === 'polite') { if (r.chance(0.55)) { t.cash += +m.data!.amt; boost(L, 2); return 'He grunts, then signs it anyway.'; } boost(L, -4); return 'He tears the check in half.'; }
      boost(L, -3); trust(L, 4); return 'The principal hears about it and buys you a coffee.';
    case 'sport':
      if (a === 'share') { mor(p!, 8); p!.fatigue = clamp(p!.fatigue + 14, 0, 100); p!.r.sta = clamp(p!.r.sta + 2); p!.r.agi = clamp(p!.r.agi + 1); return `${p!.first} is all smiles, and a little sore.`; }
      if (r.chance(clamp((p!.morale + t.prestige) / 170, 0.1, 0.9))) { p!.sport = undefined; grow(r, p!, 3); return `${p!.first} goes all in on football. +3 growth right away.`; } mor(p!, -12); return `${p!.first} says no, and he is hurt that you asked.`;
    case 'teacher':
      if (a === 'tutor') { p!.gpa = +clamp(p!.gpa + 0.18, 0, 4).toFixed(2); p!.fatigue = Math.max(0, p!.fatigue - 5); return `His GPA climbs to ${p!.gpa.toFixed(2)}.`; }
      if (a === 'hall') { p!.study = true; return `${p!.first} has a seat in study hall until you release him.`; }
      p!.gpa = +clamp(p!.gpa + 0.5, 0, 4).toFixed(2); p!.elig = true; L.heat = clamp(L.heat + 18, 0, 100); return 'A grade changes overnight. The teacher does not look at you in the hallway.';
    case 'playhurt':
      if (a === 'hold') { mor(p!, -3); return 'He pouts, then heals.'; }
      if (r.chance(0.3)) { p!.inj = { name: `Aggravated ${p!.inj!.name.toLowerCase()}`, weeks: r.int(3, 6) }; trust(L, -5); return `He goes down in warmups. Out ${p!.inj.weeks} weeks.`; } p!.inj = null; p!.fatigue = clamp(p!.fatigue + 25, 0, 100); mor(p!, 8); return 'He is taped up and ready. Watch his fatigue.';
    case 'media':
      if (a === 'humble') { team(L, 1); return 'A nice, forgettable story on page three.'; } if (a === 'fire') { team(L, 5); boost(L, 3); m.data = { guarantee: L.week }; return 'It is on the marquee outside the feed store by noon.'; } t.academics = clamp(t.academics + 1); trust(L, 2); return 'The principal frames the clipping.';
    case 'leader':
      if (a === 'no') { mor(p!, -3); return 'He nods and gets back in line.'; } if (r.chance(p!.r.lea / 95)) { team(L, 6); p!.r.lea = clamp(p!.r.lea + 3); return 'Whatever he said, it worked. The energy is different.'; } team(L, -3); return 'It turns into an argument. You hear it through the door.';
    case 'scoutvisit':
      if (a === 'show') { mor(p!, 10); t.prestige = clamp(t.prestige + 0.6); team(L, -1); return `He leaves with a full notebook and ${p!.first}'s phone number.`; } mor(p!, 2); addStaffXp(t.staff[0], 15); return 'He compliments your staff on the way out.';
    case 'fundraiser': if (a === 'do') { t.cash += 1800; boost(L, 4); roster(L, L.user).forEach((x) => { x.fatigue = clamp(x.fatigue + 4, 0, 100); }); return '$1,800 raised, and syrup everywhere.'; } return 'The players sleep in.';
    case 'prank':
      if (a === 'stop') { roster(L, L.user).forEach((x) => { if (r.chance(0.2)) x.r.dis = clamp(x.r.dis + 1); }); return 'You spend Saturday repainting it together.'; } if (a === 'film') { team(L, 3); return 'Nobody says a word walking past it.'; }
      if (r.chance(0.35)) { team(L, 3); trust(L, -7); L.incidents++; return 'Three players are caught with a goat and a can of paint. The principal is not laughing.'; } team(L, 8); return 'Nobody is caught. Nobody will ever forget it.';
    case 'poswitch':
      if (a === 'yes') { const pos = m.data!.pos as Pos; switchPos(p!, pos); p!.fam[pos] = Math.max(p!.fam[pos] ?? 0, 55); return `${p!.first} moves to ${pos}, where he rates ${p!.ovr}.`; } return `${p!.first} stays where he is.`;
    case 'poach': {
      const s = t.staff.find((x) => x.id === m.data!.sid); if (!s) return 'He is already gone.';
      if (a === 'match') { const raise = +m.data!.raise; s.pay += raise; s.years = Math.max(2, s.years); return `${name(s)} stays. His stipend goes up by $${raise.toLocaleString()} a year.`; }
      if (a === 'talk' && r.chance(clamp((me(L).prestige + L.trust) / 190, 0.15, 0.8))) { s.years = Math.max(1, s.years); return `${name(s)} believes in what you are building. He stays.`; }
      t.staff = t.staff.filter((x) => x !== s); addNews(L, `${name(s)} leaves ${t.town} for ${tname(L.teams[m.tid!])}.`, true); return `${name(s)} packs his office. You need a new coach.`;
    }
    case 'unhappy':
      if (a === 'talk') { if (r.chance(0.35 + (t.staff[0]?.lvl ?? 1) * 0.05)) { p!.morale = 62; return `A long talk on the bleachers. ${p!.first} is staying.`; } return `He hears you, but he is still thinking about it.`; }
      if (a === 'promise') { p!.promises.push({ kind: 'playing', year: L.year + 1 }); p!.morale = 66; return `${p!.first} stays, and he expects real playing time next fall.`; } p!.morale = 5; return `You wish ${p!.first} well.`;
    default: return 'Noted.';
  }
}
/** Camp stories: breakouts, busts, new positions and bad luck. */
export function campStories(L: League, r: Rng, emphasis: string): string[] {
  const t = me(L); const ps = roster(L, L.user); const out: string[] = []; const used = new Set<number>(); const take = (f: (p: Player) => boolean) => { const c = ps.filter((p) => !used.has(p.id) && f(p)); if (!c.length) return null; const p = r.pick(c); used.add(p.id); return p; };
  for (let i = 0; i < (emphasis === 'compete' ? 4 : 2); i++) { const p = take((x) => x.pot - x.ovr >= 5 && x.we > 40); if (!p) continue; const b = p.ovr; grow(r, p, r.range(3, 6), t); p.campNote = 'Camp breakout'; out.push(`Breakout: ${name(p)} (${p.pos}) was the best player on the field all week. ${b} to ${p.ovr}.`); }
  const lazy = take((x) => x.we < 38); if (lazy) { grow(r, lazy, -2, t); lazy.fatigue = 25; out.push(`${name(lazy)} (${lazy.pos}) showed up out of shape. He is a step slow.`); }
  const lead = take((x) => x.r.lea > 55 && x.grade >= 11); if (lead) { lead.r.lea = clamp(lead.r.lea + 6); lead.campNote = 'Taking charge'; out.push(`${name(lead)} is running the huddle and staying late with freshmen. Leadership is up to ${lead.r.lea}.`); }
  if (r.chance(emphasis === 'compete' ? 0.75 : 0.45)) { const h = take((x) => canPlay(x)); if (h) { h.inj = { name: r.pick(['Ankle sprain', 'Hamstring strain', 'Broken hand']), weeks: r.int(1, 4) }; out.push(`${name(h)} (${h.pos}) went down in a scrimmage: ${h.inj.name.toLowerCase()}, out ${h.inj.weeks} weeks.`); } }
  const fr = take((x) => x.grade === 9 && x.ovr >= 38); if (fr) { fr.morale = 88; out.push(`Freshman ${name(fr)} (${fr.pos}, ${fr.ovr}) is turning heads against the seniors.`); }
  const sw = ps.filter((p) => !used.has(p.id) && p.pos !== 'QB' && p.pos !== 'K').map((p) => ({ p, b: POSITIONS.filter((x) => x !== p.pos && x !== 'K' && x !== 'QB').map((x) => ({ x, d: effAt({ ...p, fam: { ...p.fam, [x]: 80 } }, x) - effAt(p, p.pos) })).sort((a, b) => b.d - a.d)[0] })).filter((x) => x.b.d > -3 && x.p.ovr >= 36).sort((a, b) => b.b.d - a.b.d)[0];
  if (sw) { pushMsg(L, { from: 'Coaching staff', title: `Move ${sw.p.first} to ${sw.b.x}?`, body: `${name(sw.p)} has been working with the ${sw.b.x} group, and it looks natural. He is a ${sw.p.pos} now (${sw.p.ovr}).`, kind: 'poswitch', pid: sw.p.id, data: { pos: sw.b.x }, options: [o('yes', `Move him to ${sw.b.x}`, 'He keeps most of his feel for the old spot.'), o('no', 'Leave him', 'No change.')] }); out.push(`The staff thinks ${name(sw.p)} could help at ${sw.b.x}. See your inbox.`); }
  return out;
}
export { boost, trust, team as teamMorale };
