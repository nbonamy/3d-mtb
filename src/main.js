import { createEngine } from '@nbonamy/3d'
import { sky, sunlight } from './light.js'
import { buildWorld } from './world.js'
import { mount } from './bike.js'
import { rider, step, dt } from './ride.js'
import { minimap } from './minimap.js'
import { distance, finish, base, walls, gaps, splits } from './course.js'
import { mix, mute, tone, unlock } from './audio.js'
import { recorder } from './ghost.js'
import { records } from './records.js'

const $ = (selector) => document.querySelector(selector)
const body = document.body
const touch = matchMedia('(pointer:coarse)').matches
const keys = new Set()
const pointers = new Map()
let b = rider(),
  state = 'loading',
  silent = false,
  previous = 0,
  carry = 0,
  splitUntil = 0
const map = minimap($('#map'))
const arcade = records(saveBest)
const analyticsUrl = '/api/analytics.js'
const tracking = import(/* @vite-ignore */ analyticsUrl)
  .then(({ analytics }) => analytics('rift'))
  .catch(() => null)

// Queue transitions during a slow import without delaying the ride.
function track(event, ...args) {
  tracking.then((client) => client?.[event](...args)).catch(() => {})
}

let tape
for (const s of splits.slice(0, -1)) {
  const mark = document.createElement('i')
  mark.style.left = (s / finish) * 100 + '%'
  $('#progress').append(mark)
}
let styleBest = 0
let best = []
try {
  // Previous versions stored bare scores and split arrays.
  const points = JSON.parse(localStorage.getItem('rift.4.style'))
  styleBest = Number(points?.points ?? points) || 0
  const record = JSON.parse(localStorage.getItem('rift.4'))
  const saved = record?.splits ?? record
  if (Array.isArray(saved) && saved.length === 4 && saved.every(Number.isFinite)) best = saved
} catch {}
const format = (t) => {
  const hundredths = Math.round(t * 100)
  return Math.floor(hundredths / 6000) + ':' + ((hundredths % 6000) / 100).toFixed(2).padStart(5, '0')
}
const bestText = () => (best.length ? 'Best  ' + format(best.at(-1)) : '')
$('#distance').textContent = (distance / 1000).toFixed(2) + ' km  ·  ↓ ' + Math.round(-base(finish)) + ' m'
$('#record').textContent = bestText()

function mode(next) {
  state = body.dataset.state = next
  keys.clear()
  pointers.clear()
  for (const button of document.querySelectorAll('.held')) button.classList.remove('held')
  mix(b, false, false)
  previous = 0
}

function begin(restart = false) {
  if (state === 'loading') return
  unlock()
  mute(silent)
  if (state !== 'pause' || restart) {
    b = rider()
    tape = recorder()
    arcade.reset()
    carry = splitUntil = 0
    $('#split').textContent = ''
    $('#results').replaceChildren()
    $('#score').textContent = ''
    $('#style').textContent = ''
    $('#stunt').textContent = ''
    $('#record').textContent = bestText()
    $('#best').textContent = bestText()
    scene.reset()
    tone(740)
    tone(1100, 0.065, 0.24, 0.1)
    // The shared client closes any unfinished attempt on restart.
    track('start', { mode: 'trail', multiplayer: false })
  } else track('resume')
  mode('ride')
}

function pause() {
  if (state === 'pause') begin()
  else if (state === 'ride') {
    mode('pause')
    track('pause')
    $('h1').textContent = 'PAUSED'
    $('#start span').textContent = 'Resume'
  }
}

function saveBest(name) {
  if (!best.length || b.time < best.at(-1)) {
    best = b.times.slice()
    try {
      localStorage.setItem('rift.4', JSON.stringify({ name, splits: best }))
    } catch {}
  }
  if (b.style > styleBest) {
    styleBest = b.style
    try {
      localStorage.setItem('rift.4.style', JSON.stringify({ name, points: styleBest }))
    } catch {}
  }
  $('#score').textContent = 'Style  ' + b.style + '　/　Best  ' + styleBest
}

function finishRun() {
  mode('finish')
  track('finish')
  const time = !best.length || b.time < best.at(-1)
  const style = b.style > styleBest
  $('#score').textContent = 'Style  ' + b.style + (styleBest ? '　/　Best  ' + styleBest : '')
  $('h1').textContent = format(b.time)
  $('#start span').textContent = 'Ride again'
  $('#record').textContent = time ? 'Personal best' : style ? 'Style record' : bestText()
  $('#results').innerHTML = b.times
    .slice(0, 3)
    .map((t, i) => '<span><small>Split 0' + (i + 1) + '</small>' + format(t) + '</span>')
    .join('')
  arcade.finish(b, tape.ghost, { time, style })
  tape = null
  const notes = time || style ? [523, 659, 784, 1046, 784, 1046, 1318, 1568] : [523, 659, 784, 1046]
  notes.forEach((hz, i) => tone(hz, 0.102, 0.41, i * 0.105))
}

