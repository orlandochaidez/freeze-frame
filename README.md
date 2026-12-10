# Freeze Frame: 3D rebuild (branch `rebuild-3d`)

**CAN YOU STOP THIS?** A sports car launches off a ramp above a Mediterranean town. You draw a barrier in the air, the car hits it, and rigid-body physics decides whether you stopped it before the finish line.

This branch is a ground-up 3D rebuild of the original 2D canvas Freeze Frame (still on `main`, untouched). It keeps the lime-green italic "CAN YOU STOP THIS?" title, the synthesized Web Audio sound approach, the share card, the `ff_best` localStorage key and the PERFECT / GREAT / GOOD / MISS grades.

- Preview build: https://orlandochaidez.com/arcade/freeze-frame-preview/
- Source: https://github.com/orlandochaidez/freeze-frame/tree/rebuild-3d

## Stack

React 18 + TypeScript 5 + Vite 5, three.js 0.169, @react-three/fiber 8, @react-three/drei 9, @react-three/rapier 1.5 (Rapier 0.14), @react-three/postprocessing 2.16, zustand 4. It builds to a static site that runs on GitHub Pages.

## Setup

```bash
npm install
npm run dev        # http://localhost:5173/arcade/freeze-frame-preview/
npm run build      # type-check + production build into dist/
npm run preview
```

The build uses `base: '/arcade/freeze-frame-preview/'`. Override it for another host with `BASE=/ npm run build` (or `BASE=/arcade/freeze-frame/` when it goes live).

Debug: add `?dev` to show the FPS meter, and `?q=low|medium|high` to force a graphics preset. `window.__ff` exposes the store, the runtime and the actions for automated tests.

## How to play

1. **Prepare**: a camera flyover shows the run-up, the ramp, the predicted flight arc (dashed lime) and a pink ghost of the car where it crosses the build zone.
2. **Draw**: drag with a mouse or finger on the lime build zone, a vertical plane in the air past the ramp. Each stroke is simplified into straight steel segments (at most 24 pieces, with a per-challenge length budget).
3. **Launch**: the car floors it down the viaduct, holds the target speed and jumps.
4. **Result**: stop it before the pink finish line. The less barrier you used, the better the grade. Then use **Retry** (same barrier), **Redraw**, **Replay** (0.35× slow motion from recorded sim data), **Share** or **Next challenge**.

Ten challenges, all on the one level. Each one unlocks after you clear the one before it (cleared levels are kept in `localStorage` under `ff3d_cleared`; a saved `ff3d_best_*` also counts as cleared). The score multiplier rises with difficulty.

| # | Challenge | Launch | Wind | Barrier | Special rule | Score × |
|---|---|---|---|---|---|---|
| 1 | **First Flight** | 107 km/h | none | 16 m | full arc shown | 1 |
| 2 | **Hot Lap** | 135 km/h | none | 10 m | arc partly hidden | 1.5 |
| 3 | **Crosswind** | 121 km/h | 5.5 m/s² → | 12 m | only the start of the arc shown | 2 |
| 4 | **Offshore** | 113 km/h | 6.5 m/s² ← | 11 m | mirrored crosswind | 2.5 |
| 5 | **Moon Jump** | 68 km/h | none | 12 m | gravity 4 m/s² while airborne | 3 |
| 6 | **Scrap Metal** | 126 km/h | none | 10 m | max 3 barrier pieces | 3.5 |
| 7 | **Gusty Harbor** | 119 km/h | gusts ±9 m/s² (1.6 s cycle) | 10 m | wind swings left and right | 4 |
| 8 | **Redline** | 151 km/h | none | 8 m | top speed | 5 |
| 9 | **Mistral** | 133 km/h | 8 m/s² → plus ±4 gusts | 9 m | max 6 pieces, 10% preview | 6 |
| 10 | **Zero-G Storm** | 108 km/h | 4 m/s² ← plus ±6 gusts | 9 m | gravity 4.5 m/s², max 5 pieces, 8% preview | 8 |

Per-challenge knobs live in `src/game/challenges.ts`: `targetSpeed`, `windX`, `gust` (amp/period), `gravity` (applied as lift while the car is airborne and touching nothing), `previewFraction`, `ink`, `maxSegments` and `mult`. The predictor and the autopilot share `launchParams()`, so the preview arc includes gusts and low gravity.

**Free drive** (from the menu): WASD or arrow keys, Space for the handbrake, R to reset. Touch devices get on-screen pads.

