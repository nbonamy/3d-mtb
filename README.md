# RIFT

Ride Copper Ridge, a 1.22 km downhill time trial with 266 m of descent. Choose a line through the rock gardens and forks, then pedal into the four timber jumps. The last one clears a 50 m gorge. A missed jump costs you a remount while the clock keeps running.

Steer through each bend. Release to straighten the bars and keep your heading. Brushing the trees knocks you back from the trunks and costs speed. Steer back quickly to carry momentum onto the trail.

For tight turns, briefly hold Shift while steering at speed on dirt. The rear wheel slides out and scrubs speed. Release Shift as you line up the exit.

Pause to change **3D resolution**. Auto adjusts detail as you ride. Choose 100%, 85%, 70% or 50% to lock it. The timer, map and controls stay sharp at every setting.

The minimap shows the trail ahead. Turquoise lines mark the two wall rides. Steer onto the boards at speed, turn through the bend and aim back at the dirt on the exit. Ride too high and you’ll slide down the boards. Orange chevrons mark jumps.

Throw a trick after leaving a wooden ramp and release before landing. A sideways landing scrubs speed. Wall rides and clean tricks earn style points.

Beat your fastest time or highest style score to open the congratulations screen. Enter or update your three initials, then choose **Save record** to keep your bests on this device and publish your initials, time, splits, style and ghost. **Skip** or Escape on the congratulations screen discards the record and ghost. On other finishes, choose **Save run** from the results.

Open **Records** to switch between Time and Style or compare Mine with All-time. Mine follows this browser, even if you change initials.

On the time board, choose **Race ghost** to follow a turquoise trail and minimap marker. Ghosts never collide with your bike. Remove one in Records. Choose **Back to game selection** from the start or pause screen to leave the course.

## Play locally

Use Node.js 22.12 or newer and a WebGL 2 browser.

```sh
npm ci
npm run dev
```

Open [the start gate](http://127.0.0.1:5199/). For shared engine development, see [AGENTS.md](AGENTS.md).

On supported desktops, RIFT uses WebGPU by default. WebGL 2 takes over if the device is unavailable or lost. Open [the WebGL 2 start gate](http://127.0.0.1:5199/?webgl2) to force WebGL 2. Touch mode always uses the lightweight WebGL 2 renderer.

| Action | Keyboard | Touch |
| --- | --- | --- |
| Drop in | Enter or ↑ | Drop in |
| Steer | ← → or A D | Hold either arrow |
| Pedal | ↑ or W | Hold Pedal |
| Brake | ↓, S or Space | Hold Brake |
| Drift | Shift + steer | Hold Drift while steering |
| Whip in midair | Hold ← or → | Hold either arrow |
| Tabletop in midair | Hold ↓ or Space | Hold Brake |
| Pause | Esc | Pause |
| Restart | R | Circular arrow |
| Sound | M | Speaker |

## Checks

Run `npm test` for physics and camera tests and `node tests/finish.mjs` for record entry. Run `npm run build` and `npm run preview`, then `node tests/play.mjs` in another terminal with Playwright Chromium installed. The browser check rides the course on desktop and in touch emulation, reports frame timings and saves screenshots in `.check/screens`.

On a WebGPU desktop, run `node tests/renderers.mjs` against the preview to check fallback at startup and during a ride. Use `GAME_URL='http://127.0.0.1:4299/?webgl2' node tests/play.mjs` to ride the full course with WebGL 2.

The local Vite servers proxy arcade requests to the shared server at `http://127.0.0.1:8787`. With that server running, use `ARCADE_TEST=1 node tests/play.mjs` to test local submissions, retry, ghost playback and game selection. Ordinary play checks never submit scores.

The mountain panorama, forest atlas and surface textures are original AI-generated artwork. Barlow and Barlow Condensed are distributed under the licenses in `public/fonts`.
