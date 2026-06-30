# DMG-01 — 3D Game Boy Viewer

An interactive 3D viewer of the original 1989 Nintendo® Game Boy™ (model DMG-01),
built with [Three.js](https://threejs.org/). The console floats in the centre of
the screen — drag to rotate it and inspect every side, scroll to zoom, and
right-drag to pan.

## Features

- **Hand-built 3D model** of the DMG-01 with its signature off-grey shell, the
  rounded bottom-right corner, dot-matrix screen bezel, D-pad, magenta A/B
  buttons, angled Start/Select buttons, diagonal speaker grille, power slider,
  and volume/contrast wheels.
- **Powered-on screen** showing a *static* frame of a platformer game rendered in
  the authentic 4-shade DMG green palette (`#9bbc0f → #0f380f`), complete with
  HUD (score, world, time). The game is a picture — it does not animate.
- **Realistic lighting** with soft shadows, a glossy LCD glass cover, and a lit
  red power LED.
- **Orbit controls** with damping and a gentle auto-spin that stops as soon as
  you interact.

## Running it

It's a static site — no build step. Just serve the folder over HTTP:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Opening `index.html` directly via `file://` will not work because ES module
imports require an HTTP origin.

## Project layout

```
index.html   — page shell, import map, HUD overlay
styles.css   — layout, HUD, loading animation
main.js      — Three.js scene, the Game Boy model, and the screen artwork
vendor/three — bundled Three.js r160 (core + OrbitControls + RoundedBoxGeometry)
```

Three.js is vendored locally under `vendor/` so the viewer works with no
external CDN dependency.
