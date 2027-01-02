import { useState } from 'react';
import type { Sliders } from '../engine/types';
import { setMotion } from '../ui/motion';
import { act, parseSave, setLeague, toast, useLeague } from '../store';
import { PRESETS } from '../engine/coach';
import { me } from '../engine/core';
import { LookPicker, Portrait } from '../ui/Portrait';
import { Page, Panel, Slider } from '../ui/kit';

export const SliderSet = ({ v, set }: { v: Sliders; set: (s: Sliders) => void }) => {
  const s = (k: keyof Sliders) => (n: number) => set({ ...v, [k]: n });
  return <div className="g2">
    <Slider label="Talent gap" v={v.parity} set={s('parity')} lo="Even league" hi="Haves and have-nots" /><Slider label="Injuries" v={v.injuries} set={s('injuries')} lo="Rare" hi="Constant" />
    <Slider label="Academic strictness" v={v.academics} set={s('academics')} lo="Lenient" hi="Strict" note={`${(1.7 + v.academics * 0.006).toFixed(2)} GPA cutoff`} /><Slider label="Transfers" v={v.transfers} set={s('transfers')} lo="Rare" hi="Frequent" />
    <Slider label="Booster pressure" v={v.boosters} set={s('boosters')} lo="Patient" hi="Win now" />
  </div>;
};
export function OptionsScreen() {
  const L = useLeague(); const [sure, setSure] = useState(false); const [text, setText] = useState(''); const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? '');
  const [move, setMove] = useState(document.documentElement.dataset.motion ?? '');
  const pick = (t: string) => { setTheme(t); if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; try { if (t) localStorage.setItem('fnl-theme', t); else localStorage.removeItem('fnl-theme'); } catch { /* storage can be blocked */ } };
  const load = (s: string) => { try { setLeague(parseSave(s)); toast('Save loaded.'); } catch (e) { toast(e instanceof SyntaxError ? 'That is not a complete save.' : e instanceof Error ? e.message : 'That did not load.'); } };
  const file = async () => {
    const name = `friday-night-lights-${L.year}.json`, data = JSON.stringify(L);
    // Claude artifacts block normal downloads and offer their own.
    const host = (window as { claude?: { use?: (n: string) => Promise<{ save(f: { filename: string; data: string }): Promise<unknown> } | null> } }).claude;
    if (host?.use) {
      try { const d = await host.use('downloads'); if (!d) return toast('Downloads are not available here. Use Copy save instead.'); await d.save({ filename: name, data }); }
      catch { toast('The file was not saved. You can use Copy save instead.'); }
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  return <Page title="Options" sub="The game saves itself in this browser after every change.">
    <Panel title="Difficulty"><SliderSet v={L.sliders} set={(s) => act((l) => { l.sliders = s; })} /></Panel>
    <Panel title="Your coach"><div className="lookrow"><Portrait look={L.coach?.look ?? PRESETS[0]} s={150} c={me(L).c1} c2={me(L).c2} happy /><LookPicker look={L.coach?.look ?? PRESETS[0]} c={me(L).c1} c2={me(L).c2} set={(look) => act((l) => { l.coach = { bg: 'local', ...l.coach, look }; if (!l.coach.vow) { l.tips ??= { done: [] }; if (!l.tips.done.includes('signed')) l.tips.done.push('signed'); } })} /></div></Panel>
    <div className="g2">
      <Panel title="Your save"><div className="gap"><p className="dim">Keep a backup, or move your program to another device.</p><div className="row"><button className="btn" onClick={file}>Download save</button><button className="btn" onClick={() => navigator.clipboard.writeText(JSON.stringify(L)).then(() => toast('Save copied.'), () => toast('Copying was blocked. Use Download save instead.'))}>Copy save</button><label className="btn">Load a file<input type="file" accept=".json,application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then(load); }} /></label></div>
        <textarea id="paste-save" rows={2} aria-label="Paste a save" placeholder="Or paste a copied save here" value={text} onChange={(e) => setText(e.target.value)} />{text && <button className="btn" onClick={() => load(text)}>Load pasted save</button>}</div></Panel>
      <div className="stack"><Panel title="Display"><div className="row">{[['', 'Match device'], ['light', 'Day'], ['dark', 'Night']].map(([k, l]) => <button key={k} className={`btn${theme === k ? ' on' : ''}`} aria-pressed={theme === k} onClick={() => pick(k)}>{l}</button>)}</div><b className="b" style={{ display: 'block', margin: '14px 0 6px' }}>Animations</b><div className="row">{([['', 'Match device'], ['on', 'On'], ['off', 'Off']] as const).map(([k, l]) => <button key={k} className={`btn${move === k ? ' on' : ''}`} aria-pressed={move === k} onClick={() => { setMove(k); setMotion(k); }}>{l}</button>)}</div></Panel>
        <Panel title="Start over"><p className="dim">This ends your current career. Download a save first if you want to keep it.</p>{sure ? <div className="row"><button className="btn go" onClick={() => setLeague(null)}>Yes, end this career</button><button className="btn" onClick={() => setSure(false)}>Keep playing</button></div> : <button className="btn" onClick={() => setSure(true)}>New career</button>}</Panel></div>
    </div>
  </Page>;
}