$('#start').onclick = () => begin()
$('#pause').onclick = pause
$('#restart').onclick = () => begin(true)
$('#back').onclick = (event) => {
  if (state === 'pause' && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) track('quit')
}
$('#sound').onclick = () => {
  silent = body.classList.toggle('silent')
  $('#sound').setAttribute('aria-label', silent ? 'Unmute (M)' : 'Mute (M)')
  mute(silent)
}
addEventListener('keydown', (e) => {
  if (arcade.open) return
  if (e.target.matches('#resolution input') && (e.code.startsWith('Arrow') || e.code === 'Space')) return
  if (e.key === 'Enter' && e.target.matches('button,a')) return
  if (e.code === 'Space' && e.target.matches('#saveRun,#records')) return
  if (e.metaKey || e.ctrlKey || e.altKey) return
  const k = e.code
  if (k.startsWith('Arrow') || k === 'Space') e.preventDefault()
  if (e.repeat) return
  if (k === 'KeyR') begin(true)
  else if (k === 'Escape' || k === 'KeyP') pause()
  else if (k === 'KeyM') $('#sound').click()
  else if ((k === 'Space' || k === 'Enter' || k === 'ArrowUp' || k === 'KeyW') && state !== 'ride') {
    e.preventDefault()
    begin()
  }
  keys.add(k)
})
addEventListener('keyup', (e) => keys.delete(e.code))
addEventListener('blur', () => {
  if (state === 'ride') pause()
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'ride') pause()
})

function pointer(e) {
  const button = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-key]')
  pointers.get(e.pointerId)?.classList.remove('held')
  if (button) {
    pointers.set(e.pointerId, button)
    button.classList.add('held')
  } else pointers.delete(e.pointerId)
}
for (const button of document.querySelectorAll('[data-key]')) {
  // Suppress the synthetic click on Ride Again when a held pedal disappears at the finish.
  button.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false })
  button.onpointerdown = (e) => {
    button.setPointerCapture(e.pointerId)
    pointer(e)
  }
  button.onpointermove = (e) => {
    if (button.hasPointerCapture(e.pointerId)) pointer(e)
  }
  button.onlostpointercapture = (e) => {
    pointers.get(e.pointerId)?.classList.remove('held')
    pointers.delete(e.pointerId)
  }
}
function controls() {
  const pressed = (name, alt) => {
    if (keys.has(name) || keys.has(alt)) return true
    for (const button of pointers.values()) if (button.dataset.key === name) return true
    return false
  }
  return {
    turn: Number(pressed('ArrowRight', 'KeyD')) - Number(pressed('ArrowLeft', 'KeyA')),
    drift: pressed('ShiftLeft', 'ShiftRight'),
    brake: pressed('ArrowDown', 'KeyS') || keys.has('Space'),
    pedal: pressed('ArrowUp', 'KeyW'),
  }
}

