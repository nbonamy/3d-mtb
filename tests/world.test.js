import test from 'node:test'
import assert from 'node:assert/strict'
import { buildWorld } from '../src/world.js'
import { finish, gaps, walls, deckLength, ground, center } from '../src/course.js'

test('course geometry stays finite and the moving draw range covers each station', () => {
  const model = buildWorld(() => {})
  const { attributes, index, drawRange } = model.geometry
  const { position, pigment } = attributes
  for (const [name, attribute] of Object.entries(attributes)) {
    assert.equal(attribute.count, position.count, name)
    assert.ok(attribute.array.every(Number.isFinite), name)
  }
  // Flat attributes can come from different corners of a triangle on
  // WebGPU and WebGL2. Each plank must stop at the same dirt seam.
  for (let k = 0; k < drawRange.count; k += 3) {
    const [a, b, c] = index.array.subarray(k, k + 3)
    const material = pigment.getW(c)
    if (material !== 11 && material !== 15) continue
    assert.equal(pigment.getW(a), material)
    assert.equal(pigment.getW(b), material)
  }
  for (const wall of walls) {
    const s = (wall.start + wall.end) / 2
    model.show(s)
    let vertices = 0
    for (const i of index.array.subarray(0, drawRange.count)) {
      if (pigment.getW(i) !== 20 || -position.getZ(i) !== s) continue
      const x = position.getX(i) - center(s)
      if (Math.abs(x) < 1.1 || Math.abs(x) > 3.8) continue
      assert.ok(Math.abs(position.getY(i) - ground(s, x)) < 0.0001)
      vertices++
    }
    assert.ok(vertices > 0)
  }
  for (const g of gaps) {
    model.show(g.lip - deckLength)
    const deck = new Set()
    for (const i of index.array.subarray(0, drawRange.count)) {
      if (pigment.getW(i) !== 19) continue
      const s = -position.getZ(i)
      if (s > g.lip + g.length) continue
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
