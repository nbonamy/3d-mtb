import test from 'node:test'
import assert from 'node:assert/strict'
import { rider, step } from '../src/ride.js'
import { controls } from './line.js'
import { finish } from '../src/course.js'
import { recorder, replay } from '../src/ghost.js'

test('a complete ghost records physics time, includes the finish and plays independently of the rider', () => {
  const b = rider()
  const tape = recorder()
  let input
  for (let i = 0; !b.done && i < 18000; i++) {
    if (i % 12 === 0) input = controls(b, { drift: true })
    step(b, input)
    tape.sample(b)
  }
  assert.ok(b.done)
  const ms = Math.round(b.time * 1000)
  const { frames } = tape.ghost
  assert.deepEqual(frames[0], [0, 0, 0, 0])
  assert.equal(frames[1][0], 100)
  assert.equal(frames.at(-1)[0], ms)
  assert.ok(JSON.stringify(tape.ghost).length < 512000)
  const at = replay(tape.ghost, ms)
  const half = at(50)
  assert.equal(half.s, frames[1][1] / 2)
  assert.equal(at(ms).s, finish)
  assert.equal(at(0).s, 0)
  assert.equal(at(ms + 1), null)
  assert.equal(b.s, finish)
})

test('long rides stay within the frame limit without dropping the finish', () => {
  const tape = recorder()
  for (let i = 1; i <= 36000; i++)
    tape.sample({ s: (i * finish) / 36000, x: 0, y: -i / 140, time: i / 10, done: i === 36000 })
  assert.ok(tape.ghost.frames.length <= 5000)
  assert.equal(replay(tape.ghost, 3600000)(3600000).s, finish)
})

test('reject malformed or mismatched replays before rendering', () => {
  const valid = [
    [0, 0, 0, 0],
    [50000, 500, 0, -100],
    [100000, finish, 0, -266],
  ]
  const check = (frames, version = 1) => replay({ version, frames }, 100000)
  assert.throws(() => check(valid, 2))
  assert.throws(() => check(valid.slice(0, 2)))
  assert.throws(() => check(Array(5001).fill(valid[0])))
  for (const frame of [
    [1, 2],
    [0, 0, 0, 0],
    [300, 500, NaN, 2],
    [100001, 20, 1, -1],
    [1000, 1200, 0, -40],
    [40000, 10, 20, 0],
    [2000, 1, 1, 1000],
  ]) {
    assert.throws(() => check([valid[0], frame, valid[2]]))
  }
})

test('the replay holds its line up to a remount instead of flying across a missed gap', () => {
  const at = replay(
    {
      version: 1,
      frames: [
        [0, 0, 0, 0],
        [70000, 1001, 1, -240],
        [70100, 1042, 0, -253],
        [73000, finish, 0, -266],
      ],
    },
    73000,
  )
  assert.equal(at(70099).s, 1001)
  assert.equal(at(70100).s, 1042)
})
