// Exercise tap, stick, dialogue, and navigation without keyboard shortcuts.
import assert from 'node:assert/strict'
import { capture, demoURL, open, start } from './browser.mjs'
const browser = await start()
try {
  const { page, errors } = await open(browser, demoURL, 390, 844, true)
  const tap = (id) =>
    page
      .locator('[data-action="' + id + '"]:visible')
      .first()
      .tap()
  const cdp = await page.context().newCDPSession(page)
  async function stick() {
    const rect = await page.locator('#stick').boundingBox()
    const x = rect.x + rect.width / 2
    const y = rect.y + rect.height / 2
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 50 }] })
    await page.waitForTimeout(1700)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  await tap('start')
  await capture(page, 'tap-flight')
  await tap('cabin')
  await page.locator('.foot-action', { hasText: 'Juno' }).waitFor()
  await capture(page, 'tap-cabin')
  await tap('use')
  await tap('say')
  await capture(page, 'tap-choice')
  await tap('choice-0')
  await tap('say')
  await stick()
  await capture(page, 'tap-walk')
  await tap('leave')
  if (await page.locator('.market').count()) await tap('launch')
  await tap('map')
  await capture(page, 'tap-map')
  await page.locator('.port-list [data-action="port-verdance"]').tap()
  if (await page.locator('.assist:not(.active)').count()) await tap('auto')
  await page.locator('.flight-action', { hasText: 'Land' }).waitFor({ timeout: 90000 })
  await tap('dock')
  await page.waitForSelector('.surface')
  await capture(page, 'tap-land')
  await stick()
  await capture(page, 'tap-valley')
  await tap('cabin')
  assert.deepEqual(errors, [])
  console.log('Touch voyage passed')
} finally {
  await browser.close()
}
