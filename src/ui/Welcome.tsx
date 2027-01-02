import { me, name, roster, tname } from '../engine/core';
import { guide } from '../engine/help';
import { nextGame, oppOf, rankOf } from '../engine/season';
import type { League } from '../engine/types';
import { markTip } from '../tutorial';
import { act, go } from '../store';
import { Badge, Modal } from './kit';

export const isNew = (L: League) => L.career.seasons === 0 && L.phase === 'PRESEASON' && !L.summaries.length && !L.tips?.done.includes('hello');
/** The first thing a new coach sees: the town, a few faces, and what comes next. */
export function Welcome({ L }: { L: League }) {
  const t = me(L); const ps = [...roster(L, L.user)].sort((a, b) => b.ovr - a.ovr); const star = ps[0]; const lead = [...ps].filter((p) => p !== star && p.grade >= 11).sort((a, b) => b.r.lea - a.r.lea)[0]; const g = nextGame(L); const rank = rankOf(L, L.user); const who = guide(L); const last = L.coachName.split(' ').at(-1);
  const close = (tips: boolean) => { act((l) => { markTip(l, 'hello'); l.tips!.off = !tips; }); go('home'); };
  const mood = L.mode === 'underdog' ? 'Nobody expects much from us yet, so every win will feel big.' : L.mode === 'powerhouse' ? 'This town loves its football and expects to win. You have the players to do it.' : 'We are a solid program with room to grow, and folks here are patient.';
  return <Modal label="Welcome" onClose={() => close(true)}><div className="hello" ><Badge t={t} s={92} /><div><h1>Meet the {t.mascot}, Coach {last}</h1><p>Everyone in {t.town} is glad you are here. {mood}</p></div></div>
    <div className="faces">{star && <div><span className="sm dim">Your best player</span><b>{name(star)}</b><span>{star.pos}, number {star.num}</span></div>}{lead && <div><span className="sm dim">A natural leader</span><b>{name(lead)}</b><span>{lead.pos}, number {lead.num}</span></div>}<div><span className="sm dim">Your rival</span><b>{tname(L.teams[t.rival])}</b><span>You meet in week 10</span></div>{g && <div><span className="sm dim">First game</span><b>{oppOf(L, g).town}</b><span>You start ranked {rank} of 32</span></div>}</div>
    <div><h2>How it works</h2><ol className="steps"><li><b>Get ready.</b> Camp takes a few choices, and your staff can help with all of them.</li><li><b>Play on Friday.</b> You watch the game and make the big calls. You never need fast fingers.</li><li><b>Build.</b> Recruit, help players grow and come back better next year.</li></ol><p className="dim" style={{ marginTop: 8 }}>You do not need to know football. {who} will explain things as they come up, and there is no clock on you between plays or between weeks.</p></div>
    <div className="row"><button className="btn go" onClick={() => close(true)}>Show me around</button><button className="btn" onClick={() => close(false)}>I know my way around</button></div></Modal>;
}
