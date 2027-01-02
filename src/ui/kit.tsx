import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { still } from './motion';
import { name, tname } from '../engine/core';
import { lookOf } from '../engine/school';
import { Anchor, Axe, Bird, Cat, Crown, Fish, Flame, Ghost, Mountain, PawPrint, Rabbit, Rocket, Skull, Snowflake, Star, Sun, Swords, Tornado, TreePine, Turtle, Zap, type LucideIcon } from 'lucide-react';
import type { Player, Team } from '../engine/types';
import { openPlayer, openTeam } from '../store';

export const Page = ({ title, sub, side, children }: { title: string; sub?: ReactNode; side?: ReactNode; children: ReactNode }) => (
  <div className="page"><header className="head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{side}</header>{children}</div>
);
export const Panel = ({ title, link, flush, mark, children }: { title?: ReactNode; link?: ReactNode; flush?: boolean; mark?: string; children: ReactNode }) => (
  <section className={`panel${flush ? ' flush' : ''}`} data-tip={mark}>{title && <h2>{title}{link}</h2>}{children}</section>
);
export const tone = (v: number) => v >= 80 ? '#7a2fb5' : v >= 68 ? '#0f6b8f' : v >= 57 ? '#177a45' : v >= 46 ? '#8a6a10' : '#8b4438';
export const Ovr = ({ v }: { v: number }) => <span className="ovr" style={{ background: tone(v) }}>{v}</span>;
export const Bar = ({ v, max = 100, color }: { v: number; max?: number; color?: string }) => <div className="bar"><i style={{ width: `${Math.max(0, Math.min(100, (v / max) * 100))}%`, background: color }} /></div>;
export const Meter = ({ label, v, max = 100, show, color }: { label: string; v: number; max?: number; show?: string; color?: string }) => (
  <div className="meter"><span>{label}</span><b className="n">{show ?? Math.round(v)}</b><Bar v={v} max={max} color={color} /></div>
);
export const moodColor = (v: number) => (v < 35 ? 'var(--bad)' : v < 45 ? 'var(--warn)' : undefined);
/** Rolls a number up to its new value. Text such as "#12" or "$20,483" keeps its shape. */
function Roll({ v }: { v: string | number }) {
  const s = String(v); const m = /^(\D*)([\d,]+)$/.exec(s); const to = m ? +m[2].replace(/,/g, '') : 0; const [n, setN] = useState(() => (m && !still() ? Math.round(to * 0.6) : to)); const now = useRef(n);
  useEffect(() => { if (!m || still()) { setN(to); return; } const from = now.current; const t0 = performance.now(); let id = 0; const f = (t: number) => { const k = Math.min(1, (t - t0) / 550); now.current = Math.round(from + (to - from) * (1 - (1 - k) ** 3)); setN(now.current); if (k < 1) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id); }, [s]);
  return <>{m ? `${m[1]}${m[2].includes(',') ? n.toLocaleString('en-US') : n}` : s}</>;
}
export const Stat = ({ v, l, cls }: { v: ReactNode; l: string; cls?: string }) => <div className="stat"><b className={cls}>{typeof v === 'string' || typeof v === 'number' ? <Roll v={v} /> : v}</b><span>{l}</span></div>;
export const Slider = ({ label, v, set, lo, hi, min = 0, max = 100, note }: { label: string; v: number; set: (n: number) => void; lo: string; hi: string; min?: number; max?: number; note?: string }) => (
  <label className="slider"><div><b className="b">{label}</b><span className="n">{note ?? v}</span></div><input type="range" min={min} max={max} value={v} onChange={(e) => set(+e.target.value)} /><div className="sm dim"><span>{lo}</span><span>{hi}</span></div></label>
);
export function Tabs<T extends string>({ v, set, items }: { v: T; set: (t: T) => void; items: [T, string][] }) {
  return <div className="tabs" role="tablist">{items.map(([k, l]) => <button key={k} role="tab" aria-selected={k === v} onClick={() => set(k)}>{l}</button>)}</div>;
}
export const EMBLEM_ICON: Record<string, LucideIcon | undefined> = { star: Star, bolt: Zap, flame: Flame, crown: Crown, paw: PawPrint, bird: Bird, cat: Cat, fish: Fish, rabbit: Rabbit, turtle: Turtle, swords: Swords, axe: Axe, anchor: Anchor, mountain: Mountain, tree: TreePine, storm: Tornado, sun: Sun, snow: Snowflake, rocket: Rocket, skull: Skull, ghost: Ghost };
/** `want` if it can be read on `bg`, otherwise black or white. */
export const inkOn = (bg: string, want: string) => { const [a, b] = [lum(bg), lum(want)].sort((x, y) => y - x); return (a + 0.05) / (b + 0.05) >= 2.4 ? want : lum(bg) > 0.42 ? '#111111' : '#ffffff'; };
const SHAPE: Record<string, string> = { shield: 'M4 5 20 2l16 3v16c0 9-7 14-16 17C11 35 4 30 4 21z', circle: 'M20 2.5A17.5 17.5 0 1 1 20 37.5A17.5 17.5 0 1 1 20 2.5z', hexagon: 'M20 2 36 11V29L20 38 4 29V11z', diamond: 'M20 1.5 38.5 20 20 38.5 1.5 20z', square: 'M8 4H32Q36 4 36 8V32Q36 36 32 36H8Q4 36 4 32V8Q4 4 8 4z', pennant: 'M2 5 39 20 2 35z' };
/** The school's logo: a shape in the main color with the letters or an emblem on it. */
export const Badge = ({ t, s = 40 }: { t: Pick<Team, 'town' | 'mascot' | 'abbr' | 'c1' | 'c2' | 'look'>; s?: number }) => {
  const k = lookOf(t); const Icon = EMBLEM_ICON[k.emblem]; const pen = k.shape === 'pennant'; const x = pen ? 14 : 20; const size = (t.abbr.length > 3 ? 11.5 : 14.5) * (pen ? 0.72 : k.shape === 'diamond' ? 0.86 : 1); const w = pen ? 15 : 21;
  return (
    <svg className="badge" width={s} height={s} viewBox="0 0 40 40" role="img" aria-label={tname(t)}>
      <path d={SHAPE[k.shape]} fill={t.c1} stroke={t.c2} strokeWidth="2.5" strokeLinejoin="round" />
      {Icon ? <Icon x={x - w / 2} y={20 - w / 2} width={w} height={w} color={inkOn(t.c1, t.c2)} strokeWidth={2.5} aria-hidden="true" /> : <text x={x} y={20 + size * 0.34} textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize={size} fill={lum(t.c1) > 0.42 ? '#111' : '#fff'}>{t.abbr}</text>}
    </svg>
  );
};
export function lum(hex: string) { const c = [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
export const PLink = ({ p, short }: { p: Player; short?: boolean }) => <button className="link" onClick={() => openPlayer(p.id)}>{short ? `${p.first[0]}. ${p.last}` : name(p)}</button>;
export const TLink = ({ t, full }: { t: Team; full?: boolean }) => <button className="link" onClick={() => openTeam(t.tid)}>{full ? tname(t) : t.town}</button>;
export function Modal({ onClose, wide, label, children }: { onClose: () => void; wide?: boolean; label: string; children: ReactNode }) {
  useEffect(() => { const f = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [onClose]);
  return <div className="veil" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}><div className={`modal${wide ? ' w' : ''}`} role="dialog" aria-modal="true" aria-label={label}><button className="btn s x" onClick={onClose} aria-label="Close" autoFocus><X size={16} /></button>{children}</div></div>;
}

export interface Col<T> { k: string; h: string; num?: boolean; v?: (x: T) => number | string; r: (x: T) => ReactNode; title?: string }
export function Table<T>({ rows, cols, sort, id, cls, limit, empty }: { rows: T[]; cols: Col<T>[]; sort?: string; id: (x: T) => string | number; cls?: (x: T, i: number) => string | undefined; limit?: number; empty?: string }) {
  const [s, setS] = useState<{ k: string; d: 1 | -1 } | null>(sort ? { k: sort.replace('-', ''), d: sort.startsWith('-') ? -1 : 1 } : null);
  const c = s && cols.find((x) => x.k === s.k); let list = rows;
  if (c?.v) { const f = c.v; list = [...rows].sort((a, b) => { const x = f(a); const y = f(b); return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * s!.d; }); }
  if (limit) list = list.slice(0, limit);
  if (!rows.length) return <p className="dim" style={{ padding: '10px 16px 14px' }}>{empty ?? 'Nothing here yet.'}</p>;
  return (
    <div className="scroll"><table><thead><tr>{cols.map((x) => <th key={x.k} className={x.num ? 'num' : ''} title={x.title} aria-sort={s?.k === x.k ? (s.d === 1 ? 'ascending' : 'descending') : undefined}>{x.v ? <button onClick={() => setS({ k: x.k, d: s?.k === x.k ? (s.d === 1 ? -1 : 1) : x.num ? -1 : 1 })}>{x.h}</button> : x.h}</th>)}</tr></thead>
      <tbody>{list.map((r, i) => <tr key={id(r)} className={cls?.(r, i)}>{cols.map((x) => <td key={x.k} className={x.num ? 'num' : ''}>{x.r(r)}</td>)}</tr>)}</tbody></table></div>
  );
}
