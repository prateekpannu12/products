import { mkdir, readFile, writeFile, copyFile, readdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import assert from 'node:assert/strict'
import { resolve, join } from 'node:path'

// Inline the only module and all assets. No file:// fetches, server or service worker.
const assets = await readdir('build/full/assets')
assert.equal(assets.length, 2)
const source = async (ext) =>
  readFile(
    join(
      'build/full/assets',
      assets.find((n) => n.endsWith(ext)),
    ),
    'utf8',
  )
const js = await source('.js')
const css = await source('.css')
assert.ok(js.includes('Delta Reach') && js.includes('Aurora Gate') && js.includes('Meridian'))
const html = (await readFile('build/full/index.html', 'utf8'))
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () => `<script type="module">${js.replace(/<\/script/gi, '<\\/script')}</script>`,
  )
  .replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${css}</style>`)
assert.doesNotMatch(html, /<script[^>]+src=|<link rel="stylesheet"|\.\/assets\//)
const dir = 'build/offline'
await mkdir(dir, { recursive: true })
await writeFile(dir + '/index.html', html)
await writeFile(
  dir + '/START-HERE.txt',
  `DRIFTLINE    /    SPACE TRADER

Extract the ZIP first. Double-click index.html in the extracted folder.
Use a recent desktop browser with WebGL 2 and hardware acceleration enabled.
No internet connection, install or account is needed.

Start in range of Haven Port. Dock, load an export and fly to a port that
needs it. Try Star silk for Cinder Forge. Autopilot docks for you.
Select your cargo and sell it. Refuel while docked. Open the sector map
at a station to jump between Solis, Vela and Nyx.

W / S         Throttle
A / D         Turn
Up / Down     Pitch
Drag          Steer
Shift         Boost
Space         Brake
C             Walk the cabin, or board from the surface
E             Dock, land or investigate within 340 m. Interact on foot
WASD / arrows Walk. Hold Shift to jog outside
1 / 2 / 3     Choose a reply. Space advances the dialogue
F             Toggle autopilot
R             Cycle local targets
M             Sector map
N             Market news
Escape        Pause or close

Talk to Juno in the cabin, then walk to the comms desk for Brask’s call.
Choose a landing beacon or site on the map while in flight. On the surface
look for green people, orange parcels, gold resources and the blue ship.
Board and use the helm to lift off. Juno's optional story can be switched
off from Pause. Keep flying after the goal to finish the lantern run.

Progress is stored in this browser when local storage is allowed. Keep
the extracted folder in the same location and use the same browser profile.
Watch mode leaves your saved pilot alone.
`,
)
await copyFile('node_modules/three/LICENSE', dir + '/THREE-LICENSE.txt')
await mkdir('releases', { recursive: true })
const archive = resolve('releases/Driftline-Full.zip')
const files = ['index.html', 'START-HERE.txt', 'THREE-LICENSE.txt']
execFileSync('zip', ['-qXFS', archive, ...files], { cwd: dir })
execFileSync('unzip', ['-t', archive])
assert.deepEqual(execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trim().split('\n'), files)
console.log('FULL · offline download ready in ' + archive)