async function boot() {
  await document.fonts.load('italic 800 106px Ridge')
  const native = !touch && navigator.gpu && !new URLSearchParams(location.search).has('webgl2')
  const engine = createEngine($('body > canvas'), {
    backend: native ? 'webgpu' : 'webgl2',
    mode: touch ? 'basic' : 'auto',
    resolutionKey: 'rift.resolution',
  })
  const [{ cast, shader, cutout }, surface] = await Promise.all([
    sunlight(),
    native ? import('./light.wgsl.js').catch(() => undefined) : undefined,
  ])
  if (surface) shader.wgsl = surface.wgsl
  scene = await engine.load({
    build: () => buildWorld(cast),
    lighting: { sun: [0.55, 0.55, -1], shadowRadius: 32, exposure: 1.04 },
    aperture: 0,
    textures: { sky: 'valley.webp', cutout },
    sky,
    skyWGSL: surface?.skyWGSL,
    rendering: {
      basicSky: true,
      materials: { shader, types: { cutout: 10 } },
      sections: { nonCasters: [18, 22] },
      shadow: { size: 2048, distance: 76, near: 0.1, far: 155 },
      motionBlur: 0.27,
      temporal: false,
      volumetrics: false,
      occlusion: { strength: 0.86 },
      reflections: false,
      camera: { near: 0.05, far: 113 },
    },
  })
  const resolution = $('#resolution')
  const selected = resolution.querySelector(`input[value="${engine.getResolution().mode}"]`)
  if (selected) selected.checked = true
  resolution.onchange = ({ target }) => {
    engine.setResolution(target.value === 'auto' ? 'auto' : Number(target.value))
    draw()
  }
  mode('gate')
  resize()
  addEventListener('resize', resize)
  requestAnimationFrame(loop)
}
let scene
const display = { maxDpr: 2, maxPixels: touch ? 780000 : 2150000 }
function resize() {
  scene.resize(innerWidth, innerHeight, display)
  scene.reset()
  draw()
}
function draw() {
  mount(scene, b, state === 'gate', b.time)
  scene.model.ghost(arcade.rival?.at, b.time * 1000)
  scene.setShadowCenter(scene.camera.position.x, b.y, -b.s - 12)
  scene.render(b.time, false, state === 'ride')
}
function stuntHud() {
  const wall = walls.find((w) => b.s > w.start - 18 && b.s < w.start + 4)
  const gap = gaps.find((g) => b.s > g.lip - 28 && b.s <= g.lip)
  let caption = ''
  if (b.flight) {
    const trick = b.figure || 'Air'
    caption = trick + '  ' + b.flight.toFixed(1) + ' s'
    // Read against the landing grade, not the river bed far below.
    if (Math.abs(b.trick) > 0.3 && b.vy < 0 && b.y - base(b.s) < 1.2 - b.vy * 0.5) caption = 'Release to land'
  } else if (b.time < b.moveUntil) caption = b.move + (b.points ? '  +' + b.points : '')
  else if (wall) caption = wall.side > 0 ? 'Wall ride  →' : '←  Wall ride'
  else if (gap) {
    if (gap.depth) caption = gap.length + ' m gap  ·  Pedal'
    else if (gap === gaps[0]) caption = 'In air  ·  Steer to whip'
    else if (gap === gaps[1]) caption = 'In air  ·  Brake for tabletop'
  }
  const label = $('#stunt')
  let text = splitUntil ? '' : caption
  if (b.scrape) {
    if (b.scrape * b.bank > 0.45) text = 'Too high'
    else text = b.scrape > 0 ? '←  Steer back' : 'Steer back  →'
  }
  if (label.textContent !== text) label.textContent = text
  label.classList.toggle('earned', !b.scrape && b.time < b.moveUntil && b.points > 0)
}
function update(seconds) {
  const input = controls()
  const style = b.style
  const scrape = b.scrape
  const misses = b.misses
  const split = b.times.length
  carry += seconds
  let impact = 0
  while (carry >= dt && !b.done) {
    step(b, input)
    tape.sample(b)
    carry -= dt
    impact = Math.max(impact, b.impact)
  }
  if (b.scrape && !scrape) {
    tone(86, 0.23, 0.26)
    $('#split').textContent = ''
    splitUntil = 0
  }
  if (b.style > style) {
    tone(580, 0.055, 0.14)
    tone(870, 0.044, 0.2, 0.08)
  }
  if (b.misses > misses) {
    scene.reset()
    tone(81, 0.32, 0.42)
    $('#split').textContent = 'MISSED GAP'
    splitUntil = b.time + 1.45
  }
  if (impact > 1.3) tone(106, Math.min(0.32, impact * 0.033), 0.18)
  if (b.times.length > split && !b.done) {
    tone(880)
    const delta = b.times[split] - best[split]
    $('#split').textContent =
      'SPLIT 0' +
      (split + 1) +
      '　' +
      (best.length ? (delta > 0 ? '+' : '') + delta.toFixed(2) : format(b.times[split]))
    splitUntil = b.time + 2.25
  }
  if (b.time > splitUntil && splitUntil) {
    $('#split').textContent = ''
    splitUntil = 0
  }
  const rival = arcade.rival
  const ghost = rival?.at(b.time * 1000)
  if (rival) {
    const gap = ghost ? Math.round(ghost.s - b.s) : 0
    const label = !ghost
      ? 'finished'
      : gap === 0
        ? 'level'
        : Math.abs(gap) + (gap > 0 ? ' m ahead' : ' m behind')
    $('#ghostGap').textContent = rival.name + ' · ' + label
  }
  map(b, ghost)
  stuntHud()
  const score = b.style ? b.style + ' STYLE' : ''
  if ($('#style').textContent !== score) $('#style').textContent = score
  mix(b, true, input.brake)
  $('#timer').textContent = format(b.time)
  $('#kmh').textContent = Math.round(3.6 * b.speed)
  $('#speed').classList.toggle('drifting', Math.abs(b.slide) > 0.25)
  $('#track').style.setProperty('--dist', (b.s / finish) * 100 + '%')
  if (b.done) finishRun()
}

function loop(now) {
  if (state === 'ride') {
    const seconds = previous ? Math.max(0, (now - previous) / 1000) : 0
    previous = now
    update(Math.min(seconds, 0.25))
    draw()
  }
  requestAnimationFrame(loop)
}
boot().catch((error) => {
  console.error(error)
  body.dataset.state = 'loading'
  $('#load small').textContent = 'Could not load the course. Check WebGL 2 and reload.'
})
