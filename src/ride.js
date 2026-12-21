import {
  clamp,
  smooth,
  finish,
  splits,
  tangent,
  center,
  bend,
  ground,
  width,
  edge,
  fork,
  rubble,
  base,
  gapAt,
  deckHeight,
  deckHalfWidth,
  wallAt,
  wallCurve,
} from './course.js'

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
    slide: 0,
    lean: 0,
    spring: 0,
    compression: 0,
    air: 0,
    impact: 0,
    rough: 0,
    time: 0,
    times: [],
    done: false,
    misses: 0,
    recovery: 0,
    blocked: 0,
    bank: 0,
    wallDistance: 0,
    flight: 0,
    trick: 0,
    figure: '',
    peak: 0,
    style: 0,
    points: 0,
    move: '',
    moveUntil: 0,
  }
}

function award(b, move, points) {
  b.style += points
  b.points = points
  b.move = move
  b.moveUntil = b.time + 1.4
}

// In flight the rider can rotate the bike under them without changing its trajectory.
function freestyle(b, turn, brake) {
  if (!b.flight) b.figure = ''
  b.flight += dt
  // Give the rider a moment to release the last steering correction off the lip.
  if (b.flight < 0.1) return
  if (!b.figure && (turn || brake)) b.figure = brake ? 'tabletop' : 'whip'
  const target = b.figure === 'tabletop' ? (brake ? Math.sign(b.trick) || turn || 1 : 0) : turn
  b.trick += (target - b.trick) * dt * 7
  b.peak = Math.max(b.peak, Math.abs(b.trick))
}
function land(b, missed) {
  if (!missed) {
    if (Math.abs(b.trick) > 0.3) {
      b.speed *= 0.68
      award(b, 'sketchy landing', 0)
    } else if (b.peak > 0.65) {
      award(b, b.figure, 100 * Math.floor(b.flight + 0.75))
    } else if (b.flight > 2) award(b, 'big air', 50)
  }
  b.flight = b.peak = 0
  if (missed) b.trick = 0
}

function shoulder(s) {
  return Math.min(width(s) + 1.25 + fork(s), 1.16 + Math.max(0, s - 6) * 0.41)
}

