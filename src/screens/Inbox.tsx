import { answer } from '../engine/events';
import type { Msg, Pos } from '../engine/types';
import { act, openPlayer, useLeague } from '../store';
import { DepthSpot } from '../ui/DepthSpot';
import { Page, Panel } from '../ui/kit';

export const MsgCard = ({ m }: { m: Msg }) => {
  const L = useLeague(); const fresh = m.year === L.year && L.week - m.week <= 1; const shown = (m.options && !m.outcome) || fresh ? [m.pid, ...(m.pids ?? [])].map((id) => L.players[id ?? -1]).filter((p) => p?.tid === L.user) : [];
  return <Panel><div className="gap"><div><h3>{m.title}</h3><span className="sm dim">{m.from}, {m.year}{m.week ? `, week ${m.week}` : ''}</span></div><p>{m.body} {m.pid !== undefined && L.players[m.pid] && !shown.length && <button className="link sm" onClick={() => openPlayer(m.pid!)}>See player</button>}</p>
    {shown.map((p) => <DepthSpot key={p.id} p={p} move={!m.outcome && m.kind === 'poswitch' ? (m.data!.pos as Pos) : undefined} />)}
    {m.outcome ? <p className="b">{m.outcome}</p> : m.options && <div className="opts" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))' }}>{m.options.map((o) => <button className="opt" key={o.id} onClick={() => act((l) => answer(l, m.id, o.id))}><b>{o.label}</b><span>{o.detail}</span></button>)}</div>}</div></Panel>;
};
export function InboxScreen() {
  const L = useLeague(); const open = L.inbox.filter((m) => m.options && !m.outcome); const rest = L.inbox.filter((m) => !open.includes(m)).slice(0, 30);
  return <Page title="Inbox" sub={open.length ? `${open.length} waiting on your answer.` : 'Nothing is waiting on you.'}>{open.map((m) => <MsgCard key={m.id} m={m} />)}{rest.length > 0 && <h2>Earlier</h2>}{rest.map((m) => <MsgCard key={m.id} m={m} />)}</Page>;
}
