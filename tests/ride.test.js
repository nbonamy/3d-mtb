import test from 'node:test'
import assert from 'node:assert/strict'
import { rider, step, dt } from '../src/ride.js'
import { controls, rideLine } from './line.js'
import { finish, splits, ground, fork, center } from '../src/course.js'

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

test('a manually steered run takes flight, lands and times all sectors in order', () => {
  let maxAir = 0,
    impact = 0
  const b = rider()
  let input
  for (let i = 0; i < 150 / dt && !b.done; i++) {
    if (i % 12 === 0) input = controls(b)
    step(b, input)
    maxAir = Math.max(maxAir, b.air)
    impact = Math.max(impact, b.impact)
    assert.equal(b.blocked, 0)
    assert.ok(Number.isFinite(b.y))
  }
  assert.ok(maxAir > 24 && impact > 1)
  assert.equal(b.misses, 0)
  assert.equal(b.s, finish)
  assert.equal(b.times.length, splits.length)
  assert.ok(b.times.every((t, i) => t > (b.times[i - 1] || 0) && t <= b.time))
  const time = b.time
  step(b, {})
  assert.equal(b.time, time)
})

test('releasing the bars holds the new heading through a bend', () => {
  const b = run(rider(), 1.7, { pedal: true })
  run(b, 0.45, { turn: 1 })
  run(b, 0.35)
  const { s, x, heading } = b
  assert.ok(heading > 0.2)
  run(b, 0.55)
  assert.equal(b.heading, heading)
  assert.equal(b.steer, 0)
  assert.ok(Math.abs(center(b.s) + b.x - center(s) - x - (b.s - s) * Math.tan(heading)) < 0.001)
})

test('rough shoulder scrubs speed and steering back recovers', () => {
  const b = run(rider(), 6)
  assert.ok(b.rough > 0.5 && b.speed === 0)
  run(b, 0.9, { turn: 1 })
  run(b, 2, { pedal: true })
  assert.equal(b.blocked, 0)
  assert.ok(b.speed > 5 && b.rough < 0.5)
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
  for (let i = 0; i < 8 / dt; i++) {
    const previous = b.heading
    step(b, { pedal: true, turn: i > 4 / dt ? 1 : 0 })
    assert.ok(Math.abs(b.heading - previous) < 0.04)
  }
})

test('steering at the fork puts either line within reach', () => {
  for (const side of [-1, 1]) {
    const b = rideLine(rider(), { side }, (b) => b.s < 300)
    assert.ok(b.s >= 300 && b.s < 302)
    assert.ok(Math.abs(b.x - side * fork(b.s)) < 1)
    assert.equal(b.rough, 0)
  }
})

test('braking before tight turns beats steering with the pedal held down', () => {
  const careful = rideLine(rider())
  const fast = rideLine(rider(), { brake: false })
  assert.ok(careful.done && fast.done)
  assert.ok(careful.time < fast.time)
})

test('coasting or pedalling straight runs wide at the first corner and stays there', () => {
  for (const pedal of [false, true]) {
    const b = run(rider(), 10, { pedal })
    assert.equal(b.heading, 0)
    assert.equal(b.blocked, -1)
    assert.ok(b.s > 12 && b.s < 34)
    const stop = b.s
    run(b, 60, { pedal })
    assert.equal(b.s, stop)
    assert.equal(b.speed, 0)
    assert.equal(b.times.length, 0)
    run(b, 0.6, { turn: 1 })
    assert.ok(b.heading > 0 && b.s > stop)
  }
})
