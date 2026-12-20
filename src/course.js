export const finish = 960
export const splits = [240, 480, 720, finish]
export const jumps = [85, 212, 339, 453, 540, 670, 780, 915]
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
  [146, 4],
  [189, -12],
  [240, 9],
  [272, -3],
  [328, -3],
  [365, 11],
  [411, -12],
  [442, 2],
  [484, -10],
  [520, 11],
  [569, -8],
  [598, 7],
  [655, 7],
  [694, -7],
  [736, 13],
  [767, -4],
  [799, 9],
  [838, -12],
  [866, 3],
  [897, -10],
  [943, 0],
  [1020, 0],
]
export function center(s) {
  if (s < 12 || s >= 1020) return 0
  let i = 1
  while (s > bends[i][0]) i++
  const [a, x] = bends[i - 1],
    [b, y] = bends[i]
  return x + (y - x) * 0.5 * (1 - Math.cos((Math.PI * (s - a)) / (b - a)))
}
export const tangent = (s) => (center(s + 1) - center(s - 1)) * 0.5
export const bend = (s) => (tangent(s + 4) - tangent(s - 4)) / 8
export const fork = (s) => 3.1 * smooth((24 - Math.min(...forks.map((pos) => Math.abs(pos - s)))) / 19)
export const width = (s) =>
  2.05 + 0.19 * Math.sin(0.071 * s) + 0.85 * smooth((s - 925) / 20) - (0.62 * fork(s)) / 3.1
export const edge = (s, x) => Math.abs(Math.abs(x) - fork(s)) - width(s)
export const base = (s) => -s * 0.201 + 1.6 * Math.sin(0.037 * s) + 0.5 * Math.sin(0.102 * s)
export function ramp(s) {
  for (const pos of jumps) {
    const t = s - pos
    if (t >= -7 && t < 5) return (pos === 85 ? 0.92 : 1.13) * (t < 0 ? (1 + t / 7) ** 2 : 1 - smooth(t / 5))
  }
  return 0
}
export function ground(s, x) {
  const d = edge(s, x),
    side = Math.abs(x)
  const bank = clamp(-bend(s) * x * 4, 0, 0.7) * Math.min(3, side) ** 1.55 * 0.33
  const shoulder = smooth((d + 0.45) / 2.3)
  const hills =
    0.48 +
    0.43 * Math.sin(0.36 * s + x) +
    0.24 * Math.sin(x * 2 - 0.55 * s) +
    Math.max(0, side - 4) * (0.16 + 0.27 * Math.sin(0.021 * s) + Math.sign(x) * 0.29 * Math.cos(0.035 * s))
  const bumps = 0.035 * Math.sin(s * 1.16 + 0.63 * x) + 0.016 * Math.sin(2.1 * s - 2 * x)
  return (
    base(s) +
    smooth((s - 4) / 8) * (bumps + bank * (1 - smooth((side - 4) / 4)) + shoulder * hills) +
    ramp(s) * (1 - smooth(d / 2)) +
    smooth((fork(s) - side - 0.7) / 2) * 0.95
  )
}
export let distance = 0
for (let s = 0; s < finish; s++) distance += Math.hypot(1, center(s + 1) - center(s), base(s + 1) - base(s))
