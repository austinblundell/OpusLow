# Court Kings — 3D Basketball

A browser-based 3D basketball shooting game built with [Three.js](https://threejs.org/)
(r160, vendored locally — no build step, no network needed). Step onto a full
NBA-scale hardwood court in a lit arena, line up your arc, charge your power, and
drain jumpers, threes, and swishes.

## Play

Open `index.html` through any static web server (ES modules require `http://`,
not `file://`):

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## Controls

| Input | Action |
| --- | --- |
| **Mouse** | Aim — left/right steers, up/down flattens or lifts the arc |
| **Hold Left Click** (or **Space**) | Charge shot power |
| **Release** | Shoot |
| **W A S D** | Move around the court (while holding the ball) |
| **R** | Reset the ball to your hands |
| **C** | Toggle camera (shooter / broadcast) |

A dashed trajectory line previews your shot — match its arc into the rim.

## Gameplay

- **Real projectile physics** with gravity, backspin, and restitution.
- **True collisions** against the rim (torus), backboard (glass), floor, and walls.
- Shots from beyond the three-point arc score **3**, otherwise **2**.
- **SWISH / BANK / THREE** call-outs, a make **streak** counter, and a **24-second
  shot clock**.

## How it's built

| File | Responsibility |
| --- | --- |
| `src/main.js` | Game loop, shooting, scoring, camera, input wiring |
| `src/scene.js` | Renderer, lighting rig, arena (stands, roof, LED ribbon) |
| `src/court.js` | Procedural hardwood + painted NBA markings, floor mesh |
| `src/hoop.js` | Backboard, rim, net, pole; exposes colliders |
| `src/ball.js` | Basketball mesh + physics integration & collisions |
| `src/controls.js` | Keyboard / mouse / touch input state |

All geometry, textures (hardwood, ball pebbling, seams), and markings are
generated procedurally at runtime — there are no external asset files.
