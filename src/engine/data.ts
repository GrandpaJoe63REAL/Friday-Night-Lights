import type { Defense, FacilityKey, Offense, Pos, RatingKey, StaffRole } from './types';

export const FIRST = ('James Marcus Tyler DeShawn Mateo Cole Isaiah Hunter Malik Diego Wyatt Xavier Landon Trey Caleb Andre Bryce Javier Eli Darius Mason Jalen Colton Luis Noah Terrell Brody Kai Gavin Devin Owen Carlos Jaxon Micah Tristan Amari Garrett Elijah Nico Dante Reid Khalil Bo Emmanuel Austin Rashad Levi Tavion Cody Angel Grady Zion Peyton Roman Quentin Silas Dawson Omar Chase Tyrell Beau Julian Keenan Logan Santiago Wade Cedric Rhett Donovan Ty Felix Jamal Sawyer Ronan Marquis Jesse Vincent Kobe Dylan Tanner Ezekiel Aidan Preston Rafael Clay Damon Easton Miles Hayes Jorge Leo Theo Corbin Lamar Nash Ismael Brock Tobias Kendrick Shane Ruben Walker Jaylen Asher Pierce').split(' ');
export const LAST = ('Smith Johnson Carter Ramirez Boone Whitaker Hughes Okafor Dalton Reyes Bennett McCoy Sutton Vasquez Pruitt Coleman Hargrove Delgado Brooks Tatum Sullivan Fields Navarro Maddox Greer Holloway Barnes Trujillo Kerr Winslow Abbott Mercer Fuentes Shaw Caldwell Rhodes Ingram Salazar Beck Monroe Tran Hatcher Lowe Castillo Pickett Dawkins Nolan Hendrix Ochoa Tillman Rowe Gaines Marsh Quintero Baxter Colvin Stokes Lindqvist Avery Becker Cruz Fontenot Guidry Haynes Jamison Kowalski Lang McBride Norwood Oakes Petty Ransom Sayers Thibodeaux Upton Vance Weller Yates Zamora Alston Briggs Crowder Dupree Eastman Frazier Gentry Hollis Ivey Jarrett Keller Lyles Moreno Neal Ortega Pace Ruiz Sharpe Tolliver Underwood Villa Ware Youngblood Kaleo Nakamura Singh Bautista Osei Mbeki Petrov Larkin Dorsey').split(' ');

export const CONFS = ['Red River', 'Coastal Plains', 'High Mesa', 'Timberline'];
export const REGIONS = ['East Region', 'East Region', 'West Region', 'West Region'];

