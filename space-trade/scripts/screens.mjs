// CHROME can point at an existing Chromium binary. Otherwise use Playwright's.
import { start, open, capture, demoURL } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await start()
const [name = 'check', url = demoURL, w = '1440', h = '900', kind = 'desktop'] = process.argv.slice(2)
try {
  const { page, errors } = await open(b, url, Number(w), Number(h), kind === 'touch')
  const shoot = async (id) => {
    console.log(
      new Date().toISOString(),
      id,
      await page
        .locator('main')
        .innerText()
        .then((t) => t.slice(0, 140)),
    )
    await capture(page, name + '-' + id)
  }
  const click = async (a) =>
    page
      .locator('[data-action="' + a + '"]')
      .first()
      .click({ timeout: 60000 })
  await shoot('title')
  await click('start')
  await page.waitForSelector('.flight')
  await shoot('flight')
  await click('dock')
  await page.waitForSelector('.market')
  await shoot('trade')
  console.log(
    await page.locator('.market').evaluate((el) =>
      Object.fromEntries(
        ['.rows', 'aside', '.terminal', '.route'].map((selector) => {
          const e = el.querySelector(selector)
          return [
            selector,
            [
              e.scrollWidth,
              e.clientWidth,
              e.scrollHeight,
              e.clientHeight,
              e.getBoundingClientRect().bottom,
            ],
          ]
        }),
      ),
    ),
  )
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
