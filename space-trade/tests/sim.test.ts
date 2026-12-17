import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoWorld, fullWorld } from '../src/data/world.ts'
import { validate } from '../src/sim/schema.ts'
import { capacity, cargo, HZ, ports, speed, worth } from '../src/sim/state.ts'
import { aimAt, dock, launch, leg, restore, tick } from '../src/sim/flight.ts'
import {
  newGame,
  trade,
  maxLoad,
  lot,
  rate,
  upgrade,
  breakNews,
  refill,
  relief,
} from '../src/sim/market.ts'

const small = demoWorld(),
  full = fullWorld()
test('schemas prevent unknown goods, overlapping ports and invalid limits', () => {
  assert.equal(ports(full).length, 9)
  assert.equal(ports(small).length, 3)
  const bad = structuredClone(full)
  bad.systems[0].stations[0].needs.push('nope')
  assert.throws(() => validate(bad))
  const duplicate = structuredClone(full)
  duplicate.systems[0].stations[1].position = [0, 0, 0]
  assert.throws(() => validate(duplicate))
  assert.throws(() => validate({ ...full, cap: 4 }))
})
test('the first route returns a profit after fuel and moves market rates', () => {
  const s = newGame(small)
  const g = small.goods.find((x) => x.id === 'silk')!
  assert.equal(trade(small, s, g.id, 'load', 1), null)
  assert.ok(dock(small, s))
  const source = s.markets.haven[g.id],
    sink = s.markets.cinder[g.id]
  const start = rate(g, source, 'load')
  const n = maxLoad(small, s, g)
  const ordered = lot(g, source, 'load', n)
  assert.equal(trade(small, s, g.id, 'load', n)?.total, ordered)
  assert.equal(worth(small, s), small.start)
  assert.ok(rate(g, source, 'load') > start)
  assert.ok(launch(small, s, 'cinder'))
  assert.ok(!dock(small, s))
  for (let i = 0; i < 40 * HZ && !s.dock; i++) tick(small, s)
  assert.equal(s.dock, 'cinder')
  const before = rate(g, sink, 'sell')
  assert.ok(trade(small, s, g.id, 'sell', n)!.profit > 0)
  assert.ok(rate(g, sink, 'sell') < before)
  assert.ok(refill(small, s) > 0)
  assert.ok(s.credits > small.start)
  assert.equal(cargo(s), 0)
})
test('transaction size and split orders cannot generate instant profit or debt', () => {
  for (const g of full.goods) {
    const s = newGame(full)
    dock(full, s)
    const n = maxLoad(full, s, g)
    for (const q of [n + 1, 0.5, -1, NaN, Infinity, 0]) {
      assert.equal(trade(full, s, g.id, 'load', q), null)
    }
    assert.ok(trade(full, s, g.id, 'load', n))
    assert.ok(s.credits >= 0)
    for (let i = 0; i < n; i++) assert.ok(trade(full, s, g.id, 'sell', 1))
    assert.ok(s.credits < full.start)
    assert.equal(s.hold[g.id].cost, 0)
  }
})
test('news moves a specific quote and warehouse imbalances decay', () => {
  const s = newGame(full, 777)
  breakNews(full, s)
  const e = s.news[0],
    g = full.goods.find((x) => x.id === e.good)!,
    m = s.markets[e.port][e.good]
  const fresh = rate(g, m, 'load')
  m.factor = 1
  assert.notEqual(rate(g, m, 'load'), fresh)
  m.stock = 200
  for (let i = 0; i < 300 * HZ; i++) tick(full, s)
  assert.ok(Math.abs(m.stock - m.normal) < 20)
  assert.ok(s.news.length > 3)
})
test('demo limits apply inside the simulation, including restores', () => {
  const d = newGame(small)
  assert.equal(aimAt(small, d, 'delta'), false)
  dock(small, d)
  d.credits = 100000
  assert.equal(launch(small, d, 'delta'), false)
  assert.equal(leg(small, 'haven', 'delta'), null)
  for (const a of ['ship', 'rack', 'drive'] as const) assert.equal(upgrade(small, d, a), false)
  assert.equal(capacity(small, d), 12)
  assert.equal(restore(small, JSON.stringify(newGame(full))), null)
  assert.equal(restore(small, JSON.stringify({ ...d, ship: 2 })), null)
  d.hold.water.qty = 13
  assert.equal(restore(small, JSON.stringify(d)), null)
})
test('ship exchange credits old hull, upgrades persist across jumps', () => {
  const s = newGame(full)
  dock(full, s)
  s.credits = 100000
  const c = capacity(full, s),
    v = speed(full, s)
  for (const a of ['rack', 'drive', 'ship', 'ship'] as const) assert.ok(upgrade(full, s, a))
  assert.ok(!upgrade(full, s, 'ship'))
  assert.ok(capacity(full, s) > c && speed(full, s) > v)
  assert.equal(worth(full, s), 100000)
  assert.ok(launch(full, s, 'delta'))
  assert.ok(s.warp)
  assert.ok(!aimAt(full, s, 'haven'))
  for (let i = 0; i < 45 * HZ && !s.dock; i++) tick(full, s)
  assert.equal(s.dock, 'delta')
})
test('fixed steps, PRNG, and serialized replays agree', () => {
  let a = newGame(full, 143)
  const b = newGame(full, 143)
  for (let i = 0; i < HZ * 130; i++) {
    if (i === 1150) a = restore(full, JSON.stringify(a))!
    tick(full, a)
    tick(full, b)
  }
  assert.deepEqual(a, b)
  assert.equal(restore(full, '{'), null)
  assert.equal(restore(full, JSON.stringify({ ...a, credits: -1 })), null)
})
test('a stranded pilot can recover without taking on debt', () => {
  const s = newGame(small)
  dock(small, s)
  s.fuel = 0
  s.credits = 0
  assert.ok(!launch(small, s, 'luma'))
  assert.ok(relief(small, s) && !relief(small, s))
  assert.ok(maxLoad(small, s, small.goods[0]) > 0)
  assert.ok(launch(small, s, 'luma'))
})
