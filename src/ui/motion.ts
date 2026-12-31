/** True when things should hold still: the player turned motion off, or the device asks for less of it. */
export function still(): boolean {
  const m = document.documentElement.dataset.motion;
  return m === 'off' || (m !== 'on' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}
export const setMotion = (m: '' | 'on' | 'off') => {
  if (m) document.documentElement.dataset.motion = m; else delete document.documentElement.dataset.motion;
  try { if (m) localStorage.setItem('fnl-motion', m); else localStorage.removeItem('fnl-motion'); } catch { /* storage can be blocked */ }
};
export const loadMotion = () => { try { const m = localStorage.getItem('fnl-motion'); if (m) document.documentElement.dataset.motion = m; } catch { /* storage can be blocked */ } };
