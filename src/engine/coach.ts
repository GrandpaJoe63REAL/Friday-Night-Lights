import { clamp, me, roster } from './core';
import { LAST } from './data';
import type { Background, CoachLook, League } from './types';

/** Who the coach was before this job. Each one is worth a small edge on day one. */
export const BACKGROUNDS: { id: Background; name: string; desc: string; perk: string }[] = [
  { id: 'local', name: 'Hometown kid', desc: 'You grew up under these lights.', perk: 'Boosters start 6 points happier.' },
  { id: 'player', name: 'Former player', desc: 'You wore the pads, and the team knows it.', perk: 'Players start with 5 more morale.' },
  { id: 'teacher', name: 'Classroom teacher', desc: 'You have taught at schools like this for years.', perk: 'Every player starts with a slightly better GPA.' },
  { id: 'assistant', name: 'Longtime assistant', desc: 'Ten years of carrying someone else\'s clipboard.', perk: 'Your team starts out knowing both schemes better.' },
];
export const LOOKS = {
  skin: ['#f6d3b8', '#e8b48c', '#cf9468', '#a86f45', '#7d4e2f', '#553322'],
  hair: ['short', 'buzz', 'curly', 'afro', 'long', 'bun', 'locs', 'bald'],
  hairC: ['#201a18', '#4a2f20', '#8a5a33', '#c99a4b', '#a8442a', '#a9adb0', '#eceae4'],
  beard: ['none', 'stubble', 'mustache', 'goatee', 'full'],
  eyes: ['none', 'glasses', 'shades'],
  hat: ['none', 'cap', 'visor', 'beanie'],
  top: ['polo', 'hoodie', 'jacket', 'suit'],
} as const;
export const PRESETS: CoachLook[] = [
  { skin: 1, hair: 'short', hairC: 1, beard: 'stubble', eyes: 'none', hat: 'cap', top: 'polo' },
  { skin: 4, hair: 'locs', hairC: 0, beard: 'none', eyes: 'none', hat: 'none', top: 'jacket' },
  { skin: 0, hair: 'long', hairC: 4, beard: 'none', eyes: 'glasses', hat: 'none', top: 'polo' },
  { skin: 3, hair: 'buzz', hairC: 0, beard: 'goatee', eyes: 'none', hat: 'none', top: 'hoodie' },
  { skin: 2, hair: 'bun', hairC: 0, beard: 'none', eyes: 'none', hat: 'visor', top: 'jacket' },
  { skin: 0, hair: 'bald', hairC: 5, beard: 'mustache', eyes: 'shades', hat: 'none', top: 'suit' },
];
const pick = <T,>(a: readonly T[], x: number) => a[Math.floor(x * a.length) % a.length];
export const randomLook = (r: () => number): CoachLook => ({ skin: Math.floor(r() * 6), hair: pick(LOOKS.hair, r()), hairC: Math.floor(r() * 7), beard: r() < 0.5 ? 'none' : pick(LOOKS.beard, r()), eyes: pick(['none', 'none', 'glasses', 'shades'] as const, r()), hat: pick(LOOKS.hat, r()), top: pick(LOOKS.top, r()) });

/** The athletic director at the coach's school. Worked out from the seed, so it never needs saving. */
export function director(L: League): { name: string; last: string; look: CoachLook } {
  let s = (L.seed ^ Math.imul(L.user + 7, 2654435761)) >>> 0; const r = () => { s = (Math.imul(s ^ (s >>> 15), 1597334677) + 12345) >>> 0; return s / 2 ** 32; }; r();
  const last = pick(LAST, r()); const look = randomLook(r);
  const first = pick(['Dana', 'Ruth', 'Walter', 'Gloria', 'Pat', 'Helen', 'Ray', 'Denise', 'Frank', 'Yolanda', 'Lee', 'Carmen'], r());
  return { name: `${first} ${last}`, last, look: { ...look, beard: ['Walter', 'Ray', 'Frank'].includes(first) ? look.beard : 'none', top: 'suit', hat: 'none', eyes: look.eyes === 'shades' ? 'glasses' : look.eyes, hairC: 5 + (look.hairC % 2) } };
}
export function startCoach(L: League, look: CoachLook, bg: Background) {
  L.coach = { look, bg }; const t = me(L); const ps = roster(L, L.user);
  if (bg === 'local') t.boosters = clamp(t.boosters + 6, 0, 100);
  if (bg === 'player') ps.forEach((p) => (p.morale = clamp(p.morale + 5, 0, 100)));
  if (bg === 'teacher') ps.forEach((p) => { p.gpa = +clamp(p.gpa + 0.12, 0, 4).toFixed(2); if (p.gpa >= 1.7 + L.sliders.academics * 0.006) p.elig = true; });
  if (bg === 'assistant') for (const k of [t.plan.off, t.plan.def]) t.fam[k] = clamp((t.fam[k] ?? 25) + 10, 0, 100);
}
export type Vow = 'win' | 'kids' | 'time';
/** What the coach tells the athletic director at the interview. */
export const VOWS: { id: Vow; label: string; detail: string; reply: string }[] = [
  { id: 'win', label: 'We are going to win.', detail: 'Boosters cheer up. Your job security dips a little.', reply: 'I like the fire. So will the boosters. Just know that they will remember you said it.' },
  { id: 'kids', label: 'I will look after these players.', detail: 'Your job security goes up a little.', reply: 'That is what I hoped to hear. Grades first, then football. We will get along fine.' },
  { id: 'time', label: 'Give me time, and I will build something.', detail: 'A little of both.', reply: 'Good things take time. I will keep the phone calls off your desk while you work.' },
];
export function makeVow(L: League, v: Vow) { const t = me(L); const [b, j] = { win: [5, -2], kids: [0, 4], time: [2, 2] }[v]; t.boosters = clamp(t.boosters + b, 0, 100); L.trust = clamp(L.trust + j, 0, 100); if (L.coach) L.coach.vow = v; }
