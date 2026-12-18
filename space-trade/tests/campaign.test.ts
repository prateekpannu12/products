import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fullWorld } from '../src/data/world.ts'
import { aimAt, launch, restore, tick } from '../src/sim/flight.ts'
import { newGame, refill } from '../src/sim/market.ts'
import { finishErrand, land, liftoff, pickUp, startErrand, visitSite } from '../src/sim/places.ts'
import { HZ, local, worth } from '../src/sim/state.ts'
import { choose, finish, objective, sceneAt } from '../src/sim/story.ts'
import { pilot, trader } from '../src/sim/trader.ts'

test('a new trader can earn the stake, fly the story and finish the lantern run', () => {
  const w = fullWorld()
  let s = newGame(w)
  const b = trader()
  while (s.tick < 3600 * HZ && !(s.dock && worth(w, s) >= w.goal)) {
    pilot(w, s, b)
    tick(w, s)
  }
  assert.ok(worth(w, s) >= w.goal && s.dock)
  assert.equal(s.ship, 2)
  function talk(where: string) {
    const scene = sceneAt(w, s, where)
    assert.ok(scene, where + ' blocked before ' + objective(w, s)?.scene.id)
    for (const line of scene.lines) if (line.choices) choose(s, line.choices[0])
    finish(s, scene)
  }
  function fly(target: string) {
    if (s.dock === target) return
    const port = local(w, s).stations.find((p) => p.id !== s.dock)!
    const station = w.systems.some((sys) => sys.stations.some((p) => p.id === target))
    if (s.dock) {
      refill(w, s)
      assert.ok(launch(w, s, station ? target : port.id))
    } else if (s.landed) assert.ok(liftoff(w, s, port.id))
    if (s.target !== target) assert.ok(aimAt(w, s, target))
    s.auto = true
    for (let i = 0; i < 90 * HZ && s.auto; i++) tick(w, s)
    assert.ok(!s.auto, 'autopilot stuck en route to ' + target)
    if (station) assert.equal(s.dock, target)
  }
  talk('talk:juno')
  talk('comms')
  for (const [i, p] of w.planets.entries()) {
    const port = w.systems[i].stations[0].id
    fly(port)
    if (i) talk('dock:' + port)
    fly(p.id)
    assert.ok(land(w, s))
    talk('land:' + p.id)
    const giver = 'talk:' + p.errand.giver
    talk(giver)
    assert.ok(startErrand(w, s))
    for (const parcel of p.errand.parcels) assert.ok(pickUp(w, s, parcel))
    s = restore(w, JSON.stringify(s))!
    assert.equal(finishErrand(w, s), p.errand.reward)
    talk(giver)
    talk('talk:juno@' + p.id)
    const site = ['solis-call', 'vela-wren', 'nyx-veil'][i]
    fly(site)
    assert.equal(visitSite(w, s)?.site.id, site)
    talk('site:' + site)
    if (i < 2) talk('talk:juno')
    talk('comms')
    fly(port)
  }
  talk('talk:juno')
  assert.ok(s.tale.flags.includes('ending') && s.tale.flags.includes('r-together'))
  assert.equal(objective(w, s), null)
})
