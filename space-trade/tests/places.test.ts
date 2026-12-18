import { pilot, trader } from '../src/sim/trader.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoWorld, fullWorld } from '../src/data/world.ts'
import { newGame } from '../src/sim/market.ts'
import { restore, tick } from '../src/sim/flight.ts'
import { finishErrand, gather, land, liftoff, pickUp, startErrand, visitSite, nearby } from '../src/sim/places.ts'
import { capacity, cargo, HZ, worth } from '../src/sim/state.ts'
import { eligible, finish, objective, sceneAt, choose } from '../src/sim/story.ts'
import { nearest, route, seek, step, surfaceArea, walker } from '../src/sim/walk.ts'
import { cabinArea, cabinSpots } from '../src/data/cabin.ts'

const w = demoWorld()
const p = w.planets[0]

test('landing needs the beacon, holds still and lifts off to a port for fuel', () => {
  const s = newGame(w)
  assert.equal(land(w, s), false)
  s.pos = [p.position[0] + 100, p.position[1], p.position[2]]
  s.fuel = 0
  assert.equal(nearby(w, s)?.id, p.id)
  assert.ok(land(w, s))
  assert.ok(s.fuel > 0, 'settlers top up an empty tank for the climb')
  const at = [...s.pos]
  for (let i = 0; i < 90; i++) tick(w, s)
  assert.deepEqual(s.pos, at)
  const saved = restore(w, JSON.stringify(s))
  assert.equal(saved?.landed, p.id)
  const fuel = s.fuel
  assert.ok(liftoff(w, s, 'haven'))
  assert.equal(s.landed, null)
  assert.ok(s.fuel < fuel && s.auto && s.target === 'haven')
  for (let i = 0; i < 90 * HZ && !s.dock; i++) tick(w, s)
  assert.equal(s.dock, 'haven')
})

test('gathered goods enter the hold at zero cost, respect space and regrow', () => {
  const s = newGame(w)
  s.pos = [...p.position]
  assert.ok(land(w, s))
  const before = worth(w, s)
  const r = gather(w, s, 'grain-a')!
  assert.equal(r.qty, 3)
  assert.equal(s.hold.grain.qty, 3)
  assert.equal(s.hold.grain.cost, 0)
  assert.equal(worth(w, s), before)
  assert.equal(gather(w, s, 'grain-a')!.qty, 0)
  s.hold.water.qty = capacity(w, s) - cargo(s)
  assert.equal(gather(w, s, 'spice')!.qty, 0)
  s.hold.water.qty = 0
  s.tick += 151 * HZ
  assert.equal(gather(w, s, 'grain-a')!.qty, 3)
  assert.equal(gather(w, s, 'nope'), null)
})

test('an errand pays once after every parcel is carried back', () => {
  const s = newGame(w)
  s.pos = [...p.position]
  land(w, s)
  assert.equal(pickUp(w, s, 'case-a'), false)
  assert.ok(startErrand(w, s))
  assert.equal(finishErrand(w, s), 0)
  for (const id of p.errand.parcels) assert.ok(pickUp(w, s, id))
  assert.equal(pickUp(w, s, 'case-a'), false)
  const credits = s.credits
  assert.equal(finishErrand(w, s), p.errand.reward)
  assert.equal(s.credits, credits + p.errand.reward)
  assert.ok(s.tale.flags.includes(p.errand.done))
  assert.equal(startErrand(w, s), false)
})

test('points of interest pay out, set story flags and cool down', () => {
  for (const site of w.sites) {
    const s = newGame(w)
    s.pos = [site.position[0], site.position[1] + 200, site.position[2]]
    const credits = s.credits
    const r = visitSite(w, s)!
    assert.equal(r.site.id, site.id)
    assert.equal(s.credits, credits + site.reward)
    assert.equal(cargo(s), r.qty)
    assert.ok(s.tale.flags.includes(site.flag))
    assert.equal(visitSite(w, s)!.wait > 0, true)
  }
})

