import test from 'node:test'
import assert from 'node:assert/strict'
import { buildWorld } from '../src/world.js'
import { finish, gaps, deckLength, ground } from '../src/course.js'

test('course geometry stays finite and the moving draw range covers each station', () => {
  const model = buildWorld(() => {})
  const { attributes, index, drawRange } = model.geometry
  const { position, pigment } = attributes
  for (const [name, attribute] of Object.entries(attributes)) {
    assert.equal(attribute.count, position.count, name)
    assert.ok(attribute.array.every(Number.isFinite), name)
  }
  for (const g of gaps) {
    model.show(g.lip - deckLength)
    const deck = new Set()
    for (const i of index.array.subarray(0, drawRange.count)) {
      if (pigment.getW(i) !== 19) continue
      const s = -position.getZ(i)
      assert.ok(Math.abs(position.getY(i) - ground(s, 0)) < 0.0001)
      deck.add(s)
    }
    assert.ok(deck.has(g.lip - deckLength) && deck.has(g.lip))
    assert.ok(Math.max(...deck) === g.lip, 'deck ends at the takeoff')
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
