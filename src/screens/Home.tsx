import { useState, type CSSProperties } from 'react';
import { CheckCircle2, Circle } from 'lucide-react';
import { CONFS, LEVELS, SPRING_WEEKS } from '../engine/data';
import { canPlay, facAvg, me, money, name, programLevel, record, roster, staffSlots, status, statLine, tname } from '../engine/core';
import { teamRatings } from '../engine/depth';
import { openMsgs } from '../engine/events';
import { CAMPS, acceptTransfer, goalStatus, needsPlan, nextGame, odds, oppOf, planLeft, rankOf, runCamp, setCaptains, standings, takeJob } from '../engine/season';
import { signees } from '../engine/recruit';
import type { League } from '../engine/types';
import { prepLeft, staffPrep } from '../engine/help';
import { act, go, kickoff, useLeague, useUI, type Route } from '../store';
import { Badge, Meter, Ovr, Page, Panel, PLink, Stat, Table, TLink, moodColor } from '../ui/kit';
import { MsgCard } from './Inbox';
import { Offers } from './League';

const Todo = ({ items }: { items: [boolean, string, Route][] }) => <ul className="list">{items.map(([d, s, r]) => <li key={s} className="check">{d ? <CheckCircle2 size={18} color="var(--good)" /> : <Circle size={18} color="var(--pylon)" />}<button className="link" style={{ fontWeight: d ? 400 : 600 }} onClick={() => go(r)}>{s}</button></li>)}</ul>;
const NewsPanel = ({ L }: { L: League }) => <Panel title="Around town"><ul className="list">{L.news.slice(0, 9).map((n, i) => <li key={i} className={n.mine ? 'b' : ''} style={{ fontWeight: n.mine ? 500 : 400 }}>{n.text} <span className="sm dim nw">{n.week ? `Wk ${n.week}` : n.year}</span></li>)}</ul></Panel>;
export const Goals = ({ L }: { L: League }) => <Panel title="What they expect"><ul className="list">{(L.wrap?.goals ?? L.goals).map((g) => { const s = L.wrap ? { done: !!g.done, value: g.value ?? '' } : goalStatus(L, g); return <li key={g.id} className="check">{s.done ? <CheckCircle2 size={18} color="var(--good)" /> : <Circle size={18} />}<span style={{ flex: 1 }}>{g.text}<br /><span className="sm dim">{g.who}</span></span><b className="n">{s.value}</b></li>; })}</ul>
  <div className="gap" style={{ marginTop: 12 }}><Meter label="Booster morale" v={me(L).boosters} color={moodColor(me(L).boosters)} /><Meter label="Job security" v={L.trust} color={moodColor(L.trust)} /></div></Panel>;
const MiniTable = ({ L }: { L: League }) => <Panel flush title={<>{CONFS[me(L).conf]}<button className="link" onClick={() => go('standings')}>Standings</button></>}><Table rows={standings(L, me(L).conf)} id={(t) => t.tid} cls={(t, i) => `${t.tid === L.user ? 'me' : ''}${i === 3 ? ' cut' : ''}`} cols={[{ k: 't', h: 'Team', r: (t) => <TLink t={t} /> }, { k: 'c', h: 'Conf', num: true, r: (t) => `${t.cw}-${t.cl}` }, { k: 'o', h: 'All', num: true, r: (t) => record(t) }]} /></Panel>;