type S = [town: string, mascot: string, abbr: string, c1: string, c2: string];
// Eight schools per conference, in CONFS order. All are fictional.
export const SCHOOLS: S[] = [
  ['Oak Ridge', 'Lions', 'OAK', '#d99a1c', '#1c2a4a'], ['Silver Creek', 'Hawks', 'SLV', '#8fa3b8', '#22344d'],
  ['Pine Crest', 'Bears', 'PIN', '#2f7d4f', '#e8e0c9'], ['Harlan', 'Drillers', 'HAR', '#c8452e', '#16181d'],
  ['Millbrook', 'Mustangs', 'MIL', '#2e6fc0', '#ffffff'], ['Cedar Bluff', 'Raiders', 'CED', '#7a3b8f', '#d8c27a'],
  ['Westview', 'Tigers', 'WES', '#e2711d', '#111418'], ['Lincoln Park', 'Patriots', 'LIN', '#b3283a', '#1f3b70'],
  ['Port Haven', 'Mariners', 'PTH', '#1f8fa8', '#0f2c40'], ['East Bay', 'Sharks', 'EBY', '#3a7fd0', '#cfd8e3'],
  ['Lakeside', 'Vikings', 'LAK', '#5a4bbd', '#f0c93d'], ['Gulf Shores', 'Pelicans', 'GLF', '#d9a441', '#13445c'],
  ['Marsh Landing', 'Gators', 'MAR', '#3f8f3a', '#f08a24'], ['Bayou Central', 'Rougarou', 'BAY', '#9c2f4d', '#c9b27c'],
  ['Saint Clair', 'Crusaders', 'STC', '#a8202e', '#e8e8ec'], ['Riverdale', 'Rams', 'RIV', '#3566b8', '#d7b14a'],
  ['Mesa Verde', 'Scorpions', 'MES', '#c44f2a', '#f2dfb8'], ['Dry Fork', 'Roughnecks', 'DRY', '#6b7687', '#e0a32e'],
  ['Sage Valley', 'Spartans', 'SAG', '#2d8a6e', '#101a1c'], ['Red Rock', 'Bulldogs', 'RED', '#b5322b', '#efe6d6'],
  ['Cactus Flats', 'Coyotes', 'CAC', '#b98a3b', '#3c2413'], ['Fort Dawson', 'Cavalry', 'FTD', '#d1b23c', '#1b2b57'],
  ['Copper Hill', 'Miners', 'COP', '#b8683a', '#1a1c22'], ['Pecos City', 'Outlaws', 'PEC', '#4a8bbf', '#101216'],
  ['Summit Ridge', 'Elk', 'SUM', '#3b7a57', '#e4d9b8'], ['Timber Falls', 'Lumberjacks', 'TIM', '#a53a2b', '#1f3d2d'],
  ['Granite Peak', 'Titans', 'GRA', '#7d8ea3', '#1b2230'], ['Northside', 'Eagles', 'NOR', '#2559a8', '#f1c232'],
  ['Bear Hollow', 'Grizzlies', 'BRH', '#8a5a33', '#e9dcc3'], ['Clearwater', 'Otters', 'CLW', '#2aa3b5', '#143042'],
  ['Frost Lake', 'Huskies', 'FRO', '#8067c7', '#e8ebf5'], ['Ironwood', 'Knights', 'IRO', '#bf2f3c', '#22252c'],
];
export const NATIONALS: S[] = [
  ['Bishop Carrow', 'Monarchs', 'BCM', '#c9a227', '#14213d'], ['Desert Ridge Prep', 'Firebirds', 'DRP', '#d1482f', '#0f0f12'],
  ['Magnolia Academy', 'Chargers', 'MAG', '#3f9fd6', '#f4f4f4'], ['St. Aurelius', 'Gladiators', 'STA', '#8a1f2d', '#d8c27a'],
];
export const FEEDERS = ['Middle', 'Junior High', 'Intermediate', 'Youth League', 'Prep'];
export const FEEDER_NAMES = ['Washington', 'Eastside', 'Jefferson', 'Maple Street', 'Roosevelt', 'Hillcrest', 'Carver', 'Sam Houston', 'Fairview', 'Crockett', 'Mission', 'Prairie View', 'Kennedy', 'Lone Star', 'Riverbend', 'Travis', 'Bluebonnet', 'Franklin'];

