import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { BACKGROUNDS, LOOKS, VOWS, director, makeVow, type Vow } from '../engine/coach';
import { me } from '../engine/core';
import type { League } from '../engine/types';
import { markTip } from '../tutorial';
import { act } from '../store';
import { Badge } from './kit';
import { still } from './motion';
import { CoachArt } from './Portrait';

export const isSigning = (L: League) => !!L.coach && L.career.seasons === 0 && L.phase === 'PRESEASON' && !L.tips?.done.includes('signed');
type Step = { shot: 'arrive' | 'office' | 'paper' | 'shake'; who?: 'ad' | 'you'; text: string; ask?: boolean };

/** Types a line out. Screen readers get the whole line at once. */
function Line({ text, full, onFull }: { text: string; full: boolean; onFull: () => void }) {
  const [n, setN] = useState(0);
  useEffect(() => { if (full) return; if (n >= text.length) { onFull(); return; } const t = setTimeout(() => setN(n + 1), 24); return () => clearTimeout(t); }, [n, full]);
  return <p><span className="sr">{text}</span><span aria-hidden="true">{full ? text : text.slice(0, n)}<span style={{ opacity: 0 }}>{full ? '' : text.slice(n)}</span></span></p>;
}
const School = ({ L }: { L: League }) => { const t = me(L); return <svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <rect width="1200" height="600" fill="#f3b27a" /><rect width="1200" height="230" fill="#7d86b8" /><rect y="150" width="1200" height="120" fill="#c58f9c" opacity=".7" /><circle cx="930" cy="250" r="70" fill="#ffe2a8" />
  <path d="M0 330Q300 250 620 320T1200 300V420H0z" fill="#6b6f8e" /><g fill="#2f5d45"><circle cx="90" cy="350" r="62" /><circle cx="170" cy="372" r="48" /><circle cx="1120" cy="352" r="66" /><circle cx="1040" cy="380" r="44" /></g>
  <rect x="230" y="250" width="740" height="180" fill="#a5533c" /><rect x="230" y="238" width="740" height="18" fill="#e9dfcc" /><path d="M480 250L600 176L720 250z" fill="#8e4331" /><rect x="480" y="250" width="240" height="180" fill="#b65f46" />
  {[258, 318, 378, 766, 826, 886].map((x) => [280, 352].map((y) => <rect key={`${x}${y}`} x={x} y={y} width="42" height="46" fill={(x + y) % 4 ? '#ffe9a9' : '#46536b'} stroke="#e9dfcc" strokeWidth="4" />))}
  <rect x="562" y="344" width="76" height="86" fill="#2c3a4c" stroke="#e9dfcc" strokeWidth="5" /><path d="M600 344V430" stroke="#e9dfcc" strokeWidth="4" />
  <rect x="440" y="266" width="320" height="52" rx="4" fill={t.c1} /><text x="600" y="302" textAnchor="middle" fill="#fff" fontSize="31" fontWeight="700" fontFamily="Barlow Condensed" textLength={t.town.length > 11 ? 296 : undefined} lengthAdjust="spacingAndGlyphs">{t.town.toUpperCase()} HIGH SCHOOL</text>{t.look?.motto && <text x="600" y="337" textAnchor="middle" fill="#fff8ea" fontSize="17" fontWeight="600" fontFamily="Barlow Condensed">{t.look.motto}</text>}
  <rect y="428" width="1200" height="172" fill="#5f7f4d" /><rect y="470" width="1200" height="104" fill="#4b5058" /><path d="M0 522H1200" stroke="#f2c230" strokeWidth="5" strokeDasharray="50 34" /><path d="M562 428H638L664 470H536z" fill="#c9bfae" />
  <path d="M1000 430V200" stroke="#dfe4e6" strokeWidth="6" /><path className="flag" d="M1000 206Q1030 194 1060 206T1110 206V254Q1080 266 1054 254T1000 254z" fill={t.c1} />
  <g className="truck"><ellipse cx="0" cy="552" rx="170" ry="12" fill="#000" opacity=".25" /><path d="M-160 470H-20L0 410H96L124 470H160V532H-160z" fill={t.c2 === '#ffffff' ? '#c9ced2' : t.c2} /><path d="M-160 470H-20V484H-160z" fill="#000" opacity=".16" /><path d="M12 422H56V468H-4zM64 422H90L110 468H64z" fill="#cfe6ee" />
    <svg x="14" y="420" width="44" height="48" viewBox="40 14 120 130">{L.coach && <CoachArt look={L.coach.look} c={t.c1} c2={t.c2} turn={1} />}</svg><path d="M-4 468H160" stroke="#000" opacity=".2" strokeWidth="4" /><rect x="150" y="484" width="12" height="16" fill="#fff3c0" />
    {[-96, 92].map((x) => <g key={x} className="wheel" style={{ transformOrigin: `${x}px 532px` }}><circle cx={x} cy="532" r="27" fill="#1c2024" /><circle cx={x} cy="532" r="12" fill="#b9c0c4" /><path d={`M${x - 11} 532H${x + 11}M${x} 521V543`} stroke="#1c2024" strokeWidth="3" /></g>)}</g></svg>; };
