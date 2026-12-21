// Test rider only. Read the line ahead and press ordinary digital controls
// every 100 ms. The same inputs drive the physics and browser checks.
import { step } from '../src/ride.js'
import { bend, center, fork, gaps, smooth, walls } from '../src/course.js'

export function controls(
  b,
  { side = -1, brake = true, wallLine = 3.1, tricks = true, rocks = true, drift = false } = {},
) {
  const { s, speed, heading, x } = b
  if (b.blocked) return { turn: -b.blocked }
  if (b.flight) return { turn: tricks && s > 210 && s < 216 ? 1 : 0, brake: tricks && s > 996 && s < 1028 }
  const wall = walls.find((w) => s > w.start - 14 && s < w.end)
  const gap = gaps.find((g) => s > g.lip - 20 && s < g.lip)
  const d = Math.max(4, 0.42 * speed)
  const t = s + d
  let goal = center(t) + side * fork(t)
  if (wallLine && wall)
    goal += wall.side * wallLine * smooth((t - wall.start + 3) / 12) * smooth((wall.end - t) / 14)
  if (rocks) goal += 1.35 * smooth((t - 879) / 10) * smooth((904 - t) / 8)
  // Line up the takeoff with a point five metres past the far lip.
  if (gap && t > gap.lip - 4)
    goal =
      center(gap.lip) +
      ((center(gap.lip + gap.length + 5) - center(gap.lip)) * (t - gap.lip)) / (gap.length + 5)
  const diff = Math.atan((goal - center(s) - x) / d) - heading
  const turn = Math.abs(diff) > 0.043 ? Math.sign(diff) : 0
  // Use the rear brake through the first set of switchbacks.
  if (drift && s > 350 && s < 435 && turn * bend(s + 3) > 0.06) return { turn, drift: true }
  const slow = brake && Math.max(...[3, 7, 11].map((a) => Math.abs(bend(s + a)))) * speed * speed > 10 && !gap
  return { turn, pedal: !slow, brake: slow }
}

export function rideLine(b, options = {}, observe = () => {}) {
  while (!b.done && b.time < 150) {
    const keys = controls(b, options)
    for (let i = 0; i < 12 && !b.done; i++) step(b, keys)
    if (observe(b, keys) === false) break
  }
  return b
}
