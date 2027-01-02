import { venue } from '../engine/school';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { FastForward, Pause, Play, SkipForward, StepForward } from 'lucide-react';
import { canPlay, name, roster, statLine } from '../engine/core';
import { clock, type Decision, type GameSim } from '../engine/sim';
import { RISK, byline, filmRead, gut } from '../engine/film';
import type { PlayLog } from '../engine/types';
import { endGame, redraw, setAsk, setBusy, useLeague, useUI } from '../store';
import { Intro, ShoutCard, shoutFor, type Shout } from '../ui/Broadcast';
import { sceneOf, spotOf, type Scene, type Spot } from '../ui/choreo';
import { LiveField } from '../ui/LiveField';
import { still } from '../ui/motion';
import { Badge, Ovr, Panel, PLink, Slider, Tabs } from '../ui/kit';
import { BoxView, DriveChart, PlayList } from './League';

const WinChart = ({ plays, user }: { plays: PlayLog[]; user: number }) => {
  const pts = plays.map((p) => (user === 0 ? p.wp : 1 - p.wp)); const w = 600; const step = w / Math.max(1, pts.length - 1); const now = Math.round((pts[pts.length - 1] ?? 0.5) * 100);
  return <div><div className="row" style={{ justifyContent: 'space-between' }}><b className="b">Win chance</b><b className="n" style={{ fontSize: 24 }}>{now}%</b></div><svg viewBox={`0 0 ${w} 110`} style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label={`Your win chance is ${now} percent`}><path d={`M0 55H${w}`} stroke="var(--line)" strokeWidth="2" strokeDasharray="5 5" /><path d={`M0 110${pts.map((v, i) => `L${(i * step).toFixed(1)} ${(106 - v * 102).toFixed(1)}`).join('')}L${w} 110z`} fill="var(--pylon)" fillOpacity=".16" /><path d={`M${pts.map((v, i) => `${(i * step).toFixed(1)} ${(106 - v * 102).toFixed(1)}`).join('L')}`} fill="none" stroke="var(--pylon)" strokeWidth="3" strokeLinejoin="round" /></svg></div>;
};
/** Label, length of one play, and the pause before the next snap. */
const SPEEDS = [['Slow', 2900, 900], ['Normal', 1750, 420], ['Fast', 520, 60]] as const;
/** What the scoreboard keeps showing until the field has acted out the play. */
interface Held { down: string; hs: number; as: number; clk: number; q: number; off: number }