export const RATING_LABEL: Record<RatingKey, string> = {
  spd: 'Speed', acc: 'Acceleration', agi: 'Agility', str: 'Strength', sta: 'Stamina',
  thp: 'Arm strength', tha: 'Accuracy', pkt: 'Pocket awareness', vis: 'Vision', hnd: 'Hands', rte: 'Route running',
  rbk: 'Run block', pbk: 'Pass block', tck: 'Tackling', prs: 'Pass rush', cov: 'Coverage', kpw: 'Kick power', kac: 'Kick accuracy',
  iq: 'Football IQ', cmp: 'Composure', dis: 'Discipline', lea: 'Leadership', coa: 'Coachability',
};
export const RATING_GROUPS: { name: string; keys: RatingKey[] }[] = [
  { name: 'Physical', keys: ['spd', 'acc', 'agi', 'str', 'sta'] },
  { name: 'Offense', keys: ['thp', 'tha', 'pkt', 'vis', 'hnd', 'rte', 'rbk', 'pbk'] },
  { name: 'Defense and kicking', keys: ['tck', 'prs', 'cov', 'kpw', 'kac'] },
  { name: 'Mental', keys: ['iq', 'cmp', 'dis', 'lea', 'coa'] },
];
export const POS_WEIGHTS: Record<Pos, Partial<Record<RatingKey, number>>> = {
  QB: { thp: 18, tha: 30, pkt: 18, iq: 14, cmp: 8, spd: 6, agi: 6 },
  RB: { spd: 20, acc: 16, agi: 18, vis: 22, str: 10, hnd: 8, sta: 6 },
  WR: { spd: 22, acc: 12, agi: 10, hnd: 26, rte: 24, iq: 6 },
  TE: { hnd: 22, rte: 14, rbk: 22, str: 18, spd: 14, pbk: 10 },
  OL: { rbk: 32, pbk: 32, str: 24, iq: 6, agi: 6 },
  DL: { str: 26, prs: 28, tck: 26, acc: 12, agi: 8 },
  LB: { tck: 32, spd: 16, str: 14, cov: 14, prs: 12, iq: 12 },
  DB: { cov: 34, spd: 24, acc: 12, agi: 10, tck: 12, iq: 8 },
  K: { kpw: 45, kac: 45, cmp: 10 },
};
export const SIZE: Record<Pos, [ht: number, wt: number]> = {
  QB: [73, 185], RB: [69, 180], WR: [71, 168], TE: [74, 210], OL: [73, 255], DL: [73, 235], LB: [71, 200], DB: [70, 165], K: [69, 160],
};
export const ROSTER_TARGET: Record<Pos, number> = { QB: 3, RB: 5, WR: 7, TE: 3, OL: 8, DL: 7, LB: 6, DB: 7, K: 1 };
export const ROSTER_SIZE = 47;
export const POS_NAME: Record<Pos, string> = { QB: 'Quarterback', RB: 'Running back', WR: 'Wide receiver', TE: 'Tight end', OL: 'Offensive line', DL: 'Defensive line', LB: 'Linebacker', DB: 'Defensive back', K: 'Kicker / Punter' };

export interface SchemeInfo { desc: string; needs: RatingKey[]; run: number; slots: Partial<Record<Pos, number>>; fitPos: Pos[] }
export const OFFENSES: Record<Offense, SchemeInfo> = {
  'Spread': { desc: 'Three or four wide, quick reads and space for athletes.', needs: ['spd', 'agi', 'hnd', 'tha'], run: 48, slots: { QB: 1, RB: 1, WR: 4, TE: 0, OL: 5 }, fitPos: ['QB', 'RB', 'WR'] },
  'Wing-T': { desc: 'Misdirection and pulling guards. Small, smart teams love it.', needs: ['vis', 'rbk', 'iq', 'agi'], run: 76, slots: { QB: 1, RB: 3, WR: 1, TE: 1, OL: 5 }, fitPos: ['RB', 'OL', 'TE'] },
  'Power I': { desc: 'Fullback, tight end, downhill. Win the line of scrimmage.', needs: ['str', 'rbk', 'vis', 'tck'], run: 64, slots: { QB: 1, RB: 2, WR: 2, TE: 1, OL: 5 }, fitPos: ['RB', 'OL', 'TE'] },
  'Option': { desc: 'Read a defender and make him wrong. Needs a running quarterback.', needs: ['spd', 'acc', 'dis', 'vis'], run: 82, slots: { QB: 1, RB: 3, WR: 2, TE: 0, OL: 5 }, fitPos: ['QB', 'RB', 'OL'] },
  'Air Raid': { desc: 'Throw it until they stop it. Needs an arm and protection.', needs: ['tha', 'rte', 'hnd', 'pbk'], run: 28, slots: { QB: 1, RB: 1, WR: 4, TE: 0, OL: 5 }, fitPos: ['QB', 'WR', 'OL'] },
};
export const DEFENSES: Record<Defense, { desc: string; needs: RatingKey[]; slots: Partial<Record<Pos, number>>; run: number; pass: number; fitPos: Pos[] }> = {
  '4-3': { desc: 'Balanced front. Four linemen get the pressure.', needs: ['str', 'tck', 'prs'], slots: { DL: 4, LB: 3, DB: 4 }, run: 1, pass: 0, fitPos: ['DL', 'LB'] },
  '3-4': { desc: 'Four linebackers and pressure from anywhere.', needs: ['tck', 'prs', 'iq'], slots: { DL: 3, LB: 4, DB: 4 }, run: 1.5, pass: -0.5, fitPos: ['DL', 'LB'] },
  '3-3-5': { desc: 'Speed on the field to run with spread teams.', needs: ['spd', 'cov', 'iq'], slots: { DL: 3, LB: 3, DB: 5 }, run: -1.5, pass: 1.5, fitPos: ['LB', 'DB'] },
  '4-2-5': { desc: 'Four rushers and five defensive backs.', needs: ['prs', 'cov', 'spd'], slots: { DL: 4, LB: 2, DB: 5 }, run: -0.5, pass: 1, fitPos: ['DL', 'DB'] },
};
export const OFF_LIST = Object.keys(OFFENSES) as Offense[];
export const DEF_LIST = Object.keys(DEFENSES) as Defense[];

