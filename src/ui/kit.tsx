import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { still } from './motion';
import { name, tname } from '../engine/core';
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
/** A pennant-striped shield in the school's colors. */
export const Badge = ({ t, s = 40 }: { t: Team; s?: number }) => {
  const light = lum(t.c1) > 0.42;
  return (
    <svg className="badge" width={s} height={s} viewBox="0 0 40 40" role="img" aria-label={tname(t)}>
      <path d="M4 5 20 2l16 3v16c0 9-7 14-16 17C11 35 4 30 4 21z" fill={t.c1} stroke={t.c2} strokeWidth="2.5" />
      <text x="20" y="24" textAnchor="middle" fontFamily="Barlow Condensed, sans-serif" fontWeight="700" fontSize="14.5" fill={light ? '#111' : '#fff'}>{t.abbr}</text>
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