export function step(b, { turn = 0, brake = false, pedal = false, drift = false }) {
  if (b.done) return
  const { s, x, speed: v, heading } = b
  b.time += dt
  b.impact = 0
  if (b.recovery > 0) {
    b.recovery -= dt
    b.lean *= 1 - dt * 5
    return
  }
  // Centre the bars on release, leaving the rider pointing where they aimed.
  b.steer += ((b.flight ? 0 : turn) - b.steer) * dt * (turn ? 10 : 24)
  if (Math.abs(b.steer) < 0.001) b.steer = 0
  if (b.blocked) {
    // At the brush line the rider can pivot in place to rejoin the trail.
    b.lean *= 1 - dt * 8
    if (turn * b.blocked < 0) {
      b.heading = clamp(heading + turn * dt * 1.65, -1.22, 1.22)
      // Allow for a narrowing trail, particularly when the fork rejoins.
      const edgeAngle = Math.atan(tangent(s) + b.blocked * (shoulder(s + 1) - shoulder(s)))
      if ((b.heading - edgeAngle) * b.blocked < -0.16) b.blocked = 0
    }
    return
  }
  if (!b.flight) {
    b.trick *= 1 - 12 * dt
    if (Math.abs(b.trick) < 0.01) b.figure = ''
  }
  const wall = wallAt(s)
  const onWall = wall && x * wall.side >= 1
  const tilt = onWall ? wallCurve(wall, s) * (Math.abs(x) - 1) * 0.98 : 0
  const load = clamp((v - 4) / 8)
  const bank = onWall ? wall.side * Math.atan(tilt) : 0
  b.bank += (bank - b.bank) * dt * 10
  const d = edge(s, x)
  b.rough = onWall ? 0 : Math.max(smooth((d + 0.24) / 1.15), rubble(s, x))
  const road = Math.atan(tangent(s)),
    curve = bend(s)
  const gap = gapAt(s)
  const overGap = gap && s > gap.lip
  const onDeck = gap && !overGap && Math.abs(x) <= deckHalfWidth
  const slope =
    (onDeck ? deckHeight(gap, s + 0.5) - deckHeight(gap, s - 0.5) : ground(s + 0.5, x) - ground(s - 0.5, x)) *
    Math.cos(road)
  const airborne = overGap || b.air > 0.048
  const traction = clamp(tilt) * load
  // Skid the rear wheel on dirt. The bike rotates into the turn ahead of
  // its direction of travel, then hooks back up when the rider lets go.
  const sliding = drift && turn && !airborne && !onWall && !onDeck
  const target = sliding ? turn * smooth((v - 5) / 6) * (1 - 0.6 * b.rough) : 0
  b.slide += (target - b.slide) * dt * (target ? 12 : 20)
  if (Math.abs(b.slide) < 0.002) b.slide = 0
  const skid = sliding ? Math.max(0, b.slide * turn) : 0
  const drag = 0.12 + 0.0052 * v * v + b.rough * (1.9 + 0.071 * v * v) + 5.4 * skid
  const pull = (-9.81 * slope) / Math.hypot(1, slope)
  const push = pedal ? 2.45 * clamp((20 - v) / 10) : 0
  b.speed = clamp(
    v + dt * (airborne ? -0.001 * v * v : pull + push - drag - (brake ? 8.8 : 0)),
    brake ? 0 : Math.min(v + 1.6 * dt, 3),
    24,
  )

  // Terrain limits how tightly the tires can turn. Only steering input creates yaw.
  const support = clamp(-x * curve * 12)
  // Leaning into the berm loads the tires before the apex.
  const carve = clamp(b.steer * curve * 38) * smooth((Math.abs(curve) - 0.036) / 0.042)
  const grip = (10.2 + support * 6 + carve * 8 + traction * 13) * (1 - 0.32 * b.rough) * (brake ? 0.87 : 1)
  const rate = Math.min(1.55, grip / Math.max(5, v)) * clamp(v / 3)
  const yaw = airborne ? 0 : b.steer * (rate + 0.95 * skid)
  b.heading = clamp(heading + yaw * dt, -1.22, 1.22)
  b.lean += (Math.atan((yaw * v) / 13) * 0.75 - b.lean) * dt * 5
  const next = Math.min(finish, s + dt * b.speed * Math.cos(b.heading))
  // Project lateral travel onto the bank. Ascending costs speed, descending returns it.
  const dx = (center(s) - center(next) + dt * b.speed * Math.sin(b.heading)) / Math.hypot(1, tilt)
  b.x += dx
  if (onWall && !airborne) {
    b.speed = Math.sqrt(Math.max(Math.min(b.speed, 2) ** 2, b.speed ** 2 - 2 * 9.81 * dx * tilt * wall.side))
    if (tilt > 1 && load > 0.45) {
      const meters = b.wallDistance
      b.wallDistance += next - s
      if (Math.floor(meters / 5) < Math.floor(b.wallDistance / 5)) award(b, 'wall ride', 50)
    }
  }
  const verge = shoulder(next)
  const limit = wall && b.x * wall.side > 1 ? verge + (3.8 - verge) * wallCurve(wall, s) : verge
  b.s = next

  // Ballistic wheel path over crests. Damp the sprung mass separately.
  const crossing = gap && next > gap.lip
  const landing = gap && gap.lip + gap.length
  // Slide along the side if the wheel is already below the planks.
  if (gap && !crossing && !onDeck && Math.abs(b.x) <= deckHalfWidth && b.y < deckHeight(gap, s) - 0.04) {
    b.x = Math.sign(x) * (deckHalfWidth + 0.01)
  }
  if (crossing || b.flight) freestyle(b, turn, brake)
  const floor = ground(next, b.x)
  b.vy -= 9.81 * dt
  b.y += b.vy * dt
  // A short jump costs the run-up speed and a remount. The race clock keeps going.
  if (crossing && (next < landing ? b.y < base(next) - 1 || Math.abs(b.x) > limit : b.y < floor)) {
    b.s = landing
    b.x = b.vy = b.speed = b.air = b.spring = b.compression = b.steer = b.slide = b.rough = 0
    b.y = ground(landing, 0)
    b.heading = Math.atan(tangent(landing))
    land(b, true)
    b.misses++
    b.recovery = 1.25
    return
  }
  // At speed, pressure into the curved wall keeps the wheels in contact.
  if (
    (b.y <= floor || (onWall && !airborne && traction > 0.15 && wallAt(next))) &&
    !(crossing && next < landing)
  ) {
    if (b.flight) land(b, false)
    const change = (floor - b.y) / dt
    if (b.air > 0.01) b.impact = change
    b.spring += clamp(change * 0.44, -1, 3)
    b.vy += change
    b.y = floor
  }
  b.air = Math.max(0, b.y - floor)
  if (Math.abs(b.x) > limit && !crossing) {
    b.blocked = Math.sign(b.x)
    b.x = b.blocked * limit
    b.y = ground(next, b.x)
    b.speed = b.vy = b.air = b.spring = b.compression = b.steer = b.slide = 0
    if (b.flight) land(b, true)
  }
  b.spring += dt * (-230 * b.compression - 21 * b.spring - 9.81 * 0.44 + (brake ? 7 : 0))
  b.compression = clamp(b.compression + dt * b.spring, -0.065, 0.14)
  if (next >= splits[b.times.length]) b.times.push(b.time)
  b.done = next === finish
}
