import { useEffect, useState, type CSSProperties } from 'react';
import { BarChart3, BookOpen, Building2, CalendarDays, ClipboardList, Home, Inbox as InboxIcon, Lightbulb, ListOrdered, Menu, Megaphone, MoreHorizontal, Settings, Shirt, Trophy, UserCog, Users } from 'lucide-react';
import { boot, dropGame, go, kickoff, act, openBox, openPlayer, useUI, type Route } from './store';
import { me, record } from './engine/core';
import { unfinished } from './engine/todo';
import { PLAN_PARTS, advance, finishWeek, needsPlan, planLeft, userGame } from './engine/season';
import type { League, Phase } from './engine/types';
import { SPRING_WEEKS } from './engine/data';
import { Badge } from './ui/kit';
import { Title } from './screens/Title';
import { HomeScreen } from './screens/Home';
import { InboxScreen } from './screens/Inbox';
import { DepthScreen, PlayerModal, RosterScreen, TeamScreen } from './screens/Roster';
import { GamePlanScreen } from './screens/GamePlan';
import { RecruitingScreen } from './screens/Recruiting';
import { ProgramScreen, StaffScreen } from './screens/Program';
import { BoxModal, HistoryScreen, ScheduleScreen, StandingsScreen, StatsScreen } from './screens/League';
import { GameScreen } from './screens/GameDay';
import { OptionsScreen } from './screens/Options';
import { TipsScreen } from './screens/Tips';
import { TipCard } from './ui/TipCard';
import { School } from 'lucide-react';
import { SchoolScreen } from './screens/School';
import { Welcome, isNew } from './ui/Welcome';
import { Portrait } from './ui/Portrait';
import { Signing, isSigning } from './ui/Signing';
import { learning } from './engine/help';
import { Chapter, Party } from './ui/Overlays';
import { loadMotion } from './ui/motion';

const NAV: ([Route, string, typeof Home] | null)[] = [
  ['home', 'Office', Home], ['inbox', 'Inbox', InboxIcon], null,
  ['roster', 'Roster', Users], ['depth', 'Depth chart', ListOrdered], ['gameplan', 'Game plan', ClipboardList], ['recruiting', 'Recruiting', Megaphone], ['staff', 'Staff', UserCog], ['program', 'Program', Building2], ['school', 'Your school', School], null,
  ['schedule', 'Schedule', CalendarDays], ['standings', 'Standings', Trophy], ['stats', 'Stats and awards', BarChart3], ['history', 'History', BookOpen], ['tips', 'Tips', Lightbulb], ['options', 'Options', Settings],
];
const LATER_NAV: Route[] = ['program', 'school', 'schedule', 'standings', 'stats', 'history'];
const PHASES: [Phase, string][] = [['PRESEASON', 'Camp'], ['REGULAR', 'Season'], ['PLAYOFFS', 'Playoffs'], ['WRAPUP', 'Awards'], ['SPRING', 'Spring'], ['SUMMER', 'Summer']];

const skipTo = (L: League, stop: (L: League) => boolean) => { let n = 0; while (!stop(L) && n++ < 16) finishWeek(L); };
function PlayButton({ L, live }: { L: League; live: boolean }) {
  const [open, setOpen] = useState(false); const season = L.phase === 'REGULAR' || L.phase === 'PLAYOFFS'; const g = season && userGame(L);
  useEffect(() => { if (!open) return; const f = () => setOpen(false); addEventListener('click', f); return () => removeEventListener('click', f); }, [open]);
  if (live) return <button className="btn go" onClick={() => go('game')}>Back to the game</button>;
  const run = (f: (L: League) => void) => { dropGame(); act(f); go('home'); };
  if (!season) {
    const label = { PRESEASON: 'Start the season', WRAPUP: L.wrap?.fired ? 'Pick a new job' : 'Begin spring', SPRING: L.springWeek >= SPRING_WEEKS ? 'Finish spring' : `Spring week ${L.springWeek + 1}`, SUMMER: `Open ${L.year + 1} camp`, REGULAR: '', PLAYOFFS: '' }[L.phase];
    return <button className="btn go" disabled={!!L.wrap?.fired && L.phase === 'WRAPUP'} onClick={() => run(advance)}>{label}</button>;
  }
  return (
    <div style={{ position: 'relative', display: 'flex', gap: 6 }}>
      {g ? <button className="btn go" onClick={kickoff}>{needsPlan(L) ? `Set game plan, ${PLAN_PARTS.length - planLeft(L).length} of ${PLAN_PARTS.length}` : `Play week ${L.week}`}</button> : <button className="btn go" onClick={() => run(finishWeek)}>Sim week {L.week}</button>}
      <button className="btn" aria-haspopup="menu" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>Sim</button>
      {open && <div className="panel gap" role="menu" style={{ position: 'absolute', right: 0, top: 48, width: 240, zIndex: 30, boxShadow: '0 10px 30px rgba(0,0,0,.3)' }}>
        <button className="btn" role="menuitem" onClick={() => run((l) => finishWeek(l))}>One week</button>
        {L.phase === 'REGULAR' && <button className="btn" role="menuitem" onClick={() => run((l) => skipTo(l, (x) => x.phase !== 'REGULAR'))}>To the playoffs</button>}
        <button className="btn" role="menuitem" onClick={() => run((l) => skipTo(l, (x) => x.phase === 'WRAPUP'))}>To season's end</button>
        <span className="sm dim">Your coordinators make the calls in simmed games. If you skip the game plan, they use a basic one.</span>
      </div>}
    </div>
  );
}

