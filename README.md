[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/jas1229/musegame-survival/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/jas1229/musegame-survival/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

# Emberfall — Survive Five Nights

An original top-down survival game for the make.fun bounty
**"Make the best survival game"** (`best-survival-game-20261130-2200`).

You wake on a wild island with nothing but your hands. Gather wood, stone,
fiber and berries, craft a stone axe and a torch, build a campfire and log
walls — and survive **5 nights** while wolves hunt after dark. Hunger drains,
cold bites at night away from fire, and dawn is the only safe hour.

## How to play

Serve the static files (any static server; `game/` is self-contained, no
network) and open it in a desktop browser:

```sh
node serve.ts            # serves game/ on http://localhost:8080
# or: python3 -m http.server 8080 --directory game
```

| Input | Action |
|---|---|
| WASD / arrows | Move |
| Mouse click | Chop / gather / fight (swing) |
| E | Gather nearest resource |
| C | Craft & build menu (keys 1–6 craft) |
| B | Build mode — place campfire / wall with a click |
| Q | Eat berries (or cooked meat) |
| 1–8 | Select hotbar slot (click a slot to eat from it) |
| P / Esc | Pause · Space / click: start & restart |

## Systems

- **Day/night cycle** — 150 s days (day → dusk → night → dawn); the sky,
  stars, moon and a darkness overlay with firelight change with the hour.
- **Health / hunger / warmth** — hunger drains always; warmth drains at
  night unless you are near a campfire or carrying a lit torch; at zero
  either eats your health.
- **Gathering & inventory** — trees → wood, rocks → stone, bushes →
  berries, grass → fiber; wolves drop raw meat. Eight-slot hotbar.
- **Crafting & building** — stone axe, pine torch, campfire (warmth, light,
  cooking), log wall (blocks wolves), cooked meat, fiber bandage.
- **Threat** — wolves stalk and chase after dusk (more each night), with
  off-screen warning markers; they cannot cross log walls.
- **Win / lose** — survive 5 nights for the dawn win screen; die of hunger,
  cold or wolves for the game-over screen. Best run is kept in localStorage.
- **Sound** — small synthesized WebAudio effects (chop, pickup, craft,
  wolf); no audio files.

## Files

- `main.ts` — the make.fun entry program: copies `game/` + `screenshots/`
  to the output dir and writes `dossier.json` with `vendor/makefun-game.ts`
  (copied from the kit, unchanged).
- `game/index.html` + `game/src/` — the game, plain ES modules, no
  libraries, no network requests:
  - `config.js` — tuning, palette, recipes
  - `random.js` — seeded RNG (mulberry32)
  - `world.js` — island, survivor, wolves, gathering, crafting, day/night
  - `render.js` — all canvas drawing, lighting, HUD, panels
  - `input.js` — keyboard + mouse
  - `audio.js` — synthesized sound effects
  - `shots.js` — deterministic screenshot scenes
  - `main.js` — boot, game loop, screens
- `screenshots/` — 4 real renders of the game's own code, taken in headless
  Chromium via `shots.json` (`?shot=day|night|build|end&seed=7`).

## Screenshots

1. `1-day.jpg` — daytime gathering (autopilot chopping a tree, HUD + hotbar)
2. `2-night.jpg` — night, wolves closing in by campfire light
3. `3-build.jpg` — campfire + log wall built, craft menu open
4. `4-end.jpg` — the "You survived" dawn win screen

Each screenshot is a staged scene played forward by the game's own rules
(`game/src/shots.js`, same pattern as the kit starter's `shots.js`).

## Local check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
node <kit>/cli/makefun.mjs check --kit <kit> --repo . --worktree
```

Results recorded 2026-12-01 (see below; screenshots taken with headless
Chromium installed via Playwright on this VM).

## Test results (2026-12-01, this VM)

- `node --check` on all 8 game sources: OK.
- Headless logic test (`/tmp/world-test.mjs`, seed 7): island generates
  (110 resources, 420 decor), gathering/crafting/building all work, wolves
  spawn at night, combat damages wolves, win path reaches `over='won'`.
- Play-tested in headless Google Chrome 158 (installed from the official
  .deb; Playwright's own Chromium download repeatedly failed — see below)
  at 1280×720: title → Space/click start → WASD move → click chop →
  C craft menu → live play, all reached; **zero console errors and zero
  external requests** (all art is canvas-drawn, no network).
- Screenshots: 4 real renders via `?shot=day|night|build|end&seed=7`,
  all ≤ 256 KiB (43,075 / 47,388 / 75,935 / 63,935 bytes).
- `MAKEFUN_OUTPUT_DIR=out node main.ts`: **exit 0**, `dossier.json`
  written (378,659 bytes).
- `node <kit>/cli/makefun.mjs check --kit <kit> --repo . --worktree`
  (2026-12-01 11:01 UTC): **4 passed, 1 failed, 15 skipped, 5 checked at
  submission** — passes: `competition_open`, `snapshot` (20 files,
  375,728 bytes), `license_osi` (MIT), `entrypoint` (main.ts, node22).
  The one failure is `transcripts_present` (no transcripts bundle yet —
  the parent agent's session bundle supplies it at submit time). The 5
  "at submission" items (repo public, repo owner, repo created after open,
  commit pushed, duplicate snapshot) can only pass once the repo is public
  on GitHub under jas1229. There is **no local grade** for this bounty
  ("grading is the server's, not check's" — the AI judge scores it).
- Browser note: no Chrome/Chromium was installed on this VM and
  `playwright install chromium` / `chromium-headless-shell` both failed
  repeatedly (download failure; the 512 MB /tmp tmpfs also filled up with
  a 173 MB partial download, which broke a later curl too). Worked around
  by downloading Google Chrome's official .deb (152 MB, ~2.6 MB/s) into
  `tools/` and extracting it with `dpkg-deb -x` (no install needed);
  Playwright drives it via `CHROME_PATH`. The .deb and extracted browser
  live in `tools/` outside the entry repo.
