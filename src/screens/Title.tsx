import { Shuffle } from 'lucide-react';
import { useState } from 'react';
import { ARCHETYPES } from '../engine/data';
import { DEFAULT_SLIDERS, newLeague } from '../engine/season';
import { BACKGROUNDS, PRESETS, startCoach } from '../engine/coach';
import type { Background, CoachLook, Mode, Sliders } from '../engine/types';
import type { League } from '../engine/types';
import { parseSave, setLeague, toast } from '../store';
import { still } from '../ui/motion';
import { KNOWN, schoolOf, schoolProblem, setKnown, setSchool, type Known, type School } from '../engine/school';
import { LookPicker, Portrait } from '../ui/Portrait';
import { SchoolEditor, SchoolPreview } from '../ui/SchoolEditor';
import { SliderSet } from './Options';

const MODES: { id: Mode; name: string; desc: string }[] = [
  { id: 'standard', name: 'Average Joes', desc: 'A middle-of-the-pack school with patient boosters. The best place to start.' },
  { id: 'underdog', name: 'Small-town Underdog', desc: 'Little talent and a weight room in a shed, but a loyal town that expects nothing.' },
  { id: 'powerhouse', name: 'Hotbed Powerhouse', desc: 'Real talent, strong rivals, and boosters who count anything short of state as failure.' },
];
/** The stadium at kickoff: dusk sky, light towers, stands and a field running toward you. */
const Stadium = () => (
  <svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b2750" /><stop offset=".45" stopColor="#5a4a86" /><stop offset=".72" stopColor="#d9716a" /><stop offset=".86" stopColor="#f6b073" /></linearGradient>
      <linearGradient id="turf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3c8a57" /><stop offset="1" stopColor="#164a31" /></linearGradient>
      <linearGradient id="beam" x1="1" y1="0" x2=".3" y2="1"><stop offset="0" stopColor="#fff3cf" stopOpacity=".3" /><stop offset=".8" stopColor="#fff3cf" stopOpacity="0" /></linearGradient>
      <radialGradient id="glow"><stop offset="0" stopColor="#fff8e0" stopOpacity=".95" /><stop offset=".25" stopColor="#ffeec0" stopOpacity=".4" /><stop offset="1" stopColor="#ffeec0" stopOpacity="0" /></radialGradient>
    </defs>
    <rect width="1200" height="800" fill="url(#sky)" />
    <g fill="#fff">{Array.from({ length: 46 }, (_, i) => <circle key={i} className="star" style={{ animationDelay: `${(i * 370) % 4000}ms` }} cx={520 + ((i * 263) % 680)} cy={(i * 97) % 330} r={i % 5 ? 1.2 : 2} />)}</g>
    <g className="clouds" fill="#fff" fillOpacity=".1"><path d="M60 300q40-34 90-18 30-40 88-20 60-6 74 38z" /><path d="M560 214q34-28 78-14 34-34 92-10 44 0 54 24z" /><path d="M-560 270q40-34 90-18 30-40 88-20 60-6 74 38z" /></g>
    <path d="M0 560q120-40 260-26t300-14 300 6 340-22v80H0z" fill="#4b3a66" /><path d="M0 580q200-26 420-12t380-10 400-6v60H0z" fill="#33294f" />
    <path d="M0 600h380l-20-74H40L0 540zM1200 600H820l20-74h320l40 14z" fill="#28314f" />
    {[0, 1, 2, 3, 4].map((r) => <g key={r}>{Array.from({ length: 34 }, (_, i) => { const x = 46 + i * 9.4 + (r % 2) * 4; const c = ['#e9c9a6', '#e8531f', '#f4f8f3', '#8fa3d0', '#b98a6b'][(i * 7 + r * 3) % 5]; return <g key={i} className="fan" style={{ animationDelay: `${i * 70 + r * 40}ms` }}><circle cx={x} cy={536 + r * 13} r="3.3" fill={c} /><circle cx={1200 - x} cy={536 + r * 13} r="3.3" fill={['#f4f8f3', '#e9c9a6', '#8fa3d0', '#e8531f', '#c98d6e'][(i * 5 + r) % 5]} /></g>; })}</g>)}
    <path d="M0 600h1200v200H0z" fill="#3a2f4a" />
    <path d="M330 600h540L1330 800H-130z" fill="url(#turf)" />
    {Array.from({ length: 11 }, (_, i) => { const k = (i / 10) ** 1.9; const y = 604 + k * 196; const half = 262 + k * 470; return <path key={i} d={`M${600 - half} ${y}H${600 + half}`} stroke="#fff" strokeOpacity={0.5 + k * 0.4} strokeWidth={1 + k * 6} />; })}
    <path d="M330 600-130 800M870 600l460 200" stroke="#fff" strokeWidth="5" />
    {[640, 790, 960, 1120].map((x, i) => { const h = [330, 250, 180, 110][i]; return <g key={x}><path d={`M${x} 600V${h}`} stroke="#1a2140" strokeWidth="9" /><g className="lamp" style={{ animationDelay: `${500 + i * 380}ms` }}><path d={`M${x - 40} ${h}L${x - 520} 800H${x - 60}L${x + 40} ${h}z`} fill="url(#beam)" /><circle cx={x} cy={h} r="150" fill="url(#glow)" /></g><rect x={x - 46} y={h - 24} width="92" height="44" rx="4" fill="#1a2140" />{[0, 1, 2, 3, 4, 5, 6, 7].map((j) => <circle key={j} cx={x - 34 + (j % 4) * 22.6} cy={h - 12 + Math.floor(j / 4) * 20} r="7.5" fill="#fffbe9" className="lamp" style={{ animationDelay: `${500 + i * 380}ms` }} />)}</g>; })}
    <g className="pass"><g className="spiral"><ellipse rx="19" ry="11.5" fill="#a4552b" /><path d="M-9 0H9M-5-3.4v6.8M0-3.4v6.8M5-3.4v6.8" stroke="#fff" strokeWidth="2" /></g></g>
    <path d="M600 604v-34M560 570h80M560 570v-88M640 570v-88" stroke="#f3d34a" strokeWidth="5" fill="none" />
  </svg>
);

