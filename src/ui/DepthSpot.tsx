import { ListOrdered } from 'lucide-react';
import { effAt, gradeName, me, name, status } from '../engine/core';
import { POS_NAME } from '../engine/data';
import { roleIfMoved, roleOf, sideOfSpot, spotsFor, type Role } from '../engine/lineup';
import type { Player, Pos } from '../engine/types';
import { openPlayer, openSpot, useLeague } from '../store';
import { Ovr } from './kit';
import { Face } from './Lineup';

const nth = (n: number) => (n === 1 ? 'First' : n === 2 ? 'Second' : n === 3 ? 'Third' : `${n}th`);
const short = (p: Player) => `${p.first[0]}. ${p.last}`;
const list = (a: string[]) => a.join(' and ');
/** The role in a few words, such as "Starts at RG" or "First backup at QB". */
export const roleTitle = (r: Role) => r.starts.length ? `${r.out ? 'Usually starts' : 'Starts'} at ${list(r.starts.map((x) => x.id))}` : r.backup && r.backup.line > 0 ? `${nth(r.backup.line)} backup at ${r.backup.pos}` : 'Not on the depth chart';

/** A player's place on the depth chart: who they are, a small map of the formation, and what happens if they sit. */
export function DepthSpot({ p, move, bare }: { p: Player; move?: Pos; bare?: boolean }) {
  const L = useLeague(); const t = me(L); const r = roleOf(L, p); const main = r.starts[0] ?? r.backup?.spot; const side = main ? sideOfSpot(main) : 'off'; const spots = spotsFor(t.plan, side); const at = r.starts[0]?.pos ?? p.pos; const v = (x: Player, pos: Pos) => Math.round(effAt(x, pos)); const moved = move ? roleIfMoved(L, p, move) : null;
  const note = r.starts.length ? (r.next.length ? `${r.out ? 'Filling in' : 'Next in line'}: ${r.next.map((n) => `${short(n.p)}, ${v(n.p, n.pos)} at ${n.pos}`).join('; ')}.` : 'There is no one else ready to play this spot.') : r.backup?.ahead ? `Closest starter to pass: ${short(r.backup.ahead)}, ${v(r.backup.ahead, p.pos)}${r.backup.spot ? ` at ${r.backup.spot.id}` : ''}.` : '';
  return <div className={`spot${bare ? ' bare' : ''}`}>
    {!bare && <button className="spot-face" aria-label={`Open ${name(p)}`} onClick={() => openPlayer(p.id)}><Face L={L} p={p} c={t.c1} c2={t.c2} /></button>}
    <div className="spot-what">{!bare && <span><button className="link" onClick={() => openPlayer(p.id)}>{name(p)}</button> <span className="dim">{gradeName(p.grade)}, {POS_NAME[p.pos].toLowerCase()}</span></span>}
      <b className="spot-role"><Ovr v={v(p, at)} />{roleTitle(r)}</b>{r.out && <span className="bad sm">{status(p)}</span>}<span className="sm">{note}</span>{moved && <span className="sm"><b className="b">After a move to {move}:</b> {roleTitle(moved.role).replace(/^./, (x) => x.toLowerCase())}, playing at {v(moved.p, move!)}.</span>}</div>
    {side !== 'st' && <svg className="spot-map" viewBox="0 0 132 70" aria-hidden="true"><rect width="132" height="70" rx="7" fill="#1d6540" /><path d="M0 24H132M0 47H132" stroke="#fff" strokeOpacity=".2" />{spots.map((x) => { const on = r.starts.some((y) => y.id === x.id); const near = !r.starts.length && x.pos === p.pos; const rows = side === 'off' ? 2 : 3; const cy = rows === 2 ? [22, 49][x.row - 1] : [13, 35, 57][x.row - 1]; const cx = 9 + (x.col - 1) * 11.4; return <circle key={x.id} cx={cx} cy={cy} r={on ? 7.5 : 4.5} fill={on ? '#f2c230' : near ? 'none' : '#fff'} fillOpacity={on || near ? 1 : 0.6} stroke={on ? '#fff' : near ? '#f2c230' : 'none'} strokeWidth="2" />; })}</svg>}
    {main && <button className="btn s" onClick={() => openSpot(side, main.id)}><ListOrdered size={15} />Depth chart</button>}
  </div>;
}
