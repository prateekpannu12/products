import assert from 'node:assert/strict'
import { test } from 'node:test'
import { demoWorld, fullWorld } from '../src/data/world.ts'
import { dock, launch, tick } from '../src/sim/flight.ts'
import { maxLoad, maxSell, newGame, rate, refill, trade, upgrade } from '../src/sim/market.ts'
import { capacity, cargo, HZ, LIMIT, NEWS_TICKS, worth } from '../src/sim/state.ts'
import { pilot, route, trader } from '../src/sim/trader.ts'

const demo = demoWorld()
const full = fullWorld()
test('a small repeatable circuit earns credits after fuel without following the planner', () => {
  for (const seed of [0, 7, 42, 93218, 0xffffffff]) {
    const s = newGame(demo, seed)
    assert.ok(dock(demo, s))
    for (let i = 0; i < 5; i++) {
      for (const [good, to] of [
        ['silk', 'cinder'],
        ['crystal', 'luma'],
        ['tools', 'haven'],
      ]) {
        // Read the board for a little while, then ship just six tonnes.
        for (let t = 0; t < 22 * HZ; t++) tick(demo, s)
        const g = demo.goods.find((g) => g.id === good)!
        const qty = Math.min(6, maxLoad(demo, s, g))
        assert.ok(trade(demo, s, good, 'load', qty))
        assert.ok(launch(demo, s, to))
        for (let t = 0; t < 45 * HZ && !s.dock; t++) tick(demo, s)
        assert.equal(s.dock, to)
        assert.ok(trade(demo, s, good, 'sell', qty))
        refill(demo, s)
      }
    }
    assert.ok(s.credits > demo.start)
    assert.equal(cargo(s), 0)
    assert.equal(s.fuel, demo.tank)
  }
})

test('filling a large hold can reduce net return, and the suggested lot maximizes it', () => {
  const s = newGame(full)
  dock(full, s)
  s.credits = 150000
  for (const kind of ['ship', 'ship', 'rack', 'rack', 'rack'] as const) assert.ok(upgrade(full, s, kind))
  const g = full.goods.find((g) => g.id === 'silk')!
  const plan = route(full, s, g, 'cinder')!
  const max = maxLoad(full, s, g)
  assert.equal(max, 58)
  assert.ok(plan.qty > 0 && plan.qty < max)
  for (let qty = 0; qty <= max; qty++) {
    const explicit = route(full, s, g, 'cinder', qty)!
    assert.equal(explicit.qty, qty)
    assert.ok(explicit.net <= plan.net)
  }
  assert.ok(route(full, s, g, 'cinder', max)!.net < plan.net)
  const start = s.credits
  assert.ok(trade(full, s, g.id, 'load', plan.qty))
  assert.equal(s.credits + plan.cost, start)
  assert.deepEqual(route(full, s, g, 'cinder'), plan)
})

test('mixed partial orders and a full warehouse preserve basis, stock and credits', () => {
  const s = newGame(demo)
  dock(demo, s)
  const g = demo.goods[0]
  const other = demo.goods[1]
  const listing = s.markets.haven[g.id]
  const initial = listing.stock
  assert.ok(trade(demo, s, g.id, 'load', 5))
  assert.ok(trade(demo, s, other.id, 'load', 3))
  assert.ok(trade(demo, s, g.id, 'load', 4))
  assert.equal(maxLoad(demo, s, g), 0)
  assert.equal(worth(demo, s), demo.start)
  assert.equal(cargo(s), capacity(demo, s))
  assert.equal(listing.stock, initial - 9)
  listing.stock = LIMIT - 2
  assert.equal(maxSell(s, g), 2)
  assert.equal(trade(demo, s, g.id, 'sell', 3), null)
  assert.ok(trade(demo, s, g.id, 'sell', 2))
  assert.equal(maxSell(s, g), 0)
  assert.equal(listing.stock, LIMIT)
  assert.equal(worth(demo, s), demo.start + s.earnings)
  for (let t = 0; t < 45 * HZ; t++) tick(demo, s)
  assert.ok(trade(demo, s, g.id, 'sell', 7))
  assert.ok(trade(demo, s, other.id, 'sell', 3))
  assert.equal(s.credits, demo.start + s.earnings)
  assert.equal(s.hold[g.id].cost, 0)
})

test('news immediately changes the plotted quote and the shock expires', () => {
  const s = newGame(demo)
  const due = s.due
  for (let i = 0; i < due; i++) tick(demo, s)
  const e = s.news[0]
  const listing = s.markets[e.port][e.good]
  const g = demo.goods.find((g) => g.id === e.good)!
  assert.equal(listing.factor, demo.events[e.kind].multiplier)
  assert.equal(listing.history.at(-1), rate(g, listing, 'load'))
  s.due = s.tick + NEWS_TICKS * 2
  for (let i = 0; i < NEWS_TICKS + 5 * HZ; i++) tick(demo, s)
  assert.equal(listing.factor, 1)
})

test('the watch trader earns the full goal, exchanges both hulls and fits every upgrade', () => {
  const s = newGame(full)
  const b = trader()
  const hulls = new Set<number>()
  for (let i = 0; i < 3600 * HZ; i++) {
    pilot(full, s, b)
    tick(full, s)
    hulls.add(s.ship)
    if (s.dock && worth(full, s) >= full.goal) break
  }
  assert.deepEqual([...hulls], [0, 1, 2])
  assert.equal(capacity(full, s), full.cap)
  assert.equal(s.drive, full.drives.length)
  assert.ok(worth(full, s) >= full.goal)
  assert.ok(s.credits >= 0 && s.fuel >= 0)
})
