import assert from 'node:assert/strict'
import { chromium, webkit } from 'playwright'

// These viewport probes instrument WebGL draw calls.
const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:5199/')
url.searchParams.set('webgl2', '')
const args = process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-gpu']
const browser = process.env.BROWSER === 'webkit' ? await webkit.launch() : await chromium.launch({ args })

async function check(touch) {
  const viewport = touch ? { width: 852, height: 393 } : { width: 1440, height: 900 }
  const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch, deviceScaleFactor: 2 })
  // The game must work with an unavailable analytics module. Never report test rides.
  await page.route('**/api/analytics', (route) => route.abort())
  await page.route('**/api/analytics.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: 'throw new Error("Analytics offline")' }),
  )
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (m) => {
    if (m.type() === 'error' || m.text().includes('shader failure')) errors.push(m.text())
  })
  // Inspect the viewport at real course draws, excluding fullscreen passes and the square shadow map.
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    window.course = { draws: 0, shadow: false }
    for (const method of ['drawArrays', 'drawElements']) {
      const draw = gl[method]
      gl[method] = function (...args) {
        if (args[method === 'drawArrays' ? 2 : 1] > 1000) {
          const [, , w, h] = this.getParameter(this.VIEWPORT)
          if (w === h) window.course.shadow = true
          else {
            window.course.size = [w, h]
            window.course.draws++
          }
        }
        return draw.apply(this, args)
      }
    }
  })
  const press = (key) => page.keyboard.press(key)
  const pause = async () => {
    if (touch) await page.tap('#pause')
    else await press('Escape')
    await page.waitForSelector('[data-state=pause] #start')
  }
  const start = async () => {
    if (touch) await page.tap('#start')
    else await press('Enter')
    await page.waitForSelector('[data-state=ride] #timer')
  }
  const hud = () =>
    page.evaluate(() => {
      const map = document.querySelector('#map')
      return {
        map: [map.width, map.height, map.clientWidth, map.clientHeight],
        timer: getComputedStyle(document.querySelector('#timer')).fontSize,
      }
    })
  const checkFrame = async (mode) => {
    const frame = await page.evaluate(() => {
      const canvas = document.querySelector('body > canvas')
      return {
        ...window.course,
        canvas: [canvas.width, canvas.height],
        selected: document.querySelector('#resolution input:checked')?.value,
        saved: localStorage.getItem('rift.resolution'),
        error: canvas.getContext('webgl2').getError(),
      }
    })
    const { width, height } = page.viewportSize()
    const dpr = Math.min(2, Math.sqrt((touch ? 780000 : 2150000) / (width * height)))
    const output = [Math.floor(width * dpr), Math.floor(height * dpr)]
    assert.equal(frame.selected, String(mode))
    assert.equal(frame.saved ?? 'auto', String(mode))
    assert.deepEqual(frame.canvas, output)
    assert.deepEqual(frame.size, output.map((n) => Math.floor(n * (mode === 'auto' ? 1 : mode))))
    assert.equal(frame.shadow, !touch)
    assert.equal(frame.error, 0)
    console.log(touch ? 'basic' : 'HDR', mode, frame.size, 'canvas', frame.canvas)
    return frame.draws
  }

  await page.goto(url.href)
  await page.waitForSelector('[data-state=gate] #start')
  await start()
  const originalHud = await hud()
  await pause()
  await checkFrame('auto')
  const options = page.getByRole('radio')
  assert.equal(await options.count(), 5)
  if (!touch) await options.first().focus()
  let paused
  for (const mode of [1, 0.85, 0.7, 0.5]) {
    if (touch) await page.getByRole('radio', { name: mode * 100 + '%' }).tap()
    else await press('ArrowRight')
    paused = await checkFrame(mode)
  }
  await page.waitForTimeout(200)
  assert.equal(await page.evaluate(() => window.course.draws), paused)
  if (!touch) await press('Space')
  assert.ok(await page.locator('[data-state=pause]').count())
  await start()
  assert.deepEqual(await hud(), originalHud)
  await page.waitForFunction(() => Number(document.querySelector('#kmh').innerText) > 20)
  await checkFrame(0.5)
  await page.reload()
  await page.waitForSelector('[data-state=gate] #start')
  await checkFrame(0.5)
  await start()
  await pause()
  if (touch) {
    await page.setViewportSize({ width: 320, height: 700 })
    await page.waitForFunction(() => window.course.size[0] < window.course.size[1])
    await checkFrame(0.5)
    await options.first().tap()
  } else {
    await options.last().focus()
    // Native radio navigation stops at the last option in WebKit.
    for (let i = 0; i < 4; i++) await press('ArrowLeft')
  }
  await checkFrame('auto')
  assert.deepEqual(errors, [])
  await page.close()
}
try {
  await check(false)
  await check(true)
} finally {
  await browser.close()
}
