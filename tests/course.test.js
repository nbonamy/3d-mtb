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
import { rideLine } from './line.js'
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
  assert.equal(gaps.length, 4)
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

test('steering around the last rock garden carries enough speed to clear the third gap', () => {
  const straight = rideLine(rider(), { rocks: false })
  const clean = rideLine(rider())
  assert.ok(straight.done && clean.done)
  assert.equal(straight.misses, 1)
  assert.equal(clean.misses, 0)
  assert.ok(clean.time + 2 < straight.time)
})

test('the big jump clears fifty metres with time for a trick and a clean landing', () => {
  const g = gaps.at(-1)
  assert.ok(g.length >= 50)
  const b = rider()
  let flight = 0,
    height = 0
  rideLine(b, {}, (b) => {
    if (b.s > g.lip && b.flight > 0) {
      flight = Math.max(flight, b.flight)
      height = Math.max(height, b.air)
    }
  })
  assert.ok(b.done && b.misses === 0)
  assert.ok(flight > 2.4 && height > 24)
})

test('steering onto the opening wall and turning left returns to the dirt', () => {
  const b = rider()
  let bank = 0,
    height = 0
  rideLine(b, { wallLine: 3.75 }, (b) => {
    bank = Math.max(bank, b.bank)
    height = Math.max(height, b.y - ground(b.s, 0))
    return b.s < 82
  })
  assert.ok(bank > 0.85 && height > 2)
  assert.ok(b.wallDistance > 9 && b.style > 0)
  assert.ok(Math.abs(b.bank) < 0.1 && b.speed > 11 && Math.abs(b.x) < 1.5)
})
test('whips and tabletops require straightening before touchdown', () => {
  const entry = rideLine(rider(), { wallLine: 0 }, (b) => b.s < 209)
  for (const kind of ['whip', 'tabletop', 'late']) {
    const b = { ...entry, times: [] }
    let peak = 0
    while (b.s < 234 && b.time < 45) {
      const hold = b.s < 216 || (kind === 'late' && b.air > 0.1)
      step(b, { turn: hold && kind !== 'tabletop' ? -1 : 0, brake: hold && kind === 'tabletop' })
      peak = Math.max(peak, Math.abs(b.trick))
    }
    assert.ok(peak > 0.7)
    assert.equal(b.misses, 0)
    if (kind === 'late') {
      assert.equal(b.style, 0)
      assert.ok(b.speed < 14)
    } else {
      assert.ok(b.style >= 100)
      assert.equal(b.move, kind)
    }
  }
})

test('the left wall supports a high line after the second gap', () => {
  const b = rider()
  let bank = 0
  rideLine(b, {}, (b) => {
    bank = Math.min(bank, b.bank)
    return b.s < 596
  })
  assert.equal(b.misses, 0)
  assert.ok(bank < -0.85)
  assert.ok(b.wallDistance > 5 && b.move === 'wall ride')
  assert.ok(Math.abs(b.bank) < 0.1)
})

test('a short jump cannot earn trick points or leave the bike twisted on remount', () => {
  const g = gaps.at(-1),
    s = g.lip - deckLength
  const b = { ...rider(), s, speed: 13, y: ground(s, 0) }
  while (!b.misses && b.time < 10) step(b, { turn: b.s > g.lip && b.s < g.lip + 6 ? 1 : 0 })
  assert.equal(b.misses, 1)
  assert.equal(b.flight, 0)
  assert.equal(b.trick, 0)
  assert.equal(b.style, 0)
})
