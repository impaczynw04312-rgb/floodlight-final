[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/impaczynw04312-rgb/floodlight-final/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/impaczynw04312-rgb/floodlight-final/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Floodlight Final

A complete, original 6-a-side soccer game for the desktop browser. No install, no network — serve `game/` with any static server and open `index.html`.

**One night, one trophy.** You are **Harborlight** (teal, est. 1962) attacking right; **Embervale** (amber, "The Forge") defend the far goal. The whole pitch fits one 1280×720 screen — both goals, both teams, the ball, a broadcast scorebug and a match clock are always in frame. A match lasts two real minutes while the clock runs to 90:00, then the whistle goes, the trophy comes out, and the rematch button appears.

## How to play

- **WASD / arrows** — move the highlighted player (gold ring + marker).
- **Shift** — sprint, draining the stamina bar in the bottom-left HUD.
- **Hold Space** — charged shot; the power bar fills, the dashed line shows your aim, release to shoot. Overcharge and it balloons. Mouse position aims the shot at a corner.
- **X** — pass to the teammate nearest your mouse marker (dashed blue guide + ring). **C** — through-ball into space ahead of him.
- **Z** — tackle / pressure when defending. Win it clean or give away a foul and a free kick with a wall.
- **Q / Tab** — switch controlled player. **Mouse** — aim marker for passes and shots; click also charges a shot.
- **T** stats panel · **P** pause · **M** mute · **R** restart · **1/2/3** difficulty (Amateur / Pro / Legend) · **W** on the menu toggles rain (slicker ball).

## The match around you

- **AI teammates** hold a formation that shifts with the ball, spread wide and make runs when you have it; the receiver of a pass runs to meet it.
- **AI opponents** press the carrier, cover the passing lane, tackle, dribble past you, pass under pressure and shoot from range — faster and sharper on higher difficulties.
- **Goalkeepers** track the ball across their goal, dive at shots with strong wrists, gather loose balls and distribute to a teammate.
- **Real restarts:** kickoff after every goal, throw-ins, corners, goal kicks, fouls and free kicks with a two-man wall. Posts are live — woodwork included.
- **Broadcast dressing:** crowd stands with club banners, floodlight pylons with light cones, ad boards (Drink Moonfizz, Fly Kestrel Air, Turbo Socks…), striped mown grass, corner flags, netted goals, a possession bar, a scrolling commentary ticker that calls goals, saves and fouls, and confetti plus a scorer banner when the net bulges.
- **Full-time screen:** trophy, final score, scorers with minutes, possession/shots/on-target/corners/passes/tackles/saves/fouls, and a rematch button — pitch, goals and both teams still visible behind it.
- **Synthesized sound:** referee whistle, kick thump, post ping and a crowd bed that swells on goals — all WebAudio, no audio files. Deterministic seeded simulation; **zero network requests**.

## Files

- `game/index.html` — the page shell
- `game/src/game.js` — simulation, AI, rules, rendering, HUD, audio, input, screenshot staging (`?shot=cover|goal|corner|fulltime`)
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `serve.ts` — tiny static server for local play
- `screenshots/` — four real 1280×720 renders: mid-attack cover (2–1, 78:24), goal moment, corner with stats panel, full-time trophy

## Play offline

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Or serve `game/` with any static server and open `index.html`.

## License

MIT — see `LICENSE`.
