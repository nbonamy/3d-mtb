import { createModelBuilder } from '@nbonamy/3d'
import { Matrix4, Euler } from 'three'
import { center, base, clamp, ground, gapAt } from './course.js'

const black = [0.009, 0.013, 0.018, 16],
  carbon = [0.026, 0.038, 0.047, 16],
  steel = [0.31, 0.34, 0.36, 16]
const copper = [0.96, 0.104, 0.009, 16],
  gold = [0.77, 0.38, 0.068, 16],
  blue = [0.014, 0.21, 0.65, 16]
const glove = [0.021, 0.029, 0.039, 17],
  pad = [0.049, 0.059, 0.067, 17],
  cream = [0.91, 0.86, 0.72, 17],
  red = [0.95, 0.072, 0.013, 17]
const bars = {},
  wheel = {},
  frame = {},
  axis = [0, 0, Math.PI / 2]

export function bicycle() {
  const m = createModelBuilder(32)
  const { cyl, round, rod, ring, tube, oval, patch } = m
  m.movable(bars, () => {
    cyl(0, 0, 0, 0.017, 0.19, copper, 0.017, axis)
    round(0, -0.006, 0.032, 0.066, 0.056, 0.092, 0.012, black, null, 1)
    cyl(0, 0.022, 0.055, 0.017, 0.012, carbon)
    cyl(0, 0.029, 0.055, 0.006, 0.003, steel, 0.006, null, 6)
    ring(0, 0.028, 0.055, 0.013, 0.0011, black, [0, 0, 0], 24)
    for (const i of [-1, 1]) {
      // Etched reference ticks on the bar and a split collar at each end.
      for (let j = 0; j < 7; j++) {
        const x = i * (0.038 + j * 0.003)
        m.box(x, 0.017, 0.001, 0.0009, 0.00045, j % 3 === 0 ? 0.009 : 0.005, cream)
      }
      for (let x of [0.209, 0.247]) {
        rod([i * x, 0.026, 0.008], [i * (x + 0.004), 0.026, 0.009], 0.0165, steel)
      }
      for (let z of [-0.03, 0]) {
        cyl(0.224 * i, 0.055, z, 0.004, 0.002, steel, 0.004, null, 10)
        cyl(0.224 * i, 0.056, z, 0.002, 0.001, black, 0.002, null, 6)
      }
      // Riser, split face plate, lock-on grip and hydraulic brake.
      tube(
        [
          [0.085 * i, 0, 0],
          [0.14 * i, 0.009, -0.001],
          [0.202 * i, 0.025, 0.009],
          [0.39 * i, 0.028, 0.039],
        ],
        0.014,
        copper,
        false,
        14,
      )
      for (const x of [0.013, 0.073, 0.085, 0.092, 0.221, 0.244, 0.382]) {
        cyl(
          x * i,
          x < 0.1 ? 0 : 0.026,
          x < 0.1 ? 0 : x > 0.3 ? 0.038 : 0.014,
          x < 0.02 ? 0.023 : 0.0176,
          x < 0.02 ? 0.018 : 0.004,
          black,
          undefined,
          axis,
        )
      }
      for (const z of [-0.015, 0.016]) {
        cyl(0.022 * i, 0.021, z, 0.006, 0.009, steel, 0.006, null, 8)
        cyl(0.022 * i, 0.026, z, 0.003, 0.001, black, 0.003, null, 6)
      }
      rod([0.255 * i, 0.027, 0.017], [0.407 * i, 0.029, 0.041], 0.019, black)
      round(0.224 * i, 0.03, -0.007, 0.043, 0.039, 0.081, 0.008, carbon, [0, -0.24 * i, 0], 1)
      round(0.224 * i, 0.051, -0.015, 0.032, 0.006, 0.048, 0.002, black, null, 1)
      cyl(0.238 * i, 0.038, -0.051, 0.009, 0.012, steel)
      tube(
        [
          [0.244 * i, 0.031, -0.052],
          [0.26 * i, 0.034, -0.064],
          [0.315 * i, 0.038, -0.054],
          [0.348 * i, 0.039, -0.039],
        ],
        0.006,
        black,
      )
      tube(
        [
          [0.212 * i, 0.035, -0.047],
          [0.184 * i, 0.063, -0.108],
          [0.075 * i, 0.092, -0.165],
          [-0.045 * i, 0.049, -0.184],
          [-0.086 * i, -0.107, -0.159],
          [-0.068 * i, -0.31, -0.096],
        ],
        0.0036,
        black,
      )
      tube(
        [
          [0.198 * i, 0.02, 0.005],
          [0.176 * i, 0.003, -0.069],
          [0.09 * i, -0.009, -0.13],
          [0.019 * i, -0.14, -0.07],
        ],
        0.0026,
        carbon,
      )
      // Crown and anodized compression / rebound dials.
      rod([0, -0.137, 0.006], [0.07 * i, -0.137, 0.006], 0.029, carbon)
      cyl(0.065 * i, -0.136, 0.006, 0.033, 0.039, black)
      cyl(0.065 * i, -0.111, 0.006, 0.025, 0.013, steel)
      cyl(0.065 * i, -0.099, 0.006, 0.021, 0.014, i < 0 ? blue : copper, 0.021, null, 12)
      cyl(0.065 * i, -0.09, 0.006, 0.008, 0.004, black)
      rod([0.066 * i, -0.15, 0.006], [0.066 * i, -0.62, -0.212], 0.022, gold)
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6
        m.box(
          0.065 * i + 0.017 * Math.cos(a),
          -0.091,
          0.006 + 0.017 * Math.sin(a),
          0.004,
          0.003,
          0.0015,
          j === 0 ? cream : black,
          0,
          [0, -a, 0],
        )
      }
      ring(0.065 * i, -0.091, 0.006, 0.012, 0.0013, carbon, [0, 0, 0], 24)
      // Jersey, cuff, articulated glove and index resting on the lever.
      const arm = (t) => [(0.344 + 0.254 * t) * i, 0.032 - 0.134 * t, 0.079 + 0.346 * t]
      const sleeve = (from, to, mat) =>
        patch(
          24,
          Math.ceil((to - from) * 75),
          (u, v) => {
            const t = from + v * (to - from),
              a = 2 * Math.PI * u
            const wave = 56 * t + 2.2 * Math.sin(2 * a + 9 * t) + 1.4 * Math.cos(a + 13 * t)
            const crease = t < 0.18 ? 0 : 0.0045 * Math.sin(wave) + 0.0023 * Math.sin(wave * 2.7 + a)
            const r = 0.045 + 0.055 * t + crease
            const [x, y, z] = arm(t)
            const across = Math.sin(a) * r,
              up = Math.cos(a) * r
            return [x + i * (across * 0.806 + 0.175 * up), y + up * 0.955, z - 0.592 * across + 0.24 * up]
          },
          mat,
        )
      sleeve(0, 0.15, glove)
      sleeve(0.15, 0.18, red)
      sleeve(0.18, 0.36, glove)
      sleeve(0.36, 0.39, cream)
      sleeve(0.39, 0.52, red)
      sleeve(0.52, 1, glove)
      oval(0.335 * i, 0.041, 0.046, 0.06, 0.044, 0.071, glove, [0.18, 0.34 * i, 0])
      oval(0.335 * i, 0.068, 0.042, 0.054, 0.021, 0.051, pad, [0.19, 0.24 * i, 0])
      // Piping follows the outside of each glove from the cuff to the knuckles.
      tube(
        [
          [0.393 * i, 0.051, 0.095],
          [0.387 * i, 0.063, 0.056],
          [0.378 * i, 0.07, 0.031],
          [0.366 * i, 0.068, -0.002],
        ],
        0.0022,
        red,
        false,
        10,
      )
      for (let side of [-1, 1]) {
        tube(
          [
            [0.335 * i + side * 0.026, 0.078, 0.073],
            [0.333 * i + side * 0.033, 0.084, 0.044],
            [0.33 * i + side * 0.03, 0.082, 0.026],
          ],
          0.0015,
          glove,
          false,
          10,
        )
      }
      for (let j = 0; j < 3; j++) {
        const x = (0.325 + 0.024 * j) * i,
          z = 0.006 + 0.007 * j
        oval(x, 0.044, z, 0.015, 0.033, 0.042, glove, [0.74, 0, 0])
        round(x, 0.073, z, 0.019, 0.016, 0.028, 0.006, pad, [0.45, 0, 0], 1)
        round(
          (0.321 + j * 0.013) * i,
          0.09,
          0.045 + j * 0.003,
          0.008,
          0.002,
          0.033 - j * 0.005,
          0.001,
          cream,
          [0.19, -0.36 * i, 0],
          1,
        )
      }
      oval(0.294 * i, 0.025, 0.051, 0.023, 0.023, 0.05, glove, [0, 0.78 * i, 0])
      tube(
        [
          [0.311 * i, 0.056, 0.029],
          [0.297 * i, 0.056, -0.014],
          [0.294 * i, 0.055, -0.05],
          [0.293 * i, 0.034, -0.073],
        ],
        0.014,
        glove,
      )
      oval(0.294 * i, 0.067, -0.033, 0.013, 0.007, 0.019, red)
      round(0.367 * i, 0.069, 0.101, 0.063, 0.013, 0.026, 0.004, black, [0.31, 0.42 * i, 0], 1)
      for (let j = 0; j < 4; j++)
        round(
          (0.355 + 0.008 * j) * i,
          0.076,
          0.106 - j * 0.003,
          0.004,
          0.002,
          0.017,
          0.001,
          pad,
          [0.31, 0.42 * i, 0],
          1,
        )
    }
  })
  m.movable(frame, () => {
    rod([0, 0.01, 0.055], [0, -0.245, -0.046], 0.034, carbon)
    rod([0, -0.2, -0.024], [0, -0.27, 0.47], 0.046, copper, 0.037)
    for (let i = 0; i < 3; i++)
      round(0, -0.167 - i * 0.003, 0.064 + 0.023 * i, 0.048, 0.005, 0.012, 0.002, black, [0.14, 0.28, 0], 1)
  })
  m.movable(wheel, () => {
    ring(0, -0.692, -0.244, 0.342, 0.038, black, [0, Math.PI / 2, 0], 56)
    for (let i of [-1, 1]) {
      ring(i * 0.026, -0.692, -0.244, 0.328, 0.006, carbon, [0, Math.PI / 2, 0])
      rod([i * 0.066, -0.68, -0.245], [i * 0.066, -0.42, -0.117], 0.03, carbon)
    }
    for (let j = -10; j <= 14; j++) {
      const a = j * 0.078
      m.box(
        0,
        -0.692 + 0.38 * Math.cos(a),
        -0.244 - 0.38 * Math.sin(a),
        j % 2 ? 0.057 : 0.039,
        0.009,
        0.016,
        glove,
        0,
        [-a, 0, 0],
      )
    }
  })
  return m.finish()
}

