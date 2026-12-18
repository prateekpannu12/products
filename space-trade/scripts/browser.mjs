import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { chromium } from 'playwright-core'

const run = promisify(execFile)
export const start = () =>
  chromium.launch({
    executablePath: process.env.CHROME || undefined,
    args: process.env.MESA
      ? [
          '--use-angle=gl',
          '--ignore-gpu-blocklist',
          '--enable-gpu',
          '--ozone-platform=x11',
          '--disable-dev-shm-usage',
        ]
      : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage'],
  })
export const demoURL = 'http://localhost:5173/products/space-trade/'
export const liveURL = 'https://prateekpannu12.github.io/products/space-trade/'
const redirectURL = 'https://foreverai-products.pages.dev/space-trade/'
const publicGame = (url) => url.startsWith(liveURL) || url.startsWith(redirectURL)
export const out = resolve(process.env.EVIDENCE || 'build/screens')
export async function capture(page, name) {
  await mkdir(out, { recursive: true })
  await page.screenshot({ path: resolve(out, name + '.png'), animations: 'disabled', timeout: 90000 })
}

// Opt-in transport for hosts where Chromium and curl use different HTTPS proxies.
// Fetch only Pages URLs, retaining response status and headers. Nothing reads a
// local build here. A fresh process on retry keeps error bodies out of binaries.
async function fetchLive(url) {
  assert.ok(publicGame(url))
  const marker = '\n--driftline-curl--'
  for (let attempt = 0; ; attempt++) {
    try {
      const { stdout } = await run(
        'curl',
        [
          '--disable',
          '--proto',
          '=https',
          '--globoff',
          '--compressed',
          '--silent',
          '--show-error',
          '--connect-timeout',
          '10',
          '--max-time',
          '24',
          '--write-out',
          marker + '%{response_code} %{header_json}',
          url,
        ],
        { encoding: 'buffer', maxBuffer: 16000000 },
      )
      const end = stdout.lastIndexOf(marker)
      assert.ok(end >= 0)
      const meta = stdout.toString('utf8', end + marker.length)
      const status = Number(meta.slice(0, 3))
      if ([408, 425, 429, 500, 502, 503, 504].includes(status) && attempt < 3)
        throw new Error('HTTP ' + status)
      const fields = JSON.parse(meta.slice(4))
      const headers = {}
      for (const [key, values] of Object.entries(fields)) {
        if (!['connection', 'content-encoding', 'content-length', 'transfer-encoding'].includes(key))
          headers[key] = values.join(', ')
      }
      const body = stdout.subarray(0, end)
      console.log('HTTPS via curl', status, body.length, url)
      // Chromium bypasses page.route for server redirects. Follow the
      // canonical index.html redirect with the same HTTPS transport.
      if (status === 308 && url === redirectURL + 'index.html') {
        const to = new URL(headers.location, url).href
        assert.equal(to, redirectURL)
        return fetchLive(to)
      }
      return { status, headers, body }
    } catch (error) {
      if (attempt >= 3) throw error
      console.warn('Retrying', url, error.message)
      await delay(1000 * 2 ** attempt)
    }
  }
}

const sha = (bytes) => createHash('sha256').update(bytes).digest('hex')

// This comparison runs only after load. Never supply expected bytes to the browser.
async function compareBuild(responses) {
  const root = resolve('../docs/space-trade')
  const expected = ['index.html', ...(await readdir(root + '/assets')).map((n) => 'assets/' + n)]
  for (const file of expected) {
    const res = responses.get(file)
    assert.ok(res, 'Missing demo response for ' + file)
    assert.equal(res.status(), 200, file)
    const hash = sha(await res.body())
    assert.equal(hash, sha(await readFile(resolve(root, file))), 'Unexpected content for ' + file)
    console.log(hash, file)
  }
  assert.equal(expected.length, responses.size, 'Unexpected requests in demo')
  console.log('All', expected.length, 'demo files match the checkout')
}

export async function open(browser, url = demoURL, width = 1440, height = 900, touch = false) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
  const errors = []
  const responses = new Map()
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
    if (msg.type() !== 'debug') console.log(msg.type(), msg.text().slice(0, 1100))
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('requestfailed', (req) => {
    const failure = [req.url().slice(0, 250), req.failure()?.errorText]
    console.error('Request failed', failure)
    errors.push(failure)
  })
  page.on('response', (res) => {
    const { pathname, protocol } = new URL(res.url())
    if (protocol.startsWith('http')) {
      const key = pathname.replace(/^\/(?:products\/)?space-trade\//, '') || 'index.html'
      if (res.status() < 300 || res.status() >= 400) responses.set(key, res)
    }
    if (res.status() >= 400) errors.push([res.url(), res.status()])
  })
  const curl = process.env.CURL_TRANSPORT === '1' && url.startsWith(liveURL)
  if (curl) {
    await page.route((url) => publicGame(url.href), async (route) => {
      try {
        await route.fulfill(await fetchLive(route.request().url()))
      } catch (error) {
        errors.push(String(error))
        console.error(error.message)
        await route.abort()
      }
    })
  }
  const doc = await page.goto(url, { waitUntil: 'load', timeout: curl ? 210000 : 90000 })
  assert.ok(doc?.ok(), 'Could not load ' + url + ' HTTP ' + doc?.status())
  await page.waitForSelector('html[data-ready="yes"]', {
    state: 'attached',
    timeout: curl ? 125000 : 50000,
  })
  if (process.env.CHECK_BUILD === '1' || url.startsWith(liveURL)) await compareBuild(responses)
  await page.waitForTimeout(280)
  return { page, errors }
}
