# STRINGBOUND

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Arkaeppz/stringbound/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/Arkaeppz/stringbound/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**YOUR KNIGHTS CARRY NO SWORDS — 1 PUPPET A TURN, HIS SWORD IS YOURS.**

A turn-based tactics tragedy in six acts. Your four wardens — Mira, Bram, Sella
and Odric — carry spools of thread, never blades. Each turn you move them into
tether range, then **pull the strings of one enemy**: that puppet moves and
attacks his own allies with his own weapon. Every other enemy telegraphs its
intent (`⚔ 12 → Bram`) before it acts, and the forecast rail tells you exactly
what your puppet will deal, whether it kills, and which of your wardens falls
next phase if you end the turn as-is.

## How to play

1. **Move** — click a warden (or keys `1`–`4` / `Tab`), click a cyan tile.
   The dotted diamond is that warden's tether reach. `U` undoes the move.
2. **Puppet** — click a gold-ringed enemy in tether range, move him on the
   violet tiles, click his victim on the red tiles.
3. **Forecast** — the right rail shows damage, hit chance, KILL or survival,
   terrain modifiers, and the named warden at risk next enemy phase.
4. **PULL THE STRINGS** (`Enter`) — clean resolution with damage numbers and
   honest MISS feedback (curtain cover, armor clang).
5. **End turn** (`E`) — telegraphed intents resolve in the open.

Keyboard: arrows/WASD + `Enter` for tiles, `Q` ability, `Esc` cancel.
Mouse works for everything.

## The law of the stage (terrain is a weapon)

| Terrain | Effect |
|---|---|
| ★ Spotlight | Puppet standing there deals **+4 dmg** |
| High balcony | Warden there tethers **+1 range** |
| Curtain | **Blocks tether lines**; adjacent units gain cover (miss chance) |
| Trapdoor | 5 fall dmg stepping in, **8 when shoved in** |

Abilities combine: Bram **shoves** enemies into trapdoors/spotlights, Sella
**double-tethers** (+2 puppet move), Mira **re-strings** to swap puppets,
Odric **braces** (halves intent damage, aura −2). Six enemy kinds — Brute,
Hexer, piercing Lancer, armored Shieldbearer, fast Skitter, and **The Hollow
King**, who is puppet-resistant: two wardens must hold his strings at once.

Campaign: **6 acts**, each ends when its whole enemy force (captain included)
falls; the Finale ends the campaign. Progress saves in `localStorage`.
Deterministic seeded dice per map, WebAudio bleeps, zero network, no assets.

## Run it

Open `game/index.html` in any desktop browser (works from `file://`), or serve
the folder: `python3 -m http.server` then visit `/game/`.

Staged screenshot states: append `#shot1` (cover), `#shot2`, `#shot3` or
`#shot4` to the URL — real mid-battle positions built through the normal rules.

## Files (single-job)

- `game/index.html` / `game/style.css` — stage shell, 1280×800 canvas
- `game/js/data.js` — wardens, enemies, terrain, 6 maps
- `game/js/state.js` — game state, seeded RNG, persistence, screenshot states
- `game/js/rules.js` — movement, tethers, puppet resolution, enemy phase
- `game/js/ai.js` — telegraphed intents, named-loser threat forecast
- `game/js/render.js` — isometric painted stage, silhouettes, strings, chips
- `game/js/hud.js` — turn order, forecast rail, legend, action bar, menus
- `game/js/input.js` — mouse + keyboard
- `game/js/audio.js` — WebAudio bleeps
- `game/js/main.js` — boot, hash routing, render loop
- `main.ts` — copies `game/` + `screenshots/` to output, builds the dossier
- `vendor/makefun-game.ts`, `LICENSE` — Make.fun kit files

Entered in the [best turn-based tactics game bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600) on Make.fun.