Camera button: Auto (director) → Chase → Launch (the "reel" shot looking back at the incoming car) → Free look (orbit).

## Architecture

```
src/
  game/       store (zustand UI state), runtime (per-frame mutable state), GameLoop (fixed-step driver),
              actions, challenges, scoring, input, share card
  physics/    vehicleSim (Rapier chassis + DynamicRayCastVehicleController), autopilot, predict (offline arc)
  vehicles/   procedural car geometry (lofted body, cabin, tires, rims) + CarModel renderer
  levels/     level1 layout data, colliders, course (ramp/finish/café props), town/ (buildings, landmarks, scenery)
  barriers/   stroke → segment simplification, Barriers (colliders + meshes), DrawPlane (pointer input)
  camera/     CameraRig (chase / launch / replay / orbit / free-look, damped)
  effects/    audio (Web Audio synth), particles, tire marks, trajectory, snapshot
  components/ Scene (Canvas + Physics), SkyAndLight, PostFX
  ui/         Overlay (menu, HUD, result, settings, help, touch pads), styles.css
  assets/     texture/material library
```

- **Physics**: `<Physics paused>` and `GameLoop` steps the world itself at exactly 1/60 s per step (`step(PHYSICS_DT)`), times a time scale for live slow motion. The rendered car is interpolated between the last two physics states. Nothing is animated by hand: launches, crashes and tumbles are all Rapier.
- **Vehicle**: one dynamic rigid body (1380 kg, lowered centre of mass, CCD on) with two cuboid colliders, plus Rapier's raycast vehicle controller for four-wheel suspension, tire friction, engine force, brakes and speed-sensitive steering.
- **Barriers**: freehand samples go through Ramer-Douglas-Peucker simplification, then length normalisation and trimming to the ink budget. Each segment is a fixed cuboid collider, with a cylinder collider at every joint so the chain is solid.
- **Prediction**: the same vehicle sim and autopilot run in a private Rapier world (road and ramp only), so the preview arc matches the real launch.
- **Result**: fail if the car's centre crosses `FINISH_Z`. Success once it has stayed below 0.8 m/s for 0.6 s, or after 9 s.

## Graphics presets

| | Low | Medium | High |
|---|---|---|---|
| Pixel ratio cap | 1 | 1.5 | 2 |
| Shadows | 1024 PCF | 1536 soft | 2048 soft |
| Post FX | none (MSAA) | MSAA ×4, bloom, vignette | N8AO ambient occlusion, SMAA, bloom, vignette |

The pixel ratio also adapts on its own (drei `PerformanceMonitor`). The shadow frustum follows the action and snaps to texels.

## Assets and licenses

- HDRI sky "Kloofendal 48d Partly Cloudy (Pure Sky)" by Greg Zaal, Poly Haven, **CC0**. 1k HDR for lighting plus a downscaled tonemapped JPG for the backdrop.
- Textures from Poly Haven, all **CC0**: `asphalt_02`, `cobblestone_floor_08`, `castle_wall_slates`, `stone_wall`, `painted_plaster_wall`, `clay_roof_tiles`. 1k diffuse, 512 normal, 256 roughness, recompressed.
- Everything else is generated in code: the car, buildings, church, towers, trees, shutters, railings, awnings, ramp chevrons, finish-line graphics and all sounds (Web Audio synthesis).

## Testing

Automated checks live in `tools/` (Playwright + headless Chromium with SwiftShader WebGL):
`run.cjs` (mouse draw → launch → success, 3 retries, replay, no-barrier fail), `levels.cjs` (all ten levels in unlock order from a fresh profile: barrier on the predicted crossing → launch → success), `levels.ts` (headless Node check that each level fails with no barrier and stops with a flat bar within its ink/piece caps), `menushot.cjs` / `levelshot.cjs` (screenshots), `touch.cjs` (390×844 touch emulation),
`hero.cjs` / `car.cjs` (screenshots), `simtest.ts` / `barrier.ts` (headless Node physics checks with Rapier).
Software GL runs at about 1 to 5 FPS, so the tests use `rt.warp` to run more fixed steps per frame. That does not change the physics results.

## Screenshots (High preset, captured in headless Chromium with software WebGL)

| Draw | Chase cam | Impact (slow-mo) |
|---|---|---|
| ![draw](docs/hq_draw.jpg) | ![chase](docs/hq_chase.jpg) | ![impact](docs/hq_impact.jpg) |

Mobile (390×844): ![mobile](docs/mobile_draw.jpg)
