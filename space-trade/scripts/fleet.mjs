// Inspect each saved hull on the title screen, in flight and on a landing pad.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { fullWorld } from '../src/data/world.ts'
import { newGame } from '../src/sim/market.ts'
import { start, open, capture } from './browser.mjs'
const url = pathToFileURL(resolve(process.argv[2] || 'build/offline/index.html')).href + '?capture=1'
const w = fullWorld()
const planet = process.env.PLANET
if (planet) assert.ok(w.planets.some((p) => p.id === planet), 'Unknown planet ' + planet)
const browser = await start()
try {
  const { page, errors } = await open(browser, url, 1152, 720)
  page.setDefaultTimeout(120000)
  await page.context().setOffline(true)
  async function load(s) {
    await page.evaluate((save) => {
      localStorage.setItem('driftline.v1.full', save)
      Storage.prototype.setItem = () => {}
    }, JSON.stringify(s))
    await page.reload()
    await page.waitForSelector('.title')
  }
  for (const [index, hull] of w.ships.entries()) {
    const s = newGame(w)
    s.ship = index
    const p = w.planets[index]
    if (planet && planet !== p.id) continue
    if (index && !planet) {
      await load(s)
      await capture(page, hull.model + '-title')
      await page.click('[data-action="start"]')
      await page.waitForSelector('.flight')
      await capture(page, hull.model + '-flight')
    }
    s.pos = [...p.position]
    s.target = s.landed = p.id
    s.system = p.system
    await load(s)
    await page.click('[data-action="start"]')
    await page.waitForSelector('.surface')
    await page.waitForTimeout(1200)
    await capture(page, p.id)
    console.log(hull.name, p.name)
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
