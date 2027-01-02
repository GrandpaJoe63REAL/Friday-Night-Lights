export type Pos = 'QB' | 'RB' | 'WR' | 'TE' | 'OL' | 'DL' | 'LB' | 'DB' | 'K';
export const POSITIONS: Pos[] = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'DB', 'K'];

export type RatingKey =
  | 'spd' | 'acc' | 'agi' | 'str' | 'sta'
  | 'thp' | 'tha' | 'pkt' | 'vis' | 'hnd' | 'rte' | 'rbk' | 'pbk' | 'tck' | 'prs' | 'cov' | 'kpw' | 'kac'
  | 'iq' | 'cmp' | 'dis' | 'lea' | 'coa';
export type Ratings = Record<RatingKey, number>;

export type Sport = 'Basketball' | 'Track' | 'Baseball' | 'Wrestling';
export type PromiseKind = 'playing' | 'position' | 'jersey';
export interface PlayerPromise { kind: PromiseKind; pos?: Pos; num?: number; year: number }

export type StatKey =
  | 'gp' | 'gs' | 'snp'
  | 'pa' | 'pc' | 'py' | 'ptd' | 'pin' | 'sk'
  | 'ra' | 'ry' | 'rtd' | 'fum'
  | 'tgt' | 'rec' | 'rcy' | 'rctd'
  | 'tk' | 'tfl' | 'sck' | 'int' | 'pd' | 'ff' | 'fr' | 'dtd'
  | 'pan' | 'ska'
  | 'fgm' | 'fga' | 'xpm' | 'xpa' | 'pun' | 'puy'
  | 'kry' | 'krtd';
export type Stats = Partial<Record<StatKey, number>>;

export interface Injury { name: string; weeks: number }
export interface SeasonLine { year: number; grade: number; tid: number; pos: Pos; ovr: number; st: Stats; gradeAvg: number }

export interface Player {
  id: number; tid: number; first: string; last: string; num: number;
  grade: number; pos: Pos; ht: number; wt: number;
  r: Ratings; ovr: number; pot: number; we: number;
  aca: number; gpa: number; risk: number;
  morale: number; fatigue: number;
  inj: Injury | null; elig: boolean; susp: number;
  fam: Partial<Record<Pos, number>>;
  sport?: Sport; legacy?: boolean; captain?: boolean; study?: boolean; starter?: boolean;
  promises: PlayerPromise[];
  st: Stats; gSum: number; gN: number; lastGrade?: number;
  hist: SeasonLine[]; awards: { year: number; name: string }[];
  prevOvr?: number; campNote?: string; brokenPromise?: boolean;
}

export type PrefKey = 'winning' | 'facilities' | 'academics' | 'playing' | 'proximity';
export interface Prospect extends Player {
  home: number;                       // conference whose feeder schools the player comes from
  feeder: string; stars: number; scouted: number;
  suitors: Record<number, number>;    // team id -> interest
  prefs: Record<PrefKey, number>;
  committed: number | null; legacyTid?: number;
  used: Partial<Record<string, number>>;  // recruiting action -> last week used
  classYear: number;
}

export type StaffRole = 'HC' | 'OC' | 'DC' | 'ST' | 'SC' | 'AA' | 'FA';
export interface Staff {
  id: number; first: string; last: string; role: StaffRole; arch: string; age: number;
  lvl: number; xp: number; pts: number; skills: Record<string, number>;
  pay: number; years: number; teach: number;
}

export type Offense = 'Spread' | 'Wing-T' | 'Power I' | 'Option' | 'Air Raid';
export type Defense = '4-3' | '3-4' | '3-3-5' | '4-2-5';
export interface GamePlan {
  off: Offense; def: Defense;
  run: number; tempo: number; aggr: number; blitz: number; rot: number;
  deep: number; key: 'run' | 'pass' | 'balanced';
}

export type FacilityKey = 'weight' | 'training' | 'film' | 'field' | 'classroom' | 'stadium';
export interface Personality { aggr: number; recruit: number; develop: number; discipline: number }

export interface TeamYear {
  year: number; w: number; l: number; cw: number; cl: number; prestige: number;
  result: string; confTitle: boolean; state: boolean; vacated?: boolean; coach: string;
}

/** How a school looks. Missing on schools nobody has customized. */
export interface SchoolLook {
  shape: 'shield' | 'circle' | 'hexagon' | 'diamond' | 'square' | 'pennant'; emblem: string;
  lid: 'main' | 'second' | 'white' | 'black'; pants: 'main' | 'second' | 'white' | 'black';
  turf: 'green' | 'blue' | 'red' | 'gray' | 'school'; stadium: string; motto: string;
}
export interface Team {
  look?: SchoolLook;
  tid: number; town: string; mascot: string; abbr: string; c1: string; c2: string;
  conf: number;                       // -1 = national (out-of-state) program
  size: string; prestige: number; academics: number; community: number; boosters: number;
  fac: Record<FacilityKey, number>; cash: number;
  pers: Personality; style: string; plan: GamePlan; fam: Record<string, number>;
  staff: Staff[]; roster: number[]; depth: Partial<Record<Pos, number[]>>;
  w: number; l: number; cw: number; cl: number; pf: number; pa: number; streak: number;
  elo: number; rival: number; hist: TeamYear[];
  agg: { runs: number; passes: number; ry: number; py: number; ory: number; opy: number; blitz: number; fourthGo: number; fourth: number };
  banned?: boolean; equip: number;
}