export function GameScreen() {
  const L = useLeague(); const g = useUI().live!; const [run, setRun] = useState(false); const [sp, setSp] = useState(1); const [tab, setTab] = useState<'plays' | 'calls' | 'drives' | 'coach' | 'box'>('plays'); const u = g.userSide; const [h, a] = [g.s[0], g.s[1]]; const box = useRef<HTMLElement>(null);
  const [play, setPlay] = useState<{ id: number; scene: Scene; before: Spot; held: Held } | null>(null); const [intro, setIntro] = useState(() => g.plays.length < 2 && !still()); const [shout, setShout] = useState<Shout | null>(null); const mark = useRef(g.plays.length); const party = useRef<string[] | null>(null);
  const busy = !!play; const held = play?.held; const dec = busy || intro ? null : g.decision; const done = g.done && !busy; const seen = busy ? g.plays.slice(0, mark.current) : g.plays;
  const cheer = (from: number) => { const x = shoutFor(g.plays.slice(from), g); if (x) setShout({ ...x, id: g.plays.length }); };
  /** Plays one snap, then holds the result back until the field has acted it out. */
  const snap = (first?: () => void) => {
    const n = g.plays.length; mark.current = n; first?.(); const before = spotOf(g); const h: Held = { down: g.downText(), hs: g.s[0].box.pts, as: g.s[1].box.pts, clk: g.clk, q: g.q, off: g.kicking ? -1 : g.off }; g.step();
    const p = g.plays.slice(n).find((y) => y.kind !== 'info'); const scene = p && !still() ? sceneOf(p, before, g) : null;
    if (scene) setPlay({ id: n + 1, scene, before, held: h }); else { setPlay(null); cheer(n); if (g.done) setRun(false); } redraw();
  };
  const settle = () => { setPlay(null); cheer(mark.current); if (g.done) setRun(false); redraw(); };
  useEffect(() => { setBusy(busy); return () => setBusy(false); }, [busy]);
  useEffect(() => { if (!shout) return; const t = setTimeout(() => setShout(null), sp === 2 ? 900 : shout.text === 'Touchdown' ? 2400 : 1500); return () => clearTimeout(t); }, [shout]);
  const waiting = !!shout && sp < 2;
  useEffect(() => { if (!run || g.done || dec || busy || intro || waiting) return; const t = setTimeout(() => snap(), SPEEDS[sp][2]); return () => clearTimeout(t); }, [run, sp, busy, intro, waiting, dec, g.plays.length]);
  useEffect(() => { if (dec) box.current?.scrollIntoView({ block: 'nearest', behavior: still() ? 'auto' : 'smooth' }); }, [dec]);
  const answer = (id: string) => { box.current?.blur(); snap(() => g.choose(id)); };
  useEffect(() => { if (!dec) return; const key = (e: KeyboardEvent) => { const o = dec.options[+e.key - 1]; if (!o || e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest?.('input,select,textarea')) return; e.preventDefault(); answer(o.id); }; window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key); }, [dec]);
  const jump = (stop: () => boolean) => { setIntro(false); setPlay(null); const n = g.plays.length; let i = 0; do g.step(); while (!g.done && !g.decision && !stop() && i++ < 400); cheer(Math.max(n, g.plays.length - 3)); redraw(); };
  const finish = () => { setIntro(false); setPlay(null); setShout(null); const was = g.ask; g.ask = 'none'; if (g.decision) g.choose(g.decision.rec); let i = 0; while (!g.done && i++ < 900) g.step(); g.ask = was; setRun(false); redraw(); };
  const last = [...g.plays].reverse().find((p) => p.kind !== 'info' || p.big) ?? g.plays[g.plays.length - 1]; const me = g.s[u]; const won = done && me.box.pts > g.s[1 - u].box.pts; const res = done ? g.box() : null; const mvp = res?.players.find((p) => p.id === res.potg);
  const cheering = done ? won : shout?.text === 'Touchdown' && shout.win; party.current = cheering ? party.current ?? [me.t.c1, me.t.c2, '#ffffff', '#f2c230'] : null;
  const side = (i: 0 | 1) => { const s = g.s[i]; const pts = i ? held?.as ?? s.box.pts : held?.hs ?? s.box.pts; return <div className={`tm${i === 0 ? ' h' : ''}`} style={{ '--c': s.t.c1 } as CSSProperties}><Badge t={s.t} s={52} /><div className="nm"><h2 className={!done && (held ? held.off : g.off) === i && !g.kicking ? 'ball' : ''}>{s.t.town}</h2><span className="sm">{s.t.w}-{s.t.l}. {s.to} timeout{s.to === 1 ? '' : 's'}</span></div><span className="pts" key={pts}>{pts}</span></div>; };
  return <div className="page"><div>
    <div className="score">{side(1)}<div className="clk">{done ? 'Final' : g.ot ? `Overtime${g.ot > 1 ? ` ${g.ot}` : ''}` : clock(held?.clk ?? g.clk)}<small>{done ? (g.ot ? 'Overtime' : `Week ${g.game.week}`) : g.ot ? 'From the 10' : `${['1st', '2nd', '3rd', '4th'][(held?.q ?? g.q) - 1]} quarter`}</small></div>{side(0)}</div>
    <div className="fieldwrap">{intro && <Intro g={g} onDone={() => setIntro(false)} />}
      <div className="cam"><LiveField g={g} scene={play?.scene ?? null} id={play?.id ?? 0} before={play?.before ?? null} ms={SPEEDS[sp][1] * (!play ? 1 : play.scene.td ? 1.35 : ['kickoff', 'punt', 'fg'].includes(play.scene.kind) ? 1.25 : 1)} onDone={settle} party={party.current} label={`Football field. ${held?.down ?? g.downText()}`} />
      {shout && <ShoutCard s={shout} key={shout.id} />}</div>
      <div className="lower"><b>{done ? g.game.note ?? `At ${venue(h.t)}` : held ? held.down : `${g.kicking ? '' : `${g.O.t.town}, `}${g.downText()}`}</b><span aria-live="polite" key={busy ? 'live' : g.plays.length}>{busy ? 'The ball is in play...' : last?.text}</span></div></div></div>
    {dec && <section className="decide" ref={box} aria-label="Your call"><h2 style={{ fontSize: 26 }}>{dec.title}</h2><p>{dec.prompt}</p><Options g={g} d={dec} answer={answer} /></section>}
    {done ? <Panel><div className="row final" style={{ gap: 18 }}><div style={{ flex: 1 }}><h1 className={won ? 'good' : 'bad'}>{won ? 'You win' : 'You lose'}, {Math.max(h.box.pts, a.box.pts)}-{Math.min(h.box.pts, a.box.pts)}</h1>{mvp && <p>Player of the game: <b>{mvp.name}</b> of {L.teams[mvp.tid].town}. {statLine(mvp.st, mvp.pos)}.</p>}{g.injuries.filter((x) => x.tid === L.user).map((x) => <p key={x.id} className="bad">{x.name}: {x.inj.name.toLowerCase()}, about {x.inj.weeks} week{x.inj.weeks > 1 ? 's' : ''}.</p>)}</div><button className="btn go" onClick={endGame}>Finish the week</button></div></Panel>
      : <div className="ctl"><button className="btn turf" disabled={!!dec} onClick={() => { setIntro(false); setRun(!run); }}>{run ? <><Pause size={17} />Pause</> : <><Play size={17} />Play</>}</button>{SPEEDS.map(([l], i) => <button key={l} className={`btn${sp === i ? ' on' : ''}`} aria-pressed={sp === i} onClick={() => setSp(i)}>{l}</button>)}<button className="btn" disabled={!!dec} onClick={() => { setIntro(false); snap(); }}><StepForward size={16} />Next play</button><button className="btn" disabled={!!dec} onClick={() => { const n = g.drives.length; jump(() => g.drives.length > n); }}><SkipForward size={16} />Next drive</button><button className="btn" disabled={!!dec} onClick={() => jump(() => false)}><FastForward size={16} />To my next call</button><button className="btn" onClick={finish}>Sim to the end</button>
        <label className="row" style={{ marginLeft: 'auto' }}><span className="sm">Ask me about</span><select id="ask" value={g.ask} onChange={(e) => { setAsk(e.target.value as GameSim['ask']); }}><option value="few">only the biggest calls</option><option value="key">key moments</option><option value="all">every chance to coach</option><option value="none">nothing</option></select></label></div>}
    {res ? <div className="stack">{g.calls.length > 0 && <Panel title="Your calls"><Calls g={g} /></Panel>}<BoxView box={res} home={h.t} away={a.t} /></div> : <div className="g21"><div className="stack"><Tabs v={tab} set={setTab} items={[['plays', 'Play by play'], ['calls', 'Your calls'], ['drives', 'Drive chart'], ['coach', 'Adjustments'], ['box', 'Box score']]} />{tab === 'plays' && <Panel flush><PlayList plays={seen} teams={[h.t, a.t]} newest /></Panel>}{tab === 'calls' && <Panel>{g.calls.length ? <Calls g={g} busy={busy} /> : <p className="dim">Your calls will show up here, with what happened next.</p>}</Panel>}{tab === 'drives' && <Panel><DriveChart drives={g.drives} teams={[h.t, a.t]} /></Panel>}{tab === 'coach' && <Adjust g={g} />}{tab === 'box' && <BoxView box={g.box()} home={h.t} away={a.t} />}</div>
      <div className="stack"><Panel><WinChart plays={seen} user={u} /></Panel><Side g={g} /></div></div>}
  </div>;
}
/** The answers to a call, each with its risk and the Student GM's numbers. */
function Options({ g, d, answer }: { g: GameSim; d: Decision; answer: (id: string) => void }) {
  const r = useMemo(() => filmRead(g, d), [d]); const pc = (x: number) => `${Math.round(x * 100)}%`;
  return <><div className="opts">{d.options.map((o, i) => { const x = r.opts[o.id]; return <button className="opt call" key={o.id} onClick={() => answer(o.id)}>
    <b><kbd>{i + 1}</kbd>{o.label}</b>{(o.id === d.rec || o.id === r.pick) && <div className="picks">{o.id === d.rec && <em className="pill t">Staff pick</em>}{o.id === r.pick && <em className="pill sgm">Student GM pick</em>}</div>}<span>{o.detail}</span>
    <div className={`risk r${x.risk}`}><b>{RISK[x.risk]}.</b> {x.why}</div>
    {r.who ? (x.odds.length > 0 || x.win !== null) && <div className="odds">{x.odds.map((y) => <div key={y.label}><span>{y.label}</span><b className="n">{pc(y.p)}</b></div>)}{x.win !== null && <div className="win"><span>Win chance after</span><b className="n">{pc(x.win)}</b></div>}</div>
      : x.odds[0] && <div className="odds"><div><span>{x.odds[0].label}</span><b>{gut(x.odds[0].p)}</b></div></div>}</button>; })}</div>
    <p className="sm dim by">{r.who ? byline(r) : <>Nobody is on film, so these are gut feelings. Hire a Student GM on the Staff screen to get real numbers.</>}</p></>;
}
const Side = ({ g }: { g: GameSim }) => { const L = useLeague(); const [a, h] = [g.s[1].box, g.s[0].box]; const top = g.playerBox().filter((p) => p.tid === L.user && p.pos !== 'OL').slice(0, 5); const rows: [number | string, string, number | string][] = [[a.ry + a.py, 'Total yards', h.ry + h.py], [a.ry, 'Rushing', h.ry], [a.py, 'Passing', h.py], [a.fd, 'First downs', h.fd], [a.to, 'Turnovers', h.to]];
  return <><Panel title={<><span>{g.s[1].t.abbr}</span><span style={{ marginLeft: 'auto' }}>{g.s[0].t.abbr}</span></>}><div className="gap">{rows.map(([x, l, y]) => <div key={l} className="row" style={{ justifyContent: 'space-between' }}><b className="n" style={{ fontSize: 19, width: 50 }}>{x}</b><span className="dim">{l}</span><b className="n r" style={{ fontSize: 19, width: 50 }}>{y}</b></div>)}</div></Panel>{top.length > 0 && <Panel title="Your standouts"><ul className="list">{top.map((p) => <li key={p.id} className="row"><b className="n" style={{ fontSize: 20, width: 28 }}>{p.grade}</b><span style={{ flex: 1 }}>{p.name} <span className="dim">{p.pos}</span><br /><span className="sm dim">{statLine(p.st, p.pos)}</span></span></li>)}</ul></Panel>}</>; };
