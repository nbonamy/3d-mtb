import test from 'node:test'
import assert from 'node:assert/strict'
import {
  gaps,
  ground,
  terrain,
  tangent,
  bend,
  width,
  gardens,
  rubble,
  edge,
  deckLength,
} from '../src/course.js'
import { rider, step, dt } from '../src/ride.js'

test('the technical sections combine narrow trail, switchbacks and a clean line through the rocks', () => {
  let switches = 0
  for (let s = 100; s < 910; s++) {
    if (Math.abs(bend(s)) > 0.085 && Math.abs(bend(s - 1)) <= 0.085) switches++
  }
  assert.ok(switches >= 4)
  assert.ok(width(398) < 1.55)
  for (const [s, side] of gardens) {
    assert.ok(rubble(s, side) > 0.8)
    const clear = -Math.sign(side) * (Math.abs(side) > 2 ? Math.abs(side) : width(s) - 0.25)
    assert.ok(edge(s, clear) < 0)
    assert.equal(rubble(s, clear), 0)
  }
})

test('timber takeoffs clear progressively wider ravines at speed and punish short landings', () => {
  assert.equal(gaps.length, 3)
  for (const [i, g] of gaps.entries()) {
    if (i > 0) assert.ok(g.length > gaps[i - 1].length)
    const s = g.lip - deckLength
    assert.equal(ground(s, 0), terrain(s, 0))
    assert.ok(ground(g.lip, 0) > terrain(g.lip, 0) + 1.4)
    for (const speed of [8, 19]) {
      const b = {
        ...rider(),
        s,
        speed,
        y: ground(s, 0),
        heading: Math.atan(tangent(s)),
        times: Array(Math.floor(s / 240)).fill(1),
      }
      let air = 0,
        recovering = 0
      while (b.s < g.lip + g.length + 2 && b.time < 15) {
        step(b, {})
        if (b.recovery > 0) recovering += dt
        air = Math.max(air, b.air)
      }
      assert.ok(b.s >= g.lip + g.length)
      if (speed === 19) {
        assert.ok(air > 4)
        assert.equal(b.misses, 0)
      } else {
        assert.equal(b.misses, 1)
        assert.ok(recovering > 1 && b.time > recovering)
        assert.ok(b.speed < 7)
      }
    }
  }
})

test('steering around the last rock garden carries enough speed to clear the final gap', () => {
  const entry = rider()
  while (entry.s < 882 && entry.time < 120) step(entry, { pedal: true })
  assert.equal(entry.misses, 0)
  const finishRun = (turn) => {
    const b = { ...entry, times: [...entry.times] }
    while (!b.done && b.time < 130) step(b, { pedal: true, turn: b.s < 886 ? turn : 0 })
    assert.ok(b.done)
    return b
  }
  const straight = finishRun(0),
    clean = finishRun(1)
  assert.equal(straight.misses, 1)
  assert.equal(clean.misses, 0)
  assert.ok(clean.time + 2 < straight.time)
})