function Week({ L }: { L: League }) {
  const { live } = useUI(); const g = nextGame(L); const t = me(L); const ps = roster(L, L.user); const out = ps.filter((p) => !canPlay(p)); const weekOn = L.phase === 'REGULAR' || L.phase === 'PLAYOFFS'; const now = g && g.week === L.week;
  const mine = teamRatings(L, L.user); const open = openMsgs(L); const risk = ps.filter((p) => p.starter && p.fatigue > 45);
  const best = ps.filter((p) => p.gN).sort((a, b) => b.gSum / b.gN - a.gSum / a.gN).slice(0, 5);
  return <div className="page">
    {g ? (() => { const o = oppOf(L, g); const home = g.home === L.user; const p = Math.round(odds(L, L.user, o.tid, g.note ? 0 : home ? 1 : -1) * 100); const r = teamRatings(L, o.tid); const two = [[t, mine.ovr], [o, r.ovr]] as const;
      return <section className="hero duel" style={{ '--c': t.c1, '--d': o.c1 } as CSSProperties}>{two.map(([x, v], i) => <div key={x.tid} className={`tm${i ? '' : ' a'}`} style={{ order: i ? 3 : 1 }}><Badge t={x} s={92} /><div><h2><TLink t={x} full /></h2><p>{record(x)}{x.conf >= 0 ? `, ranked #${rankOf(L, x.tid)}` : ', out of state'}. {v} overall</p></div></div>)}
        <div className="mid" style={{ order: 2 }}><div className="n">{p}%</div><span>chance to win</span></div>
        <div className="foot" style={{ order: 4 }}><b>{g.round ?? `Week ${g.week}`}</b><span>{g.note ?? (home ? 'Home, under your lights' : `Away, at ${o.town}`)}{o.tid === t.rival ? '. Rivalry game' : ''}</span><span style={{ marginLeft: 'auto' }} />{now && weekOn && <><button className="btn" onClick={() => go('gameplan')}>Scouting report</button><button className="btn go" onClick={kickoff}>{live && !live.done ? 'Back to the game' : needsPlan(L) ? 'Set game plan' : 'Kick off'}</button></>}</div></section>; })()
      : <section className="hero one"><div className="tm"><Badge t={t} s={70} /><div><h2>{L.phase === 'PLAYOFFS' ? 'Your season is over' : tname(t)}</h2><p>{record(t)}. The playoffs go on without you. Keep recruiting, or sim ahead to the awards.</p></div></div></section>}
    {open.length > 0 && <MsgCard m={open[0]} />}
    <div className="g3">
      <div className="stack">
        <Panel title="This week"><Todo items={[[open.length === 0, open.length ? `Answer ${open.length} message${open.length > 1 ? 's' : ''}` : 'Inbox is clear', 'inbox'], [L.ap < 2, L.ap >= 2 ? `Spend ${L.ap} attention points on recruits` : 'Recruiting is done for the week', 'recruiting'], [L.plan.focus.length === 3, L.plan.focus.length === 3 ? 'Practice focus is set' : `Pick ${3 - L.plan.focus.length} practice focus player${L.plan.focus.length === 2 ? '' : 's'}`, 'gameplan'], ...(now ? [[planLeft(L).length === 0, planLeft(L).length ? `Set this week's game plan (${planLeft(L).length} left)` : 'Game plan is set', 'gameplan'] as [boolean, string, Route]] : []), [t.staff.every((s) => !s.pts), t.staff.some((s) => s.pts) ? 'Spend coaching skill points' : 'Coaching skills are up to date', 'staff']]} /></Panel>
        <Panel title={<>Availability<button className="link" onClick={() => go('depth')}>Depth chart</button></>}>{out.length || risk.length ? <ul className="list">{out.sort((a, b) => b.ovr - a.ovr).slice(0, 7).map((p) => <li key={p.id} className="row"><Ovr v={p.ovr} /><span style={{ flex: 1 }}><PLink p={p} /> <span className="dim">{p.pos}</span><br /><span className="sm bad">{status(p)}</span></span></li>)}{risk.slice(0, 4).map((p) => <li key={p.id} className="row"><Ovr v={p.ovr} /><span style={{ flex: 1 }}><PLink p={p} /> <span className="dim">{p.pos}</span><br /><span className="sm warn">Worn down: {Math.round(p.fatigue)}% fatigue</span></span></li>)}</ul> : <p className="dim">Everybody is healthy, eligible and fresh.</p>}</Panel>
      </div>
      <div className="stack"><Goals L={L} />{best.length > 0 && <Panel title="Best graded players"><ul className="list">{best.map((p) => <li key={p.id} className="row"><b className="n" style={{ fontSize: 20, width: 30 }}>{Math.round(p.gSum / p.gN)}</b><span style={{ flex: 1 }}><PLink p={p} /> <span className="dim">{p.pos}</span><br /><span className="sm dim">{statLine(p.st, p.pos)}</span></span></li>)}</ul></Panel>}</div>
      <div className="stack"><MiniTable L={L} /><NewsPanel L={L} /></div>
    </div>
  </div>;
}

