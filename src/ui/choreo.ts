import type { GameSim } from '../engine/sim';
import type { PlayLog } from '../engine/types';

/** Where 22 players and the ball are during a play. World units are yards: x 0-120 with end zones, y 0-53 away from the camera, z up. */
export interface P3 { x: number; y: number; z?: number }
export interface Spot { off: number; los: number; first: number; kick: boolean; pat: boolean }
export interface Scene { kind: 'run' | 'pass' | 'sack' | 'pick' | 'fumble' | 'kickoff' | 'punt' | 'fg' | 'return' | 'flag'; off: number; from: number; to: number; dir: number; ok: boolean; td: boolean; seed: number; first: number; land: number }
export const MID = 26.6;
export const wx = (off: number, yl: number) => (off === 1 ? 10 + yl : 110 - yl);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const c01 = (t: number) => Math.max(0, Math.min(1, t));
const ease = (t: number) => { const x = c01(t); return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; };
const mix = (a: P3, b: P3, t: number): P3 => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });

export function spotOf(g: GameSim): Spot {
  if (g.kicking) { const by = g.kickBy; return { off: by, los: wx(by, 40), first: -1, kick: true, pat: false }; }
  if (g.pat !== null) return { off: g.pat, los: wx(g.pat, 97), first: -1, kick: false, pat: true };
  return { off: g.off, los: wx(g.off, g.yl), first: g.yl + g.dist >= 100 ? -1 : wx(g.off, g.yl + g.dist), kick: false, pat: false };
}
/** Turns a line in the play log into something to act out. Null when nothing happens on the field. */
export function sceneOf(p: PlayLog, before: Spot, g: GameSim): Scene | null {
  const now = spotOf(g); const seed = (Math.abs(Math.round(p.yl * 31 + p.clk * 7 + p.gain * 13)) % 97) / 97; const td = p.kind === 'td';
  const base = { off: p.off, dir: p.off === 1 ? 1 : -1, seed, td, ok: true, first: before.first, land: 0 }; const end = wx(p.off, Math.min(p.yl, 104)); const from = wx(p.off, p.yl - p.gain);
  switch (p.kind) {
    case 'run': return { ...base, kind: 'run', from, to: end };
    case 'pass': return { ...base, kind: 'pass', from, to: end, ok: !/Incomplete|Overthrown|Dropped|Out of bounds|Broken up|Thrown away/.test(p.text) };
    case 'sack': return { ...base, kind: 'sack', from, to: end };
    case 'pen': return { ...base, kind: 'flag', from: before.los, to: now.los };
    case 'turnover': if (/^Stopped/.test(p.text)) return null; return { ...base, kind: /INTERCEPTED/.test(p.text) ? 'pick' : 'fumble', from: before.los, to: end };
    case 'td': if (/goes deep|finds|dumps/.test(p.text)) return { ...base, kind: 'pass', from, to: wx(p.off, 104) };
      if (p.gain > 0) return { ...base, kind: 'run', from, to: wx(p.off, 104) };
      return { ...base, kind: before.kick ? 'kickoff' : 'return', from: before.kick ? before.los : wx(p.off, 45), to: wx(p.off, 104), off: before.kick ? 1 - p.off : p.off, dir: (before.kick ? 1 - p.off : p.off) === 1 ? 1 : -1, land: wx(p.off, 6) };
    case 'fg': return { ...base, kind: 'fg', from: before.los, to: before.los, ok: /GOOD/.test(p.text) };
    case 'conv': return /Two-point/.test(p.text) ? { ...base, kind: seed > 0.5 ? 'run' : 'pass', from: before.los, to: before.los + base.dir * (/GOOD/.test(p.text) ? 6 : 1.5), ok: /GOOD/.test(p.text) } : { ...base, kind: 'fg', from: before.los, to: before.los, ok: / good\./.test(p.text) };
    case 'punt': { const blocked = /BLOCKED/.test(p.text); return { ...base, kind: 'punt', from: before.los, to: now.los, land: blocked ? before.los - base.dir * 4 : wx(p.off, Math.min(106, before.los === 0 ? 50 : (p.off === 1 ? before.los - 10 : 110 - before.los) + p.gain)), ok: !blocked }; }
    case 'kickoff': { const by = before.kick ? before.off : 1 - p.off; const onside = /Onside/.test(p.text); const back = /Touchback/.test(p.text); return { ...base, kind: 'kickoff', off: by, dir: by === 1 ? 1 : -1, from: before.los, to: now.los, land: onside ? now.los : back ? wx(1 - by, -5) : wx(now.off, (now.off === 1 ? now.los - 10 : 110 - now.los) - p.gain) }; }
    default: return null;
  }
}
/** Offense then defense, eleven each. Index 5 is the quarterback, 6 the back, 7-9 receivers, 10 the tight end. */
export function lineUp(s: Pick<Spot, 'off' | 'los' | 'kick' | 'pat'>): [P3[], P3[]] {
  const d = s.off === 1 ? 1 : -1; const at = (dx: number, y: number): P3 => ({ x: s.los + d * dx, y });
  if (s.kick) return [[...[4, 9, 14, 19, 24, 30, 35, 40, 45, 50].map((y) => at(-1.5, y)), at(-7, MID)], [...[8, 17, 27, 37, 46].map((y) => at(12, y)), ...[13, 24, 34, 44].map((y) => at(24, y)), at(44, 20), at(46, 32)]];
  const ol = [-4, -2, 0, 2, 4].map((y) => at(-0.9, MID + y));
  if (s.pat) return [[...ol, at(-7.5, MID + 1.6), at(-9.5, MID - 2.5), at(-0.9, MID - 6), at(-0.9, MID + 6), at(-1.5, MID - 8), at(-1.5, MID + 8)], [-8, -6, -4, -2, 0, 2, 4, 6, 8].map((y) => at(1.1, MID + y)).concat([at(5, MID - 4), at(5, MID + 4)])];
  return [[...ol, at(-5.2, MID), at(-6, MID + 3), at(-0.8, 5), at(-0.8, 48.5), at(-1.4, 12), at(-0.9, MID + 6.2)],
    [...[-4.8, -1.6, 1.6, 4.8].map((y) => at(1.1, MID + y)), at(4.8, MID - 7), at(5.2, MID), at(4.8, MID + 7), at(6.5, 5.5), at(6.5, 48), at(11, 16), at(13, 37)]];
}
const arc = (a: P3, b: P3, t: number, h: number): P3 => ({ ...mix(a, b, t), z: 1.6 + Math.sin(c01(t) * Math.PI) * h });