const Office = ({ L, talk, shake }: { L: League; talk?: 'ad' | 'you'; shake?: boolean }) => { const t = me(L); const ad = director(L); const k = L.coach!.look; const sleeve = k.top === 'suit' ? '#2b3342' : k.top === 'jacket' ? '#f0eee6' : t.c1; return <svg viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <rect width="1200" height="600" fill="#e6d7bd" /><rect y="330" width="1200" height="270" fill="#8a6443" /><rect y="322" width="1200" height="12" fill="#6d4c31" />
  <rect x="470" y="60" width="260" height="190" fill="#26365c" stroke="#fff8ea" strokeWidth="12" /><path d="M476 214Q600 190 724 214V244H476z" fill="#2f6b47" /><g stroke="#10182e" strokeWidth="6"><path d="M520 214V110M680 214V110" /></g><g fill="#fff6cf"><rect x="500" y="92" width="40" height="20" /><rect x="660" y="92" width="40" height="20" /></g><path d="M600 66V244" stroke="#fff8ea" strokeWidth="6" />
  <g><rect x="70" y="120" width="290" height="14" fill="#6d4c31" />{[100, 160, 222, 286].map((x, i) => <g key={x} fill={i % 2 ? '#c9ced2' : '#e0b13a'}><path d={`M${x} 64H${x + 36}Q${x + 34} 96 ${x + 18} 98Q${x + 2} 96 ${x} 64z`} /><rect x={x + 13} y="96" width="10" height="14" /><rect x={x + 5} y="109" width="26" height="11" fill="#3b2a1d" /></g>)}</g>
  <path d="M860 70H1120L1100 100L1120 130H860z" fill={t.c1} /><text x="976" y="113" textAnchor="middle" fill="#fff" fontSize="38" fontWeight="700" fontFamily="Barlow Condensed">{t.mascot.toUpperCase()}</text>
  <svg x="190" y="140" width="320" height="352" viewBox="0 0 200 220"><g className={talk === 'you' ? 'nod' : ''}><CoachArt look={k} c={t.c1} c2={t.c2} turn={1} talk={talk === 'you'} happy={shake} /></g></svg>
  <svg x="700" y="140" width="320" height="352" viewBox="0 0 200 220"><g className={talk === 'ad' ? 'nod' : ''}><CoachArt look={ad.look} c={t.c1} c2={t.c2} turn={-1} talk={talk === 'ad'} happy={shake} /></g></svg>
  {shake && <g className="shakehands" strokeLinecap="round" fill="none"><path d="M452 450Q520 470 586 416" stroke={sleeve} strokeWidth="46" /><path d="M758 450Q690 470 622 416" stroke="#1f2633" strokeWidth="46" /><path d="M582 418L612 404" stroke={SKIN[k.skin]} strokeWidth="32" /><path d="M626 418L600 408" stroke={SKIN[ad.look.skin]} strokeWidth="32" /></g>}
  <path d="M120 470H1080L1130 600H70z" fill="#5b3b24" /><rect x="120" y="462" width="960" height="18" rx="4" fill="#77502f" /><path d="M540 470H668L684 458H556z" fill="#fff" /><g><rect x="806" y="432" width="120" height="32" rx="3" fill="#2a2016" /><text x="866" y="454" textAnchor="middle" fill="#e0b13a" fontSize="19" fontWeight="700" fontFamily="Barlow Condensed" textLength={ad.last.length > 9 ? 104 : undefined}>{ad.last.toUpperCase()}, AD</text></g>
  <g transform="translate(158 440) rotate(-14)"><ellipse rx="36" ry="21" fill="#a4552b" /><path d="M-16 0H16M-9-6V6M0-6V6M9-6V6" stroke="#fff" strokeWidth="3" /></g></svg>; };
const SKIN = LOOKS.skin;