export interface SkillInfo { id: string; name: string; branch: string; desc: string; per: string }
const sk = (id: string, name: string, branch: string, desc: string, per: string): SkillInfo => ({ id, name, branch, desc, per });
/** Each role has two or three branches. A skill unlocks once the one before it in the same branch has a rank. */
export const SKILLS: Record<StaffRole, SkillInfo[]> = {
  HC: [
    sk('hc_teach', 'Scheme Teacher', 'Scheme Specialist', 'Your schemes are learned faster and fit better.', '+20% scheme learning, +0.6 to both units'),
    sk('hc_adjust', 'Second-Half Adjuster', 'Scheme Specialist', 'Your team is better after halftime.', '+0.9 in the second half'),
    sk('hc_stage', 'Big Stage', 'Scheme Specialist', 'Your team rises in the playoffs.', '+1.0 in playoff games'),
    sk('hc_dev', 'Player Developer', 'Developer', 'Everyone improves more each year.', '+5% growth'),
    sk('hc_pot', 'Potential Unlocker', 'Developer', 'Raw players close the gap to their potential.', '+6% growth when far from potential'),
    sk('hc_young', 'Freshman Whisperer', 'Developer', 'Freshmen and sophomores improve faster.', '+5% growth for underclassmen'),
    sk('hc_cult', 'Culture Builder', 'Culture Builder', 'Morale recovers every week.', '+0.7 morale each week'),
    sk('hc_straight', 'Straight and Narrow', 'Culture Builder', 'Fewer off-field incidents and penalties.', '-12% incidents and flags'),
    sk('hc_town', 'Pillar of the Town', 'Culture Builder', 'Boosters give you more time and more money.', '+8% income, softer booster losses'),
  ],
  OC: [
    sk('oc_run', 'Run Game Mastery', 'Ground', 'A better rushing attack.', '+1.1 run offense'),
    sk('oc_ball', 'Ball Security', 'Ground', 'Fewer fumbles and interceptions.', '-10% giveaways'),
    sk('oc_clock', 'Clock Management', 'Ground', 'Bleeds the clock when you lead late.', '+5% run success when protecting a lead'),
    sk('oc_pass', 'Passing Game Guru', 'Air', 'A better passing attack.', '+1.1 pass offense'),
    sk('oc_red', 'Red Zone Architect', 'Air', 'Finishes drives with touchdowns.', '+1.2 inside the 20'),
    sk('oc_2min', '2-Minute Maestro', 'Air', 'Sharper at the end of each half.', '+2.0 in the final two minutes'),
  ],
  DC: [
    sk('dc_run', 'Front Seven Fury', 'Front', 'Stuffs the run.', '+1.1 run defense'),
    sk('dc_blitz', 'Blitz Designer', 'Front', 'More sacks and fewer blown blitzes.', '+10% sacks'),
    sk('dc_wall', 'Red Zone Wall', 'Front', 'Bend, but do not break.', '+1.2 inside your 20'),
    sk('dc_cov', 'Coverage Shell Expert', 'Coverage', 'Takes away the pass.', '+1.1 pass defense'),
    sk('dc_hawk', 'Ball Hawks', 'Coverage', 'More takeaways.', '+10% takeaways'),
    sk('dc_close', 'Closer', 'Coverage', 'Protects leads in the fourth quarter.', '+1.2 in the fourth quarter'),
  ],
  ST: [
    sk('st_kick', 'Kicking Lab', 'Specialists', 'More accurate kicks and longer punts.', '+4% on kicks, +1.5 yards per punt'),
    sk('st_ice', 'Ice in the Veins', 'Specialists', 'Kickers handle late pressure.', '+5% on fourth-quarter kicks'),
    sk('st_ret', 'Return Game', 'Hidden Yards', 'Better returns.', '+2 yards per return'),
    sk('st_cov', 'Coverage Units', 'Hidden Yards', 'Opponents return less.', '-2 yards per return allowed'),
  ],
  SC: [
    sk('sc_str', 'Strength Program', 'Weight Room', 'Physical ratings grow faster.', '+8% physical growth'),
    sk('sc_spd', 'Speed Lab', 'Weight Room', 'Speed and acceleration grow faster.', '+10% speed growth'),
    sk('sc_inj', 'Injury Prevention', 'Durability', 'Fewer injuries.', '-10% injuries'),
    sk('sc_cond', 'Fourth-Quarter Legs', 'Durability', 'Players tire more slowly and recover faster.', '-9% fatigue'),
  ],
  AA: [
    sk('aa_study', 'Study Hall Enforcement', 'Classroom', 'Grades rise across the team.', '+0.02 GPA each week'),
    sk('aa_tutor', 'Tutor Network', 'Classroom', 'Study hall helps struggling players more.', '+30% study hall effect'),
    sk('aa_char', 'Character Counts', 'Future', 'Fewer off-field incidents.', '-12% incidents'),
    sk('aa_college', 'Scholarship Liaison', 'Future', 'More college offers for seniors.', '+1 point on each college evaluation'),
  ],
  FA: [
    sk('fa_eye', 'Film Grinder', 'Film room', 'Every number in every call is closer to the truth.', '+5% accuracy on all calls'),
    sk('fa_scout', 'Opponent Tendencies', 'Film room', 'Knows what the other team does before they do it.', '+8% accuracy on defense'),
    sk('fa_chart', 'Fourth-Down Chart', 'Numbers', 'Go, kick or punt, worked out ahead of time.', '+8% accuracy on fourth downs and kicks'),
    sk('fa_clock', 'Clock Math', 'Numbers', 'Stays calm when the clock runs down.', '+8% accuracy late in each half'),
  ],
};
export const MAX_RANK = 3;
export const ROLE_NAME: Record<StaffRole, string> = { HC: 'Head coach', OC: 'Offensive coordinator', DC: 'Defensive coordinator', ST: 'Special teams', SC: 'Strength & conditioning', AA: 'Academic advisor', FA: 'Student GM' };
export const ARCHETYPES: Record<StaffRole, { name: string; desc: string; skills: string[]; off?: Offense[]; def?: Defense[] }[]> = {
  HC: [
    { name: 'Scheme Specialist', desc: 'Wins with the chalkboard. Schemes install faster and fit better.', skills: ['hc_teach'] },
    { name: 'Developer', desc: 'Turns raw freshmen into stars.', skills: ['hc_dev'] },
    { name: 'Culture Builder', desc: 'Discipline, grades and morale come first.', skills: ['hc_cult'] },
  ],
  OC: [
    { name: 'Run-Heavy Guru', desc: 'Wants the ball on the ground.', skills: ['oc_run', 'oc_ball'], off: ['Wing-T', 'Power I', 'Option'] },
    { name: 'Spread Innovator', desc: 'Creates space for athletes.', skills: ['oc_pass', 'oc_red'], off: ['Spread'] },
    { name: 'Air Raid Disciple', desc: 'Would throw on fourth and inches.', skills: ['oc_pass', 'oc_2min'], off: ['Air Raid', 'Spread'] },
  ],
  DC: [
    { name: 'Defensive Disruptor', desc: 'Pressure on every down.', skills: ['dc_run', 'dc_blitz'], def: ['4-3', '3-4'] },
    { name: 'Coverage Professor', desc: 'Disguises everything.', skills: ['dc_cov', 'dc_hawk'], def: ['3-3-5', '4-2-5'] },
    { name: 'Old-School Run Stopper', desc: 'Nobody runs on this front.', skills: ['dc_run', 'dc_wall'], def: ['4-3', '3-4'] },
  ],
  ST: [
    { name: 'Field Position Fanatic', desc: 'Every yard counts.', skills: ['st_ret', 'st_cov'] },
    { name: 'Kicking Coach', desc: 'A former college kicker.', skills: ['st_kick', 'st_ice'] },
  ],
  SC: [
    { name: 'Iron Coach', desc: 'Lives in the weight room.', skills: ['sc_str', 'sc_spd'] },
    { name: 'Sports Scientist', desc: 'Keeps players on the field.', skills: ['sc_inj', 'sc_cond'] },
  ],
  AA: [
    { name: 'Study Hall Enforcer', desc: 'No homework, no practice.', skills: ['aa_study', 'aa_tutor'] },
    { name: 'College Counselor', desc: 'Knows every college recruiter.', skills: ['aa_college', 'aa_char'] },
  ],
  FA: [
    { name: 'Stats Whiz', desc: 'A student who turns every play into a number.', skills: ['fa_chart', 'fa_clock'] },
    { name: 'Film Junkie', desc: 'A student who watches every opponent three times.', skills: ['fa_eye', 'fa_scout'] },
  ],
};