function Camp({ L }: { L: League }) {
  const t = me(L); const r = teamRatings(L, L.user); const [story, setStory] = useState<string[]>([]); const lead = roster(L, L.user).filter((p) => p.grade >= 11).sort((a, b) => b.r.lea - a.r.lea).slice(0, 9); const caps = roster(L, L.user).filter((p) => p.captain).map((p) => p.id); const pr = me(L).hist.at(-1); const g = nextGame(L)!;
  return <Page title={`${L.year} fall camp`} sub={`${tname(t)}. ${pr ? `Last year: ${pr.w}-${pr.l}, ${pr.result.toLowerCase()}.` : 'Your first camp as head coach.'} You open against ${oppOf(L, g).town}.`} side={<div className="stats"><Stat v={r.ovr} l="Overall" /><Stat v={r.off} l="Offense" /><Stat v={r.def} l="Defense" /><Stat v={`#${rankOf(L, L.user)}`} l="State rank" /></div>}>
    {openMsgs(L).map((m) => <MsgCard key={m.id} m={m} />)}
    {prepLeft(L) && <div className="panel ease"><p>Not sure yet? That is fine. Your staff can make safe choices for whatever is left.</p><button className="btn" data-help="prep" onClick={() => act(staffPrep)}>Let my staff handle it</button></div>}
    <div className="g21"><div className="stack">
      <Panel mark="camp" title={L.campDone ? 'Camp stories' : 'Choose what camp is about'}>{L.campDone ? <ul className="list">{(story.length ? story : L.news.filter((n) => n.year === L.year && n.week === 0 && n.mine).map((n) => n.text)).map((s) => <li key={s}>{s}</li>)}</ul> : <div className="opts" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(210px,1fr))' }}>{(Object.keys(CAMPS) as (keyof typeof CAMPS)[]).map((k) => <button className="opt" key={k} onClick={() => act((l) => { setStory(runCamp(l, k)); })}><b>{CAMPS[k].name}</b><span>{CAMPS[k].desc}</span></button>)}</div>}</Panel>
      <Panel mark="captains" title={`Captains (${caps.length} of 3)`}><p className="dim sm">Captains steady the team on game day. Pick your best leaders.</p><div className="opts" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))', marginTop: 8 }}>{lead.map((p) => <button key={p.id} className={`opt${p.captain ? ' on' : ''}`} aria-pressed={!!p.captain} disabled={!p.captain && caps.length >= 3} onClick={() => act((l) => setCaptains(l, p.captain ? caps.filter((x) => x !== p.id) : [...caps, p.id]))}><b>{name(p)}</b><span>{p.pos}, {p.ovr} OVR. Leadership {p.r.lea}</span></button>)}</div></Panel></div>
      <div className="stack"><Panel title="Before week 1"><Todo items={[[L.campDone, 'Run camp', 'home'], [caps.length === 3, 'Name three captains', 'home'], [Object.keys(t.depth).length > 0, 'Look over the depth chart (optional)', 'depth'], [(t.fam[t.plan.off] ?? 0) > 60, 'Check your schemes', 'gameplan'], [t.staff.every((s) => !s.pts), 'Spend coaching skill points', 'staff']]} /></Panel><Goals L={L} /></div></div>
  </Page>;
}