const pose = (x, y, z, rx, ry, rz) =>
  new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)
export function mount(scene, b, idle, clock) {
  const { camera, model } = scene
  model.show(b.s)
  const { s, x, steer, compression, lean, heading, slide } = b
  const bank = b.bank
  const leanAngle = lean * (1 - clamp(Math.abs(bank)))
  const whip = b.figure === 'tabletop' ? 0 : b.trick
  const table = b.figure === 'tabletop' ? b.trick : 0
  const slope = Math.atan((base(s + 5) - base(s - 1)) / 6)
  const grade =
    gapAt(s) || gapAt(s - 1) || b.air > 0.05
      ? Math.atan2(b.vy, Math.max(4, b.speed))
      : Math.atan((ground(s + 1, x) - ground(s - 1, x)) * 0.5)
  const pitch =
    slope -
    clamp((b.y - base(s) - 0.8) / 3) * 0.17 -
    clamp((b.y - base(s) - 4) / 9) * 0.22 -
    (idle ? 0.076 : 0.155) +
    clamp((grade - slope) * 0.21, -0.07, 0.08) +
    clamp(b.vy * 0.005, -0.054, 0.031)
  const vibration = idle ? Math.sin(clock * 1.6) * 0.003 : Math.sin(s * 3.1) * (0.003 + b.rough * 0.016)
  camera.position.set(
    center(s) + x + lean * 0.24 - Math.sin(bank) * 1.07,
    b.y + 1.53 - (1 - Math.cos(bank)) * 0.94 - compression * 0.69 + vibration,
    -s,
  )
  camera.rotation.set(
    pitch,
    -heading + bank * 0.18,
    -leanAngle * 0.37 + bank * 0.57 + whip * 0.075 + table * 0.15,
    'YXZ',
  )
  const narrow = clamp((1.58 - camera.aspect) / 0.92)
  camera.fov = 73 + narrow * 16 + (idle ? 0 : b.speed * 0.48)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  const bob = clamp(0.004 * b.vy, -0.034, 0.028) + vibration + compression * 0.43
  const body = camera.matrixWorld
    .clone()
    .multiply(
      pose(
        -lean * 0.041 + slide * 0.064 + whip * 0.135 + table * 0.08,
        -0.29 - 0.145 * narrow + bob + Math.abs(b.trick) * 0.087,
        -0.6 - 0.28 * narrow - Math.abs(b.trick) * 0.09,
        0.22 + clamp((grade - slope) * 0.36, -0.14, 0.2),
        -0.64 * whip - 0.19 * table - slide * 0.28,
        -leanAngle * 0.31 + bank * 0.39 + whip * 0.5 + table * 1.04 - slide * 0.14,
      ),
    )
  // Countersteer the front wheel as the rear swings out beneath the rider.
  const fork = body
    .clone()
    .multiply(
      pose(
        0,
        0,
        0,
        0,
        -steer * 0.14 - lean * 0.12 + slide * 0.36 + whip * 0.29 - table * 0.18,
        -steer * 0.022,
      ),
    )
  model.updateTransform(frame, body)
  model.updateTransform(bars, fork)
  model.updateTransform(
    wheel,
    fork.multiply(new Matrix4().makeTranslation(0, compression, compression * 0.4)),
  )
}