export const FACILITIES: Record<FacilityKey, { name: string; desc: string }> = {
  weight: { name: 'Weight room', desc: 'Faster player growth, most of all strength.' },
  training: { name: 'Training room', desc: 'Fewer injuries and quicker recovery.' },
  film: { name: 'Film room', desc: 'Sharper scouting reports and a bigger edge from game planning.' },
  field: { name: 'Field and turf', desc: 'Better practices and a stronger home advantage.' },
  classroom: { name: 'Classrooms and tutoring', desc: 'Higher grades, so fewer ineligible players.' },
  stadium: { name: 'Stadium', desc: 'More gate money, and recruits notice.' },
};
export const FAC_KEYS = Object.keys(FACILITIES) as FacilityKey[];

export const LEVELS = [
  { xp: 0, name: 'Startup program', unlock: 'Local recruiting and four assistant coaches. Facilities up to level 4.' },
  { xp: 350, name: 'Competitive program', unlock: 'Strength & conditioning coach. Facilities up to level 6.' },
  { xp: 900, name: 'Regional name', unlock: 'Academic advisor, region-wide recruiting and out-of-state games. Facilities up to level 8.' },
  { xp: 1700, name: 'State contender', unlock: 'Middle-school (7th grade) scouting. Facilities up to level 10.' },
  { xp: 2800, name: 'State powerhouse', unlock: 'Statewide recruiting and national showcase games.' },
  { xp: 4300, name: 'Dynasty', unlock: 'Three extra attention points every week.' },
];

