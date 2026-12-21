import { center, finish, fork, gaps, jumps, walls, splits } from './course.js'

// Draw the route once. Scroll the visible stretch under the rider arrow.
export function minimap(canvas) {
  const route = document.createElement('canvas')
  const w = 136,
    h = 202,
    anchor = 161
  route.width = canvas.width = w * 2
  route.height = (finish + 120) * 4
  canvas.height = h * 2
  const trail = route.getContext('2d')
  trail.scale(2, 2)
  trail.lineJoin = trail.lineCap = 'round'
  const x = (s) => w / 2 + center(s) * 3.65
  const y = (s) => (finish + 100 - s) * 2
  const ink = '#071422d9',
    orange = '#ff6227'
  function line(a, b, offset, color, size) {
    trail.strokeStyle = color
    trail.lineWidth = size
    trail.beginPath()
    for (let s = a; s <= b; s++) trail.lineTo(x(s) + offset(s), y(s))
    trail.stroke()
  }
  for (const [color, size] of [
    [ink, 9],
    ['#fff', 4],
  ]) {
    for (const side of [-1, 1]) line(0, finish, (s) => side * fork(s) * 3, color, size)
  }
  for (const wall of walls) {
    for (const [color, size] of [
      [ink, 7],
      ['#55e4df', 4],
    ])
      line(wall.start, wall.end, () => wall.side * 9, color, size)
  }
  for (const { lip, length } of gaps) {
    line(lip, lip + length, () => 0, ink, 6)
    trail.setLineDash([1, 6])
    line(lip, lip + length, () => 0, orange, 3)
    trail.setLineDash([])
  }
  for (const s of [...jumps, ...gaps.map((g) => g.lip)]) {
    trail.beginPath()
    trail.moveTo(x(s) - 6, y(s) + 3)
    trail.lineTo(x(s), y(s) - 2)
    trail.lineTo(x(s) + 6, y(s) + 3)
    trail.strokeStyle = ink
    trail.lineWidth = 7
    trail.stroke()
    trail.strokeStyle = orange
    trail.lineWidth = 4
    trail.stroke()
  }
  for (const s of splits) {
    const flag = s === finish
    trail.fillStyle = ink
    trail.fillRect(x(s) - 13, y(s) - 5, 26, 10)
    trail.fillStyle = 'white'
    if (flag) {
      for (let i = 0; i < 6; i++) trail.fillRect(x(s) - 12 + i * 4, y(s) - 4 + (i % 2) * 4, 4, 4)
    } else trail.fillRect(x(s) - 10, y(s) - 1, 20, 2)
  }
  const ctx = canvas.getContext('2d')
  ctx.scale(2, 2)
  return (b, ghost) => {
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(route, 0, (y(b.s) - anchor) * 2, w * 2, h * 2, 0, 0, w, h)
    if (ghost) {
      ctx.beginPath()
      ctx.arc(x(ghost.s) + ghost.x * 3, anchor + 2 * (b.s - ghost.s), 6, 0, Math.PI * 2)
      ctx.lineWidth = 3
      ctx.strokeStyle = ink
      ctx.stroke()
      ctx.fillStyle = '#55fff0'
      ctx.fill()
    }
    ctx.save()
    ctx.translate(x(b.s) + b.x * 3, anchor)
    ctx.rotate(b.heading)
    ctx.beginPath()
    ctx.moveTo(0, -12)
    ctx.lineTo(9, 9)
    ctx.lineTo(0, 5)
    ctx.lineTo(-9, 9)
    ctx.closePath()
    ctx.lineJoin = 'round'
    ctx.strokeStyle = ink
    ctx.lineWidth = 7
    ctx.stroke()
    ctx.strokeStyle = 'white'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.fillStyle = orange
    ctx.fill()
    ctx.restore()
  }
}
