// Run against npm run preview after a production build.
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
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('shader failure')) errors.push(m.text())
  })
  const snap = (name) =>
    page.screenshot({ path: '.check/screens/' + prefix + '-' + name + '.jpg', quality: 94 })
  const click = (id) => page.locator(id)[touch ? 'tap' : 'click']()
  const speed = async () => Number(await page.locator('#kmh').innerText())
  await page.goto(url)
  await page.waitForSelector('#start')
  await snap('gate')
  await click('#sound')
  assert.ok(await page.locator('.silent').count())
  await click('#sound')
  await click('#start')
  await page.waitForFunction(() => Number(document.querySelector('#kmh').innerText) > 20)
  if (touch) {
    const cdp = await page.context().newCDPSession(page)
    async function point(key, id) {
      const { x, y, width, height } = await page.locator('[data-key=Arrow' + key + ']').boundingBox()
      return { x: x + width / 2, y: y + height / 2, id }
    }
    const a = await point('Right', 1),
      p = await point('Up', 2)
    const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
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
    await click('#pause')
  } else {
    await page.keyboard.down('ArrowLeft')
    await page.waitForTimeout(420)
    await snap('steer')
    await page.keyboard.up('ArrowLeft')
    await page.keyboard.press('Escape')
  }
  await page.waitForSelector('[data-state=pause] #start')
  const paused = await page.locator('#timer').textContent()
  await page.waitForTimeout(280)
  assert.equal(await page.locator('#timer').textContent(), paused)
  await click('#start')
  if (touch) await click('#restart')
  else {
    await page.keyboard.press('r')
    await page.keyboard.down('ArrowUp')
  }
  await page.waitForFunction(() => document.querySelector('#timer').textContent.startsWith('0:00'))
  await page.evaluate(() => {
    window.samples = []
    window.missed = false
    requestAnimationFrame(function tick(t) {
      if (document.body.dataset.state === 'ride') {
        samples.push(t)
        if (document.querySelector('#split').textContent.includes('MISSED')) window.missed = true
        requestAnimationFrame(tick)
      }
    })
  })
  for (const [name, value] of [
    ['bend', 5],
    ['forest', 16],
    ['ramp', 20.5],
    ['gap', 22.2],
    ['choice', 27],
    ['woods', 43],
    ['descent', 68],
    ['rocks', 91.9],
    ['launch', 94.4],
    ['flight', 95.8],
    ['runout', 97.4],
  ]) {
    await page.waitForFunction(
      (v) => parseFloat(document.querySelector('#track').style.getPropertyValue('--dist')) > v,
      value,
      {
        timeout: 90000,
      },
    )
    if (name === 'rocks' && !touch) {
      await page.keyboard.down('ArrowRight')
      await page.waitForTimeout(300)
      await page.keyboard.up('ArrowRight')
    }
    await snap(name)
  }
  await page.waitForSelector('[data-state=finish] #results')
  await snap('finish')
  const stats = await page.evaluate(() => {
    const c = document.querySelector('canvas'),
      gl = c.getContext('webgl2')
    const times = window.samples
      .slice(1)
      .map((t, i) => t - samples[i])
      .sort((a, b) => a - b)
    const pb = JSON.parse(localStorage.getItem('rift.2'))
    return {
      gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
      size: [c.width, c.height],
      fps: (1000 * times.length) / (samples.at(-1) - samples[0]),
      p95ms: times[Math.floor(0.95 * times.length)],
      missed: window.missed,
      splits: pb,
    }
  })
  console.log(prefix, stats)
  assert.equal(stats.splits.length, 4)
  assert.equal(stats.missed, touch)
  assert.equal(await page.locator('#results span').count(), 3)
  await page.reload()
  await page.waitForSelector('#start')
  assert.match(await page.locator('#record').innerText(), /best/i)
  assert.deepEqual(errors, [])
  await page.close()
}
try {
  for (const touch of [false, true]) await run(touch)
} finally {
  await browser.close()
}