test('chapter one plays in order, romance is optional and skipping keeps the story moving', () => {
  const s = newGame(w)
  const play = (where: string) => {
    const sc = sceneAt(w, s, where)
    assert.ok(sc, 'no scene at ' + where)
    for (const line of sc.lines) if (line.choices) choose(s, line.choices[0])
    finish(s, sc)
    return sc
  }
  assert.equal(objective(w, s)?.scene.id, 'c1-juno')
  assert.equal(sceneAt(w, s, 'comms'), null)
  play('talk:juno')
  assert.ok(s.tale.heart > 0)
  play('comms')
  play('land:verdance')
  assert.equal(play('talk:mara').errand, true)
  assert.equal(sceneAt(w, s, 'talk:mara'), null)
  s.tale.flags.push('seeds-returned')
  play('talk:mara')
  const romantic = structuredClone(s)
  s.tale.romance = false
  assert.equal(sceneAt(w, s, 'talk:juno@verdance'), null)
  assert.ok(sceneAt(w, romantic, 'talk:juno@verdance'))
  play('site:solis-call')
  play('comms')
  assert.ok(s.tale.flags.includes('chapter-1'))
  assert.equal(objective(w, s), null)
  assert.ok(w.scenes.filter((sc) => sc.romance).every((sc) => !eligible(w, s, sc)))
})

test('older saves gain story defaults and tampered story state is rejected', () => {
  const s = newGame(w) as unknown as Record<string, unknown>
  delete s.landed
  delete s.cool
  delete s.tale
  const r = restore(w, JSON.stringify(s))
  assert.ok(r)
  assert.equal(r.landed, null)
  assert.equal(r.tale.romance, true)
  const bad = newGame(w)
  bad.tale.heart = 400
  assert.equal(restore(w, JSON.stringify(bad)), null)
  const far = newGame(w)
  far.landed = p.id
  assert.equal(restore(w, JSON.stringify(far)), null)
})

test('walkers stay inside walls, slide along furniture and reach every cabin station', () => {
  const m = walker(0.9, 1.6)
  for (let i = 0; i < 300; i++) step(cabinArea, m, 1, 0, 2.5)
  assert.ok(m.x <= 2.95 && m.x > 0)
  for (const spot of cabinSpots) {
    const me = walker(0.9, 1.6)
    const path = route(cabinArea, me.x, me.z, spot.at[0], spot.at[1])
    for (const [x, z] of path)
      for (let i = 0; i < 120; i++) {
        const go = seek(me, x, z, 0.12)
        if (go.d < 0.15) break
        step(cabinArea, me, go.x, go.z, 2.5)
      }
    assert.equal(nearest([spot], me)?.id, spot.id, 'could not reach ' + spot.id)
  }
  const area = surfaceArea(p)
  for (const spot of p.spots.filter((x) => x.kind !== 'feature'))
    assert.ok(
      area.discs.every(([x, z, r]) => Math.hypot(spot.at[0] - x, spot.at[1] - z) > r),
      spot.id + ' is buried in scenery',
    )
})

test('both editions validate their places and the demo keeps outer content out', () => {
  const full = fullWorld()
  assert.ok(full.planets.length >= w.planets.length)
  assert.ok(w.planets.every((x) => x.system === 'solis'))
  assert.ok(w.sites.every((x) => x.system === 'solis'))
})

test('the full story reaches its ending with and without romance, at real places', () => {
  const full = fullWorld()
  const ports = full.systems.flatMap((x) => x.stations.map((p) => p.id))
  const npcs = full.planets.flatMap((p) => p.spots.filter((x) => x.kind === 'npc').map((x) => x.person))
  for (const sc of full.scenes) {
    const [kind, rest] = sc.where.split(':')
    const [who, at] = (rest ?? '').split('@')
    const ok =
      kind === 'comms' ||
      (kind === 'dock' && ports.includes(rest)) ||
      (kind === 'land' && full.planets.some((p) => p.id === rest)) ||
      (kind === 'site' && full.sites.some((p) => p.id === rest)) ||
      (kind === 'talk' && (who === 'juno' || npcs.includes(who)) && (!at || full.planets.some((p) => p.id === at)))
    assert.ok(ok, 'unreachable place ' + sc.where)
  }
  for (const romance of [true, false]) {
    const s = newGame(full)
    s.tale.romance = romance
    for (let guard = 0; guard < 100 && !s.tale.flags.includes('ending'); guard++) {
      const sc = full.scenes.find((x) => eligible(full, s, x) && !x.romance && !x.fallbackFor)
      if (sc) {
        // Pick the warmest reply, as an attentive player would.
        for (const line of sc.lines)
          if (line.choices) choose(s, [...line.choices].sort((a, b) => (b.heart ?? 0) - (a.heart ?? 0))[0])
        finish(s, sc)
        const romanceScene = full.scenes.find((x) => eligible(full, s, x) && x.romance)
        if (romanceScene) {
          for (const line of romanceScene.lines)
            if (line.choices) choose(s, [...line.choices].sort((a, b) => (b.heart ?? 0) - (a.heart ?? 0))[0])
          finish(s, romanceScene)
        }
        continue
      }
      const next = objective(full, s)!.scene
      const errand = full.planets.find((p) => next.needs.includes(p.errand.done))
      if (errand) s.tale.flags.push(errand.errand.done)
      else if (next.worth) s.credits = full.goal
      else assert.fail('story stuck before ' + next.id)
    }
    assert.ok(s.tale.flags.includes('ending'), 'no ending')
    if (process.env.DEBUG_STORY) console.log(romance, s.tale.heart, s.tale.seen.join(' '))
    const coda = sceneAt(full, s, 'talk:juno')
    if (romance) {
      assert.ok(s.tale.seen.includes('c3-together'))
      assert.ok(!s.tale.seen.includes('c3-friends') && !coda)
      assert.ok(s.tale.heart >= 60)
    } else {
      assert.equal(coda?.id, 'c3-friends')
      assert.equal(s.tale.heart, 0)
      assert.ok(!s.tale.seen.some((id) => full.scenes.find((x) => x.id === id)!.romance))
    }
  }
})