export const INJURIES: { name: string; min: number; max: number; w: number }[] = [
  { name: 'Ankle sprain', min: 1, max: 2, w: 28 }, { name: 'Bruised ribs', min: 1, max: 1, w: 14 }, { name: 'Hamstring strain', min: 1, max: 3, w: 18 },
  { name: 'Concussion protocol', min: 1, max: 2, w: 13 }, { name: 'Shoulder sprain', min: 2, max: 4, w: 10 }, { name: 'Broken hand', min: 3, max: 5, w: 7 },
  { name: 'High ankle sprain', min: 3, max: 6, w: 6 }, { name: 'Broken collarbone', min: 6, max: 9, w: 3 }, { name: 'Torn ACL', min: 22, max: 34, w: 2 },
];

export const COLLEGES: Record<string, string[]> = {
  'Major conference': ['Texas Gulf', 'Alabaster State', 'Great Lakes', 'Pacific Coast', 'Old Dominion Tech', 'Carolina Union', 'Oklahoma Plains', 'Cumberland'],
  'Mid-major': ['North Prairie', 'Bayou State', 'Rocky Mountain Tech', 'Ohio Central', 'Coastal Georgia', 'Desert State'],
  'FCS': ['Montana Northern', 'Delaware Valley', 'Sam Bridger', 'East Dakota', 'Piedmont'],
  'Division II': ['West Hills', 'Ouachita Forks', 'Ferris Lake', 'Pine Mountain State', 'Angelo Springs'],
  'Division III / walk-on': ['Wheaton Grove', 'Trinity Ridge', 'Mount Alder', 'Linfield Oaks', 'Hardin Creek'],
};

