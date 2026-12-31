import { describe, expect, it } from 'vitest';
import { finishWeek, runCamp, setCaptains, startSeason, startUserGame } from '../src/engine/season';
import { me, roster } from '../src/engine/core';
import { BASICS, currentTip, markTip } from '../src/tutorial';
import { make } from './helpers';

describe('tutorial', () => {
  it('walks through camp in order and finishes tips when the coach does them', () => {
    const L = make(3); const id = () => currentTip(L, 'home', null)?.id;
    expect(id()).toBe('welcome'); markTip(L, 'welcome'); expect(id()).toBe('camp'); runCamp(L, 'install'); expect(id()).toBe('captains');
    setCaptains(L, roster(L, L.user).slice(0, 3).map((p) => p.id)); expect(id()).toBe('depth'); markTip(L, 'depth'); markTip(L, 'schemes'); expect(id()).toBe('skills');
    me(L).staff.forEach((s) => (s.pts = 0)); expect(id()).toBe('start'); startSeason(L); expect(BASICS.findIndex((x) => x.id === id())).toBeGreaterThan(6);
    ['inbox', 'scout', 'plan', 'focus', 'recruit'].forEach((x) => markTip(L, x)); expect(id()).toBe('kickoff');
    const g = startUserGame(L)!; expect(currentTip(L, 'game', g)?.id).toBe('play'); g.runAll(); expect(currentTip(L, 'game', g)?.id).toBe('final'); finishWeek(L, g); expect(id()).toBe('grades');
  });
  it('explains each later phase once, and stays quiet when off', () => {
    const L = make(4); L.career.seasons = 1; L.phase = 'SPRING'; expect(currentTip(L, 'home', null)?.id).toBe('spring'); markTip(L, 'spring'); expect(currentTip(L, 'home', null)).toBeNull();
    L.phase = 'SUMMER'; expect(currentTip(L, 'home', null)?.id).toBe('summer'); L.tips!.off = true; expect(currentTip(L, 'home', null)).toBeNull();
  });
});
