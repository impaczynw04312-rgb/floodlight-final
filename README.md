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
- **Menu:** **1/2/3** difficulty (Amateur / Pro / Legend) · **W** weather — clear night / rain (slicker ball) / snow (ball holds up, snow settles on the pitch) · **L** match length 1 / 2 / 4 real minutes, clock always runs to 90:00. The cup bracket on the menu tracks your run.
- **Shootout:** best of five, then sudden death, with ✓/✗ kick pips. Aim with the mouse and click / Space to shoot; when defending, pick your corner and click / Space to dive.
- **T** stats panel (possession, shots, on target, xG, passes, tackles, corners, fouls, saves) · **P** pause · **M** mute · **R** restart tie.

## The match around you

- **Broadcast desk** under the pitch: controlled player + stamina + shot power, a **tactical minimap** (2-2-1, both teams and the ball live), a **match momentum graph** with running **xG** and shot counts, and a **commentary feed** calling goals, saves, fouls and shootout kicks.
- **Stadium:** three crowd tiers with gangways that bounce on goals, a roof truss with waving club flags, floodlight pylons with light cones, club banners, a **big screen** showing cup stage, score and clock, and rotating LED ad boards (Drink Moonfizz, Fly Kestrel Air, Turbo Socks…) with a light sweep.
- **Pitch:** checker-mown stripes, worn goalmouths and centre, corner flags, netted goals, live posts. Rain streaks or falling snow with settled patches, depending on weather.
- **AI teammates** hold a shifting formation, spread wide and make runs; **opponents** press, cover lanes, tackle, dribble, pass under pressure and shoot from range — sharper on higher difficulties. **Goalkeepers** track the ball, dive with strong wrists, gather and distribute.
- **Real restarts:** kickoff after every goal, throw-ins, corners, goal kicks, fouls and free kicks with a two-man wall.
- **Goal moment:** scorer banner, confetti, crowd surge and a **slow-motion replay inset** tracing the ball's trajectory into the net.
- **Full time:** trophy, final score (or shootout result), scorers, team stats with xG, **player ratings** for the whole Harborlight squad with **man of the match**, the cup bracket with every result, and a button to the next tie — pitch and both teams still visible behind it.
- **Synthesized sound:** referee whistle, kick thump, post ping and a crowd bed that swells on goals — all WebAudio, no audio files. Deterministic seeded simulation; **zero network requests**.

## Files

- `game/index.html` — the page shell
- `game/src/game.js` — simulation, AI, rules, cup progression, shootout, rendering, broadcast desk, audio, input, screenshot staging (`?shot=cover|goal|shootout|fulltime`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — tiny static server for local play
- `screenshots/` — four real 1280×720 renders: final mid-attack with minimap/momentum/commentary (2–1, 78:24), goal with replay inset, penalty shootout at 2–2, champions screen with ratings and bracket

## Play offline

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or serve `game/` with any static server and open `index.html`.

## License

MIT — see `LICENSE`.
