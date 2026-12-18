// Visual check of the expansion scenes. Seeds a save with the real simulation,
// then drives the browser like a player: cabin, Juno, comms, planet surface,
// errand, point of interest. Screenshots land in build/screens (or EVIDENCE).
// tsx scripts/scenes.mjs [name] [url] [width] [height] [touch]
import assert from 'node:assert/strict'
import { demoWorld, fullWorld } from '../src/data/world.ts'
import { newGame } from '../src/sim/market.ts'
import { start, open, capture, demoURL } from './browser.mjs'

const [name = 'scene', url = demoURL, width = '1280', height = '800', kind = 'desktop'] = process.argv.slice(2)
const world = url.startsWith('file:') ? fullWorld() : demoWorld()
const key = 'driftline.v1.' + (world.demo ? 'demo' : 'full')
const browser = await start()
const shots = []
try {
  const { page, errors } = await open(browser, url, Number(width), Number(height), kind === 'touch')
  page.setDefaultTimeout(60000)
  const click = (id) => page.locator(`[data-action="${id}"]`).first().click()
  const shoot = async (id) => {
    await page.waitForTimeout(900)
    await capture(page, name + '-' + id)
    shots.push(id)
    console.log('shot', id, (await page.locator('main').innerText()).replace(/\s+/g, ' ').slice(0, 160))
  }
  async function load(s) {
    // Freeze the running page's own saves so its pagehide save cannot overwrite the seed.
    await page.evaluate(([k, v]) => {
      localStorage.setItem(k, v)
      Storage.prototype.setItem = () => {}
    }, [key, JSON.stringify(s)])
    await page.goto(url, { waitUntil: 'load' })
    await page.waitForSelector('html[data-ready="yes"]', { state: 'attached' })
    await click('start')
  }
  async function hold(code, ms) {
    await page.keyboard.down(code)
    await page.waitForTimeout(ms)
    await page.keyboard.up(code)
  }
  if (process.env.ONLY === 'surfaces') {
    for (const p of world.planets) {
      const l = newGame(world)
      l.system = p.system
      l.landed = p.id
      l.target = p.id
      l.pos = [...p.position]
      await load(l)
      await page.waitForSelector('.surface')
      await page.waitForTimeout(2500)
      await shoot('surface-' + p.id)
      await hold('ArrowUp', 2600)
      await hold('ArrowLeft', 900)
      await shoot('surface-' + p.id + '-walk')
    }
    assert.deepEqual(errors, [])
    console.log('Surfaces passed', shots.join(', '))
    process.exit(0)
  }
  // 1. Fresh pilot: step into the cabin from flight and meet Juno.
  const s = newGame(world)
  await load(s)
  await page.waitForSelector('.flight')
  await click('cabin')
  await page.waitForSelector('.aboard')
  await shoot('cabin')
  // Juno walks over when she has news. Wait for her, then talk.
  for (let i = 0; i < 50 && !(await page.locator('.foot-action').innerText()).includes('Juno'); i++)
    await page.waitForTimeout(200)
  await page.keyboard.press('KeyE')
  await page.waitForSelector('.talk')
  await shoot('talk')
  await page.keyboard.press('Space')
  await page.waitForSelector('.choice')
  await shoot('choice')
  await page.keyboard.press('Digit1')
  await page.keyboard.press('Space')
  await page.waitForSelector('.talk', { state: 'detached' })
  // Walk to the comms desk: forward and left.
  await hold('ArrowLeft', 900)
  await hold('ArrowUp', 900)
  const label = await page.locator('.foot-action').innerText()
  console.log('near', label.replace(/\s+/g, ' '))

  // 2. Landed on the planet with the errand under way.
  const p = world.planets[0]
  const l = newGame(world)
  l.landed = p.id
  l.target = p.id
  l.pos = [...p.position]
  l.tale.flags.push('met-juno', 'lantern-missing')
  l.tale.seen.push('c1-juno', 'c1-brask')
  await load(l)
  await page.waitForSelector('.surface')
  await shoot('surface')
  await click('skip')
  await hold('ArrowLeft', 1600)
  await hold('ArrowUp', 1500)
  await shoot('surface-walk')

  // 3. Flight beside the planet beacon and beside a point of interest.
  const f = newGame(world)
  f.target = p.id
  f.pos = [p.position[0] + 150, p.position[1] + 40, p.position[2] - 200]
  f.yaw = Math.atan2(p.globe[0] - f.pos[0], -(p.globe[2] - f.pos[2]))
  await load(f)
  await page.waitForSelector('.flight')
  await shoot('approach')
  const site = world.sites.find((x) => x.kind === 'derelict')
  const g = newGame(world)
  g.target = site.id
  g.pos = [site.position[0] - 60, site.position[1] + 30, site.position[2] + 230]
  await load(g)
  await page.waitForSelector('.flight')
  await shoot('site')
  await click('dock')
  await page.waitForTimeout(400)
  await shoot('site-visited')
  for (const sel of ['.speedo', '.flight-panel']) {
    const hud = await page.locator(sel).boundingBox()
    const panel = await page.locator('.talk').boundingBox()
    assert.ok(panel.y + panel.height <= hud.y, 'Dialogue overlaps ' + sel)
  }
  assert.deepEqual(errors, [])
  console.log('Scenes passed', shots.join(', '))
} finally {
  await browser.close()
}
