import type { ReactNode } from 'react';
import { EMBLEMS, SHAPES, TURFS, WEAR, abbrOf, cleanTown, readable, turfColors, wearColor, type School } from '../engine/school';
import { Badge, EMBLEM_ICON, inkOn } from './kit';

const MAIN = ['#a8202e', '#c8452e', '#e2711d', '#c9a227', '#2f7d4f', '#14532d', '#1f8fa8', '#2e6fc0', '#1f3b70', '#5a4bbd', '#7a3b8f', '#9c2f4d', '#6b3f24', '#6b7687', '#2a2f35'];
const SECOND = ['#ffffff', '#cfd8e3', '#8a9199', '#16181d', '#f0c93d', '#e0a32e', '#f08a24', '#a8202e', '#e8e0c9', '#1b2b57', '#3a7fd0', '#2f7d4f'];
const WORD = { main: 'Main color', second: 'Second color', white: 'White', black: 'Black', green: 'Green', blue: 'Blue', red: 'Red', gray: 'Gray', school: 'School color' } as const;
const asTeam = (s: School) => ({ ...s, look: s });
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The badge, a helmet and the home end zone, all in the current colors. */
export function SchoolPreview({ s }: { s: School }) {
  const t = asTeam(s); const lid = wearColor(s, s.lid); const pants = wearColor(s, s.pants); const [a, b] = turfColors(t); const mask = lid === s.c2 ? s.c1 : s.c2; const Icon = EMBLEM_ICON[s.emblem]; const ink = inkOn(lid, s.c1 === lid ? s.c2 : s.c1); const zone = s.mascot.toUpperCase() || 'TEAM';
  return <div className="panel schoolcard"><div className="lights" /><Badge t={t} s={112} /><h2>{cleanTown(s.town) || 'Your school'} {s.mascot}</h2>{s.motto && <p>“{s.motto}”</p>}
    <svg viewBox="0 0 320 190" role="img" aria-label="Helmet, uniform and home field">
      <path d="M0 112H320V190H0z" fill={a} />{[0, 2, 4].map((i) => <path key={i} d={`M${104 + i * 42} 112h42v78h-42z`} fill={b} />)}<path d="M0 112H104V190H0z" fill={s.c1} /><path d="M104 112V190M188 112V190M272 112V190" stroke="#fff" strokeWidth="3" strokeOpacity=".85" />
      <text x="52" y="159" textAnchor="middle" fill={inkOn(s.c1, '#ffffff')} fontFamily="Barlow Condensed" fontWeight="700" fontSize="26" textLength={zone.length > 7 ? 92 : undefined} lengthAdjust="spacingAndGlyphs">{zone}</text>
      <ellipse cx="226" cy="178" rx="48" ry="7" opacity=".3" /><path d="M206 128H222V176H206zM232 128H248V176H232z" fill={pants} stroke="#0003" /><path d="M192 84Q194 70 212 68H244Q260 70 262 84L266 112H252V134H202V112H188z" fill={s.c1} stroke="#0003" /><path d="M214 68L227 80L240 68z" fill={s.c2} /><path d="M190 100H203M251 100H264" stroke={s.c2} strokeWidth="5" /><text x="227" y="118" textAnchor="middle" fill={inkOn(s.c1, '#ffffff')} fontFamily="Barlow Condensed" fontWeight="700" fontSize="31">12</text>
      <g stroke="#0004"><path d="M200 52C198 20 250 16 254 46V58L244 60Q242 68 234 68H210Q202 64 200 52z" fill={lid} /></g><path d="M244 48H264V64H238M244 56H264" fill="none" stroke={mask} strokeWidth="3.4" strokeLinejoin="round" />{Icon ? <Icon x={211} y={32} width={22} height={22} color={ink} strokeWidth={2.4} /> : <text x="222" y="51" textAnchor="middle" fill={ink} fontFamily="Barlow Condensed" fontWeight="700" fontSize="17">{s.abbr.slice(0, 3)}</text>}
    </svg>{s.stadium && <p className="sm">Home games at {s.stadium}</p>}</div>;
}
/** Every part of the school's identity. `set` gets only what changed. `abbr` is the short name typed by hand, which a new town name must not replace. */
export function SchoolEditor({ s, set, abbr }: { s: School; set: (p: Partial<School>) => void; abbr?: string }) {
  const text = (k: 'town' | 'mascot' | 'abbr' | 'stadium' | 'motto', label: string, max: number, hint?: string) => <label className="field"><b className="b">{label}</b><input id={`school-${k}`} type="text" autoComplete="off" maxLength={max} value={s[k]} placeholder={hint} onChange={(e) => { const v = k === 'abbr' ? e.target.value.toUpperCase() : e.target.value; set(k === 'town' ? { town: v, ...(abbr === undefined || abbr === abbrOf(s.town) ? { abbr: abbrOf(v) } : {}) } : { [k]: v }); }} /></label>;
  const color = (k: 'c1' | 'c2', label: string, list: string[]) => <div><b className="b">{label}</b><div className="swatches">{list.map((c) => <button type="button" key={c} className={s[k] === c ? 'on' : ''} style={{ background: c }} aria-label={`${label} ${c}`} aria-pressed={s[k] === c} onClick={() => set({ [k]: c })} />)}<label className={`pickown${list.includes(s[k]) ? '' : ' on'}`} style={{ background: s[k] }} title="Pick any color"><input type="color" id={`school-${k}`} aria-label={`${label}, any color`} value={s[k]} onChange={(e) => set({ [k]: k === 'c1' ? readable(e.target.value) : e.target.value })} /><span style={{ color: inkOn(s[k], '#ffffff') }}>+</span></label></div></div>;
  const chips = <K extends 'lid' | 'pants' | 'turf'>(k: K, label: string, list: readonly School[K][]) => <div><b className="b">{label}</b><div className="chips">{list.map((v) => <button type="button" key={v} className={`btn s${s[k] === v ? ' on' : ''}`} aria-pressed={s[k] === v} onClick={() => set({ [k]: v })}><i className="dot" style={{ background: k === 'turf' ? turfColors({ c1: s.c1, look: { ...s, turf: v as School['turf'] } })[0] : wearColor(s, v as School['lid']) }} />{WORD[v]}</button>)}</div></div>;
  const logo = (on: boolean, label: string, part: Partial<School>, key: string): ReactNode => <button type="button" key={key} className={`opt${on ? ' on' : ''}`} aria-label={label} title={label} aria-pressed={on} onClick={() => set(part)}><Badge t={asTeam({ ...s, ...part })} s={44} /></button>;
  return <div className="gap" style={{ gap: 20 }}>
    <section className="gap"><h2>Name</h2><div className="g2">{text('town', 'School or town', 24, 'Oak Ridge')}{text('mascot', 'Team name', 16, 'Lions')}{text('abbr', 'Short name (up to 4 letters)', 4, 'OAK')}{text('motto', 'Motto (optional)', 44, 'Earn it every Friday')}</div></section>
    <section className="gap"><h2>Colors</h2>{color('c1', 'Main color', MAIN)}{color('c2', 'Second color', SECOND)}<p className="sm dim">Use the plus to pick any color. Very pale main colors are darkened a little so white words stay readable.</p></section>
    <section className="gap"><h2>Logo</h2><div className="logos">{SHAPES.map((x) => logo(s.shape === x, cap(x), { shape: x }, x))}</div><div className="logos">{EMBLEMS.map((x) => logo(s.emblem === x, cap(x), { emblem: x }, x))}</div></section>
    <section className="gap"><h2>Uniform and field</h2>{chips('lid', 'Helmet', WEAR)}{chips('pants', 'Home pants', WEAR)}{chips('turf', 'Field', TURFS)}<div className="g2">{text('stadium', 'Stadium name (optional)', 28, 'Memorial Field')}</div></section>
  </div>;
}
