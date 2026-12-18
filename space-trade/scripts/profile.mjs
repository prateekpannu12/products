// Measure complete animation frames, including both passes of the cabin.
import assert from 'node:assert/strict'
import { demoWorld } from '../src/data/world.ts'
import { newGame } from '../src/sim/market.ts'
import { start, open, demoURL } from './browser.mjs'
const browser = await start()
try {
  const w = demoWorld()
  const { page, errors } = await open(browser, demoURL, 960, 640)
  const click = (id) =>
    page
      .locator('[data-action="' + id + '"]')
      .first()
      .click()
  async function sample(label) {
    await page.waitForTimeout(1600)
    const result = await page.evaluate(async () => {
      const gl = document.querySelector('#sky').getContext('webgl2')
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      const renderer = ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)
      const frames = []
      const next = () => new Promise((resolve) => requestAnimationFrame(resolve))
      let calls = 0
      const methods = ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']
      for (const method of methods) {
        const fn = gl[method]
        gl[method] = function (...args) {
          calls++
          return fn.apply(gl, args)
        }
      }
      const t = await next()
      let elapsed = 0
      while (elapsed < 5000 || frames.length < 8) {
        calls = 0
        elapsed = (await next()) - t
        frames.push(calls)
      }
      for (const method of methods) delete gl[method]
      return {
        renderer,
        buffer: [gl.drawingBufferWidth, gl.drawingBufferHeight],
        fps: +((frames.length * 1000) / elapsed).toFixed(2),
        draws: [Math.min(...frames), Math.max(...frames)],
      }
    })
    console.log(label, JSON.stringify(result))
  }
  await sample('title')
  await click('start')
  await sample('flight')
  await click('cabin')
  await sample('cabin')
  const s = newGame(w)
  s.pos = w.planets[0].position
  s.target = s.landed = w.planets[0].id
  await page.evaluate((save) => {
    localStorage.setItem('driftline.v1.demo', save)
    Storage.prototype.setItem = () => {}
  }, JSON.stringify(s))
  await page.reload()
  await click('start')
  await page.waitForSelector('.surface')
  await sample('surface')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
