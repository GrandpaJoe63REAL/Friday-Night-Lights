import { clamp, me, tname } from './core';
import type { FacilityKey, League, SchoolLook, Team } from './types';

export const SHAPES = ['shield', 'circle', 'hexagon', 'diamond', 'square', 'pennant'] as const;
export const EMBLEMS = ['letters', 'star', 'bolt', 'flame', 'crown', 'paw', 'bird', 'cat', 'fish', 'rabbit', 'turtle', 'swords', 'axe', 'anchor', 'mountain', 'tree', 'storm', 'sun', 'snow', 'rocket', 'skull', 'ghost'] as const;
export const WEAR = ['main', 'second', 'white', 'black'] as const;
export const TURFS = ['green', 'blue', 'red', 'gray', 'school'] as const;
/** The parts of a team you can change, in one flat piece. */
export type School = Pick<Team, 'town' | 'mascot' | 'abbr' | 'c1' | 'c2'> & SchoolLook;
const PLAIN: SchoolLook = { shape: 'shield', emblem: 'letters', lid: 'main', pants: 'second', turf: 'green', stadium: '', motto: '' };
export const lookOf = (t: { look?: SchoolLook }): SchoolLook => ({ ...PLAIN, ...t.look });
export const schoolOf = (t: Team): School => ({ town: t.town, mascot: t.mascot, abbr: t.abbr, c1: t.c1, c2: t.c2, ...lookOf(t) });
/** Where home games are played. */
export const venue = (t: Team) => lookOf(t).stadium || t.town;

const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
export const mix = (a: string, b: string, k: number) => { const y = rgb(b); return `#${rgb(a).map((v, i) => Math.round(v * (1 - k) + y[i] * k).toString(16).padStart(2, '0')).join('')}`; };
const light = (h: string) => { const c = rgb(h).map((n) => { const v = n / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
/** White words sit on the main color all over the game, so a very pale one is darkened until they can be read. */
export function readable(hex: string): string { let h = hex; for (let i = 0; i < 20 && light(h) > 0.45; i++) h = mix(h, '#000000', 0.06); return h; }
export const wearColor = (s: { c1: string; c2: string }, w: SchoolLook['lid']) => ({ main: s.c1, second: s.c2, white: '#f1f3ee', black: '#171a1d' })[w];
/** Two stripes of grass and the ground around them. */
export const turfColors = (s: { c1: string; look?: SchoolLook }): [string, string, string] => ({ green: ['#2b8050', '#24724a', '#17472e'], blue: ['#2a62ad', '#25579c', '#173a6b'], red: ['#9a3641', '#8b303a', '#5a1d24'], gray: ['#6c757b', '#61696f', '#3f464a'], school: [mix(s.c1, '#0b1510', 0.28), mix(s.c1, '#0b1510', 0.38), mix(s.c1, '#0b1510', 0.6)] } as Record<string, [string, string, string]>)[lookOf(s).turf];

const tidy = (s: string, n: number) => s.replace(/\s+/g, ' ').trim().slice(0, n).trim();
/** "Lincoln High School" becomes "Lincoln", because the game adds "High School" itself. */
export const cleanTown = (s: string) => tidy(s, 40).replace(/\s+(high school|high|h\.?s\.?)$/i, '').slice(0, 20).trim();
export function abbrOf(town: string): string { const w = cleanTown(town).toUpperCase().replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean); return w.length >= 3 ? w.slice(0, 3).map((x) => x[0]).join('') : w.length === 2 ? w[0].slice(0, 2) + w[1][0] : (w[0] ?? '').slice(0, 3); }
/** What is wrong with a school's details, in words for the coach. Null when all is well. */
export function schoolProblem(L: League, s: School): string | null {
  if (!cleanTown(s.town)) return 'Your school needs a name.'; if (!tidy(s.mascot, 16)) return 'Your team needs a name.';
  if (L.teams.some((t) => t.tid !== L.user && t.town.toLowerCase() === cleanTown(s.town).toLowerCase())) return `There is already a ${cleanTown(s.town)} in this state. Try another name.`; return null;
}
/** Saves the school's new identity. News and messages that used the old name are updated too. */
export function setSchool(L: League, s: School): string {
  const bad = schoolProblem(L, s); if (bad) return bad;
  const t = me(L); const [town, full] = [t.town, tname(t)]; const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  t.town = cleanTown(s.town); t.mascot = tidy(s.mascot, 16); t.abbr = (s.abbr.toUpperCase().replace(/[^\p{L}\p{N}]/gu, '') || abbrOf(t.town)).slice(0, 4); t.c1 = readable(s.c1); t.c2 = s.c2;
  t.look = { shape: s.shape, emblem: s.emblem, lid: s.lid, pants: s.pants, turf: s.turf, stadium: tidy(s.stadium, 28), motto: tidy(s.motto, 44) };
  if (full !== tname(t)) { const re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${esc(full)}|${esc(town)})(?![\\p{L}\\p{N}])`, 'gu'); const fix = (x: string) => x.replace(re, (m) => (m === full ? tname(t) : t.town)); for (const n of L.news) n.text = fix(n.text); for (const m of L.inbox) { m.title = fix(m.title); m.body = fix(m.body); } }
  return `${tname(t)} it is. Go ${t.mascot}!`;
}

export type Known = 'all' | 'football' | 'books' | 'gear' | 'family';
export const KNOWN: { id: Known; name: string; desc: string; perk: string }[] = [
  { id: 'all', name: 'A bit of everything', desc: 'A normal school in a normal town.', perk: 'No changes.' },
  { id: 'football', name: 'Football', desc: 'Friday night is the biggest night of the week.', perk: 'Booster morale +8, academics -8.' },
  { id: 'books', name: 'Academics', desc: 'Families move here for the classrooms.', perk: 'Academics +12, booster morale -6.' },
  { id: 'gear', name: 'New buildings', desc: 'The school just opened a new gym and stands.', perk: 'Weight room and stadium +1, $4,000 less to spend.' },
  { id: 'family', name: 'A close community', desc: 'Everyone knows everyone, and everyone shows up.', perk: 'Community support +12, academics -4.' },
];
export function setKnown(L: League, k: Known) {
  const t = me(L); const up = (f: 'boosters' | 'academics' | 'community', n: number) => { t[f] = clamp(t[f] + n, 0, 100); };
  if (k === 'football') { up('boosters', 8); up('academics', -8); } if (k === 'books') { up('academics', 12); up('boosters', -6); } if (k === 'family') { up('community', 12); up('academics', -4); }
  if (k === 'gear') { for (const f of ['weight', 'stadium'] as FacilityKey[]) t.fac[f] = Math.min(10, t.fac[f] + 1); t.cash = Math.max(0, t.cash - 4000); }
}