function Wrap({ L }: { L: League }) {
  const w = L.wrap!; const t = me(L); const s = L.summaries.at(-1)!; const lv = programLevel(L);
  return <Page title={`${L.year}: ${s.myRec}, ${s.myResult.toLowerCase()}`} sub={`${tname(L.teams[s.champ])} won state, ${s.score} over ${L.teams[s.runner].town}.`} side={<div className="stats"><Stat v={<>{w.prestigeFrom} <span className="dim" style={{ fontSize: 18 }}>to</span> <span className={w.prestigeTo >= w.prestigeFrom ? 'good' : 'bad'}>{w.prestigeTo}</span></>} l="Prestige" /><Stat v={`+${w.xp}`} l="Program XP" /><Stat v={`Level ${lv}`} l={LEVELS[lv - 1].name} /></div>}>
    {w.fired && <Panel title="You have been let go"><p>The principal shook your hand and thanked you for your time. These schools still want to talk. You keep your coaching level and your career record.</p></Panel>}
    {w.jobs.length > 0 && <Panel title={w.fired ? 'Pick a new job' : 'Other schools are calling'}><div className="opts" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(250px,1fr))' }}>{w.jobs.map((id) => { const x = L.teams[id]; return <button className="opt" key={id} onClick={() => act((l) => takeJob(l, id))}><div className="row"><Badge t={x} s={40} /><b>{tname(x)}</b></div><span>{record(x)} this year. Prestige {Math.round(x.prestige)}, facilities {facAvg(x).toFixed(1)}, {x.size}, {CONFS[x.conf]}.</span></button>; })}</div>{!w.fired && <p className="sm dim" style={{ marginTop: 8 }}>Or stay, and begin spring at {t.town}.</p>}</Panel>}
    <div className="g21"><div className="stack"><Panel flush title="State awards"><Table rows={w.awards} id={(a) => a.name} cls={(a) => (a.tid === L.user ? 'me' : undefined)} cols={[{ k: 'n', h: 'Award', r: (a) => <b className="b">{a.name}</b> }, { k: 'p', h: 'Player', r: (a) => <>{L.players[a.pid] ? <PLink p={L.players[a.pid]} /> : a.pname} <span className="dim">{a.pos}</span></> }, { k: 't', h: 'School', r: (a) => <TLink t={L.teams[a.tid]} /> }, { k: 's', h: 'Season', r: (a) => <span className="sm">{a.note}</span> }]} /></Panel>
      <Panel flush title="Your seniors' college offers"><Offers offers={w.offers} /></Panel>
      <Panel flush title={`All-Conference, ${CONFS[t.conf]}`}><Table rows={w.allConf} sort="n" id={(a) => a.pid} cls={(a) => (a.tid === L.user ? 'me' : undefined)} cols={[{ k: 'n', h: 'Team', v: (a) => a.name, r: (a) => a.name.replace('All-Conference ', '') }, { k: 'o', h: 'Pos', v: (a) => a.pos, r: (a) => a.pos }, { k: 'p', h: 'Player', r: (a) => (L.players[a.pid] ? <PLink p={L.players[a.pid]} /> : a.pname) }, { k: 't', h: 'School', v: (a) => L.teams[a.tid].town, r: (a) => L.teams[a.tid].town }]} /></Panel></div>
      <div className="stack"><Goals L={L} /><Panel title="Program XP"><ul className="list">{w.xpLines.map((x) => <li key={x}>{x}</li>)}</ul></Panel>{w.notes.length > 0 && <Panel title="Also"><ul className="list">{w.notes.map((x) => <li key={x}>{x}</li>)}</ul></Panel>}</div></div>
  </Page>;
}

