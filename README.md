[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/impaczynw04312-rgb/floodlight-final/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/impaczynw04312-rgb/floodlight-final/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Floodlight Final

A complete, original 6-a-side soccer game for the desktop browser. No install, no network — serve `game/` with any static server and open `index.html`.

**Three ties, one trophy.** You are **Harborlight** (teal, est. 1962) attacking right, and the Floodlight Cup runs quarter-final → semi-final → final: **Stonebridge** (red, "The Masons"), then **Kestrel City** (violet), then **Embervale** (amber, "The Forge") — three different kits, squads and banners. Win and advance; lose and retry the tie; finish level and it goes to a **penalty shootout**. The whole pitch fits one 1280×720 screen — both goals, both teams, the ball, a broadcast scorebug, a stadium big screen and a match clock are always in frame.

## How to play

- **WASD / arrows** — move the highlighted player (gold ring + marker). Every player carries a surname-and-number tag; the ball carrier's tag shows his live match rating.
- **Shift** — sprint, draining the stamina bar. **Hold Space** — charged shot; power bar fills, dashed line shows your aim, mouse picks the corner. Overcharge and it balloons.
- **X** — pass to the teammate nearest your mouse marker. **C** — through-ball into space. **Z** — tackle / pressure (win it clean or concede a free kick with a wall). **Q / Tab** — switch player.
- **F** — change formation: **2-2-1 Balanced**, **3-1-1 Low Block**, **1-2-2 Attack**, **All-Out Kitchen Sink**. Teammates really reposition and push higher or sit deeper; opponents have shapes of their own (Stonebridge park it, Embervale come at you). **B** — make a substitution: the most fatigued outfielder comes off for a fresh bench player (three changes, fourth-official board and all).
- **Half-time** stops the clock at 45:00 for a **manager team talk** — **1 Rally** (+morale, faster legs), **2 Calm** (fatigue melts), **3 Tactical** (new shape) — with a fatigue report and your bench. Fatigue accrues all match, slows tired legs, and shows as pips under name tags.
- **Menu:** **1/2/3** difficulty (Amateur / Pro / Legend) · **W** weather — clear night / rain (slicker ball) / snow (ball holds up, snow settles on the pitch) · **L** match length 1 / 2 / 4 real minutes, clock always runs to 90:00 · **F** formation with mini diagrams · **K** kit. The cup bracket and achievements cabinet on the menu track your run.
- **Shootout:** best of five, then sudden death, with ✓/✗ kick pips. Aim with the mouse and click / Space to shoot; when defending, pick your corner and click / Space to dive.
- **T** stats panel (possession, shots, on target, xG, passes, tackles, corners, fouls, saves) · **P** pause · **M** mute · **R** restart tie.

## The match around you

- **Broadcast desk** under the pitch: controlled player + stamina + fatigue + shot power, a **formation diagram** with subs/morale/talk chips, a **tactical minimap** (both shapes named, both teams and the ball live), a **match momentum graph** with running **xG** and shot counts, and a **commentary feed** calling goals, saves, fouls, substitutions and shootout kicks.
- **Cup meta across all three ties:** a **Golden Boot race** table with assist and clean-sheet leaders, and a ten-**achievement cabinet** (First Blood, Brace Hero, Hat-Trick, Comeback Kings, Clean Sheet, Super Sub, Tactician, Shootout Hero, Golden Boot, Champions) with unlock toasts. **Unlockable kits** — Away Ivory, Midnight and Retro 1962, each with its own shirt pattern (sash / checker / stripes) — are earned by winning ties and lifting the trophy.
- **VAR review:** every goal is checked against a computed offside line (second-last defender), drawn dashed across the pitch with a margin readout and verdict beside the replay inset.
- **Stadium life:** three crowd tiers with gangways that bounce on goals, a waving **card-mosaic tifo** in both ends, hanging club banners, a roof truss with flags, floodlight pylons with light cones (and long player shadows), a **dugout** with manager and bench, **pitch-side photographers** with flashbulbs, club banners, a **big screen** showing cup stage, score and clock, and rotating LED ad boards (Drink Moonfizz, Fly Kestrel Air, Turbo Socks…) with a light sweep.
- **Pitch:** checker-mown stripes, worn goalmouths and centre, corner flags, netted goals, live posts. Rain streaks or falling snow with settled patches, depending on weather.
- **AI teammates** hold a shifting formation, spread wide and make runs; **opponents** press, cover lanes, tackle, dribble, pass under pressure and shoot from range — sharper on higher difficulties. **Goalkeepers** track the ball, dive with strong wrists, gather and distribute.
- **Real restarts:** kickoff after every goal, throw-ins, corners, goal kicks, fouls and free kicks with a two-man wall.
- **Goal moment:** scorer banner, confetti **cannons** at the corners, crowd surge, a **VAR check panel** with offside line and margin, and a **slow-motion replay inset** tracing the ball's trajectory into the net. Shootouts get a **dossier panel**: taker order, keeper records, Golden Boot leader and a pressure meter.
- **Full time:** an animated **trophy lift** for champions (captain hoisting the cup under sunburst rays), final score (or shootout result), scorers, team stats with xG, shape/talk/subs/kit summary, **player ratings** with **man of the match**, the cup bracket, the **Golden Boot race** and the **achievements cabinet** — pitch and both teams still visible behind it.
- **Synthesized sound:** referee whistle, kick thump, post ping and a crowd bed that swells on goals — all WebAudio, no audio files. Deterministic seeded simulation; **zero network requests**.

## Files

- `game/index.html` — the page shell
- `game/src/game.js` — simulation, AI, rules, cup progression, shootout, rendering, broadcast desk, audio, input, screenshot staging (`?shot=cover|goal|shootout|fulltime`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — tiny static server for local play
- `screenshots/` — four real 1280×720 renders: final mid-attack in the Retro kit with formation diagram, substitution board and achievement toast (2–1, 78:24), goal with VAR review and replay inset, penalty shootout at 2–2 with dossier and pressure meter, champions screen with trophy lift, ratings, Golden Boot race and full cabinet

## Play offline

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or serve `game/` with any static server and open `index.html`.

## License

MIT — see `LICENSE`.
