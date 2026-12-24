import assert from 'node:assert/strict'

// Opt-in, local-only end-to-end writes. Exercise the actual Vite proxy and shared client.
export async function testArcade(page, touch, click, snap, stats) {
  const url = new URL(page.url())
  assert.ok(['http://127.0.0.1:4299', 'http://127.0.0.1:5199'].includes(url.origin))
  const name = touch ? 'T7P' : 'R1D'
  const posts = []
  let failOnce = !touch
  await page.route(`${url.origin}/api/v1?**`, (route) => {
    const req = route.request()
    assert.equal(new URL(req.url()).origin, url.origin)
    if (new URL(req.url()).searchParams.get('action') === 'submit') {
      const payload = req.postDataJSON()
      posts.push(payload)
      // Simulate a broken response after the time has succeeded.
      if (failOnce && payload.metric === 'points') {
        failOnce = false
        return route.fulfill({ status: 200, body: 'invalid response' })
      }
    }
    return route.continue()
  })
  const initials = page.locator('#initials')
  await initials.fill('!z')
  assert.equal(await initials.inputValue(), 'Z')
  await initials.fill('')
  await initials.pressSequentially(name.toLowerCase())
  assert.equal(await initials.inputValue(), name)
  assert.equal(await page.locator('body').getAttribute('data-state'), 'finish')
  await snap('save')
  if (touch) await click('#publish')
  else await initials.press('Enter')
  if (!touch) {
    await page.waitForSelector('#publish:text("Retry")')
    await click('#publish')
  }
  await page.waitForSelector('#submitRun[hidden]', { state: 'attached' })
  assert.deepEqual(
    posts.map((p) => p.metric),
    touch ? ['time', 'points'] : ['time', 'points', 'points'],
  )
  assert.equal(new Set(posts.map((p) => p.runId)).size, 1)
  assert.ok(posts.every((p) => p.name === name && p.game === 'rift' && p.board === 'copper-ridge-v4'))
  const time = posts[0]
  assert.deepEqual(
    time.splits,
    stats.times.map((t) => Math.round(t * 1000)),
  )
  assert.equal(time.value, time.splits.at(-1))
  assert.equal(time.ghost.frames.at(-1)[0], time.value)
  assert.equal(posts.at(-1).value, stats.style)
  assert.equal(posts.at(-1).ghost, undefined)
  const saved = await page.evaluate(() =>
    ['rift.4', 'rift.4.style'].map((k) => JSON.parse(localStorage.getItem(k))),
  )
  assert.deepEqual(saved, [
    { name, splits: stats.times },
    { name, points: stats.style },
  ])
  await click('[data-scope=mine]')
  await page.waitForSelector('#standings .mine button')
  assert.equal(await page.locator('#standings li').count(), 1)
  await click('[data-metric=points]')
  await page.waitForSelector('#standings .mine')
  assert.match(await page.locator('#standings').innerText(), new RegExp(stats.style + ' pts'))
  await snap('style')
  await click('[data-scope=all]')
  await page.waitForSelector('#standings li')
  await click('[data-metric=time]')
  await page.waitForSelector('#standings li button')
  await snap('times')
  await click('[data-scope=mine]')
  await page.waitForSelector('#standings .mine button')
  if (!touch) {
    await page.route(
      `${url.origin}/api/v1?action=ghost*`,
      (route) =>
        route.fulfill({
          json: {
            ghost: {
              version: 1,
              frames: [
                [0, 0],
                [1, 1],
              ],
            },
          },
        }),
      { times: 1 },
    )
    await click('#standings .mine button')
    await page.waitForSelector('#boardStatus:text("Ghost unavailable")')
    assert.equal(await page.locator('#opponent').innerText(), '')
  }
  await click('#standings .mine button')
  await page.waitForSelector('#opponent')
  assert.match(await page.locator('#opponent').innerText(), new RegExp(name))
  await click('#start')
  await page.waitForTimeout(120)
  const tick = () => page.evaluate(() => window.tick())
  for (let i = 0; i < 38; i++) await tick()
  await snap('ghost')
  assert.match(await page.locator('#ghostGap').innerText(), new RegExp(name))
  for (let i = 0; i < 12; i++) await tick()
  assert.match(await page.locator('#stunt').innerText(), /steer back/i)
  assert.ok(Number(await page.locator('#kmh').innerText()) > 0)
  await click('#pause')
  await click('#records')
  await click('#removeGhost')
  await click('#closeBoard')
  assert.equal(await page.locator('#opponent').innerText(), '')
  console.log(
    touch ? 'touch' : 'keyboard',
    'local save, boards, replay and removal passed',
    time.ghost.frames.length,
    'frames',
  )
}

export async function testBack(page, touch, click) {
  // The API module is lazy. A failed import must allow retry, play and local PB access.
  await page.route(
    new URL('/api/client.js', page.url()).href,
    (route) =>
      route.fulfill({
        contentType: 'text/javascript',
        body: 'throw new Error("Offline")',
      }),
    { times: 1 },
  )
  await click('#records')
  await page.waitForSelector('#retry')
  await click('#retry')
  await page.waitForSelector('#standings li')
  assert.equal(await page.locator('#initials').inputValue(), touch ? 'T7P' : 'R1D')
  if (touch) await click('#closeBoard')
  else await page.keyboard.press('Escape')
  assert.match(await page.locator('#record').innerText(), /best/i)
  await click('#start')
  if (touch) await click('#pause')
  else await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Back to game selection' }).waitFor()
  if (touch) {
    for (const width of [320, 375, 431]) {
      await page.setViewportSize({ width, height: 700 })
      const link = await page.locator('#back').boundingBox()
      const nav = await page.locator('nav').boundingBox()
      assert.ok(link.x + link.width < nav.x)
    }
    await page.setViewportSize({ width: 852, height: 393 })
    await click('#back')
  } else {
    await page.locator('#back').focus()
    await page.keyboard.press('Enter')
  }
  await page.waitForURL('http://127.0.0.1:8787/')
  assert.match(await page.title(), /3D Games/)
}
