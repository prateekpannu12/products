// Update only Vite-owned files in the Pages directory. Preserve the game notes.
import { copyFile, mkdir, readdir, readFile, unlink, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'

const src = 'build/demo'
const dst = '../docs/space-trade'
const markup = await readFile(join(src, 'index.html'), 'utf8')
assert.match(markup, /src="\.\/assets\//)
const assets = await readdir(join(src, 'assets'))
const owned =
  /^(?:index|kestrel|wheel|forge|spire|rock|bands|dust|cabin|pilot|juno|settler|outpost|relics)-[\w-]{8}\.(?:js|css|glb|webp)$/
assert.ok(
  assets.every((name) => owned.test(name)),
  'Unexpected files in the demo',
)
assert.ok(!assets.some((name) => /^(fisher|captain|keeper|meridian|atlas)-/.test(name)))
const files = [join(src, 'index.html'), ...assets.map((name) => join(src, 'assets', name))]
const text = files.filter((name) => /\.(js|css|html)$/.test(name))

// No links to a store, access controls, payment copy or outer-system content.
// This grep also checks the final minified JavaScript, including library code.
const forbidden = String.raw`paypal|checkout|stripe\.com|itch\.io|affiliate|payment|buy now|full access|access[ -]?code|licen[cs]e[ -]?key|(^|[^[:alnum:]_])(buy|prices?|usd|eur|gbp)([^[:alnum:]_]|$)|[$£€][0-9]+\.[0-9]{2}|<a[[:space:]]|<form[[:space:]]|Delta Reach|Glass Shoal|Aurora Gate|Heavy hauler|Meridian|Tidewater|Emberfall|Corvin|Ostrander|Sister Aya|lantern veil|Keeper skiff`
try {
  const hits = execFileSync('grep', ['-Eio', forbidden, ...text], {
    encoding: 'utf8',
    env: { ...process.env, LC_ALL: 'C' },
  })
  throw Error('Demo rejected, grep found ' + hits)
} catch (e) {
  if (e.status !== 1) throw e
}
console.log('DEMO grep -Eio · no commercial elements or outer-system content found in HTML, CSS or JS')
let size = 0
for (const f of files) {
  const bytes = (await stat(f)).size
  assert.ok(bytes < 100000000)
  size += bytes
}
assert.ok(size < 8000000, 'Demo exceeded the game size budget')
await mkdir(join(dst, 'assets'), { recursive: true })
for (const name of assets) await copyFile(join(src, 'assets', name), join(dst, 'assets', name))
await copyFile(join(src, 'index.html'), join(dst, 'index.html'))
await copyFile('node_modules/three/LICENSE', join(dst, 'THREE-LICENSE.txt'))
for (const name of await readdir(join(dst, 'assets'))) {
  if ((owned.test(name) || /^(fisher|keeper|captain)-[\w-]{8}\.glb$/.test(name)) && !assets.includes(name)) await unlink(join(dst, 'assets', name))
}
console.log(`DEMO · ${size.toLocaleString('en-US')} bytes · ${dst}`)
