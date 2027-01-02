import { ROLE_NAME } from './data';
import { me, roster, staffSlots } from './core';
import { openMsgs } from './events';
import { planLeft, userGame } from './season';
import type { League } from './types';
import type { Route } from '../store';

/** One line on a to-do list. `extra` marks a good idea that never has to be done. */
export interface Task { done: boolean; text: string; route: Route; extra?: boolean }
const s = (n: number) => (n === 1 ? '' : 's');

/** Everything on the coach's desk right now. The office lists and the red box in the menu both read this. */
export function tasks(L: League): Task[] {
  const t = me(L); const open = openMsgs(L).length; const missing = staffSlots(L).filter((r) => !t.staff.some((x) => x.role === r)); const pts = t.staff.some((x) => x.pts > 0); const exp = t.staff.filter((x) => x.role !== 'HC' && x.years <= 0).length;
  const mail: Task = { done: !open, text: open ? `Answer ${open} message${s(open)}` : 'Inbox is clear', route: 'inbox' };
  const jobs: Task = { done: !missing.length, text: missing.length ? `Hire: ${missing.map((r) => ROLE_NAME[r]).join(', ')}` : 'Every staff job is filled', route: 'staff' };
  const skills: Task = { done: !pts, text: pts ? 'Spend coaching skill points' : 'Coaching skills are up to date', route: 'staff' };
  const ap: Task = { done: L.ap < 2, text: L.ap >= 2 ? `Spend ${L.ap} attention points on recruits` : 'Recruiting is done for the week', route: 'recruiting' };
  switch (L.phase) {
    case 'PRESEASON': { const c = roster(L, L.user).filter((p) => p.captain).length; return [{ done: L.campDone, text: 'Run camp', route: 'home' }, { done: c >= 3, text: c >= 3 ? 'Captains are named' : `Name ${3 - c} captain${s(3 - c)}`, route: 'home' }, mail, skills, jobs, { done: Object.keys(t.depth).length > 0, text: 'Look over the depth chart', route: 'depth', extra: true }, { done: (t.fam[t.plan.off] ?? 0) > 60, text: 'Check your schemes', route: 'gameplan', extra: true }]; }
    case 'REGULAR': case 'PLAYOFFS': { const plan = planLeft(L).length; const f = 3 - L.plan.focus.length; return [mail, ...(userGame(L) ? [{ done: !plan, text: plan ? `Set this week's game plan (${plan} left)` : 'Game plan is set', route: 'gameplan' as Route }] : []), { done: f <= 0, text: f > 0 ? `Pick ${f} practice focus player${s(f)}` : 'Practice focus is set', route: 'gameplan' }, ap, skills, jobs]; }
    case 'WRAPUP': return [...(L.wrap?.fired ? [{ done: false, text: 'Pick a new job', route: 'home' as Route }] : []), mail];
    case 'SPRING': return [mail, { done: !exp, text: exp ? `Re-sign ${exp} assistant${s(exp)} or lose them` : 'Staff commitments are settled', route: 'staff' }, jobs, ap, { done: L.fundraised, text: 'Run the fundraising drive', route: 'program' }, { done: t.cash < 9000, text: 'Invest in facilities and equipment', route: 'program', extra: true }];
    case 'SUMMER': return [mail, jobs];
  }
}
/** Only what still has to be done. */
export const unfinished = (L: League) => tasks(L).filter((x) => !x.done && !x.extra);
