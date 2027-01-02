import { me, minGpa, roster } from './engine/core';
import { openMsgs } from './engine/events';
import { needsPlan, planLeft } from './engine/season';
import type { GameSim } from './engine/sim';
import type { League, Phase } from './engine/types';
import type { Route } from './store';

export interface Tip {
  id: string; title: string; text: (L: League) => string; route: Route;
  /** CSS selector of the thing to outline while the tip is showing. */
  at?: string; phase: Phase[];
  /** Tips without `done` wait for "Got it". The others finish when the coach does the thing. */
  done?: (L: League) => boolean; when?: (L: League) => boolean;
}
const PLAY = '.top .btn.go'; const WEEK: Phase[] = ['REGULAR'];
const played = (L: League) => L.career.w + L.career.l > 0 || L.week > 1;
const captains = (L: League) => roster(L, L.user).filter((p) => p.captain).length;

/** The guided first season, in order. */
export const BASICS: Tip[] = [
  { id: 'camp', phase: ['PRESEASON'], route: 'home', at: '[data-tip=camp]', title: 'Run fall camp', text: () => 'Camp is where we get ready. Pick one theme. I like installing the playbook, because players do better in plays they know. There is no wrong answer here.', done: (L) => L.campDone },
  { id: 'captains', phase: ['PRESEASON'], route: 'home', at: '[data-tip=captains]', title: 'Name three captains', text: (L) => `Who do the others listen to? Look for high Leadership, not just talent. You have picked ${captains(L)} of 3.`, done: (L) => captains(L) >= 3 },
  { id: 'depth', phase: ['PRESEASON'], route: 'depth', title: 'See who starts', text: () => 'This is your lineup, standing where they line up on the field. We already set a good one, so you can leave it alone. If you ever disagree with us, pick a card and choose who should play there.' },
  { id: 'schemes', phase: ['PRESEASON'], route: 'gameplan', at: '[data-tip=offense]', title: 'Check your schemes', text: () => 'A scheme is our style of play. Fit shows how well it suits our players, and Learned shows how well they know it. The ones we run now are fine to start with.' },
  { id: 'skills', phase: ['PRESEASON'], route: 'staff', at: '[data-tip=skills]', title: 'Spend your skill points', text: () => 'Coaches earn points as they level up. Skills you can buy have an orange border. Click a coach with an orange badge to switch to them.', done: (L) => me(L).staff.every((s) => !s.pts) },
  { id: 'start', phase: ['PRESEASON'], route: 'home', at: PLAY, title: 'Start the season', text: () => 'Nice work, Coach. That is everything we need. The orange button always moves time forward, so press it when you are ready for week 1.', done: () => false },
  { id: 'inbox', phase: WEEK, route: 'inbox', title: 'Answer your messages', text: () => 'People around town want a word. Each answer helps one thing and costs another, so go with your gut. Try to reply within two weeks.', when: (L) => openMsgs(L).length > 0, done: (L) => L.inbox.some((m) => m.options && m.outcome) },
  { id: 'scout', phase: WEEK, route: 'gameplan', at: '[data-tip=scouting]', title: 'Scout this week\'s opponent', text: () => 'See if they like to run or pass. Then find "Take away the" under Defense and choose the same thing. If they are balanced, leave it on Nothing special.' },
  { id: 'plan', phase: WEEK, route: 'gameplan', at: '[data-tip=plan]', title: 'Set this week\'s plan', text: (L) => `Every opponent is different, so we make a new plan each week. Tap each part to jump to it. Our picks are marked if you want a hand. ${planLeft(L).length ? `${planLeft(L).length} left before you can play.` : ''}`, done: (L) => played(L) || !needsPlan(L) },
  { id: 'focus', phase: WEEK, route: 'gameplan', at: '[data-tip=focus]', title: 'Pick focus players', text: (L) => `Three players get extra coaching every week. Choose hard workers whose potential is well above their rating. You have ${L.plan.focus.length} of 3.`, done: (L) => L.plan.focus.length >= 3 },
  { id: 'recruit', phase: WEEK, route: 'recruiting', at: '[data-tip=board]', title: 'Recruit next year\'s freshmen', text: (L) => `You have ${L.ap} attention points, and they refill each week. Click a name, then try a camp invite or home visit. A few serious targets beat a long list.`, done: (L) => L.prospects.some((p) => Object.keys(p.used).length > 0) },
  { id: 'kickoff', phase: WEEK, route: 'home', at: PLAY, title: 'It is Friday night', text: () => 'This is the fun part. Press the orange Play button to coach the game yourself. Win or lose, we learn something tonight.', done: played },
  { id: 'grades', phase: WEEK, route: 'roster', title: 'Watch grades and tired legs', text: (L) => `Any GPA below ${minGpa(L).toFixed(2)} in weeks 3, 6 and 9 means a player sits out. Click a player in trouble and turn on Study hall. High fatigue leads to injuries, so use a Light workload when legs are heavy.`, when: played },
  { id: 'money', phase: WEEK, route: 'program', at: '[data-tip=facilities]', title: 'Build the program', text: () => 'Save up for facilities. The weight room helps every player grow, so it is a good first goal. Run the fundraising drive once a year for extra money.', when: played },
  { id: 'basics', phase: WEEK, route: 'home', title: 'You know the basics', text: () => 'Each week: answer messages, scout, set a new game plan, recruit, then play. The red box in the menu lists what is left. I will be back when the playoffs, spring and summer arrive.', when: played },
];
/** One tip the first time each later phase comes around. */
export const LATER: Tip[] = [
  { id: 'playoffs', phase: ['PLAYOFFS'], route: 'schedule', title: 'The playoffs', text: () => 'The top four teams in each conference get in, and one loss ends the season. If you missed it, keep recruiting while the bracket plays out.' },
  { id: 'wrap', phase: ['WRAPUP'], route: 'home', title: 'The season is over', text: () => 'See your awards, your seniors\' college offers and which goals you met. Goals decide how much the principal and boosters trust you. Lose too much trust and you lose the job.' },
  { id: 'spring', phase: ['SPRING'], route: 'recruiting', title: 'Spring is for rebuilding', text: () => 'Seniors have graduated. You get three weeks with extra attention points, so finish your recruiting class. Then visit Staff and re-sign any coach whose commitment is ending.' },
  { id: 'summer', phase: ['SUMMER'], route: 'home', title: 'Summer growth', text: () => 'See who improved, who left and which freshmen arrived. Open camp when you are ready to do it all again.' },
];
/** Tips for the live game. */
export const GAME: Record<'play' | 'call' | 'final', { title: string; text: string; at: string }> = {
  play: { title: 'Coaching a live game', text: 'Press Play to watch, or To my next call to jump to the next big decision. Open Adjustments to change your plan between plays.', at: '.ctl' },
  call: { title: 'Your call', text: 'The game stops when it needs a head coach. Each option shows its risk and your Student GM\'s odds, which get closer to the truth as they improve. Tap one or press its number. Use "Ask me about" to get more or fewer calls, and see how they worked out under Your calls.', at: '.decide' },
  final: { title: 'That is the ball game', text: 'The box score shows how everyone graded. Press Finish the week to go back to your office.', at: '.page .btn.go' },
};

