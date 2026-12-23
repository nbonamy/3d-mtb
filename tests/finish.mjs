import { chromium } from 'playwright'
import assert from 'node:assert/strict'

// Exercise the real records dialog without riding a full course for every outcome.
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } })
  page.setDefaultTimeout(3000)
  await page.route('http://rift.test/**', (route) => {
    const file = new URL(route.request().url()).pathname
    return route.fulfill({
      path: file === '/' ? 'index.html' : file.startsWith('/fonts/') ? 'public' + file : file.slice(1),
    })
  })
  await page.route('**/src/main.js*', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }))
  let delayName = false,
    offline = false
  await page.route('http://rift.test/api/client.js*', async (route) => {
    if (offline) return route.abort()
    if (delayName) await new Promise((resolve) => setTimeout(resolve, 300))
    await route.fulfill({
      contentType: 'text/javascript',
      body: `export function arcade(){return {name:'ACE',list:async()=>({scores:[]})}}`,
    })
  })
  await page.goto('http://rift.test/')
  async function finish(time, style) {
    await page.evaluate(
      async (flags) => {
        document.body.dataset.state = 'finish'
        const { records } = await import('/src/records.js')
        window.testArcade ??= records((name) => (window.saved = name))
        window.testArcade.reset()
        window.testArcade.finish({ time: 98.1, times: [20, 40, 65, 98.1], style: 800 }, {}, flags)
      },
      { time, style },
    )
  }
  await finish(false, false)
  assert.equal(await page.locator('#arcade').isVisible(), false)
  await page.click('#saveRun')
  await page.waitForSelector('#standings', { state: 'attached' })
  assert.equal(await page.locator('#victory').isVisible(), false)
  await page.keyboard.press('Escape')
  for (const [time, style] of [
    [true, false],
    [false, true],
    [true, true],
  ]) {
    await finish(time, style)
    await page.waitForSelector('#victory')
    assert.equal(await page.locator('#filters').isVisible(), false)
    assert.equal(await page.locator('#timeBest').isVisible(), time)
    assert.equal(await page.locator('#styleBest').isVisible(), style)
    await page.waitForFunction(() => document.querySelector('#initials').value === 'ACE')
    await page.keyboard.type('r2d')
    assert.equal(await page.inputValue('#initials'), 'R2D')
    if (time && !style) await page.keyboard.press('Escape')
    else await page.click('#skip')
    await page.waitForSelector('#arcade', { state: 'hidden' })
    assert.equal(await page.locator('#saveRun').isVisible(), false)
    await page.click('#records')
    assert.equal(await page.locator('#submitRun').isVisible(), false)
    await page.click('#closeBoard')
  }
  assert.equal(await page.evaluate(() => window.saved), undefined)
  delayName = true
  await page.reload()
  await finish(true, true)
  await page.keyboard.type('new')
  await page.waitForTimeout(500)
  assert.equal(await page.inputValue('#initials'), 'NEW')
  offline = true
  await page.reload()
  await finish(true, false)
  await page.waitForSelector('#saveStatus:text("Offline")')
  await page.fill('#initials', 'x!')
  await page.click('#publish')
  assert.equal(await page.evaluate(() => window.saved), undefined)
  await page.fill('#initials', 'x7y')
  await page.click('#publish')
  await page.waitForSelector('#publish:text("Retry")')
  assert.equal(await page.evaluate(() => window.saved), 'X7Y')
  console.log('Time, style, double, ordinary finish, skip, prefill, slow initials and offline passed')
} finally {
  await browser.close()
}
