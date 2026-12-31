import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { me } from '../engine/core';
import type { League } from '../engine/types';
import { celebrate, useUI } from '../store';
import { Badge } from './kit';
import { still } from './motion';

const chapter = (L: League): [string, string] => {
  const s = L.summaries.at(-1);
  switch (L.phase) {
    case 'PRESEASON': return [`${L.year} fall camp`, 'A new season starts here']; case 'REGULAR': return [`Week ${L.week}`, L.week === 10 ? 'Rivalry week' : 'Back to work'];
    case 'PLAYOFFS': return [['District semifinals', 'District finals', 'Regional finals', 'State championship'][L.week - 11] ?? 'Playoffs', 'Win or go home']; case 'WRAPUP': return ['Season awards', s ? `You finished ${s.myRec}` : ''];
    case 'SPRING': return [`Spring, week ${L.springWeek}`, 'Build next year\'s team']; default: return ['Summer', 'Everyone comes back bigger'];
  }
};
/** A curtain in school colors that sweeps by when the calendar moves. It never blocks a click. */
export function Chapter({ L }: { L: League }) {
  const key = `${L.year}:${L.phase}:${L.week}:${L.springWeek}`; const last = useRef(key); const [show, setShow] = useState<{ key: string; t: [string, string] } | null>(null);
  useEffect(() => {
    if (last.current === key) return; const phase = last.current.split(':')[1]; last.current = key; const s = L.summaries.at(-1);
    if (L.phase === 'WRAPUP' && phase !== 'WRAPUP' && s?.champ === L.user) { celebrate('State champions', `${me(L).town} wins it all, ${s.score}`); return; }
    if (still()) return; setShow({ key, t: chapter(L) }); const t = setTimeout(() => setShow(null), 1500); return () => clearTimeout(t);
  }, [key]);
  return show && <div className="chapter" key={show.key} aria-hidden="true"><i /><i /><i /><div><Badge t={me(L)} s={84} /><b>{show.t[0]}</b><span>{show.t[1]}</span></div></div>;
}
/** Confetti and a headline for the best moments: a commitment, a new program level, a state title. */
export function Party({ L }: { L: League }) {
  const { party } = useUI(); if (!party) return null; const t = me(L); const cols = [t.c1, t.c2, '#ffffff', '#f2c230'];
  return <div className="party" key={party.id} role="status">{!still() && Array.from({ length: 60 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 101}%`, background: cols[i % 4], animationDelay: `${(i * 53) % 900}ms`, animationDuration: `${1700 + ((i * 71) % 1300)}ms`, width: 7 + (i % 4) * 3 }} />)}<div style={{ '--c': t.c1 } as CSSProperties}><Badge t={t} s={84} /><b>{party.title}</b><span>{party.sub}</span></div></div>;
}