test('autopilot reaches all seven sites and all three planets from a local port', () => {
  const full = fullWorld()
  for (const mark of [...full.planets, ...full.sites]) {
    const s = newGame(full)
    s.system = mark.system
    const port = full.systems.find((sys) => sys.id === mark.system)!.stations[0]
    s.pos = [...port.position]
    s.pos[2] += 300
    s.target = mark.id
    s.auto = true
    for (let i = 0; i < HZ * 75 && s.auto; i++) tick(full, s)
    assert.equal(nearby(full, s)?.id, mark.id)
    if ('spots' in mark) {
      assert.ok(land(full, s) && startErrand(full, s))
      for (const id of mark.errand.parcels) assert.ok(pickUp(full, s, id))
      assert.equal(finishErrand(full, s), mark.errand.reward)
    } else {
      assert.equal(visitSite(full, s)?.site.id, mark.id)
      assert.ok(s.tale.flags.includes(mark.flag))
    }
    assert.ok(restore(full, JSON.stringify(s)))
  }
})

test('the finale honours a reached goal and gives exactly one coda, including skipped or declined romance', () => {
  const full = fullWorld()
  for (const choice of ['accept', 'friends', 'skip', 'off']) {
    const s = newGame(full)
    s.tale.flags.push('vaults-found', 'lanterns-lit')
    s.tale.seen.push('c1-juno')
    s.tale.heart = 100
    const scene = sceneAt(full, s, 'talk:juno@emberfall')!
    if (choice !== 'skip') choose(s, scene.lines[1].choices![Number(choice === 'friends')])
    finish(s, scene)
    s.tale.romance = choice !== 'off'
    assert.equal(sceneAt(full, s, 'comms'), null)
    s.completed = true
    finish(s, sceneAt(full, s, 'comms')!)
    const coda = sceneAt(full, s, 'talk:juno')!
    assert.equal(coda.id, choice === 'accept' ? 'c3-together' : 'c3-friends')
    finish(s, coda)
    s.tale.romance = !s.tale.romance
    assert.ok(!eligible(full, s, full.scenes.find((x) => x.id === 'c3-together')!))
    assert.ok(!eligible(full, s, full.scenes.find((x) => x.id === 'c3-friends')!))
  }
})

test('the watch itinerary returns from a landing to sustained trade in each edition', () => {
  for (const world of [w, fullWorld()]) {
    const s = newGame(world)
    const bot = trader(true)
    const stages = new Set()
    for (let i = 0; i < 600 * HZ; i++) {
      pilot(world, s, bot)
      stages.add(bot.stage)
      if (bot.stage === 'walk') assert.equal(s.landed, world.planets[0].id)
      tick(world, s)
    }
    for (const stage of ['aboard', 'greeting', 'radio', 'valley', 'walk', 'cruise', 'load', 'sell'])
      assert.ok(stages.has(stage), stage)
    assert.ok(bot.trades >= 15 && worth(world, s) > world.start)
  }
})
