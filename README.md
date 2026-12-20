# RIFT

Ride Copper Ridge, a 1.09 km downhill time trial with 217 m of descent. Brake before the switchbacks, steer around the rock gardens and pedal into the three wooden ramps. Keep right of the last rock garden to carry speed across the biggest gap. A missed jump costs you a remount while the clock keeps running.

The bike follows the trail when you release steering. Three splits compare your run to your best finish in this browser.

## Play locally

Use Node.js 22.12 or newer and a WebGL 2 browser.

```sh
npm ci
npm run dev
```

Open [the start gate](http://127.0.0.1:5199/). For shared engine development, see [AGENTS.md](AGENTS.md).

| Action | Keyboard | Touch |
| --- | --- | --- |
| Drop in | Enter or ↑ | Drop in |
| Steer | ← → or A D | Hold either arrow |
| Pedal | ↑ or W | Hold Pedal |
| Brake | ↓, S or Space | Hold Brake |
| Pause | Esc | Pause |
| Restart | R | Circular arrow |
| Sound | M | Speaker |

## Checks

Run `npm test` for physics and camera tests. Run `npm run build` and `npm run preview`, then `node tests/play.mjs` in another terminal with Playwright Chromium installed. The browser check rides the course on desktop and in touch emulation, reports frame timings and saves screenshots in `.check/screens`.

The mountain panorama, forest atlas and surface textures are original AI-generated artwork. Barlow and Barlow Condensed are distributed under the licenses in `public/fonts`.
