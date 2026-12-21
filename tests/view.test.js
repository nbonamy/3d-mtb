import { rideLine } from './line.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { mount } from '../src/bike.js'
import { rider, step } from '../src/ride.js'

for (const turn of [-1, 1])
  test(
    (turn > 0 ? 'right' : 'left') + ' turn lowers the inside grip and banks the camera into the turn',
    () => {
      const b = rider()
      for (let i = 0; i < 60; i++) step(b, { turn })
      const camera = new PerspectiveCamera(72, 16 / 9, 0.05, 110)
      const poses = []
      const model = {
        show() {},
        updateTransform(item, matrix) {
          poses.push(matrix.clone())
        },
      }
      mount({ camera, model }, b, false, b.time)
      const grip = (side) => new Vector3(side * 0.35, 0.028, 0.039).applyMatrix4(poses[1])
      const inside = grip(turn),
        outside = grip(-turn)
      const up = new Vector3(0, 1, 0).applyQuaternion(camera.quaternion)
      const delta = inside.clone().sub(outside)
      const screen = inside.project(camera).y - outside.project(camera).y
      assert.ok(b.heading * turn > 0)
      assert.ok(
        delta.y < 0 && screen < 0 && up.x * turn > 0,
        JSON.stringify({ height: delta.y, screen, bank: up.x }),
      )
    },
  )

test('manual steering lowers the inside grip in consecutive opposite bends', () => {
  for (const [station, side] of [
    [22, 1],
    [52, -1],
  ]) {
    const b = rideLine(rider(), { wallLine: 0 }, (b) => b.s < station - 4)
    while (b.s < station && b.time < 10) step(b, { turn: side })
    assert.ok(b.s >= station)
    const poses = []
    const camera = new PerspectiveCamera(72, 16 / 9, 0.05, 110)
    mount(
      {
        camera,
        model: {
          show() {},
          updateTransform(item, m) {
            poses.push(m.clone())
          },
        },
      },
      b,
      false,
      b.time,
    )
    const grip = (i) => new Vector3(i * 0.35, 0.028, 0.039).applyMatrix4(poses[1])
    assert.ok(camera.rotation.z * side < 0)
    assert.ok(grip(side).y < grip(-side).y)
    assert.ok(grip(side).project(camera).y < grip(-side).project(camera).y)
  }
})
