[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/piratedyan-02/makefun-physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/piratedyan-02/makefun-physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# Tumbleworks — Physics Sandbox

Entry for the make.fun bounty **"Make the best physics sandbox game"**
($100, https://make.fun/bounty/best-physics-sandbox-game-20261129-0300),
by @piratedyan-02.

Build structures and vehicles from beams, blocks, wheels and balloons in
a real verlet physics sandbox — then smash them with the wrecking ball.
Three challenges: build a tower to the star line, bridge the pit and roll
the test ball across, and drive a vehicle you built to the flag.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server. No network request,
no build step, keyboard and mouse only.

- **Click a tool, drag to place** — Beam (1), Block (2), Wheel (3),
  Balloon (4), Wreck ball (5), Grab (6), Eraser (7)
- **← / → (A / D)** drive the wheels of anything you built
- **Space** play/pause, **T** test ball, **R** reset, **C** change challenge

Beams snap to nearby joints, so trusses and towers hold together — until
a joint is over-strained and snaps, or the wrecking ball arrives. Parts
that fall in the pit are lost. HUD shows score, best, parts and challenge
progress.

## Screenshots

Real renders of the game's own code (`?shot=start|play|collapse|build&seed=1`):

- `screenshots/1-start.jpg` — title screen over a tower that reached the star line
- `screenshots/2-play.jpg` — a built vehicle at the flag, challenge done
- `screenshots/3-collapse.jpg` — a tower mid-collapse after the wrecking ball hit
- `screenshots/4-build.jpg` — half-built tower, ghost beam preview, Beam tool selected

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to `/output` and writes `/output/dossier.json` with
`buildDossier` from `vendor/makefun-game.ts` (copied from the kit,
unchanged).

## Files

- `game/index.html`, `game/src/*.js` — the game (fixed 1/60 s step,
  verlet particles + distance constraints, seeded RNG, Web Audio synth
  effects, no assets)
- `main.ts`, `serve.ts`, `vendor/makefun-game.ts`, `shots.json` —
  kit starter files (main.ts / vendor unchanged from the kit)
- `screenshots/` — 4 real renders, each under 256 KiB

Original game: own idea, art, sounds and names. No commercial game
was copied.