const seen = (L: League, id: string) => !!L.tips?.done.includes(id);
export type Current = { id: string; title: string; text: string; at?: string; route: Route; action: boolean; n?: number };
/** The one tip to show right now, or null. */
export function currentTip(L: League, route: Route, live: GameSim | null): Current | null {
  if (L.tips?.off || route === 'tips' || route === 'options') return null;
  if (route === 'game' && live) {
    const id = live.done ? 'final' : live.decision ? 'call' : 'play'; if (seen(L, id)) return null;
    const lost = live.done && live.s[live.userSide].box.pts < live.s[1 - live.userSide].box.pts;
    return { id, ...GAME[id], ...(id === 'final' && { title: lost ? 'Shake it off, Coach' : 'We won, Coach!', text: `${lost ? 'Every coach loses some. One game does not make a season, and the team gets better every week.' : 'Enjoy this one. The whole town will be talking about it.'} ${GAME.final.text}` }), route, action: false };
  }
  const first = L.career.seasons === 0 || !!L.tips?.again;
  const t = [...(first ? BASICS : []), ...LATER].find((x) => x.phase.includes(L.phase) && !seen(L, x.id) && (x.when?.(L) ?? true) && !x.done?.(L));
  if (!t) return null; const n = BASICS.indexOf(t);
  return { id: t.id, title: t.title, text: t.text(L), at: t.at, route: t.route, action: !!t.done, n: n >= 0 ? n + 1 : undefined };
}
export function markTip(L: League, id: string) { L.tips ??= { done: [] }; if (!L.tips.done.includes(id)) L.tips.done.push(id); }

