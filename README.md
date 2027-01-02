# Friday Night Lights

A high school football coaching and management game that runs in a web browser. You are the head coach and the front office. Take over a weak or average school and build it into a powerhouse over many seasons.

No account, server or API key is needed. Your career saves itself in the browser.

## Play it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev        # then open the address it prints
```

Other commands:

| Command | What it does |
| --- | --- |
| `npm run build` | Type-checks and builds the site into `dist/` |
| `npm run build:single` | Builds one self-contained HTML file into `dist-single/` |
| `npm test` | Runs the engine tests, including three 8-year careers |

## Publish it

`.github/workflows/pages.yml` tests, builds and publishes the game to GitHub Pages whenever `main` changes. Turn it on once: repository **Settings > Pages > Source > GitHub Actions**.

## What is in the game

- **A living state.** 32 fictional schools in four conferences, plus four national powers. Every game in the state is simulated play by play.
- **A full year.** Camp, ten games, four playoff rounds, awards, three weeks of spring, summer, repeat.
- **Players.** 23 ratings, potential, work ethic, GPA, off-field risk, morale, fatigue and injuries. Anyone can change position, at a cost while he learns it.
- **Coaches.** Three head coach styles, five kinds of assistants, and 33 skills across their skill trees. Commitments expire and rivals poach.
- **A new plan every week.** Read the scouting report, then choose how to attack, what to take away, practice and workload. The plan resets after each game.
- **Game day.** Five offenses, four defenses, live sliders, and about two dozen coaching moments a game: third downs, defensive stands, trick plays, fake punts, timeouts, hot hands, struggling quarterbacks and more. "Your calls" shows how each one worked out. Choose how often the game asks. Every answer shows its risk, and a Student GM on your staff adds odds that get more accurate as they improve.
- **A live broadcast.** 22 players act out every snap on a night field, with your school's colors, crowd, confetti and big-play banners. Animations can be turned off in Options.
- **Recruiting.** Spend attention points on calls, camps and visits. Make promises and keep them. Bend the rules and risk investigators.
- **The program.** Six facilities, a budget, boosters, a principal, program levels that unlock new reach, and job offers (or a firing).
- **A tutorial.** Tips walk you through your first season, then once through each later phase. The Tips page has them all, and you can turn them off.
- **Your coach.** Build a character, pick a backstory and a coaching style, then meet the athletic director and sign your contract in a short, skippable cutscene.
- **A friendly start.** A welcome card introduces your town, an assistant coach gives the tips, and your staff can finish camp for you.
- **Three ways to start.** Average Joes, Small-town Underdog and Hotbed Powerhouse, with five difficulty sliders.

## Where things are

| Path | Job |
| --- | --- |
| `src/engine/types.ts` | Every data shape: league, team, player, coach, game |
| `src/engine/data.ts` | Schools, schemes, skills, facilities, costs. Most balance numbers live here |
| `src/engine/gen.ts` | Creates schools, players, coaches and recruits |
| `src/engine/school.ts`, `src/ui/SchoolEditor.tsx` | Your school's name, colors, logo, uniforms, stadium and field |
| `src/engine/depth.ts` | Lineups, unit ratings and scheme fit |
| `src/engine/lineup.ts`, `src/ui/Lineup.tsx` | The lineup cards on the depth chart: who stands where, grades against the state, swaps |
| `src/ui/DepthSpot.tsx` | A player's depth chart spot, shown on inbox messages and player cards |
| `src/engine/sim.ts` | The play-by-play game engine and the biggest calls |
| `src/engine/moments.ts` | The other coaching moments: when they come up and what each answer does |
| `src/engine/film.ts` | The Student GM: tries each answer on copies of the live game, then blurs the odds by skill. Also the risk text |
| `src/engine/todo.ts` | What is left to do, for the office lists and the red box in the menu |
| `src/engine/season.ts` | Schedule, weekly loop, playoffs, awards, spring and summer |
| `src/engine/recruit.ts`, `events.ts`, `grow.ts` | Recruiting, inbox stories, player growth |
| `src/engine/coach.ts`, `src/ui/Portrait.tsx`, `Signing.tsx` | The coach's look and story, the drawn portraits, and the contract cutscene |
| `src/ui/choreo.ts`, `LiveField.tsx` | Moves the players for each play, and draws the field |
| `src/tutorial.ts` | Every tutorial tip and when it shows |
| `src/screens/`, `src/ui/` | What you see |
| `src/store.ts` | Current game, saving and navigation |

The engine has no browser code, so it can be tested or reused on its own. All randomness comes from a saved seed, so the same choices give the same season.
