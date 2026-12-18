// Real browser soak. A DOM observer reads the same receipts the viewer sees.
// The browser runs normally. A separate simulation predicts the receipts and
// establishes when ten full minutes of flight and trading have been observed.
import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { demoWorld, fullWorld } from '../src/data/world.ts'
import { newGame } from '../src/sim/market.ts'
import { HZ, station, worth } from '../src/sim/state.ts'
import { tick } from '../src/sim/flight.ts'
import { pilot, trader } from '../src/sim/trader.ts'
import { start, open, demoURL, liveURL, capture } from './browser.mjs'

const [source = 'live', duration = '600'] = process.argv.slice(2)
const seconds = Number(duration)
assert.ok(Number.isInteger(seconds) && seconds >= 1)
const url = source === 'live' ? liveURL : source === 'local' ? demoURL : source
const world = url.startsWith('file:') ? fullWorld() : demoWorld()
const key = 'driftline.v1.' + (world.demo ? 'demo' : 'full')
const expected = []
const s = newGame(world),
  b = trader(true)
while ((expected.at(-1)?.at ?? 0) < seconds + 60) {
  assert.ok(s.tick < (seconds + 150) * HZ, 'No reference sale')
  const before = b.trades
  pilot(world, s, b)
  if (b.trades > before)
    expected.push({
      at: s.tick / HZ,
      port: station(world, s.dock).name,
      credits: s.credits,
      net: worth(world, s),
      message: b.message,
    })
  tick(world, s)
}

const browser = await start()
try {
  const { page, errors } = await open(
    browser,
    url,
    Number(process.env.WIDTH || 960),
    Number(process.env.HEIGHT || 640),
  )
  page.setDefaultTimeout(60000)
  const click = (id) =>
    page
      .locator('[data-action="' + id + '"]')
      .first()
      .click()
  const save = () => page.evaluate((k) => localStorage.getItem(k), key)
  await click('start')
  await click('pause')
  await click('home')
  const before = await save()
  assert.ok(before)
  const report = await page.evaluateHandle(() => {
    const data = {
      cabin: false,
      story: false,
      surface: false,
      receipts: [],
      loads: 0,
      departures: 0,
      failures: [],
      started: 0,
      message: '',
    }
    const num = (sel) => Number.parseInt(document.querySelector(sel).textContent.replaceAll(',', ''), 10)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) data.failures.push('hidden tab')
    })
    document
      .querySelector('#sky')
      .addEventListener('webglcontextlost', () => data.failures.push('lost WebGL'))
    let last = ''
    new MutationObserver(() => {
      data.cabin ||= !!document.querySelector('.aboard')
      data.story ||= !!document.querySelector('.talk')
      data.surface ||= !!document.querySelector('.surface')
      const msg = document.querySelector('.watch-bar span')?.textContent
      if (!msg || msg === last) return
      if (!data.started) data.started = performance.now()
      data.message = last = msg
      if (msg.startsWith('Loaded ')) data.loads++
      if (msg.startsWith('Autopilot engaged')) data.departures++
      if (msg.startsWith('Sold '))
        data.receipts.push({
          at: (performance.now() - data.started) / 1000,
          port: document.querySelector('.station h2').textContent,
          credits: num('.stats .money b'),
          net: num('.goal b'),
          message: msg,
        })
    }).observe(document.querySelector('main'), { childList: true })
    return data
  })
  await click('watch')
  await page.locator('.watch-bar').waitFor()
  console.log('Watch started', new Date().toISOString(), url)
  let current = 0,
    longest = 0,
    previous = 0,
    nextReport = 60
  const ports = new Set()
  const shots = new Set()
  for (;;) {
    await delay(3000)
    const sample = await report.evaluate((d) => ({
      ...d,
      elapsed: (performance.now() - d.started) / 1000,
      playing: !!document.querySelector('.watch-bar') && !document.querySelector('.dialog'),
    }))
    assert.ok(sample.started && sample.playing)
    assert.deepEqual([...errors, ...sample.failures], [])
    while (current < sample.receipts.length) {
      const { at, ...sale } = sample.receipts[current]
      const { at: sim, ...reference } = expected[current]
      assert.deepEqual(
        sale,
        reference,
        'Receipt differs at sale ' + (current + 1) + ' · ' + JSON.stringify({ sale, reference }),
      )
      if (current) longest = Math.max(longest, at - previous)
      previous = at
      ports.add(sale.port)
      console.log(
        ++current,
        at.toFixed(1) + ' s',
        sim.toFixed(1) + ' sim',
        sale.port,
        sale.message,
        '·',
        sale.net,
        'cr worth',
      )
    }
    assert.ok(
      Math.max(longest, sample.elapsed - previous) < (current ? 60 : 150),
      'Stuck · ' + sample.message,
    )
    if (sample.elapsed >= nextReport) {
      console.log(
        'Elapsed',
        sample.elapsed.toFixed(1),
        's ·',
        sample.message,
        '·',
        sample.loads,
        'loads ·',
        sample.departures,
        'departures',
      )
      nextReport += 60
    }
    if (process.env.SNAPSHOTS) {
      const scene = await page.evaluate(() =>
        ['talk', 'surface', 'flight', 'market'].find((id) => document.querySelector('.' + id)),
      )
      if (scene && !shots.has(scene)) {
        await capture(page, process.env.SNAPSHOTS + '-watch-' + scene)
        shots.add(scene)
      }
    }
    if (sample.elapsed >= seconds && (expected[current - 1]?.at ?? 0) >= seconds) {
      assert.ok(sample.cabin && sample.story && sample.surface)
      assert.ok(sample.departures >= current && sample.loads >= current)
      if (seconds >= 600) {
        assert.ok(ports.size >= 3)
        assert.ok(sample.receipts.at(-1).net > world.start)
      }
      assert.equal(await save(), before)
      console.log(
        'Watch passed',
        JSON.stringify({
          elapsed: sample.elapsed,
          simSeconds: expected[current - 1].at,
          intro: [sample.cabin, sample.story, sample.surface],
          sales: current,
          ports: [...ports],
          longestGap: longest,
          net: sample.receipts.at(-1).net,
          loads: sample.loads,
          departures: sample.departures,
          errors: errors.length,
          saveUnchanged: true,
        }),
      )
      break
    }
  }
  await click('stop')
  await page.locator('.title').waitFor()
  assert.equal(await save(), before)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