/** The short film between picking a coach and the first day on the job. */
export function Signing({ L }: { L: League }) {
  const t = me(L); const ad = director(L); const last = L.coachName.split(' ').at(-1); const bg = BACKGROUNDS.find((b) => b.id === L.coach!.bg)!; const [i, setI] = useState(0); const [full, setFull] = useState(still()); const [vow, setVow] = useState<Vow | null>(null); const [signed, setSigned] = useState(false); const main = useRef<HTMLButtonElement>(null);
  const hello = { local: `Look who came home. I remember you in the student section, Coach ${last}.`, player: `Coach ${last}. I have seen your old game film. You could really hit.`, teacher: `Coach ${last}. Every principal I called said the same thing. Kids listen to you.`, assistant: `Coach ${last}. Ten years on somebody else's sideline. I think that is long enough.` }[bg.id];
  const state = L.mode === 'underdog' ? 'I will be honest. We have a weight room in a shed and not much talent. But this town never misses a Friday.' : L.mode === 'powerhouse' ? 'You know what we have here. Real talent, and people who expect to play for state every single year.' : 'We are a good school with a team that is stuck in the middle. I think the right coach changes that.';
  const steps: Step[] = [{ shot: 'arrive', text: `August ${L.year}. ${t.town} needs a head coach, and the athletic director wants to meet you.` }, { shot: 'office', who: 'ad', text: hello }, { shot: 'office', who: 'ad', text: state }, { shot: 'office', who: 'ad', text: 'So before I slide this contract over, tell me. What should this town expect from you?', ask: true },
    { shot: 'office', who: 'ad', text: VOWS.find((v) => v.id === vow)?.reply ?? '' }, { shot: 'paper', text: '' }, { shot: 'shake', who: 'ad', text: `Welcome to ${t.town}, Coach. Now go meet your team.` }];
  const s = steps[i]; const end = () => act((l) => { markTip(l, 'signed'); });
  const to = (n: number) => { setI(n); setFull(still()); };
  const next = () => { if (!full && s.text) setFull(true); else if (s.ask || (s.shot === 'paper' && !signed)) return; else if (i === steps.length - 1) end(); else to(i + 1); };
  const answer = (v: Vow) => { setVow(v); act((l) => makeVow(l, v)); to(i + 1); };
  useEffect(() => { main.current?.focus({ preventScroll: true }); }, [i, signed]);
  return <div className={`film shot-${s.shot}`} role="dialog" aria-modal="true" aria-label="Signing your contract" style={{ '--c': t.c1, '--c2': t.c2 } as CSSProperties}>
    <div className={`frame ${s.who ?? ''}`} key={s.shot} onClick={next}>{s.shot === 'arrive' ? <School L={L} /> : s.shot === 'paper' ? null : <Office L={L} talk={full ? undefined : s.who} shake={s.shot === 'shake'} />}{s.shot === 'shake' && <div className="flash" />}</div>
    <button className="btn s skip" onClick={end}>Skip</button>
    {s.shot === 'paper' ? <div className="paperwrap"><article className="contract"><header><Badge t={t} s={54} /><div><h2>Coaching agreement</h2><span>{t.town} High School Athletics</span></div></header>
      <p>This agreement is between {t.town} High School and <b>{L.coachName}</b>, who will serve as head coach of the {t.mascot} starting in August {L.year}.</p><b className="b">This season, the school asks the coach to:</b><ul>{L.goals.map((g) => <li key={g.id}>{g.text}</li>)}</ul>
      <div className="signs"><div><span className="ink done">{ad.name}</span><span>Athletic director</span></div><div className={signed ? '' : 'wait'}>{signed && <span className="ink sign">{L.coachName}<i className="pen" /></span>}<span>Head coach</span></div></div></article>
      {signed ? <button ref={main} className="btn go big" onClick={() => to(i + 1)}>Shake on it</button> : <button ref={main} className="btn go big" onClick={() => setSigned(true)}>Sign the contract</button>}</div>
      : <div className="say"><div className="box">{s.who && <b className="name">{ad.name}<span>Athletic director</span></b>}<Line key={i} text={s.text} full={full} onFull={() => setFull(true)} />
        {s.ask ? full && <div className="opts three">{VOWS.map((v) => <button className="opt" key={v.id} onClick={() => answer(v.id)}><b>{v.label}</b><span>{v.detail}</span></button>)}</div> : <button ref={main} className="btn go" onClick={next}>{!full ? 'Show all' : i === steps.length - 1 ? 'Meet your team' : i === 0 ? 'Go inside' : 'Next'}</button>}</div></div>}
  </div>;
}
