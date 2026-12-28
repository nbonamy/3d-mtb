// Run against npm run preview after a production build.
import { testArcade, testBack } from './arcade.mjs'
import { finish } from '../src/course.js'
import { rider } from '../src/ride.js'
import { rideLine } from './line.js'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const url = process.env.GAME_URL || 'http://127.0.0.1:4299/'
const args = process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-gpu']
const browser = await chromium.launch({ args })
await mkdir('.check/screens', { recursive: true })
async function run(touch) {
  const prefix = touch ? 'phone' : 'desktop'
  const viewport = touch ? { width: 852, height: 393 } : { width: 1440, height: 900 }
  const page = await browser.newPage({
    viewport,
    isMobile: touch,
    hasTouch: touch,
    deviceScaleFactor: touch ? 2 : 1,
  })
  const errors = []
  const arcade = process.env.ARCADE_TEST === '1'
  if (!arcade && new URL(url).hostname === '127.0.0.1') {
    // Standalone previews have no records service to prefill the finish dialog.
    await page.route('**/api/client.js', (route) =>
      route.fulfill({ contentType: 'text/javascript', body: 'export const arcade = () => ({ name: "" })' }),
    )
  }
  // Keep automated rides out of analytics, including release checks against the live game.
  const moduleReady = Promise.withResolvers()
  await page.route('**/api/analytics', (route) => route.abort())
  await page.route('**/api/analytics.js', async (route) => {
    await moduleReady.promise
    await route.fulfill({
      contentType: 'text/javascript',
      body: `
        window.rideEvents = []
        export function analytics(game) {
          const events = window.rideEvents
          events.push(game)
          return {
            start: options => events.push(options),
            pause: () => events.push('pause'),
            resume: () => events.push('resume'),
            finish: () => events.push('finish'),
            quit: () => events.push('quit'),
          }
        }`,
    })
  })
  const events = () => page.evaluate(() => window.rideEvents)
  const attempt = { mode: 'trail', multiplayer: false }
  let submissions = 0
  page.on('request', (req) => {
    if (new URL(req.url()).searchParams.get('action') === 'submit') submissions++
  })
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('shader failure')) errors.push(m.text())
  })
  const snap = (name) =>
    page.screenshot({ path: '.check/screens/' + prefix + '-' + name + '.jpg', quality: 94 })
  const click = (id) => page.locator(id)[touch ? 'tap' : 'click']()
  const speed = async () => Number(await page.locator('#kmh').innerText())
  // Keep the first ride in real time. For the full run, feed the same digital
  // inputs as the physics test at exactly 100 ms intervals, regardless of GPU load.
  await page.addInitScript(() => {
    const frame = requestAnimationFrame.bind(window)
    let clock
    window.requestAnimationFrame = (fn) => frame((t) => fn(clock ?? t))
    window.tick = () =>
      new Promise((resolve) => {
        clock = (clock ?? 10000) + 100
        frame(() => resolve())
      })
  })
  await page.goto(url, { waitUntil: 'domcontentloaded' })
  await page.waitForSelector('#start')
  const back = page.getByRole('link', { name: 'Back to game selection' })
  assert.ok(await back.isVisible())
  const fps = page.locator('[data-engine-fps]')
  assert.equal(await fps.count(), 0)
  await snap('gate')
  await click('#sound')
  assert.ok(await page.locator('.silent').count())
  await click('#sound')
  await click('#start')
  assert.ok(await back.isHidden())
  await page.keyboard.press('Backquote')
  await fps.filter({ hasText: /^[1-9]\d* FPS$/ }).waitFor({ timeout: 5000 })
  console.log(prefix, 'Backquote', await fps.textContent())
  await page.keyboard.press('Backquote')
  assert.equal(await fps.count(), 0)
  await page.waitForFunction(() => Number(document.querySelector('#kmh').innerText) > 20)
  const code = (key) => (key.startsWith('Shift') ? key : 'Arrow' + key)
  let hold, release, input
  if (touch) {
    const cdp = await page.context().newCDPSession(page)
    async function point(key, id) {
      const { x, y, width, height } = await page.locator('[data-key=' + code(key) + ']').boundingBox()
      return { x: x + width / 2, y: y + height / 2, id }
    }
    const a = await point('Right', 1),
      p = await point('Up', 2)
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    hold = async (key) => send('touchStart', [await point(key, 1)])
    release = () => send('touchEnd', [])
    await send('touchStart', [a, p])
    await page.waitForTimeout(460)
    assert.equal(await page.locator('.held').count(), 2)
    await snap('steer')
    await send('touchEnd', [])
    const before = await speed()
    await send('touchStart', [await point('Down', 1)])
    await page.waitForTimeout(700)
    assert.ok((await speed()) < before)
    await send('touchEnd', [])
    await page.setViewportSize({ width: 393, height: 852 })
    await page.waitForTimeout(300)
    await snap('portrait')
    await page.setViewportSize(viewport)
    const points = {}
    for (const dir of ['Left', 'Right', 'Up', 'Down', 'ShiftLeft'])
      points[dir] = await point(dir, Object.keys(points).length + 1)
    input = async (keys, last) => {
      if (last.length) await release()
      if (keys.length)
        await send(
          'touchStart',
          keys.map((k) => points[k]),
        )
    }
    await click('#pause')
  } else {
    hold = (key) => page.keyboard.down(code(key))
    release = (key) => page.keyboard.up(code(key))
    input = async (keys, last) => {
      for (const k of last) if (!keys.includes(k)) await release(k)
      for (const k of keys) if (!last.includes(k)) await hold(k)
    }
    await page.keyboard.down('ArrowLeft')
    await page.waitForTimeout(420)
    await snap('steer')
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.press('Escape')
  }
  await page.waitForSelector('[data-state=pause] #start')
  // Play and pause before the module arrives, then verify both calls arrived in order.
  moduleReady.resolve()
  await page.waitForFunction(() => window.rideEvents?.length >= 3)
  assert.deepEqual(await events(), ['rift', attempt, 'pause'])
  const paused = await page.locator('#timer').textContent()
  await page.waitForTimeout(280)
  assert.equal(await page.locator('#timer').textContent(), paused)
  await click('#start')
  const restart = () => (touch ? click('#restart') : page.keyboard.press('r'))
  await restart()
  if (!touch) await hold('Up')
  await page.evaluate(() => {
    window.samples = []
    requestAnimationFrame(function tick(t) {
      samples.push(t)
      if (!/steer back/i.test(document.querySelector('#stunt').innerText)) requestAnimationFrame(tick)
    })
  })
  await page.waitForFunction(() => /steer back/i.test(document.querySelector('#stunt').innerText), null, {
    timeout: 12000,
  })
  const station = () =>
    page.evaluate(
      (length) =>
        (parseFloat(document.querySelector('#track').style.getPropertyValue('--dist')) / 100) * length,
      finish,
    )
  const contact = await station()
  const entrySpeed = await speed()
  assert.ok(contact > 12 && contact < 34)
  await snap('brush')
  await page.waitForTimeout(500)
  const rolling = await speed()
  assert.ok(rolling > 0 && rolling < entrySpeed)
  assert.ok((await station()) > contact + 1)
  if (!touch) await release('Up')
  await hold('Right')
  await page.waitForFunction(() => !/steer back/i.test(document.querySelector('#stunt').innerText), null, {
    timeout: 2500,
  })
  await release('Right')
  assert.ok((await speed()) > 0 && (await station()) > contact + 2)
  await page.waitForSelector('#map')
  const size = await page.evaluate(() => {
    const c = document.querySelector('canvas')
    return [c.width, c.height]
  })
  await page.evaluate(() => window.tick())
  await restart()
  await page.waitForTimeout(100)
  assert.equal(await station(), 0)
  const shots = Object.entries({
    wall: 51,
    bend: 67,
    forest: 153,
    ramp: 197,
    whip: 214,
    choice: 276,
    drift: 366,
    woods: 410,
    descent: 688,
    rocks: 889,
    launch: 984,
    flight: 1014,
    landing: 1048,
    runout: 1062,
  })
  const frames = []
  const expected = rideLine(rider(), { rocks: !touch, drift: true }, ({ s }, keys) => {
    frames.push({ s, keys })
  })
  let last = [],
    missed = false
  for (const {
    s,
    keys: { turn, pedal, brake, drift },
  } of frames) {
    const keys = []
    if (turn) keys.push(turn > 0 ? 'Right' : 'Left')
    if (pedal) keys.push('Up')
    if (brake) keys.push('Down')
    if (drift) keys.push(touch || turn < 0 ? 'ShiftLeft' : 'ShiftRight')
    if (keys.join() !== last.join()) await input(keys, last)
    last = keys
    const [progress, split] = await page.evaluate(async () => {
      await window.tick()
      return [
        parseFloat(document.querySelector('#track').style.getPropertyValue('--dist')),
        document.querySelector('#split').textContent,
      ]
    })
    missed ||= split.includes('MISSED')
    const actual = (progress / 100) * finish
    assert.ok(Math.abs(actual - s) < 0.01, prefix + ' expected ' + s + ' got ' + actual)
    if (shots.length && s >= shots[0][1]) {
      const [name] = shots.shift()
      await snap(name)
      if (name === 'drift') assert.equal(await page.locator('#speed.drifting').count(), 1)
      if (name === 'descent') assert.equal(await page.locator('#speed.drifting').count(), 0)
      if (name === 'bend') assert.match(await page.locator('#style').textContent(), /STYLE/)
      if (name === 'whip' || name === 'flight')
        assert.match(await page.locator('#stunt').innerText(), name === 'whip' ? /whip/i : /tabletop/i)
    }
  }
  // Releasing Pedal must leave the finish screen visible.
  await input([], last)
  assert.equal(missed, touch)
  await page.waitForSelector('[data-state=finish] #results')
  await page.waitForSelector('#victory')
  const completed = ['rift', attempt, 'pause', 'resume', attempt, attempt, 'finish']
  assert.deepEqual(await events(), completed)
  assert.equal(await page.locator('#initials').evaluate((el) => el === document.activeElement), true)
  await page.keyboard.press('Backquote')
  assert.equal(await fps.count(), 0)
  assert.match(await page.locator('#score').textContent(), new RegExp('Style  ' + expected.style))
  assert.equal(await page.locator('#timeBest strong').textContent(), '1:' + (expected.time - 60).toFixed(3))
  assert.equal(await page.locator('#styleBest strong').textContent(), String(expected.style))
  assert.equal(await page.evaluate(() => localStorage.getItem('rift.4')), null)
  assert.equal(await page.evaluate(() => localStorage.getItem('rift.4.style')), null)
  await page.waitForTimeout(500)
  await snap('finish')
  const stats = await page.evaluate(() => {
    const c = document.querySelector('canvas'),
      gl = c.getContext('webgl2'),
      info = gl?.getExtension('WEBGL_debug_renderer_info')
    const times = window.samples
      .slice(1)
      .map((t, i) => t - samples[i])
      .sort((a, b) => a - b)
    return {
      backend: gl ? 'webgl2' : c.getContext('webgpu') ? 'webgpu' : null,
      gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : undefined,
      openingFps: (1000 * times.length) / (samples.at(-1) - samples[0]),
      p95ms: times[Math.floor(0.95 * times.length)],
    }
  })
  const native = !touch && !new URL(url).searchParams.has('webgl2') &&
    await page.evaluate(async () => !!(await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })))
  assert.equal(stats.backend, native ? 'webgpu' : 'webgl2')
  console.log(prefix, { contact, entrySpeed, rolling, missed, size, ...stats, time: expected.time, style: expected.style })
  assert.equal(await page.locator('#results span').count(), 3)
  assert.equal(submissions, 0)
  if (arcade) {
    await testArcade(page, touch, click, snap, expected)
    assert.deepEqual(await events(), [...completed, attempt, 'pause'])
  } else {
    await click('#skip')
    assert.deepEqual(await events(), completed)
    assert.equal(await page.locator('#saveRun').isVisible(), false)
    assert.equal(await page.evaluate(() => localStorage.getItem('rift.4.style')), null)
    await snap('results')
  }
  await page.reload()
  await page.waitForSelector('#start')
  await page.waitForFunction(() => window.rideEvents?.length)
  assert.deepEqual(await events(), ['rift'])
  if (arcade) assert.match(await page.locator('#record').innerText(), /best/i)
  else {
    assert.equal(submissions, 0)
    assert.equal(await page.locator('#record').textContent(), '')
  }
  if (arcade) await testBack(page, touch, click)
  else {
    await click('#start')
    await click('#pause')
    await click('#restart')
    await click('#pause')
    await back.evaluate((link) => link.addEventListener('click', (e) => e.preventDefault(), { once: true }))
    await click('#back')
    assert.deepEqual(await events(), ['rift', attempt, 'pause', attempt, 'pause', 'quit'])
  }
  assert.deepEqual(errors, [])
  await page.close()
}
try {
  for (const touch of [false, true]) await run(touch)
} finally {
  await browser.close()
}
