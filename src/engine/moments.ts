import { canPlay, effAt, name } from './core';
import type { Decision, DecisionOption, GameSim } from './sim';
import type { Player } from './types';
import { POSITIONS } from './types';

/**
 * Coaching moments: the calls that come up between fourth downs. `moment` looks at the game and
 * may return one question. `answerMoment` applies the answer. The rules for each effect live in sim.ts.
 */
const opt = (id: string, label: string, detail: string): DecisionOption => ({ id, label, detail });
const word = (x: number) => (x > 3 ? 'strong' : x > -3 ? 'even' : 'weak');
const s1 = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
/** Plays that must pass between two coaching moments. */
const GAP = { few: 99, key: 6, all: 2, none: 99 } as const;

export function moment(g: GameSim): Decision | null {
  if (g.userSide < 0 || g.ask === 'few' || g.ask === 'none') return null;
  const me = g.s[g.userSide]; const them = g.s[1 - g.userSide]; const all = g.ask === 'all'; const cap = (key: string, n: number, max = n) => g.used(key) < (all ? max : n);
  const ask = (key: string, d: Decision) => { g.use(key); return d; };

  if (g.tossOpen) { g.tossOpen = false;
    if (g.opener === g.userSide) return { kind: 'toss', title: 'You won the toss', prompt: `${me.t.town} calls it right. What do you want?`, options: [opt('receive', 'Take the ball', 'Your offense goes first. They get the ball to start the second half.'), opt('defer', 'Defer', 'Your defense goes first. You get the ball to start the second half.')], rec: me.u.passD + me.u.runD > me.u.passO + me.u.runO ? 'defer' : 'receive' };
  }
  if (g.kicking || g.pat !== null) return null;
  // A dinged-up player will not wait for a better time.
  if (g.dinged >= 0) { const p = g.L.players[g.dinged]; g.dinged = -1; if (p && !g.injuries.some((x) => x.id === p.id)) return { kind: `ding:${p.id}`, title: 'Shaken up', prompt: `${name(p)} (#${p.num}, ${p.pos}) limps to the sideline, then grabs a helmet and asks to go back in.`, options: [opt('sit', 'Hold them out', 'Done for the night. The backup plays.'), opt('play', 'Send them back in', 'You keep your starter, at four times the injury risk tonight.')], rec: 'sit' }; }
  if (g.plays.length - g.lastAsk < GAP[g.ask]) return null;

  const mine = g.off === g.userSide; const lead = me.box.pts - them.box.pts; const need = Math.max(1, Math.round(g.dist)); const goal = g.yl + g.dist >= 100; const at = g.spot(); const early = g.q < 4 && !g.ot;
  const line = (id: number) => g.statsOf(id);
  const score = lead === 0 ? 'Tied game' : lead > 0 ? `You lead by ${lead}` : `You trail by ${-lead}`;

  // ---- either side of the ball ----
  if (g.badFlag && cap('flag', 1, 2)) { g.badFlag = false; return ask('flag', { kind: 'flag', title: 'Flag on you', prompt: 'You did not like that call, and neither did the crowd. What do you do?', options: [opt('argue', 'Let the referee hear it', 'Your players feed off it for a while. 1 in 4 chance of 15 more yards.'), opt('settle', 'Settle your players down', 'Fewer flags on your team for the rest of the game.')], rec: 'settle' }); }
  g.badFlag = false;
  if (g.dn === 1 && !g.ot && (g.q === 4 || (g.q === 3 && g.clk < 240)) && Math.abs(lead) >= 28 && cap('backups', 1)) return ask('backups', { kind: 'backups', title: lead > 0 ? 'This one is in hand' : 'This one is getting away', prompt: `${score}. The second string is watching you.`, options: [opt('in', 'Play the backups', 'Starters rest and stay healthy. The backups are thrilled to play.'), opt('stay', 'Keep the starters in', lead > 0 ? 'Run up the score and risk an injury.' : 'Keep fighting.')], rec: 'in' });
  if (g.dn === 1 && g.unanswered >= 14 && cap('swing', 1, 2)) { const n = g.unanswered; g.unanswered = 0; return ask('swing', { kind: 'swing', title: 'They have all the momentum', prompt: `${them.t.town} has scored ${n} straight points. Heads are dropping.`, options: [
    ...(me.to > 0 ? [opt('timeout', 'Call timeout and regroup', `A steady lift for your team. You have ${s1(me.to, 'timeout')}.`)] : []), opt('fire', 'Light a fire', 'Yell. It can give a big lift or make things worse.'), opt('calm', 'Stay the course', 'No change. Trust your players.')], rec: me.to > 0 && early ? 'timeout' : 'calm' }); }

  if (mine) {
    const qb = me.on.QB[0]; const u = g.units();
    if (!g.usedAny('script') && g.dn === 1 && early) return ask('script', { kind: 'script', title: 'Opening drive', prompt: 'Your offense takes the field for the first time. What tone do you set?', options: [opt('pound', 'Run it at them', `Mostly runs this drive. Your matchup is ${word(u.run)}.`), opt('mix', 'Stick to the plan', 'Your normal calls.'), opt('shot', 'Take a shot on play one', 'Throw deep right away, then your normal calls.')], rec: u.run > u.pass + 4 ? 'pound' : 'mix' });
    if (g.sudden && g.dn === 1) { g.sudden = false; if (cap('sudden', 1, 3)) return ask('sudden', { kind: 'sudden', title: 'Sudden change', prompt: `You just took the ball away at ${at}. Their defense is running back on, out of breath.`, options: [opt('shot', 'Go for the throat', 'Throw deep now. They are not set, so your odds are better than usual.'), opt('pound', 'Wear them down', 'Mostly runs this drive.'), opt('mix', 'Stay balanced', 'Your normal calls.')], rec: u.pass > -4 && g.yl < 82 ? 'shot' : 'mix' }); }
    if (qb && g.dn === 1 && cap('qb', 1)) { const x = line(qb.id); const back = me.depth.QB.map((id) => g.L.players[id]).find((p) => p && p.id !== qb.id && canPlay(p) && !me.sat.has(p.id)); if ((x.pin ?? 0) >= 2 || ((x.pa ?? 0) >= 12 && (x.pc ?? 0) / x.pa! < 0.36)) return ask('qb', { kind: `qb:${qb.id}`, title: 'Your quarterback is struggling', prompt: `${name(qb)} is ${x.pc ?? 0} of ${x.pa} with ${s1(x.pin ?? 0, 'interception')}.`, options: [opt('talk', 'Talk to your quarterback', 'Usually helps the passing game. Sometimes it adds pressure.'), ...(back ? [opt('pull', `Go to ${name(back)}`, `The backup is rated ${back.ovr}. ${name(qb)} is rated ${qb.ovr} and will not be happy.`)] : []), opt('stick', 'Say nothing', 'Show faith. Your quarterback will remember it.')], rec: back && effAt(back, 'QB') > effAt(qb, 'QB') - 3 ? 'pull' : 'talk' }); }
    if (g.dn === 1 && cap('hot', 1, 2)) { const hot = [...me.on.RB, ...me.on.WR, ...me.on.TE].find((p) => { const x = line(p.id); return !g.usedAny(`hot${p.id}`) && ((x.ry ?? 0) >= 60 && x.ry! / x.ra! >= 5 || (x.rcy ?? 0) >= 60); });
      if (hot) { g.use(`hot${hot.id}`); const x = line(hot.id); const y = Math.max(x.ry ?? 0, x.rcy ?? 0); return ask('hot', { kind: `hot:${hot.id}`, title: 'Hot hand', prompt: `${name(hot)} (#${hot.num}, ${hot.pos}) has ${y} yards and wants the ball.`, options: [opt('feed', 'Feed the hot hand', 'Far more touches for three drives. Tired legs come faster.'), opt('decoy', 'Use as a decoy', 'The defense is staring. Passes to everyone else get easier this drive.'), opt('mix', 'Spread it around', 'No change.')], rec: 'feed' }); } }
    if (g.dn <= 2 && g.yl >= 35 && g.yl <= 72 && !g.ot && g.clk > 20 && cap('trick', 1, 2) && (all || g.drives.length >= 5 || lead < 0)) return ask('trick', { kind: 'trick', title: 'The trick play', prompt: `Your ${me.t.staff.some((s) => s.role === 'OC') ? 'coordinator' : 'assistant'} says the safeties are creeping up. The flea flicker is there. Ball on ${at}. ${score}.`, options: [opt('flea', 'Run the flea flicker', 'Hand it off, pitch it back, throw it deep.'), opt('reverse', 'Run the reverse', 'Your fastest receiver takes it around the other end.'), opt('save', 'Save it', 'Call a normal play.')], rec: lead < 0 || u.pass > 2 ? 'flea' : 'save' });
    if (g.dn === 3 && cap(`3o${g.q}`, g.q === 4 ? 2 : 1, 9)) {
      if (need <= 3) return ask(`3o${g.q}`, { kind: 'third', title: `3rd & ${goal ? 'goal' : need}`, prompt: `Ball on ${at}. ${score}. What is the call?`, options: [opt('power', 'Power run', `Behind your best blockers. Fewer losses, fewer big gains. Your matchup is ${word(u.run)}.`), opt('sticks', 'Quick throw', `Aim just past the marker. Your matchup is ${word(u.pass)}.`), opt('shot', 'Play action deep', 'They expect a run. High risk, big reward.')], rec: u.pass > u.run + 8 ? 'sticks' : 'power' });
      return ask(`3o${g.q}`, { kind: 'third', title: `3rd & ${goal ? 'goal' : need}`, prompt: `Ball on ${at}. ${score}. They have blitzed ${them.plan.blitz > 55 ? 'a lot' : them.plan.blitz > 35 ? 'now and then' : 'very little'} this season.`, options: [opt('sticks', 'Throw to the marker', 'Just far enough for a first down.'), opt('screen', 'Screen pass', 'Safe and quick. Great if they blitz, short if they do not.'), opt('draw', 'Draw play', 'A run when they expect a pass. No interception risk.'), ...(g.yl < 82 ? [opt('shot', 'Go deep', 'Low odds, big reward.')] : [])], rec: need > 14 && g.yl < 82 ? 'draw' : them.plan.blitz > 60 && need < 9 ? 'screen' : 'sticks' });
    }
    return null;
  }

  // ---- your defense is on the field ----
  const runs = g.O.box.ra; const passes = g.O.box.pa + g.O.box.sk; const pct = Math.round((100 * runs) / Math.max(1, runs + passes)); const habit = runs + passes < 8 ? `They like to run on ${g.O.plan.run}% of plays.` : `They have run on ${pct}% of plays tonight.`;
  if (g.q === 4 && !g.ot && lead < 0 && lead >= -16 && g.clk <= 210 && g.clk > 25 && g.dn < 4 && me.to > 0 && !g.usedAny('clock')) return ask('clock', { kind: 'clock', title: 'Manage the clock', prompt: `${them.t.town} has the ball and ${g.clockText()} left to kill. You trail by ${-lead} with ${s1(me.to, 'timeout')}.`, options: [opt('use', 'Use timeouts now', 'Stop the clock after each play while you have them.'), opt('hold', 'Save them for your offense', 'You will want them on your own drive.')], rec: g.clk < 170 ? 'use' : 'hold' });
  if (g.dn === 4) {
    const c = g.aiFourth(g.O.plan.aggr / 100); const fg = Math.round(117 - g.yl); const tight = Math.abs(lead) <= 8 && (g.q === 4 || !!g.ot);
    if (c === 'fg' && (tight || all) && cap('ice', 2, 9)) return ask('ice', { kind: 'ice', title: `They try a ${fg}-yard field goal`, prompt: `${score}. The kicker is measuring the steps.`, options: [opt('rush', 'Go for the block', 'Ten players rush the kick and try to get a hand on it.'), ...(me.to > 0 && !g.ot ? [opt('ice', 'Ice the kicker', `Spend a timeout. ${s1(me.to, 'timeout')} left. The kick is a little harder.`)] : []), opt('safe', 'Play it safe', 'Watch for a fake and hope for a miss.')], rec: me.to > 0 && !g.ot && g.clk < 60 ? 'ice' : 'safe' });
    if (c === 'punt' && cap('puntd', 1, 9) && (all || g.q >= 2)) return ask('puntd', { kind: 'puntd', title: 'They are punting', prompt: `Ball on ${at}. ${score}.`, options: [opt('block', 'Send everyone', 'Everyone rushes the punter. Nobody is back to return it.'), opt('return', 'Set up a return', 'More returns, and longer ones.')], rec: g.q === 4 && lead < 0 && g.yl < 25 ? 'block' : 'return' });
    if (c === 'go' && cap('stop4', 2, 9)) return ask('stop4', stand(g, `4th & ${goal ? 'goal' : need}`, `They are going for it at ${at}. ${score}. ${habit}`, need, 'stop'));
    return null;
  }
  if (g.dn === 1 && cap('shadow', 1, 2)) { const star = [...g.O.on.RB, ...g.O.on.WR, ...g.O.on.TE, ...g.O.on.QB].find((p) => { const x = line(p.id); return !g.usedAny(`sh${p.id}`) && ((x.ry ?? 0) >= 60 || (x.rcy ?? 0) >= 60); });
    if (star) { g.use(`sh${star.id}`); const x = line(star.id); return ask('shadow', { kind: `shadow:${star.id}`, title: 'One player is beating you', prompt: `${name(star)} (#${star.num}, ${star.pos}) has ${Math.max(x.ry ?? 0, x.rcy ?? 0)} yards already.`, options: [opt('key', 'Take that player away', 'Double coverage and an extra tackler for the rest of the game. Everyone else gets a bit more room.'), opt('base', 'Trust the plan', 'No change.')], rec: 'key' }); } }
  if (g.dn === 1 && !g.ot && g.drivePlays >= 5 && g.yl >= 45 && !g.usedAny(`st${g.drives.length}`) && cap('drive', 2, 9)) { g.use(`st${g.drives.length}`); return ask('drive', stand(g, g.yl >= 80 ? 'Red zone stand' : 'They are on the move', `${s1(g.drivePlays, 'play')} so far on this drive, and they are at ${at}. ${habit}`, 10, 'stand')); }
  if (g.dn === 3 && cap(`3d${g.q}`, 1, 9)) return ask(`3d${g.q}`, stand(g, `Stop them on 3rd & ${goal ? 'goal' : need}`, `Ball on ${at}. ${score}. ${habit}`, need, 'stop'));
  return null;
}