function Spring({ L }: { L: League }) {
  const t = me(L); const open = openMsgs(L); const missing = staffSlots(L).filter((r) => !t.staff.some((s) => s.role === r)); const exp = t.staff.filter((s) => s.role !== 'HC' && s.years <= 0); const sg = signees(L);
  return <Page title={`Spring, week ${L.springWeek} of ${SPRING_WEEKS}`} sub="Seniors have graduated. Fix the staff, spend the budget and close on the eighth graders before enrollment day." side={<div className="stats"><Stat v={money(t.cash)} l="Budget" cls={t.cash < 0 ? 'bad' : ''} /><Stat v={L.ap} l="Attention points" /><Stat v={sg.length} l="Commits" /></div>}>
    {open.map((m) => <MsgCard key={m.id} m={m} />)}
    <div className="g3"><Panel title="Spring checklist"><Todo items={[[!exp.length, exp.length ? `Re-sign ${exp.length} assistant${exp.length > 1 ? 's' : ''} or lose them` : 'Staff commitments are settled', 'staff'], [!missing.length, missing.length ? `Hire: ${missing.join(', ')}` : 'Every staff job is filled', 'staff'], [L.fundraised, 'Run the fundraising drive', 'program'], [t.cash < 9000, 'Invest in facilities and equipment', 'program'], [L.ap < 2, L.ap >= 2 ? `Spend ${L.ap} attention points` : 'Recruiting is done for the week', 'recruiting']]} /></Panel>
      <Panel title="Transfers asking in">{L.portal.length ? <ul className="list">{L.portal.map((x) => { const p = L.players[x.pid]; return p && <li key={x.pid} className="row"><Ovr v={p.ovr} /><span style={{ flex: 1 }}><PLink p={p} /> <span className="dim">{p.pos}, from {L.teams[p.tid].town}</span><br /><span className="sm dim">{x.why} GPA {p.gpa.toFixed(2)}</span></span><button className="btn s" onClick={() => act((l) => acceptTransfer(l, x.pid))}>Accept</button></li>; })}</ul> : <p className="dim">Nobody is asking right now. Winning programs hear from more families.</p>}</Panel>
      <NewsPanel L={L} /></div>
  </Page>;
}
function Summer({ L }: { L: League }) {
  const s = L.summer!; const up = s.gains.filter((g) => L.players[g.id]);
  return <Page title={`Summer ${L.year + 1}`} sub={`${s.signed.length} recruit${s.signed.length === 1 ? '' : 's'} enrolled, along with ${s.walkons} walk-on${s.walkons === 1 ? '' : 's'}. Everyone is a grade older.`} side={<div className="stats"><Stat v={teamRatings(L, L.user).ovr} l="Team overall" /><Stat v={`#${rankOf(L, L.user)}`} l="State rank" /></div>}>
    <div className="g2"><Panel flush title="Offseason growth"><Table rows={up} sort="-g" limit={18} id={(g) => g.id} cols={[{ k: 'p', h: 'Player', v: (g) => L.players[g.id].last, r: (g) => <><PLink p={L.players[g.id]} /> <span className="dim">{L.players[g.id].pos}</span></> }, { k: 'f', h: 'Was', num: true, v: (g) => g.from, r: (g) => g.from }, { k: 't', h: 'Now', num: true, v: (g) => g.to, r: (g) => <Ovr v={g.to} /> }, { k: 'g', h: 'Change', num: true, v: (g) => g.to - g.from, r: (g) => <b className={g.to >= g.from ? 'good' : 'bad'}>{g.to - g.from > 0 ? '+' : ''}{g.to - g.from}</b> }]} /></Panel>
      <div className="stack"><Panel flush title="Your freshman class"><Table empty="No recruits signed this year." rows={s.signed.map((id) => L.players[id]).filter(Boolean)} sort="-o" id={(p) => p.id} cols={[{ k: 'p', h: 'Player', r: (p) => <PLink p={p} /> }, { k: 'pos', h: 'Pos', r: (p) => p.pos }, { k: 'o', h: 'Now', num: true, v: (p) => p.ovr, r: (p) => <Ovr v={p.ovr} /> }, { k: 'x', h: 'Potential', num: true, v: (p) => p.pot, r: (p) => p.pot }]} /></Panel>
        {s.left.length > 0 && <Panel title="Losses and setbacks"><ul className="list">{s.left.map((x) => <li key={x}>{x}</li>)}</ul></Panel>}</div></div>
  </Page>;
}
export function HomeScreen() { const L = useLeague(); switch (L.phase) { case 'PRESEASON': return <Camp L={L} />; case 'WRAPUP': return <Wrap L={L} />; case 'SPRING': return <Spring L={L} />; case 'SUMMER': return <Summer L={L} />; default: return <Week L={L} />; } }
