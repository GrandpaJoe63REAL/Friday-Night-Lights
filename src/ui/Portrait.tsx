import { Shuffle } from 'lucide-react';
import { LOOKS, PRESETS, randomLook } from '../engine/coach';
import type { CoachLook } from '../engine/types';
import { lum } from './kit';

const DARK = '#1c2420';
/** A coach from the chest up, drawn in a 200 by 220 box. `turn` slides the face left or right so two people can look at each other. */
export function CoachArt({ look, c = '#1e6b45', c2 = '#f2c230', turn = 0, talk, happy, num }: { look: CoachLook; c?: string; c2?: string; turn?: number; talk?: boolean; happy?: boolean; num?: number }) {
  const k = num == null ? look : { ...look, top: 'jersey' as const };
  const skin = LOOKS.skin[k.skin]; const hc = LOOKS.hairC[k.hairC]; const t = turn * 6; const hat = k.hat !== 'none'; const front = 'M61 86C55 46 76 32 101 32C128 32 147 48 139 86C136 72 131 65 119 62C101 67 79 62 69 69C64 74 63 80 61 86z';
  const body = 'M14 222C14 176 32 164 66 156L84 149H116L134 156C168 164 186 176 186 222z'; const beard = 'M62 94C63 130 78 142 100 142S137 130 138 94C134 112 124 109 100 107S66 112 62 94z';
  return <g className="coachart">
    {k.hair === 'afro' && <circle cx="100" cy="70" r="57" fill={hc} />}{k.hair === 'long' && <path d="M55 84C48 26 152 26 145 84L152 158Q134 168 124 150H76Q66 168 48 158z" fill={hc} />}{k.hair === 'bun' && !hat && <circle cx="100" cy="27" r="17" fill={hc} />}{k.hair === 'bun' && hat && <circle cx="142" cy="104" r="14" fill={hc} />}
    {k.hair === 'locs' && <g stroke={hc} strokeWidth="11" strokeLinecap="round" fill="none">{[56, 66, 76, 124, 134, 144].map((x, i) => <path key={x} d={`M${x} 64Q${x + (i < 3 ? -8 : 8)} 110 ${x + (i < 3 ? -3 : 3)} ${146 + (i % 3) * 5}`} />)}</g>}
    {k.top === 'hoodie' && <path d="M58 166Q62 132 100 132T142 166L120 176H80z" fill={c} style={{ filter: 'brightness(.72)' }} />}
    <path d="M83 118H117V154Q100 170 83 154z" fill={skin} /><path d="M83 128Q100 144 117 128V136Q100 150 83 136z" fill="#000" opacity=".14" />
    <path d={body} fill={k.top === 'suit' ? '#2b3342' : c} />
    {k.top === 'jacket' && <g><path d="M14 222C14 178 30 166 56 159L62 222zM186 222C186 178 170 166 144 159L138 222z" fill="#f0eee6" /><path d="M100 160V222" stroke={c2} strokeWidth="3" />{[178, 196, 214].map((y) => <circle key={y} cx="107" cy={y} r="2.6" fill={c2} />)}<text x="76" y="204" fontSize="26" fontWeight="700" fontFamily="Barlow Condensed" fill={c2}>C</text></g>}
    {(k.top === 'polo' || k.top === 'jacket') && <path d="M82 148L100 170L118 148L130 156L112 180L100 170L88 180L70 156z" fill={k.top === 'polo' ? c2 : c} />}
    {k.top === 'hoodie' && <g stroke="#f4f8f3" strokeWidth="3" strokeLinecap="round" fill="none"><path d="M88 164V190M112 164V186" /><path d="M66 160Q100 186 134 160" stroke="#000" opacity=".2" /></g>}
    {k.top === 'suit' && <g><path d="M82 149L100 196L118 149z" fill="#fff" /><path d="M95 164H105L109 200L100 214L91 200z" fill={c} /><path d="M82 149L66 156L92 214L100 196zM118 149L134 156L108 214L100 196z" fill="#1f2633" /></g>}
    {k.top === 'jersey' && <g><path d="M78 150L100 176L122 150L130 155L100 184L70 155z" fill={c2} /><text x="100" y="208" textAnchor="middle" fontSize="27" fontWeight="700" fontFamily="Barlow Condensed" fill={lum(c) > 0.42 ? '#111' : '#fff'}>{num}</text></g>}
    {k.top !== 'suit' && k.top !== 'jersey' && <g><path d="M74 155Q84 192 98 200M126 155Q118 190 104 200" stroke={DARK} strokeWidth="2.4" fill="none" /><rect x="93" y="197" width="17" height="10" rx="5" fill="#d8dcdf" /></g>}
    <ellipse cx="61" cy="92" rx="7" ry="11" fill={skin} /><ellipse cx="139" cy="92" rx="7" ry="11" fill={skin} /><path d="M62 78C62 46 78 38 100 38S138 46 138 78C140 118 124 138 100 138S60 118 62 78z" fill={skin} />
    {k.beard === 'stubble' && <path d={beard} fill={hc} opacity=".28" />}{k.beard === 'full' && <path d={beard} fill={hc} />}{k.beard === 'goatee' && <path d={`M${80 + t} 110Q${100 + t} 98 ${120 + t} 110L${116 + t} 134Q${100 + t} 146 ${84 + t} 134z`} fill={hc} />}
    <path d={`M${100 + t} 88Q${107 + t * 1.5} 98 ${99 + t} 102`} stroke="#000" strokeOpacity=".28" strokeWidth="3" fill="none" strokeLinecap="round" />
    {k.beard === 'mustache' && <path d={`M${80 + t} 114Q${88 + t} 101 ${100 + t} 106Q${112 + t} 101 ${120 + t} 114Q${110 + t} 112 ${100 + t} 112T${80 + t} 114z`} fill={hc} />}
    <g className={talk ? 'talking' : undefined} style={{ transformOrigin: `${100 + t}px 118px` }}>{happy || talk ? <path d={`M${88 + t} 114Q${100 + t} 118 ${112 + t} 114Q${108 + t} 127 ${100 + t} 127T${88 + t} 114z`} fill="#6a2320" /> : <path d={`M${89 + t} 117Q${100 + t} 123 ${111 + t} 116`} stroke="#7a3029" strokeWidth="3.4" fill="none" strokeLinecap="round" />}</g>
    <g className="blink" style={{ transformOrigin: '100px 86px' }}><circle cx={84 + t} cy="86" r="4.6" fill={DARK} /><circle cx={116 + t} cy="86" r="4.6" fill={DARK} /></g>
    <path d={`M${75 + t} 75Q${84 + t} 70 ${92 + t} 75M${108 + t} 75Q${116 + t} 70 ${125 + t} 75`} stroke={k.hairC > 4 ? '#8d9194' : hc} strokeWidth="4" fill="none" strokeLinecap="round" />
    {k.eyes !== 'none' && <g fill={k.eyes === 'shades' ? '#141a1f' : '#fff'} fillOpacity={k.eyes === 'shades' ? 1 : 0.18} stroke={DARK} strokeWidth="3"><rect x={70 + t} y="77" width="26" height="20" rx="8" /><rect x={104 + t} y="77" width="26" height="20" rx="8" /><path d={`M${96 + t} 84Q${100 + t} 81 ${104 + t} 84M${70 + t} 84L62 82M${130 + t} 84L138 82`} fill="none" /></g>}
    {!hat && (k.hair === 'short' || k.hair === 'bun') && <path d={front} fill={hc} />}{!hat && (k.hair === 'buzz' || k.hair === 'afro' || k.hair === 'locs') && <path d="M62 80C60 44 78 35 100 35S140 44 138 80C134 62 120 57 100 57S66 62 62 80z" fill={hc} />}
    {!hat && k.hair === 'long' && <path d="M60 92C52 42 78 30 100 30S148 42 140 92C136 72 118 64 104 46C94 66 72 70 60 92z" fill={hc} />}
    {k.hair === 'curly' && <g fill={hc}>{(hat ? [[60, 78], [140, 78], [58, 92], [142, 92]] : [[62, 74], [66, 56], [78, 42], [94, 34], [110, 35], [125, 43], [135, 57], [139, 74], [84, 54], [104, 50], [120, 56]]).map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="13" />)}</g>}
    {hat && ['short', 'buzz'].includes(k.hair) && <path d="M60 64H70V84L62 90zM140 64H130V84L138 90z" fill={hc} />}
    {k.hat === 'cap' && <g><path d="M56 68C52 34 74 22 100 22S148 34 144 68Q100 54 56 68z" fill={c} /><path d={`M${58 + t} 67Q100 50 ${142 + t} 67L${150 + t} 76Q100 58 ${50 + t} 76z`} fill={c2} /><text x={100 + t} y="52" textAnchor="middle" fontSize="22" fontWeight="700" fontFamily="Barlow Condensed" fill={c2}>C</text></g>}
    {k.hat === 'visor' && <g>{k.hair !== 'bald' && <path d="M58 60C58 34 76 26 100 26S142 34 142 60z" fill={hc} />}<path d="M57 55Q100 42 143 55V68Q100 54 57 68z" fill={c} /><path d={`M${58 + t} 67Q100 51 ${142 + t} 67L${151 + t} 77Q100 59 ${49 + t} 77z`} fill={c2} /></g>}
    {k.hat === 'beanie' && <g><path d="M57 66C53 30 76 18 100 18S147 30 143 66z" fill={c} /><rect x="54" y="53" width="92" height="17" rx="7" fill={c2} /></g>}
  </g>;
}
export const Portrait = ({ look, s = 60, c, c2, happy }: { look: CoachLook; s?: number; c?: string; c2?: string; happy?: boolean }) => <svg className="portrait" viewBox="0 0 200 220" width={s} height={s * 1.1} aria-hidden="true"><CoachArt look={look} c={c} c2={c2} happy={happy} /></svg>;

