import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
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
export const out = resolve(process.env.EVIDENCE || 'build/screens')
export async function capture(page, name) {
  await mkdir(out, { recursive: true })
  await page.screenshot({ path: resolve(out, name + '.png'), animations: 'disabled', timeout: 90000 })
}
export async function open(browser, url = demoURL, width = 1440, height = 900, touch = false) {
  const page = await browser.newPage({ viewport: { width, height }, isMobile: touch, hasTouch: touch })
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
    if (msg.type() !== 'debug') console.log(msg.type(), msg.text().slice(0, 1100))
  })
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('response', (res) => {
    if (res.status() >= 400) errors.push([res.url(), res.status()])
  })
  await page.goto(url, { waitUntil: 'load', timeout: 90000 })
  await page.waitForSelector('html[data-ready="yes"]', { state: 'attached', timeout: 50000 })
  await page.waitForTimeout(280)
  return { page, errors }
}
