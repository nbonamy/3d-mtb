import test from 'node:test'
import assert from 'node:assert/strict'
import { rider, step, dt } from '../src/ride.js'
import { finish, splits, ground, fork, bend } from '../src/course.js'

function run(b, seconds, controls = {}) {
  for (let i = 0; i < seconds / dt && !b.done; i++) step(b, controls)
  return b
}

test('gravity, braking and steering change the line', () => {
  const b = run(rider(), 3)
  assert.ok(b.speed > 7)
  const left = run({ ...b }, 0.6, { turn: -1 })
  const right = run({ ...b }, 0.6, { turn: 1 })
  assert.ok(right.x - left.x > 1)
  assert.ok(run({ ...b }, 1, { brake: true }).speed < b.speed * 0.65)
})

test('coasting run takes flight, lands, times sectors in order and stops the clock', () => {
  const b = rider()
  let maxAir = 0,
    impact = 0
  while (!b.done && b.time < 180) {
    step(b, {})
    maxAir = Math.max(maxAir, b.air)
    impact = Math.max(impact, b.impact)
    assert.ok(Number.isFinite(b.y))
  }
  assert.ok(maxAir > 0.3 && impact > 1)
  assert.equal(b.s, finish)
  assert.equal(b.times.length, splits.length)
  assert.ok(b.times.every((t, i) => t > (b.times[i - 1] || 0) && t <= b.time))
  const time = b.time
  step(b, {})
  assert.equal(b.time, time)
})

test('rough shoulder scrubs speed and steering back recovers', () => {
  const b = run(rider(), 7, { turn: 1 })
  assert.ok(b.rough > 0.5)
  assert.ok(b.speed < run(rider(), 7).speed)
  run(b, 2)
  assert.ok(b.rough < 0.5)
})

test('taking the bypass avoids the raised island', () => {
  const s = 300
  assert.ok(fork(s) > 2)
  assert.ok(ground(s, 0) > ground(s, fork(s)) + 0.5)
})

test('releasing the brake accelerates from rest without a speed jump', () => {
  const b = run(rider(), 2, { brake: true })
  assert.equal(b.speed, 0)
  step(b, {})
  assert.ok(b.speed > 0 && b.speed < 0.1)
})

test('running wide never snaps the rider to a different heading', () => {
  const b = rider()
  while (!b.done && b.time < 120) {
    const previous = b.heading
    step(b, { pedal: true })
    assert.ok(Math.abs(b.heading - previous) < 0.04)
  }
  assert.ok(b.done)
})

test('steering at the fork sign puts either line within reach', () => {
  for (const turn of [-1, 1]) {
    const b = rider()
    while (b.s < 300 && b.time < 60) step(b, { turn: b.s >= 277 && b.s < 284 ? turn : 0 })
    assert.ok(Math.abs(b.x - turn * fork(b.s)) < 1)
    assert.equal(b.rough, 0)
  }
})

test('setting up corners and braking before tight turns beats holding the pedal down', () => {
  const b = rider()
  while (!b.done && b.time < 120) {
    const curve = bend(b.s + 6)
    step(b, { pedal: true, turn: curve * 3.1, brake: Math.abs(curve) * b.speed ** 2 > 13 })
  }
  assert.ok(b.done)
  assert.ok(b.time < run(rider(), 120, { pedal: true }).time)
})
