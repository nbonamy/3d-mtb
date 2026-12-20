import test from 'node:test'
import assert from 'node:assert/strict'
import { buildWorld } from '../src/world.js'
import { finish } from '../src/course.js'

test('course geometry stays finite and the moving draw range covers each station', () => {
  const model = buildWorld(() => {})
  const { attributes, index, drawRange } = model.geometry
  const { position, pigment } = attributes
  for (const [name, attribute] of Object.entries(attributes)) {
    assert.equal(attribute.count, position.count, name)
    assert.ok(attribute.array.every(Number.isFinite), name)
  }
  for (let station = 0; station <= finish; station += 16) {
    model.show(station)
    assert.ok(drawRange.count <= index.count)
    assert.equal(drawRange.count % 3, 0)
    const active = index.array.subarray(0, drawRange.count)
    assert.ok(
      active.some((i) => pigment.getW(i) === 16),
      'cockpit missing',
    )
    assert.ok(
      active.some((i) => pigment.getW(i) === 11 && -position.getZ(i) === station + 8),
      'missing trail ahead of ' + station,
    )
    for (const vertex of active) {
      if (vertex >= position.count) assert.fail('invalid vertex at ' + station)
    }
  }
})
