import { useMemo, useRef, useState } from 'react';
import { HeartPulse, Puzzle, Users } from 'lucide-react';
import { canPlay, effAt, famAt, gradeName, height, me, name, roster } from '../engine/core';
import { depthFor, playerFit, slotsFor, startersFor, teamRatings } from '../engine/depth';
import { playerLook, spotGrade, spotsFor, stateStarters, swapIn, type Side, type Spot } from '../engine/lineup';
import type { League, Player } from '../engine/types';
import { act, openPlayer, useLeague } from '../store';
import { still } from './motion';
import { CoachArt } from './Portrait';
import { lum, tone } from './kit';

const short = (p: Player) => `${p.first[0]}. ${p.last}`;
const TIERS: [number, string][] = [[80, 'Elite'], [68, 'Great'], [57, 'Good'], [46, 'Average'], [0, 'Raw']];
const FITS = 2;
export const Face = ({ L, p, c, c2 }: { L: League; p: Player; c: string; c2: string }) => <svg viewBox="-8 8 216 203" aria-hidden="true"><CoachArt look={playerLook(L, p)} c={c} c2={c2} num={p.num} /></svg>;

/** The lineup drawn where it lines up: a card for every starter, with the backups underneath. Pick a card, then pick who should take that spot. */
export function Lineup({ side, first }: { side: Side; first?: string }) {
  const L = useLeague(); const t = me(L); const plan = t.plan; const d = depthFor(L, t); const slots = slotsFor(plan); const st = startersFor(L, t, d); const spots = spotsFor(plan, side);
  const [sel, setSel] = useState<string | null>(first ?? null); const [drag, setDrag] = useState<number | null>(null); const [other, setOther] = useState(false); const field = useRef<HTMLDivElement>(null);
  const all = useMemo(() => stateStarters(L), [L, L.year, L.week, L.phase]); const r = teamRatings(L, L.user);
  const at = (x: Spot): Player | undefined => st[x.pos][x.i]; const cur = spots.find((x) => x.id === sel); const who = cur && at(cur);
  const starting = new Map(spots.flatMap((x) => { const p = at(x); return p ? [[p.id, x] as const] : []; }));
  const bench = (x: Spot) => d[x.pos].map((id) => L.players[id]).filter((p) => !starting.has(p.id)); const v = (p: Player, x: Spot) => Math.round(effAt(p, x.pos));
  const pick = (x: Spot) => { setOther(false); setSel(sel === x.id ? null : x.id); if (sel !== x.id && innerWidth <= 1080) setTimeout(() => field.current?.scrollIntoView({ block: 'start', behavior: still() ? 'auto' : 'smooth' }), 30); };
  const start = (x: Spot, p: Player) => {
    const now = at(x); if (now?.id === p.id) return; const key = side === 'off' ? 'off' : side === 'def' ? 'def' : 'st'; const label = { off: 'Offense', def: 'Defense', st: 'Kicking' }[key];
    act((l) => { const a = r[key]; const from = starting.get(p.id); me(l).depth[x.pos] = swapIn(d[x.pos], now?.id ?? -1, p.id, slots[x.pos]); const b = teamRatings(l, l.user)[key]; return `${short(p)} moves to ${x.id}${from && now ? ` and ${short(now)} to ${from.id}` : ''}. ${label} ${a === b ? `stays at ${b}` : `goes from ${a} to ${b}`}.`; });
  };
  const canTake = (id: number, x: Spot) => { const p = L.players[id]; const from = starting.get(id); return !!p && canPlay(p) && (!from || from.pos === x.pos) && at(x)?.id !== id; };
  const mates = cur ? spots.filter((x) => x.pos === cur.pos && x.id !== cur.id && at(x)) : []; const subs = cur ? bench(cur) : [];
  const extra = cur && other ? roster(L, L.user).filter((p) => canPlay(p) && !starting.has(p.id) && !d[cur.pos].includes(p.id)).sort((a, b) => effAt(b, cur.pos) - effAt(a, cur.pos)).slice(0, 8) : [];
  const fits = (p: Player, x: Spot) => (playerFit(p, x.pos, plan) ?? -99) >= FITS;
  const row = (p: Player, x: Spot, where?: string) => <li key={p.id}><button className="lu-sub" disabled={!canPlay(p)} onClick={() => start(x, p)}><b className="n" style={{ background: tone(v(p, x)) }}>{v(p, x)}</b><span><strong>{short(p)}</strong><small>{gradeName(p.grade)}{where ? `, now at ${where}` : p.pos !== x.pos ? `, listed at ${p.pos}` : ''}{!canPlay(p) ? `, ${p.inj ? 'hurt' : p.elig ? 'suspended' : 'ineligible'}` : p.fatigue > 45 ? ', tired' : ''}</small></span>{fits(p, x) && <Puzzle size={15} aria-label="Fits your scheme" />}<em>{where ? 'Trade places' : 'Start'}</em></button></li>;
  return <div className={`lu lu-${side}`}>
    <svg className="lu-field" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0H1000V400H0z" fill="url(#lug)" /><g stroke="#fff" strokeOpacity=".2" strokeWidth="3">{[-300, 0, 200, 400, 600, 800, 1000, 1300].map((x) => <path key={x} d={`M${500 + (x - 500) * 0.45} 0L${500 + (x - 500) * 1.5} 400`} />)}</g><defs><linearGradient id="lug" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0d3424" stopOpacity="0" /><stop offset=".3" stopColor="#14492f" /><stop offset="1" stopColor="#1d6540" /></linearGradient></defs></svg>
    <div className="lu-spots" key={side} ref={field}>{spots.map((x, i) => { const p = at(x); const o = p ? v(p, x) : 0; const g = p ? spotGrade(effAt(p, x.pos), all[x.pos]) : null; const open = drag != null && canTake(drag, x); const swap = !!cur && !!who && !!p && cur.pos === x.pos && cur.id !== x.id;
      return <div key={x.id} className={`lu-spot${sel === x.id ? ' on' : ''}${open || swap ? ' open' : ''}`} style={{ gridRow: x.row, gridColumn: `${x.col} / span 2`, animationDelay: `${i * 28}ms` }} onDragOver={(e) => { if (open) e.preventDefault(); }} onDrop={(e) => { e.preventDefault(); if (drag != null && open) start(x, L.players[drag]); setDrag(null); }}>
        <button className="lu-card" aria-pressed={sel === x.id} aria-label={p ? `${x.name}: ${name(p)}, ${o} overall, grade ${g}` : `${x.name}: nobody can play here`} draggable={!!p} onDragStart={(e) => { if (!p) return; e.dataTransfer.setData('text/plain', String(p.id)); e.dataTransfer.effectAllowed = 'move'; setDrag(p.id); }} onDragEnd={() => setDrag(null)} onClick={() => pick(x)}>
          <span className="lu-pic" style={{ '--tier': p ? tone(o) : '#3a4741' } as React.CSSProperties}>{p && <Face L={L} p={p} c={t.c1} c2={Math.abs(lum(t.c1) - lum(t.c2)) < 0.08 ? '#fff' : t.c2} />}{p && <i className="lu-ovr n">{o}<small>OVR</small></i>}{p && fits(p, x) && <i className="lu-fit"><Puzzle size={14} /></i>}{p?.captain && <i className="lu-cap n">C</i>}{p && p.fatigue > 45 && <i className="lu-tired"><HeartPulse size={13} /></i>}</span>
          <span className="lu-name">{p ? <><span className="ini">{p.first[0]}. </span>{p.last}</> : 'Open'}</span></button>
        <ul className="lu-bench">{bench(x).slice(0, 2).map((b) => <li key={b.id} className={canPlay(b) ? '' : 'out'} draggable={canPlay(b)} onDragStart={(e) => { e.dataTransfer.setData('text/plain', String(b.id)); setDrag(b.id); }} onDragEnd={() => setDrag(null)} style={{ borderColor: tone(v(b, x)) }}><span>{short(b)}</span><b className="n">{v(b, x)}</b></li>)}</ul>
        <div className="lu-pos n"><b>{x.id}</b>{g && <span>{g}</span>}</div></div>; })}</div>
    <div className="lu-rail">
      <div className="lu-team"><b className="n">{r.ovr}<small>Team OVR</small></b><span className="n">{r.off}<small>Offense</small></span><span className="n">{r.def}<small>Defense</small></span><span className="n">{r.st}<small>Kicking</small></span></div>
      {cur ? <div className="lu-info"><h3>{cur.name}</h3>{who ? <p><button className="link" onClick={() => openPlayer(who.id)}>{name(who)}</button><br />{gradeName(who.grade)}, {height(who.ht)}, {who.wt} lb. Plays at {v(who, cur)} here{who.pos !== cur.pos ? `, listed at ${who.pos}` : ''}{famAt(who, cur.pos) < 60 ? `, ${Math.round(famAt(who, cur.pos))}% learned` : ''}.{fits(who, cur) ? ` A natural fit for your ${side === 'off' ? plan.off : plan.def}.` : ''}{who.fatigue > 45 ? ' Needs rest.' : ''}</p> : <p>Nobody on your list can play here right now.</p>}
        <b className="lu-h">Who should play here?</b><ul>{subs.slice(0, other ? 20 : 3).map((p) => row(p, cur))}{mates.map((x) => row(at(x)!, cur, x.id))}{extra.map((p) => row(p, cur))}</ul>{!other && <button className="lu-more" onClick={() => setOther(true)}><Users size={15} />Show more players</button>}</div>
        : <div className="lu-info"><p>{side === 'st' ? 'Your kicker handles kickoffs, punts, field goals and extra points.' : 'Pick a card to change who plays there. With a mouse you can also drag one card or backup onto another.'}</p>
          <ul className="lu-key"><li><b className="n">B+</b>How that starter compares with everyone in the state who starts at {side === 'st' ? 'kicker' : 'the same position'}.</li>{side !== 'st' && <li><Puzzle size={17} />A natural fit for your {side === 'off' ? `${plan.off} offense` : `${plan.def} defense`}.</li>}<li><HeartPulse size={17} />Tired and playing below their best.</li></ul><div className="lu-tiers">{TIERS.map(([n, l]) => <span key={l}><i style={{ background: tone(n || 30) }} />{l}{n ? ` ${n}+` : ''}</span>)}</div></div>}
    </div></div>;
}