export function App() {
  const ui = useUI(); const { L } = ui; const [menu, setMenu] = useState(false); const [more, setMore] = useState(false);
  useEffect(() => { loadMotion(); void boot(); let t = null; try { t = localStorage.getItem('fnl-theme'); } catch { /* storage can be blocked */ } if (t) document.documentElement.dataset.theme = t; }, []);
  useEffect(() => setMenu(false), [ui.route]);
  if (!ui.ready) return null;
  if (!L) return <><Title />{ui.toast && <div className="toast" role="status">{ui.toast.text}</div>}</>;
  const t = me(L); const todo = unfinished(L); const at = PHASES.findIndex(([p]) => p === L.phase); const route = ui.route === 'game' && !ui.live ? 'home' : ui.route;
  // A new coach meets the everyday screens first. The record books wait until week 2, or a click on "More".
  const fold = learning(L) && !more && L.career.seasons === 0 && L.week < 2 && ['PRESEASON', 'REGULAR'].includes(L.phase) && !LATER_NAV.includes(route);
  const Screen = { home: HomeScreen, inbox: InboxScreen, roster: RosterScreen, depth: DepthScreen, gameplan: GamePlanScreen, recruiting: RecruitingScreen, staff: StaffScreen, program: ProgramScreen, school: SchoolScreen, schedule: ScheduleScreen, standings: StandingsScreen, stats: StatsScreen, history: HistoryScreen, team: TeamScreen, game: GameScreen, options: OptionsScreen, tips: TipsScreen }[route];
  const left = (r: Route) => todo.filter((x) => x.route === r).length;
  return (
    <div className="shell" style={{ '--team': t.c1, '--team2': t.c2 } as CSSProperties}>
      {menu && <div className="veil" style={{ zIndex: 45 }} onClick={() => setMenu(false)} />}
      <aside className={`side${menu ? ' open' : ''}`}>
        <div className="id"><Badge t={t} s={46} /><div><b>{t.town} {t.mascot}</b><span>Coach {L.coachName.split(' ').slice(-1)[0]}, {record(t)}</span></div>{L.coach && <Portrait look={L.coach.look} s={44} c={t.c1} c2={t.c2} />}</div>
        {todo.length > 0 ? <section className="todo" aria-label="Still to do"><h2>Still to do<span>{todo.length}</span></h2><ul>{todo.map((x) => <li key={x.text}><button onClick={() => { setMenu(false); go(x.route); }}>{x.text}</button></li>)}</ul></section> : <p className="todo ok">All caught up</p>}
        <nav aria-label="Main">{NAV.map((x, i) => x && fold && LATER_NAV.includes(x[0]) ? null : x ? <button key={x[0]} data-r={x[0]} aria-current={route === x[0] ? 'page' : undefined} onClick={() => go(x[0])}>{(() => { const I = x[0] === 'roster' ? Shirt : x[2]; return <I size={18} />; })()}{x[1]}{left(x[0]) > 0 ? <span className="due" aria-label={`${left(x[0])} to do`}>{left(x[0])}</span> : x[0] === 'recruiting' && L.ap > 0 && L.phase !== 'WRAPUP' && L.phase !== 'SUMMER' && <span className="pill" style={{ color: '#123725', background: '#dfeee2', borderColor: 'transparent' }} title="Attention points left">{L.ap}</span>}</button> : <div key={i} className="sep" />)}{fold && <button onClick={() => setMore(true)}><MoreHorizontal size={18} />More screens</button>}</nav>
      </aside>
      <main>
        <div className="top"><button className="btn mob" aria-label={`Menu${todo.length ? `, ${todo.length} things to do` : ''}`} onClick={() => setMenu(true)}><Menu size={18} />{todo.length > 0 && <span className="due">{todo.length}</span>}</button><b className="n" style={{ fontSize: 20 }}>{L.year}</b>
          <div className="phase">{PHASES.map(([p, l], i) => <span key={p} className={i === at ? 'on' : i < at ? 'past' : ''}>{l}{i === at && (p === 'REGULAR' || p === 'PLAYOFFS') ? `, week ${L.week}` : i === at && p === 'SPRING' ? `, week ${L.springWeek}` : ''}</span>)}</div>
          <div className="go">{!ui.saveOk && <span className="warn sm">Not saving here. Copy your save in Options.</span>}<PlayButton L={L} live={!!ui.live && !ui.live.done} /></div>
        </div>
        <Screen />
        {!isNew(L) && <TipCard />}
      </main>
      {ui.box !== null && <BoxModal id={ui.box} onClose={() => openBox(null)} />}
      {ui.player !== null && <PlayerModal id={ui.player} onClose={() => openPlayer(null)} />}
      {isSigning(L) ? <Signing L={L} /> : isNew(L) && <Welcome L={L} />}
      <Chapter L={L} /><Party L={L} />
      {ui.toast && <div className="toast" role="status" key={ui.toast.id}>{ui.toast.text}</div>}
    </div>
  );
}
