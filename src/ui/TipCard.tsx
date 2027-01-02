import { useEffect, useRef } from 'react';
import { Lightbulb } from 'lucide-react';
import { BASICS, currentTip, markTip } from '../tutorial';
import { guide } from '../engine/help';
import { act, go, useUI } from '../store';

/** The coach's note at the bottom of the screen. It also outlines whatever the note is about. */
export function TipCard() {
  const ui = useUI(); const L = ui.L!; const route = ui.route === 'game' && !ui.live ? 'home' : ui.route; const held = useRef<ReturnType<typeof currentTip>>(null); if (!ui.busy) held.current = currentTip(L, route, ui.live); const t = held.current; const here = !!t && t.route === route;
  const last = useRef<string | null>(null);
  // Game tips are over once their moment has passed.
  useEffect(() => { const was = last.current; last.current = t?.id ?? null; if (was && was !== t?.id && ['play', 'call', 'final'].includes(was)) act((l) => markTip(l, was)); }, [t?.id]);
  useEffect(() => {
    if (!t) return; const el = document.querySelector(here ? t.at ?? '#none' : `nav [data-r=${t.route}]`); el?.setAttribute('data-mark', '');
    return () => el?.removeAttribute('data-mark');
  });
  useEffect(() => { if (here && t?.at && t.route !== 'game') document.querySelector(t.at)?.scrollIntoView({ block: 'nearest' }); }, [t?.id, here]);
  if (!t) return null;
  return <aside className="tip" aria-label="Tutorial tip" aria-live="polite"><Lightbulb size={26} aria-hidden="true" />
    <div className="txt"><span className="who">{guide(L)}</span><h3>{t.title}{t.n && <span className="sm"> Tip {t.n} of {BASICS.length}</span>}</h3><p>{t.text}</p></div>
    <div className="acts">{!here ? <button className="btn go" onClick={() => go(t.route)}>Take me there</button> : !t.action && <button className="btn go" onClick={() => act((l) => markTip(l, t.id))}>Got it</button>}
      {(t.action || !here) && <button className="btn s" onClick={() => act((l) => markTip(l, t.id))}>Skip</button>}<button className="btn s" onClick={() => act((l) => { l.tips = { ...(l.tips ?? { done: [] }), off: true }; return 'Tips are off. You can turn them back on from the Tips page.'; })}>Turn off tips</button></div>
  </aside>;
}