/** The Tips page: what matters on each screen, to look up any time. */
export const GUIDE: { route: Route; name: string; tips: string[] }[] = [
  { route: 'inbox', name: 'Inbox', tips: ['When a message is about a player, you see where they line up and who steps in if they sit out.', 'Pick the depth chart button on a message to change that spot.'] },
  { route: 'roster', name: 'Roster', tips: ['Click any player to see ratings, put them in study hall or change their position.', 'A new position takes weeks to learn, so switch players in camp or spring.', 'Low morale can make a player transfer. Playing time and winning help.'] },
  { route: 'depth', name: 'Depth chart', tips: ['Pick a card, then pick who should play there. Full list shows every backup in order.', 'The letter under a card compares that starter with everyone in the state who starts at the position.', 'The number on a card is how well that player does at that spot, not their overall rating.', 'Leave it to your staff and the lineup updates itself when someone is hurt.'] },
  { route: 'gameplan', name: 'Game plan', tips: ['Your plan resets every week. Schemes, the depth chart and focus players carry over.', 'Pick schemes that fit your players. A good fit is worth more than a favorite style.', 'Practice the part of your game that this week\'s matchup needs most.', 'Hard conditioning adds growth, but also fatigue and injuries.'] },
  { route: 'recruiting', name: 'Recruiting', tips: ['Texts and calls count for less each time you repeat them. Visits and camp invites matter most.', 'Promises are free but must be kept. Playing time means about a third of the season\'s snaps.', 'Bending the rules works until investigators come. Heat over 12 is when they start looking.'] },
  { route: 'staff', name: 'Staff', tips: ['Good assistants get offers from other schools. A raise keeps them.', 'Re-sign coaches in spring, before their commitment runs out.', 'Your Student GM crunches film for your odds in games. Film IQ, skills and a better film room make those numbers more accurate. They leave at graduation, so keep an eye out for the next one.'] },
  { route: 'school', name: 'Your school', tips: ['Change the name, colors, logo, uniforms and field here, any time you like.', 'A new look never changes your players, record or money.'] },
  { route: 'program', name: 'Program', tips: ['Program XP raises your level, which opens wider recruiting and better facilities.', 'Boosters want wins. The principal wants grades and good behavior. You need both.'] },
];
export const WORDS: [string, string][] = [
  ['OVR', 'Overall rating at the player\'s position, from 1 to 99.'], ['POT', 'Potential. About how good the player could become.'], ['Work', 'Work ethic. Hard workers grow faster.'], ['Fit', 'How well your players suit a scheme.'],
  ['Learned', 'How well the team knows a scheme. It grows each week you use it.'], ['Attention points', 'Your recruiting time for the week.'], ['Prestige', 'Your school\'s football name. Recruits and other schools notice it.'], ['Heat', 'How close you are to an investigation.'], ['Snaps', 'Plays a player was on the field for.'],
];
