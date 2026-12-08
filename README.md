# Freeze Frame 3D (branch `classic-3d`)

**CAN YOU STOP THIS?** Something is flying right at you through a Mediterranean town square. A red outline hangs in the air. Tap once to freeze the object the moment it fits perfectly inside the outline.

This is the original 2D Freeze Frame's one-tap gameplay, ported to real 3D objects. The 2D game is kept in `legacy/` (`legacy/freeze-frame-2d.html`, `legacy/README-2d.md`) and is still on `main`. The separate draw-a-barrier physics rebuild lives on the `rebuild-3d` branch.

- Play: https://orlandochaidez.com/arcade/freeze-frame-3d/
- Source: https://github.com/orlandochaidez/freeze-frame/tree/classic-3d

## How to play

- Tap anywhere, click, or press Space to freeze.
- Your freeze is scored by how much the object's silhouette overlaps the red outline:
  - **PERFECT!** 92%+ (1,000 pts)
  - **GREAT** 82%+ (500 pts)
  - **GOOD** 65%+ (200 pts)
  - **MISS** below 65%: you lose a life and the object drops onto the street.
- If you never tap, the object smashes into the camera (**SMASHED!**) and you lose a life.
- You have 3 lives. Perfects in a row stack a combo multiplier up to x5. Boss rounds (every 10th round, the house) score double.
- Objects: sports car, delivery van, Vespa, cow, school bus, cart, rocket, café table, and the house boss. Later rounds add wobble, tumbling, sharper 3/4 angles and fake-outs (the object stalls, then lunges).
- **Daily Challenge**: 10 rounds seeded by today's date, so everyone gets the same sequence that day. The daily best is saved separately.
- **Share my freeze** makes an image of your best freeze with the outline.

## Stack

React 18, TypeScript 5, Vite 5, three.js 0.169, @react-three/fiber 8, @react-three/drei 9, @react-three/postprocessing 2.16, zustand 4. It builds to a static site that runs on GitHub Pages. Sounds are synthesized with Web Audio (no audio files).

## Setup

```bash
npm install
npm run dev        # http://localhost:5173/arcade/freeze-frame-3d/
npm run build      # type-check + production build into dist/
npm run preview
```

The build uses `base: '/arcade/freeze-frame-3d/'`. Override it for another host with `BASE=/ npm run build`.

Graphics: the settings (gear) menu has Low / Medium / High presets, sound on/off and an FPS meter. `?q=low|medium|high` forces a preset. Touch devices default to Medium.

## How it works

- `src/game/engine.ts`: the round rules, ported from the 2D game. It keeps the original depth value `z` (12 = far away, 1 = exactly fits the outline, 0.42 = hits the camera) and its speed curve, wobble, fake-outs, boss rounds, lives, combo and daily seed (mulberry32 on the date).
- `src/game/Stage.tsx`: places the 3D object for each `z`, renders the object's silhouette at the target pose into a small offscreen mask, and turns that into the glowing red outline. On a freeze it renders the live silhouette and scores it as IoU (intersection over union) against the target mask, so the score is exactly what you see.
- `src/game/objects.ts`: the procedurally modelled objects.
- `src/levels/town/`: the town square (buildings, clock tower, gate, planters).
- `src/ui/`: menu, HUD, grade stamps, game over and settings overlays.

## Test hooks

`window.__ff3d` exposes the game state and helpers for automated tests:

- `G`: live game state (mode, phase, score, lives, round, combo, current object `v`, log)
- `startGame(daily)`, `toMenu()`, `freeze()`
- `freezeAt(z)`: put the object at depth `z` and freeze (`freezeAt(1)` is a perfect freeze)
- `setZ(z)`, `iouAt(z)`, `timeToTarget()`
- `advance(sec)`: run the game rules forward by `sec` seconds of game time (useful in slow headless browsers)
- `paused`: set to `true` to stop the frame clock

## Known limitations

- Tested headless in Chromium with software WebGL at 390x844 and 1280x720. Touch input was tested with emulated touch only, not on real phones.
- Frame rate on real devices has not been measured. Low-end phones may need the Low preset.
- Not tested in Safari or Firefox.
