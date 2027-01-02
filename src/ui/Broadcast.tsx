import { lookOf, venue } from '../engine/school';
import { useEffect, type CSSProperties } from 'react';
import type { GameSim } from '../engine/sim';
import type { PlayLog, Team } from '../engine/types';
import { Badge } from './kit';

export interface Shout { id: number; text: string; sub: string; t: Team; win: boolean }
/** The headline that sweeps across the field after something big. */
export function shoutFor(plays: PlayLog[], g: GameSim): Omit<Shout, 'id'> | null {
  const p = [...plays].reverse().find((x) => ['td', 'fg', 'turnover', 'sack', 'conv'].includes(x.kind) || /SAFETY/.test(x.text)); if (!p) return null;
  const O = g.s[p.off].t; const D = g.s[1 - p.off].t; const good = (t: Team) => t.tid === g.L.user;
  if (p.kind === 'td') return { text: 'Touchdown', sub: O.town, t: O, win: good(O) };
  if (/SAFETY/.test(p.text)) return { text: 'Safety', sub: D.town, t: D, win: good(D) };
  if (p.kind === 'fg') return /GOOD/.test(p.text) ? { text: 'Field goal', sub: O.town, t: O, win: good(O) } : { text: 'No good', sub: `${O.town} misses`, t: O, win: false };
  if (p.kind === 'turnover') return { text: /INTERCEPTED/.test(p.text) ? 'Interception' : /^Stopped/.test(p.text) ? 'Stopped' : 'Fumble', sub: `${D.town} ball`, t: D, win: good(D) };
  if (p.kind === 'sack') return { text: 'Sacked', sub: `Loss of ${-p.gain}`, t: D, win: false };
  return /Two-point.*GOOD/.test(p.text) ? { text: 'Two points', sub: O.town, t: O, win: good(O) } : null;
}
export const ShoutCard = ({ s }: { s: Shout }) => <div className={`shout${s.text === 'Touchdown' ? ' big' : ''}`} style={{ '--c': s.t.c1 } as CSSProperties}><Badge t={s.t} s={64} /><div><b>{s.text}</b><span>{s.sub}</span></div></div>;

/** The two schools slam together before kickoff. Click to skip. */
export function Intro({ g, onDone }: { g: GameSim; onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 3000); return () => clearTimeout(t); }, []);
  return <button className="intro" onClick={onDone} aria-label="Skip the introduction">
    {([1, 0] as const).map((i) => { const t = g.s[i].t; return <span key={i} className={`half ${i ? 'l' : 'r'}`} style={{ '--c': t.c1 } as CSSProperties}><Badge t={t} s={120} /><b>{t.town}</b><i>{t.mascot}, {t.w}-{t.l}</i></span>; })}
    <span className="when">{g.game.round ?? `Week ${g.game.week}`}. {g.game.note ?? `Under the lights ${lookOf(g.s[0].t).stadium ? 'at' : 'in'} ${venue(g.s[0].t)}`}</span></button>;
}
