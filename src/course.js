export const finish = 1080
export const splits = [240, 480, 720, finish]
export const jumps = [85, 339, 459, 670, 778]
export const gaps = [
  { lip: 209, length: 8, rise: 1.6 },
  { lip: 539, length: 11, rise: 1.8 },
  { lip: 914, length: 17, rise: 2 },
  { lip: 992, length: 50, rise: 2.75, depth: 34 },
]
export const deckLength = 8
export const deckHalfWidth = 1.65
export const deckHeight = (gap, s) => base(s) + gap.rise * (1 + (s - gap.lip) / deckLength) ** 2
export const gapAt = (s) => gaps.find((g) => s >= g.lip - deckLength && s < g.lip + g.length)
// Banks rise from the dirt at 1 m off centre and curl up to 70 degrees.
export const walls = [
  { start: 34, end: 74, side: 1 },
  { start: 558, end: 588, side: -1 },
]
export const wallAt = (s) => walls.find((w) => s >= w.start && s <= w.end)
export const wallCurve = (w, s) => smooth((s - w.start) / 12) * smooth((w.end - s) / 12)
export const wallHeight = (w, s, u) =>
  terrain(s, u * w.side) + wallCurve(w, s) * (0.025 + 4.4 * ((u - 1) / 3) ** 2)