/** A defensive call, for one play ("stop") or the rest of the drive ("stand"). */
function stand(g: GameSim, title: string, prompt: string, need: number, kind: 'stop' | 'stand'): Decision {
  const run = kind === 'stand' ? g.O.plan.run : g.O.plan.run + (need <= 2 ? 25 : need >= 7 ? -42 : -12);
  return { kind, title, prompt, options: [opt('box', 'Load the box', 'Shuts down the run. Leaves room to throw.'), opt('cover', 'Drop into coverage', 'Harder to throw. Leaves room to run.'), opt('blitz', 'Blitz', 'More sacks and hurried throws, and more big plays if they beat it.'), opt('base', 'Base defense', 'Trust the plan.')], rec: run >= 58 ? 'box' : run <= 36 ? 'cover' : 'base' };
}

export function answerMoment(g: GameSim, kind: string, id: string): boolean {
  const me = g.s[g.userSide]; const [k, n] = kind.split(':'); const pid = Number(n); const r = g.r; const say = (t: string, big = false) => g.note(t, big);
  const sit = (ps: Player[]) => { ps.forEach((p) => me.sat.add(p.id)); g.lineup(me); };
  switch (k) {
    case 'toss': g.setToss(id === 'receive'); say(`${me.t.town} ${id === 'receive' ? 'will receive.' : 'defers to the second half.'}`); return true;
    case 'ding': if (id === 'sit') sit([g.L.players[pid]]); else g.risky.add(pid); return true;
    case 'flag': if (id === 'settle') me.dis += 25; else { me.lift += 2; if (r.chance(0.25)) { say(`Flag: unsportsmanlike conduct on the ${me.t.town} sideline. 15 more yards.`, true); g.markOff(15); } else say('The referee has heard enough from your sideline, and your players love it.'); } return true;
    case 'backups': if (id === 'in') { const out = POSITIONS.filter((p) => p !== 'K').flatMap((pos) => me.on[pos]); const next = new Set(out.map((p) => p.id)); sit(out); say(`${me.t.town} empties the bench.`); for (const pos of POSITIONS) for (const p of me.on[pos]) if (!next.has(p.id)) g.mood.set(p.id, 5); } return true;
    case 'swing': if (id === 'timeout') { me.to--; me.lift += 2.2; say(`Timeout, ${me.t.town}. ${me.to} left.`); } else if (id === 'fire') { const v = r.range(-2.2, 4.2); me.lift += v; say(v > 1.5 ? 'That got their attention. Your sideline is jumping.' : v > 0 ? 'A few players nod. It helps a little.' : 'It does not land. The sideline goes quiet.'); } return true;
    case 'script': case 'sudden': if (id === 'shot') g.oCall = k === 'sudden' ? 'shot+' : 'shot'; else g.setMode(id); return true;
    case 'qb': if (id === 'pull') { sit([g.L.players[pid]]); g.mood.set(pid, -7); say(`${me.on.QB[0] ? name(me.on.QB[0]) : 'The backup'} comes in at quarterback.`, true); } else if (id === 'talk') { const ok = r.chance(0.7); me.practice.pass += ok ? 2 : -1.5; say(ok ? 'Your quarterback nods and takes a deep breath.' : 'Your quarterback looks more nervous than before.'); } else g.mood.set(pid, 4); return true;
    case 'hot': if (id === 'feed') g.feed = { id: pid, until: g.drives.length + 3 }; else if (id === 'decoy') { g.setMode('decoy'); g.feed = { id: pid, until: -1 }; } return true;
    case 'trick': if (id !== 'save') g.oCall = id; return true;
    case 'third': g.oCall = id; return true;
    case 'clock': g.clockPlan = id as 'use' | 'hold'; return true;
    case 'ice': case 'puntd': if (id === 'ice') { me.to--; say(`Timeout, ${me.t.town}, to ice the kicker. ${me.to} left.`); } g.stCall = id; return true;
    case 'shadow': if (id === 'key') g.shadow = pid; return true;
    case 'stop': g.dCall = id; return true;
    case 'stand': g.setDefMode(id); return true;
  }
  return false;
}
