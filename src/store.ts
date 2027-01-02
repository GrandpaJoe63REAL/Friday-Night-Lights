import { useSyncExternalStore } from 'react';
import { SAVE_VERSION, finishWeek, needsPlan, startUserGame, updateSave } from './engine/season';
import { programLevel } from './engine/core';
import type { GameSim } from './engine/sim';
import type { League } from './engine/types';

export const ROUTES = ['home', 'inbox', 'roster', 'depth', 'gameplan', 'recruiting', 'staff', 'program', 'school', 'schedule', 'standings', 'stats', 'history', 'team', 'game', 'options', 'tips'] as const;
export type Route = (typeof ROUTES)[number];
interface UI { L: League | null; live: GameSim | null; route: Route; player: number | null; spot: { side: 'off' | 'def' | 'st'; id: string } | null; team: number; box: number | null; toast: { id: number; text: string } | null; ready: boolean; saveOk: boolean; busy: boolean; party: { id: number; title: string; sub: string } | null; v: number }

const ui: UI = { L: null, live: null, route: 'home', player: null, spot: null, team: 0, box: null, toast: null, ready: false, saveOk: true, busy: false, party: null, v: 0 };
const subs = new Set<() => void>();
const ping = () => { ui.v++; subs.forEach((f) => f()); };
/** The league is one mutable object. Screens re-render whenever the version number moves. */
export function useUI(): UI { useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => ui.v); return ui; }
export const useLeague = () => useUI().L!;

// ---------- saving: IndexedDB, because a league is about 2 MB ----------
const db = () => new Promise<IDBDatabase>((ok, no) => { const q = indexedDB.open('friday-night-lights', 1); q.onupgradeneeded = () => q.result.createObjectStore('saves'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
async function put(v: string | null) { const d = await db(); await new Promise<void>((ok, no) => { const t = d.transaction('saves', 'readwrite'); if (v === null) t.objectStore('saves').delete('main'); else t.objectStore('saves').put(v, 'main'); t.oncomplete = () => ok(); t.onerror = () => no(t.error); }); d.close(); }
async function get(): Promise<string | undefined> { const d = await db(); const v = await new Promise<string | undefined>((ok, no) => { const q = d.transaction('saves').objectStore('saves').get('main'); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); d.close(); return v; }
let timer = 0;
function save() { clearTimeout(timer); timer = window.setTimeout(flush, 500); }
async function flush() { clearTimeout(timer); try { if (ui.L) await put(JSON.stringify(ui.L)); if (!ui.saveOk) { ui.saveOk = true; ping(); } } catch { if (ui.saveOk) { ui.saveOk = false; ping(); } } }
addEventListener('visibilitychange', () => { if (document.hidden) void flush(); });
export function parseSave(s: string): League { const L = JSON.parse(s) as League; if (L?.v !== SAVE_VERSION || !Array.isArray(L.teams) || !L.players) throw new Error('This is not a Friday Night Lights save.'); return updateSave(L); }

export async function boot() {
  try { const s = await get(); if (s) ui.L = parseSave(s); } catch { ui.saveOk = typeof indexedDB !== 'undefined'; }
  const h = location.hash.slice(1) as Route; if (ROUTES.includes(h) && h !== 'game') ui.route = h; ui.ready = true; ping();
  if (ui.L) toast(`Welcome back, Coach ${ui.L.coachName.split(' ').at(-1)}. ${ui.L.phase === 'REGULAR' || ui.L.phase === 'PLAYOFFS' ? `Week ${ui.L.week} is waiting.` : 'Your team is waiting.'}`);
}
addEventListener('hashchange', () => { const h = (location.hash.slice(1) || 'home') as Route; if (ROUTES.includes(h) && h !== ui.route) { ui.route = h; ui.player = null; ui.box = null; ping(); } });

// ---------- actions ----------
export function setLeague(L: League | null) { ui.L = L; ui.live = null; ui.player = null; ui.box = null; if (L) save(); else void put(null).catch(() => {}); go('home'); }
export function go(r: Route) { ui.route = r; ui.player = null; ui.box = null; if (location.hash.slice(1) !== r) location.hash = r; ping(); document.querySelector('main')?.scrollTo(0, 0); }
/** Opens the depth chart with one spot already picked. */
export function openSpot(side: 'off' | 'def' | 'st', id: string) { ui.spot = { side, id }; go('depth'); }
export const takeSpot = () => { const s = ui.spot; ui.spot = null; return s; };
export function openTeam(tid: number) { ui.team = tid; go('team'); }
export function openPlayer(id: number | null) { ui.player = id; ping(); }
export function openBox(id: number | null) { ui.box = id; ping(); }
/** Runs a change on the league, saves it, and shows whatever message comes back. */
export function act(fn: (L: League) => string | void) { if (!ui.L) return; const L = ui.L; const lv = programLevel(L); const msg = fn(L); save(); if (msg && /COMMITS to you/.test(msg)) celebrate('Commitment', msg.replace(' COMMITS to you!', ` is coming to ${L.teams[L.user].town}`)); else if (programLevel(L) > lv && L.phase !== 'WRAPUP') celebrate(`Program level ${programLevel(L)}`, 'New doors just opened. See the Program screen.'); if (msg) toast(msg); else ping(); }
export function toast(text: string) { const id = Date.now() + Math.random(); ui.toast = { id, text }; ping(); setTimeout(() => { if (ui.toast?.id === id) { ui.toast = null; ping(); } }, 4200); }
export const redraw = ping;
/** True while the field is still acting out a play whose result is already known. */
export const setBusy = (b: boolean) => { if (ui.busy !== b) { ui.busy = b; ping(); } };
export function celebrate(title: string, sub: string) { const id = Date.now() + Math.random(); ui.party = { id, title, sub }; ping(); setTimeout(() => { if (ui.party?.id === id) { ui.party = null; ping(); } }, 3400); }
/** Starts this week's game, or opens the game plan if it is not finished. */
export function kickoff() { if (!ui.L) return; if (!ui.live && needsPlan(ui.L)) { go('gameplan'); return; } ui.live ??= startUserGame(ui.L); if (ui.live) go('game'); }
export function endGame() { const s = ui.live; if (!s || !ui.L) return; ui.live = null; act((L) => finishWeek(L, s)); go('home'); }
/** How often live games stop for the coach. Kept with the save, so it carries over to the next game. */
export function setAsk(a: NonNullable<League['ask']>) { if (ui.live) ui.live.ask = a; act((L) => { L.ask = a; }); }
export function dropGame() { ui.live = null; }