export interface Pose { o: P3[]; d: P3[]; ball: P3; held: boolean }
/** The state of a play at time p, from 0 (snap) to 1 (whistle). */
export function pose(s: Scene, p: number): Pose {
  const { dir, from, to, seed } = s; const kick = s.kind === 'kickoff'; const [O, D] = lineUp({ off: s.off, los: from, kick, pat: s.kind === 'fg' }); const o = O.map((q) => ({ ...q })); const d = D.map((q) => ({ ...q })); const lane = MID + (seed - 0.5) * 34; let ball: P3 = { x: from, y: MID, z: 0.3 }; let held = true;
  /** Defenders close on a spot. Untouched scorers leave them a few steps behind. */
  const chase = (c: P3, t: number, near: number, trail: number) => d.forEach((q, i) => { const hit = i % 11 === near || i % 11 === (near + 4) % 11 || i % 11 === (near + 7) % 11; const a = i * 2.4; const r = hit ? 1.1 : 3 + (i % 4) * 1.8; const goal = { x: c.x + Math.cos(a) * r - (trail ? dir * (trail + (i % 5) * 2) : 0), y: Math.max(2, Math.min(51, c.y + Math.sin(a) * r)) }; Object.assign(q, mix(q, goal, ease(t) * (hit ? 1 : 0.72))); });
  const block = (t: number, n: number) => { for (let i = 0; i < 5; i++) o[i].x += dir * n * ease(t); };
  const routes = (t: number, skip: number) => [7, 8, 9, 10].forEach((i) => { if (i !== skip) { o[i].x += dir * (9 + ((i * 5) % 7)) * c01(t); o[i].y += (MID - o[i].y) * 0.25 * c01(t * 1.4 - 0.4); } });
  if (s.kind === 'run' || s.kind === 'fumble') {
    const q = c01((p - 0.18) / 0.82); const back = O[6]; const mesh = { x: from - dir * 4.6, y: MID + 1 };
    const c = p < 0.18 ? mix(back, mesh, p / 0.18) : { x: lerp(mesh.x, to, q ** 0.92), y: lerp(mesh.y, lane, ease(q * 1.5)) + Math.sin(q * 9) * 0.5 };
    block(p, Math.max(0.6, Math.min(3, (to - from) * dir * 0.5))); routes(p * 0.6, -1); chase({ x: to, y: lane }, q, 4, s.td ? 4 : 0); o[6] = c; ball = p < 0.15 ? { ...mix({ x: from, y: MID }, O[5], c01(p / 0.1)), z: 1 } : { ...c, z: 1.1 };
    if (s.kind === 'fumble' && p > 0.7) { const f = (p - 0.7) / 0.3; ball = { x: c.x + dir * f * 2, y: c.y - f * 3, z: 0.3 + Math.abs(Math.sin(f * 9)) * 1.6 * (1 - f) }; held = false; }
  } else if (s.kind === 'pass' || s.kind === 'pick') {
    const who = [7, 8, 9, 10][Math.floor(seed * 4)]; const st = O[who]; const deep = (to - from) * dir; const throwTo = s.kind === 'pick' ? to : s.ok ? from + (to - from) * 0.78 : from + dir * (8 + seed * 14); const catchAt = { x: throwTo, y: lerp(st.y, MID, 0.35 + seed * 0.2) }; const qb = { x: from - dir * (6 + ease(p / 0.3) * 2.4), y: MID }; const rel = 0.34; const get = 0.68; o[5] = qb; block(p, -1.2); routes(p, who);
    const wr = p < get ? mix(st, catchAt, c01(p / get)) : s.ok && s.kind === 'pass' ? mix(catchAt, { x: to, y: lerp(catchAt.y, lane, 0.3) }, (p - get) / (1 - get)) : { x: catchAt.x + dir * (p - get) * 5, y: catchAt.y };
    chase(s.ok ? { x: to, y: lerp(catchAt.y, lane, 0.3) } : catchAt, c01((p - 0.45) / 0.55) * (s.ok ? 1 : 0.6), who === 8 ? 8 : 7, s.td ? 4 : 0); for (let i = 0; i < 4; i++) Object.assign(d[i], mix(D[i], { x: from - dir * 4, y: D[i].y * 0.7 + MID * 0.3 }, ease(p))); o[who] = wr; const cov = who === 8 ? 8 : who === 7 ? 7 : 9; if (!s.td) d[cov] = { x: mix(D[cov], { x: wr.x + dir * 0.9, y: wr.y + 1 }, ease(p * 1.3)).x, y: mix(D[cov], { x: wr.x, y: wr.y + 1 }, ease(p * 1.3)).y };
    if (p < 0.08) ball = { ...mix({ x: from, y: MID }, qb, p / 0.08), z: 1.2 }; else if (p < rel) ball = { ...qb, z: 1.7 };
    else if (p < get) { ball = arc(qb, catchAt, (p - rel) / (get - rel), 2.5 + Math.abs(deep || 14) * 0.13); held = false; } else if (s.kind === 'pick') { const f = (p - get) / (1 - get); d[cov] = { x: catchAt.x - dir * f * 7, y: catchAt.y + f * 2 }; ball = { ...d[cov], z: 1.2 }; } else if (s.ok) ball = { ...wr, z: 1.2 };
    else { const f = (p - get) / (1 - get); ball = { x: catchAt.x + dir * f * 5, y: catchAt.y + f * 1.5, z: Math.max(0.3, 1.6 * (1 - f * 2.4) + Math.abs(Math.sin(f * 8)) * 0.5) }; held = false; }
  } else if (s.kind === 'sack') {
    const qb = mix({ x: from - dir * 5.2, y: MID }, { x: Math.abs(to - from) > 6 ? to : from - dir * 7.5, y: MID + (seed - 0.5) * 8 }, ease(p / 0.75)); o[5] = qb; block(p, -1.6); routes(p, -1); [0, 1, 2, 3, 5].forEach((i, k) => Object.assign(d[i], mix(D[i], { x: qb.x + Math.cos(k * 1.4) * 1.1, y: qb.y + Math.sin(k * 1.4) * 1.1 }, ease((p - 0.15 - k * 0.04) / 0.62)))); ball = { ...qb, z: p > 0.85 ? 0.5 : 1.5 };
  } else if (s.kind === 'fg') {
    const spot = { x: from - dir * 7, y: MID }; const post = { x: dir > 0 ? 120 : 0, y: MID + (s.ok ? (seed - 0.5) * 3 : seed > 0.5 ? 8 : -8) }; const t = c01((p - 0.28) / 0.6); o[6] = mix(O[6], { x: spot.x - dir * 0.7, y: spot.y - 0.4 }, ease(p / 0.26)); d.forEach((q, i) => { if (i < 9) q.x -= dir * 2.2 * ease(p * 1.6); });
    ball = p < 0.12 ? { ...mix({ x: from, y: MID }, spot, p / 0.12), z: 0.8 } : p < 0.28 ? { ...spot, z: 0.4 } : { ...mix(spot, post, t), z: 0.4 + Math.sin(t * Math.PI * 0.72) * 11 }; held = p < 0.28;
  } else if (s.kind === 'return') {
    const c = { x: lerp(from, to, p), y: lerp(MID, lane, ease(p)) + Math.sin(p * 8) }; o[6] = c; o.forEach((q, i) => { if (i !== 6) { q.x = c.x - dir * (3 + (i % 5) * 2.2); q.y = c.y + ((i * 7) % 19) - 9; } }); chase(c, 0.9, 4, 7); ball = { ...c, z: 1.2 };
  } else if (s.kind === 'flag') { ball = { x: from, y: MID, z: 0.3 }; } else { // punt and kickoff
    const punter = { x: from - dir * 12, y: MID }; const kickFrom = kick ? { x: from, y: MID } : punter; const a = kick ? 0.12 : 0.2; const b = 0.6; const land = { x: s.land, y: lerp(MID, lane, 0.6) }; const end = { x: to, y: lerp(land.y, MID, 0.4) };
    if (!kick) o[5] = punter; else o[10] = mix(O[10], { x: from, y: MID }, c01(p / a)); const ret = kick ? 10 : 9; d[ret] = p < b ? mix(D[ret], land, ease(p / b)) : mix(land, end, (p - b) / (1 - b));
    o.forEach((q, i) => { if (i === (kick ? 10 : 5) && p < 0.4) return; const r = 1.5 + (i % 5) * 2.4; Object.assign(q, mix(q, { x: end.x - (s.td ? dir * -(4 + i) : Math.cos(i * 2.3) * r), y: Math.max(2, Math.min(51, end.y + Math.sin(i * 2.3) * r * 1.4)) }, ease((p - a) / (1 - a)) * (i % 3 ? 1 : 0.8))); });
    d.forEach((q, i) => { if (i !== ret) Object.assign(q, mix(q, { x: lerp(q.x, land.x, 0.55), y: q.y }, ease(p))); });
    if (p < a) ball = kick ? { x: from, y: MID, z: 0.3 } : { ...mix({ x: from, y: MID }, punter, c01(p / 0.1)), z: 1.2 }; else if (p < b) { ball = arc(kickFrom, land, (p - a) / (b - a), s.ok ? 13 : 2); held = false; } else ball = { ...d[ret], z: 1.2 };
  }
  return { o, d, ball, held };
}