export const PRACTICES = {
  balanced: { name: 'Balanced', desc: 'A little of everything.' },
  run: { name: 'Run game', desc: '+1.5 run offense this week.' },
  pass: { name: 'Passing game', desc: '+1.5 pass offense this week.' },
  rundef: { name: 'Run defense', desc: '+1.5 run defense this week.' },
  passdef: { name: 'Pass defense', desc: '+1.5 pass defense this week.' },
  special: { name: 'Special teams', desc: 'Better kicks and returns this week.' },
  fundamentals: { name: 'Fundamentals', desc: 'Extra growth for everyone, no game-week bonus.' },
} as const;
export const LOADS = {
  rest: { name: 'Light', desc: 'Recover fast and get hurt less. Little growth.' },
  normal: { name: 'Normal', desc: 'The standard week.' },
  hard: { name: 'Hard conditioning', desc: 'More growth and stamina, but tired legs and more injuries.' },
} as const;

export const SPORTS = ['Basketball', 'Track', 'Baseball', 'Wrestling'] as const;
export const RECRUIT_ACTIONS = {
  text: { name: 'Text', cost: 1, gain: 4, once: false, desc: 'A quick check-in. Once a week.' },
  call: { name: 'Call home', cost: 2, gain: 7, once: false, desc: 'Talk with the family. Once a week.' },
  scout: { name: 'Scout film', cost: 1, gain: 0, once: false, desc: 'Sharpen your read on ratings and potential.' },
  camp: { name: 'Camp invite', cost: 3, gain: 12, once: true, desc: 'See the player up close. Also scouts them.' },
  gameday: { name: 'Game-day visit', cost: 3, gain: 10, once: true, desc: 'Worth more when you are winning and the stadium is nice.' },
  visit: { name: 'Home visit', cost: 5, gain: 18, once: true, desc: 'The big pitch in the living room.' },
} as const;
export type RecruitAction = keyof typeof RECRUIT_ACTIONS;
export const DISTRICT_WEEKS = 10;
export const ELIG_WEEKS = [3, 6, 9];
export const SPRING_WEEKS = 3;
