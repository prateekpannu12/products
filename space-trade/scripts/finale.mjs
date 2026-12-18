// Start at the last checkpoint of a full save. Walk to the desk, hear the
// verdict, make the last choice, and check the actual persisted ending.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fullWorld } from '../src/data/world.ts'
import { newGame } from '../src/sim/market.ts'
import { finish } from '../src/sim/story.ts'
import { start, open, capture } from './browser.mjs'

const world = fullWorld()
const url = pathToFileURL(resolve(process.argv[2] || 'build/offline/index.html')).href + '?capture=1'
const key = 'driftline.v1.full'
const browser = await start()
try {
  for (const romance of [true, false]) {
    const s = newGame(world)
    s.completed = true
    s.credits = world.goal
    s.dock = 'haven'
    s.tale.romance = romance
    for (const scene of world.scenes) {
      if (scene.id === 'c3-finale') break
      if (!scene.romance || romance) finish(s, scene)
    }
    if (romance) {
      s.tale.heart = 80
      s.tale.flags.push('r-partners')
    }
    const { page, errors } = await open(browser, url, 1080, 720)
    page.setDefaultTimeout(120000)
    await page.context().setOffline(true)
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(s)])
    await page.reload()
    const click = (id) =>
      page
        .locator('[data-action="' + id + '"]')
        .first()
        .click()
    await click('start')
    await click('cabin')
    await page.keyboard.down('KeyW')
    await page.keyboard.down('KeyA')
    await page.locator('.foot-action', { hasText: 'comms desk' }).waitFor({ timeout: 15000 })
    await page.keyboard.up('KeyW')
    await page.keyboard.up('KeyA')
    await click('use')
    await page.locator('.talk', { hasText: 'vaults' }).waitFor()
    for (let i = 0; i < 3; i++) await click('say')
    await page.locator('.talk', { hasText: 'Juno' }).waitFor()
    assert.equal(await page.locator('.tender').count(), Number(romance))
    if (romance) {
      await click('say')
      await click('say')
      await click('choice-0')
    } else await click('say')
    await capture(page, romance ? 'together' : 'crew')
    await click('say')
    const flags = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)).tale.flags, key)
    assert.ok(flags.includes('ending') && flags.includes(romance ? 'r-together' : 'r-crew'))
    assert.deepEqual(errors, [])
    console.log('Ending saved offline', flags.slice(-2))
    await page.close()
  }
} finally {
  await browser.close()
}