/** Every call the coach made, what happened on the next play, and how the win chance moved. */
function Calls({ g, busy }: { g: GameSim; busy?: boolean }) {
  const pc = (x: number) => Math.round(x * 100); const list = [...g.calls].reverse(); const agree = g.calls.filter((c) => c.staff).length;
  return <><p className="dim sm">{g.calls.length} call{g.calls.length === 1 ? '' : 's'}{g.done ? '' : ' so far'}. You went with your staff on {agree}. The numbers are your win chance at the call and five plays later.</p><ul className="list calls">{list.map((c, i) => {
    const after = busy && i === 0 ? undefined : g.plays.slice(c.at).find((p) => p.kind !== 'info'); const end = g.plays[c.at + 5] ?? (g.done ? g.plays[g.plays.length - 1] : undefined); const then = end ? (g.userSide === 0 ? end.wp : 1 - end.wp) : null; const d = then === null ? 0 : pc(then) - pc(c.wp);
    return <li key={g.calls.length - i} className="row"><span className="sm dim when">{c.ot ? 'OT' : `Q${c.q} ${clock(c.clk)}`}</span><span style={{ flex: 1, minWidth: 0 }}><b>{c.title}:</b> {c.pick}<br /><span className="sm dim">{after?.text ?? 'Waiting for the next play.'}</span></span><b className={`n ${d > 0 ? 'good' : d < 0 ? 'bad' : ''}`}>{pc(c.wp)}%{then !== null && ` to ${pc(then)}%`}</b></li>; })}</ul></>;
}
function Adjust({ g }: { g: GameSim }) {
  const L = useLeague(); const p = g.s[g.userSide].plan; const set = (x: Partial<typeof p>) => { g.setPlan(x); redraw(); }; const s = g.s[g.userSide]; const field = [...new Set(Object.values(s.on).flat())].sort((x, y) => g.tiredness(y.id) - g.tiredness(x.id)).slice(0, 8);
  return <Panel title="Adjust on the fly"><p className="dim sm">These last for this game only.</p><div className="g2" style={{ marginTop: 8 }}><Slider label="Run or pass" v={p.run} set={(run) => set({ run })} min={10} max={90} lo="Throw it" hi="Pound it" note={`${p.run}% run`} /><Slider label="Tempo" v={p.tempo} set={(tempo) => set({ tempo })} lo="Milk the clock" hi="No huddle" /><Slider label="Deep shots" v={p.deep} set={(deep) => set({ deep })} lo="Short" hi="Over the top" /><Slider label="Fourth-down nerve" v={p.aggr} set={(aggr) => set({ aggr })} lo="Punt" hi="Always go" /><Slider label="Blitz" v={p.blitz} set={(blitz) => set({ blitz })} lo="Sit back" hi="Send everyone" /><Slider label="Rotation" v={p.rot} set={(rot) => set({ rot })} lo="Ironman" hi="Fresh legs" /></div>
    <div className="row" style={{ marginTop: 12 }}><b className="b">Take away the</b>{(['run', 'balanced', 'pass'] as const).map((k) => <button key={k} className={`btn${p.key === k ? ' on' : ''}`} aria-pressed={p.key === k} onClick={() => set({ key: k })}>{k === 'balanced' ? 'Nothing special' : k === 'run' ? 'Run' : 'Pass'}</button>)}</div>
    <h3 style={{ margin: '16px 0 4px' }}>Most tired on the field</h3><ul className="list">{field.map((x) => { const off = s.bench.has(x.id); return <li key={x.id} className="row"><Ovr v={x.ovr} /><span style={{ flex: 1 }}><PLink p={x} /> <span className="dim">{x.pos}, {g.tiredness(x.id)}% tired</span></span><button className={`btn s${off ? ' on' : ''}`} onClick={() => { g.bench(x.id, !off); redraw(); }}>{off ? 'Coming out' : 'Rest him'}</button></li>; })}</ul>
    {s.bench.size > 0 && <p className="sm dim">Resting: {roster(L, L.user).filter((x) => s.bench.has(x.id) && canPlay(x)).map(name).join(', ')}. <button className="link" onClick={() => { [...s.bench].forEach((id) => g.bench(id, false)); redraw(); }}>Send them back in</button></p>}</Panel>;
}