export function Title() {
  const [mode, setMode] = useState<Mode>('standard'); const [coach, setCoach] = useState(''); const [arch, setArch] = useState('Developer'); const [sl, setSl] = useState<Sliders>({ ...DEFAULT_SLIDERS }); const [adv, setAdv] = useState(false); const [busy, setBusy] = useState(false); const [step, setStep] = useState<'name' | 'coach' | 'school'>('name'); const [world, setWorld] = useState<League | null>(null); const [patch, setPatch] = useState<Partial<School>>({}); const [known, setKnownFor] = useState<Known>('all'); const [look, setLook] = useState<CoachLook>(PRESETS[0]); const [bg, setBg] = useState<Background>('local');
  const full = (() => { const nm = coach.trim().split(/\s+/).filter(Boolean); return nm.length > 1 ? nm.join(' ') : `Sam ${nm[0] ?? 'Holloway'}`; })(); const show = (s: typeof step) => { setStep(s); scrollTo(0, 0); };
  /** The whole state is made when you reach the school step, so the school you dress up is the one you will coach. */
  const make = (m: Mode) => { setMode(m); setWorld(newLeague({ seed: (Math.random() * 2 ** 31) | 0, coach: full, arch, mode: m, sliders: sl })); };
  const toSchool = () => { make(mode); show('school'); }; const school = world && { ...schoolOf(world.teams[world.user]), ...patch }; const bad = world && school && schoolProblem(world, school);
  const start = () => { if (!world || !school || bad) return; setBusy(true); setTimeout(() => { const L = world; if (Object.keys(patch).length) setSchool(L, school); setKnown(L, known); L.tips = { done: [], off: false }; startCoach(L, look, bg); setLeague(L); }, still() ? 30 : 420); };
  const load = async (f?: File) => { if (!f) return; try { setLeague(parseSave(await f.text())); } catch (e) { toast(e instanceof Error ? e.message : 'That file did not load.'); } };
  return (
    <div className={`title${busy ? ' leaving' : ''}`}><Stadium />
      {step === 'coach' ? <div className="in creator"><div className="panel stage"><div className="lights" /><Portrait look={look} s={250} happy /><h2>Coach {full}</h2><p>{BACKGROUNDS.find((b) => b.id === bg)!.name}. {arch}.</p></div>
        <div className="panel gap" style={{ gap: 18 }}><div><h1>Who are you, Coach?</h1><p className="dim">Pick a face to start from, then change anything you like.</p></div><LookPicker look={look} set={setLook} />
          <div><h2>Your story</h2><div className="opts two" role="radiogroup" aria-label="Your story">{BACKGROUNDS.map((b) => <button type="button" role="radio" aria-checked={bg === b.id} key={b.id} className={`opt${bg === b.id ? ' on' : ''}`} onClick={() => setBg(b.id)}><b>{b.name}</b><span>{b.desc} {b.perk}</span></button>)}</div></div>
          <div><h2>Your coaching style</h2><div className="modes" role="radiogroup" aria-label="Coaching style">{ARCHETYPES.HC.map((a) => <button type="button" role="radio" aria-checked={arch === a.name} key={a.name} className={`opt${arch === a.name ? ' on' : ''}`} onClick={() => setArch(a.name)}><b>{a.name}</b><span>{a.desc}</span></button>)}</div></div>
          <div className="row last"><button type="button" className="btn go big" onClick={toSchool}>Next: your school</button><button type="button" className="btn" onClick={() => show('name')}>Back</button></div></div></div>
      : step === 'school' && world && school ? <div className="in creator"><div className="schoolside"><SchoolPreview s={school} /><div className="row last"><button type="button" className="btn go big" disabled={busy || !!bad} onClick={start}>{busy ? 'Getting the field ready' : 'Go to your interview'}</button><button type="button" className="btn" disabled={busy} onClick={() => show('coach')}>Back</button></div>{bad && <p className="panel bad" role="alert">{bad}</p>}</div>
        <div className="panel gap" style={{ gap: 20 }}><div><h1>Make this school yours</h1><p className="dim">This is the school that wants to hire you. Change anything you like, or go straight to your interview.</p><button type="button" className="btn" style={{ marginTop: 10 }} onClick={() => { setPatch({}); make(mode); }}><Shuffle size={16} />Show me a different school</button></div>
          <div><h2>What kind of program?</h2><div className="modes" role="radiogroup" aria-label="Program">{MODES.map((m) => <button type="button" role="radio" aria-checked={mode === m.id} key={m.id} className={`opt${mode === m.id ? ' on' : ''}`} onClick={() => m.id !== mode && make(m.id)}><b>{m.name}</b><span>{m.desc}</span></button>)}</div></div>
          <div><h2>What is it known for?</h2><div className="opts two" role="radiogroup" aria-label="Known for">{KNOWN.map((k) => <button type="button" role="radio" aria-checked={known === k.id} key={k.id} className={`opt${known === k.id ? ' on' : ''}`} onClick={() => setKnownFor(k.id)}><b>{k.name}</b><span>{k.desc} {k.perk}</span></button>)}</div></div>
          <SchoolEditor s={school} abbr={patch.abbr} set={(p) => setPatch({ ...patch, ...p })} /></div></div>
      : <div className="in">
        <div><h1><span>Friday</span><span>Night Lights</span></h1><p className="lead" style={{ marginTop: 14 }}>A town, a team and ten Friday nights. Take over a high school football program and build something people talk about for years.</p></div>
        <div className="panel gap first">{/* Not a form: sandboxed pages block form submits. */}
          <label className="gap" style={{ gap: 6 }}><b className="b" style={{ fontSize: 22 }}>What should we call you, Coach?</b><input id="coach" type="text" maxLength={28} placeholder="Sam Holloway" autoComplete="off" value={coach} onChange={(e) => setCoach(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') show('coach'); }} /></label>
          <button type="button" className="btn go big" onClick={() => show('coach')}>Create your coach</button>
          <p className="sm dim">You make your coach, then your school. In a hurry? Every choice already has an answer, so you can just press the buttons.</p>
          <div className="row"><button type="button" className={`btn${adv ? ' on' : ''}`} aria-expanded={adv} onClick={() => setAdv(!adv)}>Adjust difficulty</button><label className="btn">Load a save<input type="file" accept=".json,application/json" hidden onChange={(e) => void load(e.target.files?.[0])} /></label></div>
        </div>
        {adv && <div className="panel"><SliderSet v={sl} set={setSl} /></div>}
      </div>}
    </div>
  );
}
