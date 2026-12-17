import assert from 'node:assert/strict'
import { demoWorld, fullWorld } from '../src/data/world.ts'
import { newGame, rate } from '../src/sim/market.ts'
import { tick } from '../src/sim/flight.ts'
import { capacity, cargo, HZ, LIMIT, ports, worth } from '../src/sim/state.ts'
import { pilot, trader } from '../src/sim/trader.ts'
import type { World } from '../src/sim/schema.ts'

// Exercise the exact Watch mode pilot and fixed steps, including time spent
// docked. Observe each change to a market, not just the quotes on arrival.
function simulate(w: World, seed: number) {
  const s = newGame(w, seed),
    b = trader(),
    stations = ports(w)
  let low = Infinity,
    high = -Infinity,
    maxWait = 0,
    lastTrade = 0,
    firstGoal = 0
  let events = 0,
    losses = 0,
    fuel = 0,
    tripFuel = 0,
    empty = 0,
    full = 0
  const visited = new Set<string>(),
    shipped = new Set<string>(),
    systems = new Set<string>()
  const unavailable = new Map<object, number>()
  let longestShortage = 0
  const seconds = 3600
  for (let i = 0; i < seconds * HZ; i++) {
    const tradeCount = b.trades,
      trip = s.trips,
      before = s.earnings,
      previous = s.fuel
    const stage = b.stage
    pilot(w, s, b)
    if (s.trips > trip) {
      visited.add(s.target)
      systems.add(s.system)
      shipped.add(b.cargo)
      tripFuel = previous - s.fuel
      fuel += tripFuel
    }
    if (b.trades > tradeCount) {
      if (s.earnings - before < tripFuel * w.fuelRate) losses++
      if (!firstGoal && worth(w, s) >= w.goal) firstGoal = Math.ceil(s.tick / HZ)
      lastTrade = s.tick
    }
    tick(w, s)
    maxWait = Math.max(maxWait, s.tick - lastTrade)
    const bulletin = s.news[0]?.at === s.tick
    if (bulletin) events++
    if (s.tick % (5 * HZ) === 0 || stage !== b.stage || bulletin) {
      assert.ok(s.credits >= 0 && Number.isSafeInteger(s.credits) && s.fuel >= 0 && s.fuel <= w.tank)
      assert.ok(cargo(s) <= capacity(w, s) && s.pos.every(Number.isFinite))
      for (const p of stations)
        for (const g of w.goods) {
          const listing = s.markets[p.id][g.id]
          const bid = rate(g, listing, 'sell'),
            ask = rate(g, listing, 'load')
          low = Math.min(bid, low)
          high = Math.max(ask, high)
          assert.ok(
            ask > bid && bid > 0 && Number.isFinite(ask) && ask < g.base * 4,
            'invalid quote ' + bid + ' / ' + ask,
          )
          assert.ok(listing.stock >= 0 && listing.stock <= LIMIT)
          if (listing.stock < 1) empty++
          if (listing.stock > LIMIT - 1) full++
          if (listing.stock < 1 || listing.stock > LIMIT - 1) {
            if (!unavailable.has(listing)) unavailable.set(listing, s.tick)
          } else if (unavailable.has(listing)) {
            longestShortage = Math.max(longestShortage, s.tick - unavailable.get(listing)!)
            unavailable.delete(listing)
          }
        }
    }
  }
  // Charge the unrefilled part of the tank, value unsold freight at cost and
  // include ship/equipment investment, just as the on-screen meter does.
  const net = worth(w, s) - w.start - (w.tank - s.fuel) * w.fuelRate
  for (const at of unavailable.values()) longestShortage = Math.max(longestShortage, s.tick - at)
  const result = {
    edition: w.demo ? 'demo' : 'full',
    seed,
    seconds,
    trips: s.trips,
    sales: b.trades,
    losses,
    tonnes: s.sold,
    firstGoal,
    maxWait: Math.ceil(maxWait / HZ),
    low,
    high,
    empty,
    full,
    longestShortage: Math.ceil(longestShortage / HZ),
    net,
    events,
    fuel,
    ports: visited.size,
    systems: systems.size,
    goods: shipped.size,
    ship: w.ships[s.ship].name,
    racks: s.rack,
    drives: s.drive,
  }
  const context = JSON.stringify(result)
  assert.equal(net, s.earnings - fuel * w.fuelRate, 'ledger mismatch · ' + context)
  assert.ok(maxWait < 60 * HZ, 'no sale within 60s · ' + context)
  assert.ok(net > 0 && firstGoal > 0, 'goal out of reach · ' + context)
  assert.ok(
    visited.size >= 3 && shipped.size >= 3 && systems.size === w.systems.length,
    'route variety · ' + context,
  )
  assert.ok(events > 0, 'no news · ' + context)
  assert.ok(longestShortage < 60 * HZ, 'warehouse stuck at a limit · ' + context)
  assert.equal(s.ship, w.ships.length - 1, context)
  assert.equal(s.rack, w.racks.length, context)
  assert.equal(s.drive, w.drives.length, context)
  return result
}

const args = process.argv.slice(2).filter((arg) => arg !== '--json')
const trials = Number(args[0] ?? 5)
assert.ok(
  args.length <= 1 && Number.isSafeInteger(trials) && trials > 0,
  'usage: npm run balance -- [seeds] [--json]',
)
const rows = [demoWorld(), fullWorld()].flatMap((w) =>
  Array.from({ length: trials }, (_, i) => simulate(w, (93218 + i * 19783) >>> 0)),
)
if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 2))
else console.table(rows)