const ROWS: { k: 'hair' | 'beard' | 'eyes' | 'hat' | 'top'; label: string; names: Record<string, string> }[] = [
  { k: 'hair', label: 'Hair', names: { short: 'Short', buzz: 'Buzz cut', curly: 'Curly', afro: 'Afro', long: 'Long', bun: 'Bun', locs: 'Locs', bald: 'Bald' } },
  { k: 'beard', label: 'Facial hair', names: { none: 'None', stubble: 'Stubble', mustache: 'Mustache', goatee: 'Goatee', full: 'Full beard' } },
  { k: 'eyes', label: 'Eyewear', names: { none: 'None', glasses: 'Glasses', shades: 'Shades' } },
  { k: 'hat', label: 'Headwear', names: { none: 'None', cap: 'Cap', visor: 'Visor', beanie: 'Beanie' } },
  { k: 'top', label: 'Outfit', names: { polo: 'Polo', hoodie: 'Hoodie', jacket: 'Varsity jacket', suit: 'Suit' } },
];
/** Six ready-made coaches, then every part of the look. */
export function LookPicker({ look, set, c, c2 }: { look: CoachLook; set: (l: CoachLook) => void; c?: string; c2?: string }) {
  const same = (a: CoachLook) => JSON.stringify(a) === JSON.stringify(look); const sw = (k: 'skin' | 'hairC', label: string, cols: readonly string[]) => <div><b className="b">{label}</b><div className="swatches">{cols.map((x, i) => <button type="button" key={x} className={look[k] === i ? 'on' : ''} style={{ background: x }} aria-label={`${label} ${i + 1}`} aria-pressed={look[k] === i} onClick={() => set({ ...look, [k]: i })} />)}</div></div>;
  return <div className="gap" style={{ gap: 14 }}><div className="presets">{PRESETS.map((p, i) => <button type="button" key={i} className={`opt${same(p) ? ' on' : ''}`} aria-label={`Coach ${i + 1}`} aria-pressed={same(p)} onClick={() => set(p)}><Portrait look={p} s={64} c={c} c2={c2} /></button>)}</div>
    <div className="g2">{sw('skin', 'Skin', LOOKS.skin)}{sw('hairC', 'Hair color', LOOKS.hairC)}</div>
    {ROWS.map((r) => <div key={r.k}><b className="b">{r.label}</b><div className="chips">{LOOKS[r.k].map((v) => <button type="button" key={v} className={`btn s${look[r.k] === v ? ' on' : ''}`} aria-pressed={look[r.k] === v} onClick={() => set({ ...look, [r.k]: v })}>{r.names[v]}</button>)}</div></div>)}
    <div><button type="button" className="btn" onClick={() => set(randomLook(Math.random))}><Shuffle size={16} />Surprise me</button></div></div>;
}
