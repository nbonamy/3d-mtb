import { random } from './course.js'
import { CanvasTexture, RepeatWrapping } from 'three'

function canvas(w, h) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')
}

function texture(ctx) {
  const map = new CanvasTexture(ctx.canvas)
  map.flipY = false
  return map
}

export async function landscape() {
  const [atlas, materials] = await Promise.all(
    ['forest', 'surfaces'].map(async (name) => {
      const img = new Image()
      img.src = './' + name + '.webp'
      await img.decode()
      return img
    }),
  )
  const tiles = Array.from({ length: 4 }, (_, i) => {
    const ctx = canvas(608, 608)
    ctx.drawImage(materials, 10 + (i % 2) * 627, 10 + Math.floor(i / 2) * 627, 608, 608, 0, 0, 608, 608)
    const map = texture(ctx)
    map.wrapS = map.wrapT = RepeatWrapping
    map.anisotropy = 4
    return { value: map }
  })
  return { atlas, tiles }
}

// A shear keeps the sun projection narrow along the whole descent.
// Project each tree once. The same field lights the trail and the airborne dust.
export function canopy(atlas) {
  const c = canvas(1024, 4096)
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 1024, 4096)
  c.fillStyle = '#000'
  function cast(x, y, z, w, h, id) {
    c.setTransform(10, 0, -7.33, -5, 512 + 10 * (x + 0.147 * z - 0.733 * y), 64 + 2.75 * (-z - 1.818 * y))
    c.fillRect(-w * 0.035, 0, w * 0.07, h * 0.74)
    c.drawImage(source.canvas, id * 512, 0, 512, 1024, -w * 0.5, h, w, -h)
  }
  // Canvas negative heights preserve row order. Flip the source vertically.
  const source = canvas(2048, 1024)
  source.scale(1, -1)
  source.drawImage(atlas, 0, -1024)
  const map = texture(c)
  map.generateMipmaps = false
  return { map, cast }
}

export function banners() {
  const c = canvas(1024, 1024)
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  ;['RIFT', 'FINISH', '01', '02', '03', '››', '⌃', '↖  ↗'].forEach((word, i) => {
    const y = i * 128
    c.fillStyle = i === 0 || i === 1 ? '#121b21' : '#ff521b'
    c.fillRect(0, y, 1024, 128)
    c.fillStyle = '#fff'
    c.font = i < 5 ? 'italic 800 106px Ridge' : 'bold 120px sans-serif'
    c.save()
    c.translate(512, y + 60)
    c.scale(i === 0 ? 2 : i === 1 ? 1.5 : 1, 1)
    if (i < 5) c.fillText(word, 0, 0)
    else {
      c.strokeStyle = 'white'
      c.lineWidth = 18
      c.beginPath()
      if (i === 5)
        for (let x of [-60, 12]) {
          c.moveTo(x, -42)
          c.lineTo(x + 45, 4)
          c.lineTo(x, 50)
        }
      if (i === 6) {
        c.moveTo(-60, 25)
        c.lineTo(0, -29)
        c.lineTo(60, 25)
      }
      if (i === 7)
        for (let side of [-1, 1]) {
          c.moveTo(20 * side, 42)
          c.lineTo(98 * side, -34)
          c.lineTo(47 * side, -34)
          c.moveTo(98 * side, -34)
          c.lineTo(98 * side, 19)
        }
      c.stroke()
    }
    c.restore()
    if (i < 5)
      for (let d of [-1, 1])
        for (let j = 0; j < 6; j++) {
          c.fillStyle = i < 2 ? '#ff521b' : '#141c22'
          c.beginPath()
          const x = 512 + d * (320 + j * 36)
          c.moveTo(x, y)
          c.lineTo(x + 18, y)
          c.lineTo(x - 38, y + 128)
          c.lineTo(x - 56, y + 128)
          c.fill()
        }
  })
  return texture(c)
}

// Seed heads and fine blades need a sharper alpha edge than the broadleaf atlas.
// Pack four silhouettes, from short turf to tall, wind-swept meadow grass.
export function meadow() {
  const c = canvas(1024, 512)
  const r = random(319)
  for (let type = 0; type < 4; type++) {
    c.save()
    c.translate(type * 256, 0)
    for (let i = 0; i < 114; i++) {
      const x = 45 + r() * 166
      const h = 65 + Math.pow(r(), 2) * (type < 2 ? 290 : 415)
      const dx = (x - 128) * 0.42 + (r() - 0.5) * 68
      const tip = Math.max(4, Math.min(252, x + dx + (type % 2 ? 34 : -14)))
      const y = 512 - h
      const light = 0.48 + 0.51 * r()
      c.fillStyle =
        'rgb(' + Math.round(201 * light) + ',' + Math.round(228 * light) + ',' + Math.round(131 * light) + ')'
      c.beginPath()
      c.moveTo(x, 512)
      c.quadraticCurveTo(x + dx * 0.13, 512 - h * 0.73, tip, y)
      c.quadraticCurveTo(x + dx * 0.13 + 3, 512 - h * 0.69, x + 4 + r() * 2, 512)
      c.fill()
      if (type > 1 && h > 428) {
        c.fillStyle = '#d1a96b'
        for (let j = 0; j < 11; j++) c.fillRect(tip - 4 + r() * 7, y + j * 3, 3, 7)
      }
    }
    c.restore()
  }
  return texture(c)
}
