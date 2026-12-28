import { BufferAttribute, Vector3 } from 'three'
import {
  base,
  center,
  edge,
  finish,
  fork,
  terrain as trailFloor,
  gaps,
  walls,
  wallAt,
  wallHeight,
  deckHeight,
  deckHalfWidth,
  deckLength,
  gardens,
  turns,
  random,
  splits,
  tangent,
  width,
  jumps,
  forks,
} from './course.js'
import { bicycle } from './bike.js'
import { ghostTrail } from './ghost.js'

const white = [1, 1, 1],
  orange = [1, 0.106, 0.007],
  dark = [0.021, 0.028, 0.034]
const sides = [-1, 1],
  step = 16
function strip(start, cast) {
  const detail = random(10002 + start * 137)
  const r = random(10000 + start * 345),
    end = start + step
  const position = [],
    normal = [],
    uv = [],
    pigment = [],
    indices = []
  function vertex(p, n, col, id, u, v) {
    position.push(...p)
    normal.push(...n)
    pigment.push(...col, id)
    uv.push(u, v)
  }
  function quad(a, b, c, d, col, id = 8, u = 0, v = 0, w = 1, h = 1, n = [0, 1, 0]) {
    const i = position.length / 3
    vertex(a, n, col, id, u, v)
    vertex(b, n, col, id, u + w, v)
    vertex(c, n, col, id, u + w, v + h)
    vertex(d, n, col, id, u, v + h)
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  // Keep the vertex spacing tight where either wheel can make contact.
  const xs = [
    -110,
    -78,
    -56,
    -44,
    -35,
    -30,
    -26,
    -17,
    -12,
    -9,
    -7,
    ...Array.from({ length: 25 }, (_, i) => i / 2 - 6),
    7,
    9,
    12,
    17,
    26,
    30,
    35,
    44,
    56,
    78,
    110,
  ]
  for (let s = start; s <= end; s += 0.5) {
    const ravine = gaps.find((g) => s > g.lip && s < g.lip + g.length)
    for (const x of xs) {
      const cross = trailFloor(s, x - 0.25) - trailFloor(s, x + 0.25)
      const grade = trailFloor(s + 0.25, x) - trailFloor(s - 0.25, x) + cross * tangent(s)
      const n = new Vector3(cross, 0.5, grade).normalize()
      const stone = ravine && Math.abs(x) < (ravine.depth ? 115 : 6)
      vertex(
        [center(s) + x, trailFloor(s, x), -s],
        n.toArray(),
        s < 6 ? [0.51, 0.34, 0.19] : stone ? dark : white,
        s < 6 ? 15 : 11,
        edge(s, x),
        Math.abs(x) - fork(s),
      )
    }
  }
  for (let s = start + 0.5; s <= end; s += 0.5) {
    const row = (s - start) * 2 * xs.length
    let previous = row - xs.length
    // Duplicate the boundary for the first dirt triangles. Leave the regular
    // grid intact for height sampling and give each face one material ID.
    const material = pigment[row * 4 + 3]
    if (material !== pigment[previous * 4 + 3]) {
      const seam = position.length / 3
      for (let j = previous; j < row; j++) {
        vertex(position.slice(j * 3, j * 3 + 3), normal.slice(j * 3, j * 3 + 3),
          pigment.slice(j * 4, j * 4 + 3), material, uv[j * 2], uv[j * 2 + 1])
      }
      previous = seam
    }
    for (let x = 0; x < xs.length - 1; x++) {
      const i = row + x, j = previous + x
      indices.push(j, j + 1, i, i, j + 1, i + 1)
    }
  }

  // Sample the rendered triangle, including the coarse grid along the hillside.
  // Overhanging grass roots at strip boundaries use the next half-metre row.
  function terrain(s, x) {
    const t = Math.floor(s * 2) * 0.5
    let j = xs.findIndex((u) => u >= x)
    const a = xs[j - 1],
      b = xs[j]
    const u = (x - a) / (b - a),
      v = (s - t) * 2
    const height = (t, j) => {
      const row = (t - start) * 2
      return row >= 0 && t <= end ? position[3 * (row * xs.length + j) + 1] : trailFloor(t, xs[j])
    }
    const p = height(t, j),
      q = height(t + 0.5, j - 1)
    return u + v <= 1
      ? height(t, j - 1) * (1 - u - v) + p * u + q * v
      : height(t + 0.5, j) * (u + v - 1) + p * (1 - v) + q * (1 - u)
  }

  function post(x, y, z, radius, h, top, col, id = 12, n = 7) {
    const i = position.length / 3
    for (let k = 0; k <= n; k++) {
      const a = (k * Math.PI * 2) / n,
        nx = Math.cos(a),
        nz = Math.sin(a)
      vertex([x + radius * nx, y, z + radius * nz], [nx, 0, nz], col, id, k / n, h)
      vertex([x + top * nx, y + h, z + top * nz], [nx, 0, nz], col, id, k / n, 0)
      const j = i + k * 2
      if (k < n) indices.push(j, j + 1, j + 2, j + 2, j + 1, j + 3)
    }
  }
  function plant(x, y, z, w, h, id, col, angle, dx = 0, dz = 0) {
    const a = w * 0.5 * Math.cos(angle),
      b = w * 0.5 * Math.sin(angle)
    quad(
      [x - a + dx, y + h, z - b + dz],
      [x + a + dx, y + h, z + b + dz],
      [x + a, y, z + b],
      [x - a, y, z - b],
      col,
      10,
      (id % 4) * 0.25 + 0.001,
      id >= 4 ? 0.5 : 1,
      0.248,
      -0.5,
    )
  }
  // Branches break up the trunks at eye level. Use a tapered triangular
  // section so their silhouette and shadows survive a change of viewing angle.
  function snag(x, y, z, angle, length, radius) {
    const u = Math.cos(angle),
      v = Math.sin(angle)
    const col = [0.17, 0.102, 0.049]
    const i = position.length / 3
    for (let j = 0; j < 3; j++) {
      const a = (j * 2 * Math.PI) / 3
      const n = [-v * Math.cos(a), Math.sin(a), u * Math.cos(a)]
      vertex([x + radius * n[0], y + radius * n[1], z + radius * n[2]], n, col, 12, j / 3, 0)
    }
    vertex(
      [x + u * length, y + length * (0.45 - detail() * 0.67), z + v * length],
      [0, 1, 0],
      col,
      12,
      0.5,
      length,
    )
    indices.push(i, i + 1, i + 3, i + 1, i + 2, i + 3, i + 2, i, i + 3)
  }

  function rock(x, y, z, size) {
    const a = r() * 6.28,
      gray = 0.16 + r() * 0.21
    const i = position.length / 3
    const scale = 0.57 + detail() * 0.68
    const pitch = detail() * 0.45
    const radii = Array.from({ length: 6 }, () => 0.68 + detail() * 0.55)
    for (let j = 0; j < 7; j++) {
      const angle = a + (j * Math.PI) / 3
      const u = Math.cos(angle),
        v = Math.sin(angle)
      const col = [gray * 0.97, gray, gray * 0.91]
      const radial = radii[j % 6] * size
      vertex([x + u * radial, y - size * 0.49, z + v * radial * scale], [u, 0, v], col, 14, 0, 0)
      vertex(
        [x + u * radial * 0.71, y + size * (0.51 + pitch * u + 0.13 * v), z + v * radial * scale * 0.68],
        [u * 0.7, 0.71, v * 0.7],
        col,
        14,
        1,
        1,
      )
      if (j < 6) {
        const k = i + j * 2
        indices.push(k, k + 1, k + 2, k + 2, k + 1, k + 3)
        if (j > 0 && j < 5) indices.push(i + 1, k + 3, k + 1)
      }
    }
  }
  const inRange = (s) => s >= start && s < end
  function sign(s, x, h, w, height, id, reverse = false) {
    const z = 0.075 - s,
      y = trailFloor(s, x) + h
    x += center(s)
    const a = ((reverse ? -1 : 1) * w) / 2
    const crop = id < 2 ? 0 : id <= 4 ? 0.19 : 0.36
    quad(
      [x - a, y + height, z],
      [x + a, y + height, z],
      [x + a, y, z],
      [x - a, y, z],
      white,
      13,
      crop,
      id / 8 + 0.002,
      1 - 2 * crop,
      0.121,
    )
  }
  for (const s of splits)
    if (inRange(s)) {
      for (const side of sides) {
        const x = side * 3.65
        post(center(s) + x, base(s) - 0.3, -s, 0.12, 4, 0.12, dark, 8)
        post(center(s) + x, base(s) - 0.3, -s, 0.2, 2, 0.2, orange, 8)
      }
      const y = base(s) + 3
      const a = center(s) - 3.83,
        b = center(s) + 3.83
      const id = s === finish ? 1 : splits.indexOf(s) + 2
      quad(
        [a, y + 0.98, -s],
        [b, y + 0.98, -s],
        [b, y, -s],
        [a, y, -s],
        white,
        13,
        0,
        id / 8 + 0.001,
        1,
        0.123,
      )
    }
  // Build each section in its own draw strip. The collision surface and wood
  // share exactly the same profile, including the entry and exit transitions.
  for (const w of walls) {
    const point = (t, u) => new Vector3(center(t) + w.side * u, wallHeight(w, t, u), -t)
    for (let s = Math.max(w.start, start); s < Math.min(w.end, end); s += 0.5) {
      for (let u = 1; u < 4; u += 0.25) {
        const a = point(s, u),
          b = point(s, u + 0.25),
          c = point(s + 0.5, u + 0.25),
          d = point(s + 0.5, u)
        const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize().multiplyScalar(w.side)
        quad(
          a.toArray(),
          b.toArray(),
          c.toArray(),
          d.toArray(),
          [0.44, 0.245, 0.11],
          20,
          u,
          s - w.start,
          0.25,
          0.5,
          n.toArray(),
        )
      }
      const top = point(s, 4),
        next = point(s + 0.5, 4)
      quad(
        top.toArray(),
        next.toArray(),
        [next.x, next.y - 0.24, next.z],
        [top.x, top.y - 0.24, top.z],
        orange,
      )
      if (s % 2 === 0) {
        const foot = trailFloor(s, w.side * 4) - 0.2
        post(top.x + w.side * 0.11, foot, -s, 0.11, top.y - foot - 0.15, 0.11, [0.24, 0.15, 0.07])
      }
    }
  }
  for (const g of gaps) {
    const l = g.lip
    const w = deckHalfWidth
    for (const side of sides) {
      for (const s of [l, l + g.length]) {
        if (!inRange(s)) continue
        const x = side * (s === l ? w + 0.08 : 2.33)
        const y = s === l ? deckHeight(g, s) : trailFloor(s, x)
        const h = s === l ? 1.12 : g.depth ? 4 : 2.42
        const foot = trailFloor(s, x) - 0.35
        post(center(s) + x, foot, -s, 0.067, y + h - foot, 0.067, orange, 8)
        for (let j = 0; j < 2; j++)
          post(center(s) + x, y + h - 0.2 - j * 0.34, -s, 0.069, 0.16, 0.069, white, 8)
      }
    }
    // Keep the far cliff and water in the draw window all the way to touchdown.
    if (g.depth && end > l && start < l + g.length) {
      const y = base(l) - g.depth + 1
      const a = Math.max(start, l),
        b = Math.min(end, l + g.length)
      quad([-110, y, -a], [110, y, -a], [110, y, -b], [-110, y, -b], white, 21)
      for (let i = 0; i < 74; i++) {
        const s = a + r() * (b - a)
        const x = (r() - 0.5) * 115
        const rim = Math.min(s - l, l + g.length - s)
        if (rim < 5 && Math.abs(x) < 8) continue
        const size = 0.4 + r() * (rim < 15 ? 3.7 : 1.6)
        rock(x, Math.max(y, trailFloor(s, x)) - size * 0.45, -s, size)
      }
    }
    if (!inRange(g.lip)) continue
    const timber = [0.49, 0.29, 0.135]
    const point = (s, x, dy = 0) => [center(s) + x, deckHeight(g, s) + dy, -s]
    for (let s = g.lip - deckLength; s < g.lip; s += 0.25) {
      const t = s + 0.25
      const n = new Vector3(0, 1, 4 * (deckHeight(g, t) - deckHeight(g, s))).normalize()
      quad(
        point(s, -w),
        point(s, w),
        point(t, w),
        point(t, -w),
        timber,
        19,
        -w,
        s - g.lip,
        2 * w,
        0.25,
        n.toArray(),
      )
      for (const side of sides) {
        const x = side * w
        quad(point(s, x), point(t, x), point(t, x, -0.16), point(s, x, -0.16), timber, 12, 0, 0, 0.25, 0.16, [
          side,
          0,
          0,
        ])
        if ((g.lip - s) % 2 === 0.25) {
          const y = trailFloor(s, x)
          post(center(s) + x * 0.88, y - 0.15, -s, 0.12, deckHeight(g, s) - y + 0.15, 0.12, timber, 12, 6)
        }
      }
    }
    quad(
      point(l, -w),
      point(l, w),
      point(l, w, -0.16),
      point(l, -w, -0.16),
      timber,
      12,
      0,
      0,
      2 * w,
      0.16,
      [0, 0, -1],
    )
    for (const side of sides) {
      const start = l - deckLength - 1
      const x = side * 2.15
      post(center(start) + x, trailFloor(start, x) - 0.2, -start, 0.055, 1.52, 0.055, dark, 8)
      sign(start, x, 0.65, 0.79, 0.66, 6)
    }
    if (g.depth) continue
    for (let j = 0; j < 48; j++) {
      const s = l + 1.5 + r() * (g.length - 3)
      const x = r() * 10 - 5
      rock(center(s) + x, trailFloor(s, x) - 0.15, -s, 0.37 + r() * 0.94)
    }
  }
  for (const [pos, side] of gardens) {
    if (!inRange(pos)) continue
    for (let j = 0; j < 44; j++) {
      const s = pos + 6 * (r() - 0.5)
      const x = side + 2 * (r() - 0.5)
      rock(center(s) + x, trailFloor(s, x) - 0.055, -s, 0.12 + 0.36 * r())
    }
  }
  for (const s of jumps)
    if (inRange(s - 7)) {
      for (const side of sides) {
        const x = side * 2.52
        post(center(s - 7) + x, trailFloor(s - 7, x) - 0.2, 7 - s, 0.045, 1.3, 0.045, dark, 8)
        sign(s - 7, x, 0.7, 0.56, 0.47, 6)
      }
    }
  for (const s of forks)
    if (inRange(s - 23)) {
      post(center(s - 23) - 2.62, trailFloor(s - 23, -2.62) - 0.2, 23 - s, 0.045, 1.3, 0.045, dark, 8)
      sign(s - 23, -2.62, 0.65, 1.1, 0.55, 7)
    }
  for (const s of turns) {
    if (wallAt(s)) continue
    const dir = Math.sign(tangent(s + 6))
    for (let k = 0; k < 3; k++) {
      const t = s - 6 + k * 2.5
      if (!inRange(t)) continue
      const x = -dir * (width(t) + 0.73)
      post(center(t) + x, trailFloor(t, x) - 0.2, -t, 0.045, 1.2, 0.045, dark, 8)
      sign(t, x, 0.55, 0.72, 0.44, 5, dir < 0)
    }
  }

  for (const side of sides) {
    // Course tape and flexible start flags.
    for (let s = start; s < end; s += 2)
      if (s >= 0 && (s < 28 || (s >= finish - 36 && s < finish + 14))) {
        const tape = (t) => {
          const offset = side * (t <= 6 ? 1.58 : width(t) + 0.47)
          return [center(t) + offset, trailFloor(t, offset), -t]
        }
        const [x, y, z] = tape(s),
          [a, b, d] = tape(s + 2)
        post(x, y - 0.15, z, 0.032, 1.1, 0.032, dark, 8)
        // Tension the tape between supports with a shallow catenary.
        for (let segment = 0; segment < 4; segment++) {
          const point = (t, h) => [x + (a - x) * t, y + (b - y) * t + h - 0.24 * t * (1 - t), z + (d - z) * t]
          const left = segment / 4,
            right = left + 0.25
          for (let j = 0; j < 2; j++) {
            const h = 0.71 + j * 0.058
            quad(
              point(left, h),
              point(right, h),
              point(right, h + 0.058),
              point(left, h + 0.058),
              j ? orange : white,
              8,
              0,
              0,
              1,
              1,
              [0, 1, 0],
            )
          }
        }
      }
    for (const s of [2.4, 8, 17, finish - 30, finish - 12, finish + 6])
      if (inRange(s)) {
        const x = center(s) + side * (s < 5 ? 1.58 : s < 20 ? 3 : 3.72),
          z = -s,
          y = trailFloor(s, x - center(s))
        const a = x + side * 0.66
        post(x, y - 0.4, z, 0.027, 4.1, 0.027, dark, 8)
        quad(
          [x, y + 0.27, z],
          [x, y + 3.7, z],
          [a, y + 3.48, z - 0.25],
          [a, y + 0.27, z - 0.25],
          white,
          13,
          0,
          side > 0 ? 0 : 0.124,
          1,
          side > 0 ? 0.124 : -0.124,
        )
      }

    const clear = (s, x) =>
      (wallAt(s)?.side === side && Math.abs(x) < 4.8) ||
      gaps.some((g) => g.depth && s > g.lip && s < g.lip + g.length)
    for (let j = 0; j < 22; j++) {
      const s = start + r() * step
      const offset = 4.4 + fork(s) + Math.pow(r(), 1.42) * 31
      if (
        (s < 34 || s > 926 || (s > 265 && s < 328) || (s > 587 && s < 652)) &&
        offset < (s >= 1043 ? 8 : side === 1 ? 35 : 18)
      )
        continue
      const x = center(s) + side * offset,
        z = -s,
        y = terrain(s, side * offset) - 0.4
      if (clear(s, offset) || (wallAt(s)?.side === side && offset < 8)) continue
      if (s < 102 && Math.abs(center(s) + side * offset) < s * 0.26) continue
      const type = r() < 0.08 ? 3 : r() < 0.67 ? 1 : r() < 0.36 ? 2 : 0
      const h = (type === 3 ? 8 : 11) + r() * 11,
        w = h * (type === 3 ? 0.46 : 0.298 + r() * 0.1)
      const l = 0.61 + r() * 0.76
      const col = [l, l * 1.1, l * 0.84]
      if (offset < 16) {
        const radius = h * (0.008 + r() * 0.006)
        post(
          x,
          y,
          z,
          radius * 1.48,
          h * 0.87,
          radius * 0.32,
          type === 3 ? [0.56, 0.52, 0.45] : [0.185, 0.104, 0.057],
        )
        if (offset < 11) {
          post(x, y, z, radius * 2.15, 1.52, radius * 1.35, [0.151, 0.084, 0.049])
          for (let limb = 0; limb < 11; limb++) {
            snag(
              x,
              y + 1.85 + detail() * h * 0.44,
              z,
              detail() * 6.28,
              0.21 + detail() * 0.68,
              radius * (0.11 + 0.15 * detail()),
            )
          }
        }
        plant(x, y, z, w, h, type, col, 1.47 + r() * 0.42)
        cast(x, y, z, w, h, type)
      }
      plant(x, y, z, w, h, type, col, r() * 0.86 - 0.43)
    }
    for (let j = 0; j < 201; j++) {
      const s = start + r() * step
      const offset = width(s) + fork(s) + Math.pow(r(), 1.84) * 9
      const x = center(s) + side * offset,
        z = -s,
        y = terrain(s, side * offset)
      if (clear(s, offset) || (s < 6 && offset < 3.8)) continue
      const delta = offset - width(s) - fork(s)
      if (j < 23) rock(x, y - 0.03, z, 0.06 + r() * Math.min(delta * 0.42, 1.24))
      else {
        const shrub = delta > 1.65 && r() < 0.14
        const id = shrub ? 7 : r() < 0.21 ? 5 : r() < 0.22 ? 6 : 4
        const h = (shrub ? 0.88 + r() * 0.81 : 0.21 + r() * 0.52) * Math.min(1, 0.34 + delta)
        const l = 0.46 + r() * 0.71
        const angle = (j % 2 ? 1 : -1) * r() * 1.5
        plant(x, y - 0.14, z, h * (shrub ? 1.13 : 1.48), h, id, [l * 0.74, l, l * 0.85], angle)
      }
    }
    // Keep fine stems concentrated along the trail. Taller clumps continue
    // over the banks, where a flat ground texture would silhouette against sky.
    for (let j = 0; j < 445; j++) {
      const s = start + step * detail()
      const d = detail() ** 2 * 15
      let x = side * (width(s) + fork(s) + d - 0.15)
      if (j % 9 === 0 && fork(s) > 2.1) x = side * detail() * (fork(s) - 1.77)
      if (clear(s, x) || (s < 6 && Math.abs(x) < 2.13)) continue
      const px = center(s) + x
      const size = (0.27 + 0.43 * detail()) * Math.min(1.22, 0.56 + d * 0.36)
      const angle = detail() * Math.PI
      const a = Math.cos(angle) * size * 0.62,
        b = Math.sin(angle) * size * 0.62
      const y0 = terrain(s + b, x - a + center(s) - center(s + b)) - 0.105
      const y1 = terrain(s - b, x + a + center(s) - center(s - b)) - 0.105
      const variant = Math.floor(detail() * 3.05)
      const dry = 0.5 + 0.5 * Math.sin(0.11 * s + side * 2 + Math.cos(x))
      const light = 0.58 + detail() * 0.49
      const color = [light * (0.67 + dry * 0.5), light * (0.94 - dry * 0.27), light * (0.5 - dry * 0.12)]
      quad(
        [px - a, y0 + size, -s - b],
        [px + a, y1 + size, -s + b],
        [px + a, y1, -s + b],
        [px - a, y0, -s - b],
        color,
        18,
        variant * 0.25 + 0.002,
        0,
        0.246,
        1,
      )
    }
    for (let j = 0; j < 42; j++) {
      const s = start + r() * step
      if (s < 6) continue
      const offset = side * (width(s) + fork(s) - r() ** 3 * 1.84)
      if (clear(s, offset)) continue
      rock(center(s) + offset, trailFloor(s, offset), -s, 0.014 + r() * 0.068)
    }
  }
  return {
    position: new Float32Array(position),
    normal: new Float32Array(normal),
    pigment: new Float32Array(pigment),
    uv: new Float32Array(uv),
    indices: new Uint32Array(indices),
  }
}

// Share one draw call with the cockpit. Stream only the index window as
// the rider passes each strip, keeping all static vertices on the GPU.
export function buildWorld(cast) {
  const model = bicycle()
  const g = model.geometry
  const strips = []
  for (let s = -step; s < finish + 64; s += step) strips.push(strip(s, cast))
  const trail = ghostTrail()
  const parts = [trail, ...strips]
  const start = g.attributes.position.count
  const count = start + parts.reduce((n, b) => n + b.position.length / 3, 0)
  let offset = start
  for (const b of parts) {
    b.indices = Uint32Array.from(b.indices, (i) => i + offset)
    offset += b.position.length / 3
  }
  for (const name of ['position', 'normal', 'pigment', 'uv']) {
    const attr = g.attributes[name]
    const combined = new Float32Array(count * attr.itemSize)
    combined.set(attr.array)
    let i = attr.array.length
    for (const b of parts)
      if (b[name]) {
        combined.set(b[name], i)
        i += b[name].length
        delete b[name]
      }
    attr.array = combined
    attr.count = count
  }
  g.setAttribute('spin', new BufferAttribute(new Uint8Array(count * 4), 4))
  const lm = new Int8Array(count * 2).fill(-1)
  lm.set(g.attributes.lm.array)
  g.setAttribute('lm', new BufferAttribute(lm, 2))
  g.deleteAttribute('edge')
  const span = 9
  const fixed = g.index.array.length + trail.indices.length
  const buffer = new Uint32Array(fixed + span * Math.max(...strips.map((b) => b.indices.length)))
  buffer.set(g.index.array)
  buffer.set(trail.indices, g.index.array.length)
  g.setIndex(new BufferAttribute(buffer, 1))
  model.ghost = (at, ms) => trail.update(g.attributes.position, start, at, ms)
  let first = -1
  model.show = (s) => {
    const i = Math.floor(s / step)
    if (i === first) return
    first = i
    let j = fixed
    for (const b of strips.slice(i, i + span)) {
      buffer.set(b.indices, j)
      j += b.indices.length
    }
    g.index.addUpdateRange(fixed, j - fixed)
    g.index.needsUpdate = true
    g.setDrawRange(0, j)
  }
  model.show(0)
  return model
}