export const gardens = [
  [128, -1],
  [158, 1],
  [306, 3.5],
  [381, 1],
  [403, -1],
  [488, 1],
  [623, -3.5],
  [716, -1],
  [756, 1],
  [821, -1],
  [861, 1],
  [893, -0.46],
]
export function rubble(s, x) {
  for (const [pos, side] of gardens) {
    if (Math.abs(s - pos) < 4)
      return smooth((4 - Math.abs(s - pos)) / 1.5) * smooth((1.68 - Math.abs(x - side)) / 0.94)
  }
  return 0
}
export const forks = [300, 628]
export const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi))
export function smooth(x) {
  x = clamp(x)
  return x * x * (3 - 2 * x)
}
export function random(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// Longitudinal stations run down -Z. Cosine arcs join on straight tangents.
const bends = [
  [12, 0],
  [54, 13],
  [115, -9],
  [146, 7],
  [189, -12],
  [240, 9],
  [272, -3],
  [328, -3],
  [363, 11],
  [387, -4],
  [410, 10],
  [436, -6],
  [473, 8],
  [497, -6],
  [520, 11],
  [569, -8],
  [596, 7],
  [655, 7],
  [694, -7],
  [720, 10],
  [742, -4],
  [765, 9],
  [801, -9],
  [825, 6],
  [846, -7],
  [869, 7],
  [897, -10],
  [943, 0],
  [1020, 0],
]
export const turns = bends
  .slice(1, -2)
  .map(([s]) => s)
  .filter((s) => tangent(s - 6) * tangent(s + 6) < 0)
export function center(s) {
  if (s < 12 || s >= 1020) return 0
  let i = 1
  while (s > bends[i][0]) i++
  const [a, x] = bends[i - 1],
    [b, y] = bends[i]
  return x + (y - x) * 0.5 * (1 - Math.cos((Math.PI * (s - a)) / (b - a)))
}
export function tangent(s) {
  return (center(s + 1) - center(s - 1)) * 0.5
}
export const bend = (s) => (tangent(s + 4) - tangent(s - 4)) / 8
export const fork = (s) => 3.1 * smooth((24 - Math.min(...forks.map((pos) => Math.abs(pos - s)))) / 19)
const section = (s, start, end) => smooth((s - start) / 9) * smooth((end - s) / 9)
export const width = (s) =>
  2.05 +
  0.19 * Math.sin(0.071 * s) +
  0.85 * smooth((s - 925) / 20) -
  (0.62 * fork(s)) / 3.1 -
  0.72 * section(s, 365, 442) -
  0.64 * section(s, 691, 767) -
  0.7 * section(s, 799, 875)
export const edge = (s, x) => Math.abs(Math.abs(x) - fork(s)) - width(s)
export const base = (s) =>
  -s * 0.201 +
  1.6 * Math.sin(0.037 * s) +
  0.5 * Math.sin(0.102 * s) -
  4.5 * smooth((s - 112) / 24) -
  6 * smooth((s - 355) / 28) -
  5 * smooth((s - 686) / 24) -
  6.5 * smooth((s - 790) / 29) -
  15 * smooth((s - 944) / 38) -
  7 * smooth((s - 993) / 49) -
  6 * smooth((s - 1042) / 22)
export function ramp(s) {
  for (const pos of jumps) {
    const t = s - pos
    if (t >= -7 && t < 5) return (pos === 85 ? 0.92 : 1.13) * (t < 0 ? (1 + t / 7) ** 2 : 1 - smooth(t / 5))
  }
  return 0
}
// Render the valley floor independently of the elevated timber deck.
export function terrain(s, x) {
  const d = edge(s, x),
    side = Math.abs(x)
  const bank = clamp(-bend(s) * x * 4, 0, 0.7) * Math.min(3, side) ** 1.55 * 0.33
  const shoulder = smooth((d + 0.45) / 2.3)
  const hills =
    0.48 +
    0.43 * Math.sin(0.36 * s + x) +
    0.24 * Math.sin(x * 2 - 0.55 * s) +
    Math.min(40, Math.max(0, side - 4)) *
      (0.16 + 0.27 * Math.sin(0.021 * s) + Math.sign(x) * 0.29 * Math.cos(0.035 * s))
  const bumps = 0.035 * Math.sin(s * 1.16 + 0.63 * x) + 0.016 * Math.sin(2.1 * s - 2 * x)
  const regular =
    base(s) +
    smooth((s - 4) / 8) * (bumps + bank * (1 - smooth((side - 4) / 4)) + shoulder * hills) +
    ramp(s) * (1 - smooth(d / 2)) +
    rubble(s, x) * (0.155 + 0.066 * Math.sin(3 * s + 2 * x)) +
    smooth((fork(s) - side - 0.7) / 2) * 0.95
  const wall = wallAt(s)
  if (wall && x * wall.side > 0.5) {
    const blend =
      smooth((side - 0.5) * 2) *
      (1 - smooth((side - 4) / 2)) *
      smooth((s - wall.start) / 3) *
      smooth((wall.end - s) / 3)
    return regular + (base(s) - regular) * blend
  }
  for (const g of gaps) {
    const t = s - g.lip
    if (t < -12 || t > g.length + 10) continue
    const rim = g.depth ? 12 + 2.5 * Math.sin(0.53 * x) + 1.2 * Math.sin(1.7 * x) + 6 * smooth(side / 10) : 2
    const shelf = g.depth
      ? smooth((side - 3) / 12) * (5 + 3 * Math.sin(x * 0.22) + 2 * Math.cos(x * 0.56))
      : 0
    const trench = smooth((t - shelf) / rim) * smooth((g.length - t - shelf) / rim)
    const landing = smooth((t - g.length + 2) / 2) * smooth((g.length + 10 - t) / 10)
    const falloff = g.depth ? 1 : 1 - smooth((side - 3.5) / 9)
    const flat = smooth((t + 12) / 4) * smooth((g.length + 10 - t) / 6)
    const crags = g.depth
      ? smooth((side - 3) / 11) *
        (5 + 3 * Math.sin(x * 0.45 + s * 0.29) + 1.7 * Math.cos(x + s) + 4 * Math.cos(x * 0.22)) *
        smooth((t + 6) / 7) *
        smooth((g.length + 6 - t) / 7)
      : 0
    return (
      regular + crags + falloff * ((base(s) - regular) * flat + landing * 0.85 - trench * (g.depth ?? 5.2))
    )
  }
  return regular
}
export function ground(s, x) {
  const wall = wallAt(s)
  if (wall && x * wall.side >= 1 && Math.abs(x) <= 4) return wallHeight(wall, s, Math.abs(x))
  const g = gapAt(s)
  return g && s <= g.lip && Math.abs(x) <= deckHalfWidth ? deckHeight(g, s) : terrain(s, x)
}
export let distance = 0
for (let s = 0; s < finish; s++) distance += Math.hypot(1, center(s + 1) - center(s), base(s + 1) - base(s))
