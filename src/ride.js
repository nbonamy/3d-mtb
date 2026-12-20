import { clamp, smooth, finish, splits, tangent, center, bend, ground, edge, fork } from './course.js'

export const dt = 1 / 120
export function rider() {
  return {
    s: 0,
    x: 0,
    speed: 5,
    y: ground(0, 0),
    vy: 0,
    heading: 0,
    steer: 0,
    lean: 0,
    spring: 0,
    compression: 0,
    air: 0,
    impact: 0,
    rough: 0,
    time: 0,
    times: [],
    done: false,
    branch: 1,
  }
}

export function step(b, { turn = 0, brake = false, pedal = false }) {
  if (b.done) return
  const { s, x, speed: v, heading } = b
  b.time += dt
  b.steer += (turn - b.steer) * dt * 8
  const d = edge(s, x)
  b.rough = smooth((d + 0.24) / 1.15)
  const road = Math.atan(tangent(s)),
    curve = bend(s)
  const slope = (ground(s + 1, x) - ground(s - 1, x)) * 0.5 * Math.cos(road)
  const airborne = b.air > 0.048
  const drag = 0.12 + 0.0052 * v * v + b.rough * (1.9 + 0.071 * v * v)
  const pull = (-9.81 * slope) / Math.hypot(1, slope)
  const push = pedal ? 2.45 * clamp((20 - v) / 10) : 0
  b.speed = clamp(
    v + dt * (airborne ? -0.001 * v * v : pull + push - drag - (brake ? 8.8 : 0)),
    brake ? 0 : Math.min(v + 1.6 * dt, 3),
    24,
  )

  // A light centering force follows the rut. Riders still need to set up
  // the turn before fast corners exceed the available lateral grip.
  const split = fork(s)
  if (Math.abs(x) > 0.35 || Math.abs(b.steer) > 0.28) b.branch = Math.sign(x + b.steer * 1.4) || 1
  const line = split * b.branch
  const ahead = clamp(v * 0.27, 2, 5)
  const target =
    Math.atan(tangent(s + ahead) + (b.branch * (fork(s + ahead) - split)) / ahead) +
    b.steer * 0.45 -
    clamp((x - line) * 0.127, -0.7, 0.7)
  const support = clamp(-x * curve * 12)
  const grip = (10.2 + support * 6) * (1 - 0.32 * b.rough) * (brake ? 0.87 : 1)
  const outside = Math.abs(x) - split
  const shoulder = smooth((outside - 2.45) / 0.87)
  const maxYaw = grip / Math.max(6, v) + shoulder * 1.35
  const yaw = clamp((target - heading) * 6, -maxYaw, maxYaw)
  b.heading = clamp(heading + yaw * dt * (airborne ? 0.06 : 1), -1, 1)
  b.lean += (Math.atan((yaw * v) / 13) * 0.75 - b.lean) * dt * 5
  const next = Math.min(finish, s + dt * b.speed * Math.cos(b.heading))
  b.x += center(s) - center(next) + dt * b.speed * Math.sin(b.heading)
  const limit = Math.min(3.54 + fork(next), 1.16 + Math.max(0, next - 6) * 0.41)
  if (Math.abs(b.x) > limit) {
    b.x = Math.sign(b.x) * limit
    b.speed *= 1 - dt * 1.75
  }
  b.s = next

  // Ballistic wheel path over crests. Damp the sprung mass separately.
  const floor = ground(next, b.x)
  b.vy -= 9.81 * dt
  b.y += b.vy * dt
  b.impact = 0
  if (b.y <= floor) {
    const change = (floor - b.y) / dt
    if (b.air > 0.01) b.impact = change
    b.spring += Math.min(3, change * 0.44)
    b.vy += change
    b.y = floor
  }
  b.air = b.y - floor
  b.spring += dt * (-230 * b.compression - 21 * b.spring - 9.81 * 0.44 + (brake ? 7 : 0))
  b.compression = clamp(b.compression + dt * b.spring, -0.065, 0.14)
  if (next >= splits[b.times.length]) b.times.push(b.time)
  b.done = next === finish
}
