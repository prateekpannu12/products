// Trade through the actual UI in a clean browser profile. Inspect the pilot's
// save to verify accounting. No test hooks, injected credits or time scaling.
import assert from 'node:assert/strict'
import { capture, demoURL, liveURL, open, start } from './browser.mjs'

const [source = 'live', mode = 'desktop'] = process.argv.slice(2)
const url = source === 'live' ? liveURL : source === 'local' ? demoURL : source
const touch = mode === 'touch'
const browser = await start()
try {
  const { page, errors } = await open(browser, url, touch ? 390 : 1024, touch ? 844 : 720, touch)
  page.setDefaultTimeout(60000)
  const btn = (id) => page.locator('[data-action="' + id + '"]:visible').first()
  const press = async (id) => {
    console.log('Press', id)
    if (touch) await btn(id).tap()
    else await btn(id).click()
  }
  const state = () => page.evaluate(() => JSON.parse(localStorage.getItem('driftline.v1.demo')))
  const snap = async (name) => {
    if (process.env.SNAPSHOTS) await capture(page, process.env.SNAPSHOTS + '-' + name)
  }
  await snap('title')
  await press('help')
  await page.locator('.guide').waitFor()
  await press('close')
  await press('start')
  await page.locator('.flight').waitFor()
  const startState = await state()
  assert.ok(startState.demo)
  assert.equal(startState.system, 'solis')
  await snap('flight')
  await press('dock')
  await page.locator('.market').waitFor()
  assert.equal((await state()).dock, 'haven')
  assert.equal(await page.locator('button.row').count(), 12)
  await snap('trade')
  await press('yard')
  assert.equal(await page.locator('.upgrade').count(), 3)
  assert.equal(await page.locator('[data-action^="upgrade-"]').count(), 0)
  assert.equal(await page.locator('.upgrade:has-text("Locked")').count(), 3)
  await press('close')
  await press('item-silk')
  await press('map')
  assert.equal(await page.locator('[data-action^="system-"]').count(), 1)
  assert.equal(await page.locator('.port-list button').count(), 3)
  await snap('map')
  await press('port-cinder')
  await press('load')
  const loaded = await state()
  const qty = loaded.hold.silk.qty
  assert.ok(qty > 0 && qty <= 12)
  assert.equal(loaded.credits + loaded.hold.silk.cost, startState.credits)
  await press('launch')
  await page.locator('.flight').waitFor()
  const launched = await state()
  assert.ok(launched.auto && launched.fuel < loaded.fuel && launched.target === 'cinder')
  console.log('Launched with', qty, 't of silk,', launched.fuel, 'fuel and', launched.credits, 'cr')
  await snap('cruise')
  await page.locator('.market .station h2', { hasText: 'Cinder Forge' }).waitFor({ timeout: 100000 })
  assert.equal((await state()).dock, 'cinder')
  await press('sell')
  const sold = await state()
  assert.equal(sold.hold.silk.qty, 0)
  assert.equal(sold.credits, startState.credits + sold.earnings)
  assert.equal(sold.sold, qty)
  await press('refill')
  const finished = await state()
  assert.equal(finished.fuel, startState.fuel)
  assert.ok(finished.credits > startState.credits)
  console.log(
    'Sold at',
    finished.dock,
    'for a net gain of',
    finished.credits - startState.credits,
    'cr after refuelling. Balance',
    finished.credits,
    'cr',
  )
  await snap('profit')
  await press('pause')
  await page.locator('.dialog.pause').waitFor()
  const paused = await state()
  await page.waitForTimeout(1200)
  await press('close')
  assert.equal((await state()).tick, paused.tick)
  await page.reload({ waitUntil: 'load', timeout: 210000 })
  await page.locator('html[data-ready="yes"]').waitFor({ state: 'attached', timeout: 125000 })
  assert.match(await btn('start').innerText(), /Continue/i)
  await press('start')
  await page.locator('.market').waitFor()
  const resumed = await state()
  for (const key of ['dock', 'system', 'credits', 'fuel', 'trips', 'earnings', 'sold', 'hold'])
    assert.deepEqual(resumed[key], finished[key], key)
  console.log('Reload restored the pilot at', resumed.dock, 'with', resumed.credits, 'cr')
  await press('pause')
  await press('reset')
  await press('confirm')
  const reset = await state()
  assert.equal(reset.trips, 0)
  assert.equal(reset.credits, startState.credits)
  assert.equal(reset.dock, null)
  assert.deepEqual(errors, [])
  console.log('Demo journey passed ·', mode, '·', url, '· no browser or network errors')
} finally {
  await browser.close()
}
