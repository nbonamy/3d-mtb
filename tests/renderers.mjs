import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const url = new URL(process.env.GAME_URL || 'http://127.0.0.1:4299/')
url.searchParams.delete('webgl2')
const args = process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : ['--enable-gpu']
const browser = await chromium.launch({ args })

async function check(scenario) {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.route('**/api/**', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: 'export const arcade = () => ({}), analytics = () => null' }),
  )
  await page.addInitScript((scenario) => {
    if (scenario === 'disabled') Object.defineProperty(navigator, 'gpu', { value: undefined })
    if (!navigator.gpu) return
    if (scenario === 'no adapter') {
      navigator.gpu.requestAdapter = async () => {
        window.requested = true
        return null
      }
    } else if (scenario === 'device loss') {
      const request = GPUAdapter.prototype.requestDevice
      GPUAdapter.prototype.requestDevice = async function (...args) {
        window.device = await request.apply(this, args)
        return window.device
      }
    }
  }, scenario)
  await page.goto(url.href)
  await page.locator('#start').click()
  await page.waitForFunction(() => Number(document.querySelector('#kmh').textContent) > 5)
  const canvas = page.locator('body > canvas')
  if (scenario === 'device loss') {
    assert.ok(await canvas.evaluate((el) => !!el.getContext('webgpu')), 'expected native WebGPU before device loss')
    await page.keyboard.press('Escape')
    await page.getByRole('radio', { name: '70%' }).check()
    await page.locator('#start').click()
    const before = await canvas.elementHandle()
    const map = await page.locator('#map').elementHandle()
    await page.evaluate(() => window.device.destroy())
    await page.waitForFunction((old) => !old.isConnected, before)
    assert.ok(await map.evaluate((el) => el === document.querySelector('#map')))
  }
  if (scenario === 'no adapter') assert.ok(await page.evaluate(() => window.requested))
  assert.ok(await canvas.evaluate((el) => !!el.getContext('webgl2')))
  const time = await page.locator('#timer').innerText()
  await page.waitForFunction((old) => document.querySelector('#timer').innerText !== old, time)
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-state=pause] #start')
  if (scenario === 'device loss') assert.ok(await page.getByRole('radio', { name: '70%' }).isChecked())
  assert.deepEqual(errors, [])
  console.log(scenario, '→ WebGL 2, timer and pause OK')
  await page.close()
}

try {
  await check('device loss')
  await check('no adapter')
  await check('disabled')
} finally {
  await browser.close()
}