export interface TeamBox {
  pts: number; q: number[]; fd: number; plays: number; ry: number; ra: number; py: number; pc: number; pa: number;
  to: number; sk: number; pen: number; penY: number; top: number; t3: number; t3m: number; t4: number; t4m: number; rz: number; rztd: number;
}
export interface PlayLog {
  q: number; clk: number; off: number; dn: number; dist: number; yl: number; text: string; gain: number;
  kind: 'run' | 'pass' | 'sack' | 'kick' | 'punt' | 'kickoff' | 'pen' | 'info' | 'turnover' | 'td' | 'fg' | 'conv';
  hs: number; as: number; wp: number; big?: boolean;
}
export interface Drive { off: number; q: number; clk: number; start: number; end: number; plays: number; yds: number; time: number; res: string }
export interface PBox { id: number; tid: number; name: string; pos: Pos; num: number; st: Stats; grade: number }
export interface Box {
  home: TeamBox; away: TeamBox; players: PBox[]; drives: Drive[]; plays: PlayLog[];
  injuries: { id: number; tid: number; name: string; inj: Injury }[]; potg: number; ot: number;
}
export type Round = 'District Semifinal' | 'District Final' | 'Regional Final' | 'State Championship';
export interface Game {
  id: number; week: number; home: number; away: number; type: 'non' | 'conf' | 'playoff'; round?: Round;
  played: boolean; hs: number; as: number; ot?: number; box?: Box; note?: string;
}

export type Phase = 'PRESEASON' | 'REGULAR' | 'PLAYOFFS' | 'WRAPUP' | 'SPRING' | 'SUMMER';

export interface MsgOption { id: string; label: string; detail: string }
export interface Msg {
  id: number; year: number; week: number; from: string; title: string; body: string;
  kind: string; pid?: number; pids?: number[]; tid?: number; data?: Record<string, number | string>;
  options?: MsgOption[]; outcome?: string; read?: boolean;
}
export interface News { year: number; week: number; text: string; mine: boolean }

export interface Sliders { parity: number; injuries: number; academics: number; transfers: number; boosters: number }
export type Mode = 'standard' | 'underdog' | 'powerhouse';

/** The parts of the game plan the coach must set again every week. */
export type PlanPart = 'attack' | 'stop' | 'practice' | 'load';
export interface WeekPlan {
  practice: 'balanced' | 'run' | 'pass' | 'rundef' | 'passdef' | 'special' | 'fundamentals';
  load: 'rest' | 'normal' | 'hard'; focus: number[]; did?: PlanPart[];
}
export interface Goal { id: string; text: string; who: string; target: number; done?: boolean; value?: string }
export interface AwardLine { name: string; pid: number; pname: string; tid: number; pos: Pos; note: string }
export interface Offer { pid: number; name: string; pos: Pos; ovr: number; college: string; level: string; gpa: number; full: boolean }
export interface SeasonSummary {
  year: number; champ: number; runner: number; score: string; mrFootball: string; mrTid: number;
  myRec: string; myResult: string; myTid: number; awards: AwardLine[]; offers: Offer[];
}
export interface WrapReport {
  awards: AwardLine[]; allConf: AwardLine[]; offers: Offer[]; goals: Goal[]; prestigeFrom: number; prestigeTo: number;
  xp: number; xpLines: string[]; notes: string[]; fired?: boolean; jobs: number[]; retired: string[];
}
export interface SummerReport {
  signed: number[]; gains: { id: number; from: number; to: number }[]; left: string[]; joined: string[]; walkons: number;
}
export interface Legend { pid: number; name: string; pos: Pos; num: number; years: string; ovr: number; line: string; college: string; tid: number; score: number }

export type Background = 'local' | 'player' | 'teacher' | 'assistant';
/** How the coach looks. `skin` and `hairC` are positions in the color lists in coach.ts. */
export interface CoachLook {
  skin: number; hair: 'short' | 'buzz' | 'curly' | 'afro' | 'long' | 'bun' | 'locs' | 'bald'; hairC: number;
  beard: 'none' | 'stubble' | 'mustache' | 'goatee' | 'full'; eyes: 'none' | 'glasses' | 'shades'; hat: 'none' | 'cap' | 'visor' | 'beanie'; top: 'polo' | 'hoodie' | 'jacket' | 'suit';
}

export interface League {
  coach?: { look: CoachLook; bg: Background; vow?: string };
  v: number; seed: number; rng: number; nextId: number;
  year: number; phase: Phase; week: number; springWeek: number;
  user: number; mode: Mode; coachName: string; sliders: Sliders;
  teams: Team[]; players: Record<number, Player>; prospects: Prospect[];
  games: Game[]; inbox: Msg[]; news: News[]; market: Staff[];
  xp: number; trust: number; heat: number; strikes: number; ap: number;
  plan: WeekPlan; goals: Goal[]; captainsSet: boolean; campDone: boolean;
  wrap: WrapReport | null; summer: SummerReport | null; summaries: SeasonSummary[]; legends: Legend[];
  career: { w: number; l: number; titles: number; conf: number; seasons: number; d1: number };
  outOfState: boolean; fundraised: boolean; budgetLog: { year: number; text: string; amt: number }[];
  incidents: number; favorUsed: boolean; portal: { pid: number; why: string }[]; over?: boolean;
  /** How often live games stop for a call. */
  ask?: 'all' | 'key' | 'few' | 'none';
  tips?: { done: string[]; off?: boolean; again?: boolean };
}
