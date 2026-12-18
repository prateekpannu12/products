// Play the last profitable sale in a clean, disconnected browser. Generate
// the saves via ordinary simulation steps, including hull exchange funds.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { fullWorld } from '../src/data/world.ts'
import { newGame } from '../src/sim/market.ts'
import { HZ, worth } from '../src/sim/state.ts'
import { pilot, trader } from '../src/sim/trader.ts'
import { tick } from '../src/sim/flight.ts'
import { start, open, capture } from './browser.mjs'

const w = fullWorld()
const s = newGame(w)
const bot = trader()
let goal, fitting
for (let i = 0; i < 3600 * HZ && !goal; i++) {
  const before = s.dock && s.tick >= bot.due ? structuredClone(s) : null
  pilot(w, s, bot)
  if (before && before.ship < s.ship && !fitting) fitting = before
  if (before && worth(w, before) < w.goal && worth(w, s) >= w.goal) goal = before
  tick(w, s)
}
assert.ok(goal && fitting)
const url = pathToFileURL(resolve(process.argv[2] || 'build/offline/index.html')).href
const browser = await start()
const key = 'driftline.v1.full'
try {
  const { page, errors } = await open(browser, url, 1100, 720)
  page.setDefaultTimeout(90000)
  await page.context().setOffline(true)
  const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  const press = (id) =>
    page
      .locator('[data-action="' + id + '"]:visible')
      .first()
      .click()
  async function resume(save) {
    await page.goto('about:blank')
    await page.goto(url)
    await page.waitForSelector('.title')
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [key, JSON.stringify(save)])
    await page.reload()
    await press('start')
    await page.waitForSelector('.market')
  }
  await resume(fitting)
  await press('yard')
  await press('upgrade-ship')
  const upgraded = await read()
  assert.equal(upgraded.ship, 1)
  assert.equal(worth(w, upgraded), worth(w, fitting))
  console.log('Shipyard', w.ships[upgraded.ship].name, upgraded.credits)
  await press('close')
  await press('refill')
  await press('map')
  assert.equal(await page.locator('.sys-buttons button').count(), 3)
  const next = upgraded.system === 'vela' ? 'nyx' : 'vela'
  const target = next === 'nyx' ? 'aurora' : 'delta'
  await press('system-' + next)
  await page.locator('.port-list [data-action="port-' + target + '"]').click()
  await press('launch')
  await page.waitForSelector('.market')
  assert.equal((await read()).dock, target)
  console.log('Offline jump to', target)
  await resume(goal)
  await press('sell')
  await page.waitForSelector('.win')
  const final = await read()
  assert.ok(final.completed && worth(w, final) >= w.goal)
  await capture(page, 'goal')
  await press('close')
  await page.reload()
  await press('start')
  assert.ok((await read()).completed)
  assert.deepEqual(errors, [])
  console.log('Goal saved across reload', worth(w, final), final.sold, 't sold')
} finally {
  await browser.close()
}
