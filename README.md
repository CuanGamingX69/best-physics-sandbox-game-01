# Gravity Yard — Physics Sandbox

[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/CuanGamingX69/best-physics-sandbox-game-01/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/CuanGamingX69/best-physics-sandbox-game-01/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

A 2D physics sandbox game built for the [make.fun](https://make.fun) bounty
"Make the best physics sandbox game". Build with planks, crates, wheels,
springs, ropes, balloons and TNT — then watch it all collapse, fly, or hold.

## Play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open
http://localhost:8080). No network, no build step: every file the game loads
is under `game/`.

- **Move** — drag parts around, throw them.
- **Plank** — drag from one end to the other to size a wooden beam.
- **Crate / Metal / Ball / Wheel / Balloon** — click to drop one in.
- **Spring / Rope** — click two parts to link them.
- **TNT** — click to place; it blows after a short fuse.
- **Erase** — click a part to remove it.

Keys: `1`–`0` pick tools, `X` erases, `Space` pauses, `R` rotates the plank
ghost.

Challenges: **Bridge the Gap** (span the gap, hold the crate 5 seconds),
**Topple the Tower** (knock the star down with 3 wrecking balls), and
**Launch the Ball** (get the ball into the green goal).

## How it is built

- Custom 2D rigid-body engine in `game/src/physics.js` (circles and boxes,
  sequential-impulse collisions, spring / rod / rope constraints) — no physics
  library, no network.
- Parts, scenes, game state, rendering, input, UI and synthesised WebAudio
  sounds split into one file per job under `game/src/`.
- `main.ts` copies `game/` and `screenshots/` to `/output` and writes
  `/output/dossier.json` with the vendored make.fun library.

Referral code: `nw5twxyk`

## License

MIT — see [LICENSE](LICENSE).
