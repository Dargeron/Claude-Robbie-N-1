# CLAUDE.md: how to work on Robbie N+1

Read this first, then `docs/STATUS.md`, `docs/design/station-3d.md` and the newest file in `docs/devlog/`.

## The project in one paragraph
A first-person game in three.js (WebGL 2) set inside a drowned station on Jupiter. The player works machines to send
Robbie, a brass diving robot, into the dark on a cable, with his rules set in metal picture plates. The dive is never
shown: it has to be worked out from a chart pen, a hydrophone, a sonar scope and a cable. Albert is the creative director
and first playtester; he does not read code. Claude is the team.

## Albert's rules for the game (2026-12-24)
Fully 3D, inside the station, moving. Iron Nest is the inspiration. Engaging systems, dynamic, fun to guess what is going
on. **No HUD, no text, no overlays.** Cinematic realism, believable physics, environmental storytelling. Look at renders and
improve them, again and again. He plays on Windows; the browser version is a bonus. It may be demanding.

## Commands (from `web/`)
| Command | What it does |
| --- | --- |
| `npm install` | Once |
| `npm test` | 108 recorded dives must replay exactly; every sector must be winnable with the plates owned by then; every sound must be sane |
| `npx esbuild src/main.js --bundle --format=esm --outfile=build/game.js` | Bundle for testing |
| `NODE_PATH=$(npm root -g) node tools/play.mjs <out> 1280x720 test/<script>.mjs new=1` | Plays the game headless with real aiming and dragging, saves screenshots, fails on any error. `first`, `dive`, `more`, `window`, `look`, `final` |
| `node tools/sea.mjs '[{"b":1,"lev":19,"eye":1}]'` | Only the ocean behind the window, fast |
| `node tools/build.mjs [--win]` | `dist/web`, and the Windows zip. Fetches Electron once |
| `python3 tools/sheet.py out.jpg 2 a.png b.png` | Contact sheet |

Models and light (from `tools/blender/`, needs `pip install bpy numpy pillow`):

    python3 textures.py <dir> 1024                          # tiling masks and normals; web/data/tex holds them as webp
    python3 station.py ../../build/station.blend            # the station (1 min)
    python3 parts.py ../../build/parts.blend                # everything that moves
    python3 bake.py ../../build ../../web/data 48           # light + packing (35 min on 2 cores)
    python3 bake.py ../../build ../../web/data 48 --reuse   # packing only, when just parts.py changed

There was no Blender MCP server available; Blender runs as a Python module instead.

## How it fits together
- `src/sim/`: whole numbers only, no `Math.random`, no floats in the state. Never change the order of things in `world.js`.
  `live.js` adds the cable and the ping on top.
- `src/game/game.js`: machines, hands, dive, threats, story. `papers.js`: chart, scope, chalk. `audio.js`: all sound.
- `src/gfx/`: `surface.js` (the one material for everything), `rig.js` (lamps), `abyss.js` (the window), `post.js` (lens).
- Marks (`mk_*` empties in `station.py`) say where moving parts go. Blender's +Z is the game's +Y and Blender's +Y is the
  game's -Z: a part lying face up in Blender lies face up in the game and turns about its own Y.
- Two lamp groups (floods, desk) are baked as bounce only, because the game casts their beams live. The rest are baked whole.

## Things that bit us
- `kit.grid(..., toward=point)` makes a surface face the right way. Without it, it may be invisible.
- Running many frames in one `page.evaluate` without a pause eats all memory. Use `see()`.
- Don't bake and run the headless browser at the same time: not enough memory.
- There is no graphics card in the cloud machine. A frame takes seconds. Compare timings with `test/perf.mjs`; they
  say nothing absolute.
- The browser's save is `localStorage['robbie-descent']`. `?new=1` ignores it; holding Backspace four seconds wipes it.

## Publishing
Push to `main` with a new version in `web/package.json` and `RELEASE.md`: GitHub builds and releases it. Everything about
access and publishing is in `docs/PUBLISHING.md`. Check that this session can push **before** you start.

## Definition of done
`npm test` passes, `tools/play.mjs` reports no errors, you looked at the screenshots, `docs/STATUS.md` and a devlog entry
are written. Never commit secrets.

## Talking with Albert
Plain language, no code, pictures, something he can play. At most three questions, each with a recommended answer. He
decides taste, tone and story. He likes full, detailed answers.
