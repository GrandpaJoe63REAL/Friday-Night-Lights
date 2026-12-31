import { GUIDE, WORDS } from '../tutorial';
import { act, go, useLeague } from '../store';
import { Page, Panel } from '../ui/kit';

export function TipsScreen() {
  const L = useLeague(); const on = !L.tips?.off;
  return <Page title="Tips" sub="How the game works, one screen at a time." side={<div className="row"><button className={`btn${on ? ' on' : ''}`} aria-pressed={on} onClick={() => act((l) => { l.tips = { ...(l.tips ?? { done: [] }), off: on }; return on ? 'Tips are off.' : 'Tips are on.'; })}>{on ? 'Tutorial tips are on' : 'Tutorial tips are off'}</button><button className="btn" onClick={() => { act((l) => { l.tips = { done: [], again: true }; return 'The tutorial starts over from where you are now.'; }); go('home'); }}>Restart the tutorial</button></div>}>
    <div className="g21"><div className="g2" style={{ alignContent: 'start' }}>{GUIDE.map((s) => <Panel key={s.route} title={<>{s.name}<button className="link" onClick={() => go(s.route)}>Open</button></>}><ul className="list">{s.tips.map((x) => <li key={x}>{x}</li>)}</ul></Panel>)}</div>
      <Panel title="Words to know"><ul className="list">{WORDS.map(([w, d]) => <li key={w}><b className="b">{w}</b><br /><span className="dim">{d}</span></li>)}</ul></Panel></div>
  </Page>;
}
