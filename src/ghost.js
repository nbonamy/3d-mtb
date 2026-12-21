import { base, center, finish } from './course.js'

const cm = (value) => Math.round(value * 100) / 100

// Version 1 stores race milliseconds, course station, lateral offset and wheel height in metres.
export function recorder() {
  const ghost = { version: 1, frames: [[0, 0, 0, 0]] }
  let interval = 100
  return {
    ghost,
    sample(b) {
      const ms = Math.round(b.time * 1000)
      if (!b.done && ms < ghost.frames.at(-1)[0] + interval) return
      if (ghost.frames.length === 5000) {
        ghost.frames = ghost.frames.filter((_, i) => i % 2 === 0)
        interval *= 2
      }
      ghost.frames.push([ms, cm(b.s), cm(b.x), cm(b.y)])
    },
  }
}

export function replay(ghost, duration) {
  const frames = ghost?.frames
  if (ghost?.version !== 1 || !Array.isArray(frames) || frames.length < 2 || frames.length > 5000)
    throw Error('Unsupported ghost')
  let time = -1,
    station = 0
  for (const frame of frames) {
    if (!Array.isArray(frame) || frame.length !== 4 || !frame.every(Number.isFinite))
      throw Error('Invalid ghost frame')
    const [ms, s, x, y] = frame
    if (
      !Number.isInteger(ms) ||
      ms <= time ||
      ms > 3600000 ||
      s < station ||
      s > finish ||
      Math.abs(x) > 8 ||
      Math.abs(y - base(s)) > 60
    )
      throw Error('Invalid ghost position')
    time = ms
    station = s
  }
  if (frames[0][0] !== 0 || frames[0][1] !== 0 || time !== duration || station !== finish)
    throw Error('Incomplete ghost')

  return (ms) => {
    if (ms < 0 || ms > duration) return null
    let lo = 0,
      hi = frames.length - 1
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (frames[mid][0] <= ms) lo = mid
      else hi = mid
    }
    const a = frames[lo],
      b = frames[hi]
    // Remounts move the rider across a missed gap in one physics step.
    const jump = b[1] - a[1] > (b[0] - a[0]) * 0.025 + 0.1
    const f = jump && ms < b[0] ? 0 : (ms - a[0]) / (b[0] - a[0])
    const mix = (i) => a[i] + (b[i] - a[i]) * f
    return { s: mix(1), x: mix(2), y: mix(3) }
  }
}

// A short tapered ribbon and a diamond at the leading wheel. Only its vertices
// move. It shares the course depth buffer and never enters the physics model.
export function ghostTrail() {
  const count = 21
  const size = count * 2 + 4
  const position = new Float32Array(size * 3)
  const pigment = new Float32Array(size * 4)
  const normal = new Float32Array(size * 3)
  const indices = []
  for (let i = 0; i < size; i++) {
    const head = i >= count * 2
    normal[i * 3 + 1] = 1
    pigment.set(head ? [1, 2, 2, 22] : [0.015, 1.3 - i / 48, 1.1 - i / 48, 22], i * 4)
  }
  for (let i = 0; i < size; i += 2) {
    if (i === 2 * count - 2 || i === size - 2) continue
    indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  }
  let visible = false
  function update(attr, offset, at, ms) {
    const head = at?.(ms)
    if (!head && !visible) return
    visible = !!head
    position.fill(0)
    if (head) {
      let last = head
      for (let i = 0; i < count; i++) {
        const point = at(ms - i * 80)
        if (!point || last.s - point.s > 2.1) {
          // Collapse the unused tail at the last connected point.
          for (let j = i; j < count; j++) position.copyWithin(j * 6, (i - 1) * 6, i * 6)
          break
        }
        const { s, x, y } = point
        const worldX = center(s) + x
        const w = 0.135 * (1 - i / count)
        position.set([worldX - w, y + 0.18, -s, worldX + w, y + 0.18, -s], i * 6)
        last = point
      }
      const x = center(head.s) + head.x,
        y = head.y + 0.85,
        z = -head.s
      position.set([x, y + 0.32, z, x - 0.24, y, z, x + 0.24, y, z, x, y - 0.32, z], count * 6)
    }
    attr.array.set(position, offset * 3)
    attr.addUpdateRange(offset * 3, position.length)
    attr.needsUpdate = true
  }
  return { position, normal, pigment, uv: new Float32Array(size * 2), indices, update }
}
