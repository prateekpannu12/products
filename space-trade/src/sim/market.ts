import type { Good, World } from './schema.ts'
import {
  capacity,
  cargo,
  clamp,
  HISTORY,
  HZ,
  LIMIT,
  NEWS_TICKS,
  newTale,
  normalStock,
  ports,
  random,
  type Game,
  type Listing,
} from './state.ts'

export function newGame(w: World, seed = 93218): Game {
  const first = w.systems[0].stations[0]
  const s: Game = {
    version: 1,
    demo: w.demo,
    seed: seed >>> 0,
    tick: 0,
    due: HZ * 38,
    markets: {},
    news: [],
    credits: w.start,
    fuel: w.tank,
    hold: {},
    ship: 0,
    rack: 0,
    drive: 0,
    dock: null,
    system: w.systems[0].id,
    target: first.id,
    pos: [first.position[0], first.position[1] - 10, first.position[2] + 310],
    yaw: 0,
    pitch: 0,
    bank: 0,
    auto: false,
    speed: 0,
    throttle: 0,
    warp: 0,
    trips: 0,
    sold: 0,
    earnings: 0,
    completed: false,
    landed: null,
    cool: {},
    tale: newTale(),
  }
  for (const g of w.goods) s.hold[g.id] = { qty: 0, cost: 0 }
  for (const p of ports(w)) {
    s.markets[p.id] = {}
    for (const g of w.goods) {
      const normal = normalStock(p, g.id)
      s.markets[p.id][g.id] = { normal, stock: normal + random(s) * 12 - 6, history: [], factor: 1 }
    }
  }
  // Run the same market before the pilot arrives to give the first chart real observations.
  for (let i = 0; i < HISTORY; i++) settle(w, s)
  return s
}

// The bid and ask straddle the same marginal curve. Quoting each unit separately
// prevents a split transaction or immediate reversal from creating credits.
export function rate(g: Good, l: Listing, side: 'load' | 'sell', offset = 0) {
  const load = side === 'load'
  const evaluated = l.stock + (load ? -1 : 1) * (offset + 0.5)
  const mid = g.base * Math.exp((68 - evaluated) * 0.0044) * l.factor
  return Math.max(1, load ? Math.ceil(mid * 1.026) : Math.floor(mid * 0.974))
}
export function lot(g: Good, l: Listing, side: 'load' | 'sell', amount: number) {
  let cr = 0
  for (let i = 0; i < amount; i++) cr += rate(g, l, side, i)
  return cr
}
export function maxLoad(w: World, s: Game, g: Good, reserve = 0) {
  if (!s.dock) return 0
  const l = s.markets[s.dock][g.id]
  const max = Math.min(capacity(w, s) - cargo(s), Math.floor(l.stock))
  let left = s.credits - reserve,
    n = 0
  while (n < max && (left -= rate(g, l, 'load', n)) >= 0) n++
  return n
}
export function maxSell(s: Game, g: Good) {
  if (!s.dock) return 0
  return Math.min(s.hold[g.id].qty, Math.floor(LIMIT - s.markets[s.dock][g.id].stock))
}

export function trade(w: World, s: Game, good: string, side: 'load' | 'sell', amount: number) {
  const g = w.goods.find((item) => item.id === good)
  if (
    !s.dock ||
    !g ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    !(side === 'load' || side === 'sell')
  )
    return null
  const loading = side === 'load'
  if (amount > (loading ? maxLoad(w, s, g) : maxSell(s, g))) return null
  const listing = s.markets[s.dock][good],
    item = s.hold[good]
  const total = lot(g, listing, side, amount)
  const basis = loading ? 0 : Math.round((item.cost * amount) / item.qty)
  const delta = loading ? amount : -amount
  item.qty += delta
  item.cost += loading ? total : -basis
  listing.stock -= delta
  s.credits += loading ? -total : total
  if (!loading) {
    s.earnings += total - basis
    s.sold += amount
  }
  record(g, listing)
  return { total, profit: loading ? 0 : total - basis }
}
function record(g: Good, l: Listing) {
  l.history.push(rate(g, l, 'load'))
  if (l.history.length > HISTORY) l.history.shift()
}

export function breakNews(w: World, s: Game) {
  const pick = <T>(items: T[]) => items[Math.floor(random(s) * items.length)]
  const all = ports(w)
  const port = pick(all.filter((p) => p.id !== s.news[0]?.port)).id
  const kind = pick(w.events.map((_, i) => i).filter((i) => i !== s.news[0]?.kind))
  const event = w.events[kind],
    good = pick(event.goods)
  s.news.unshift({ port, good, kind, at: s.tick })
  s.news.length = Math.min(s.news.length, 12)
  s.due = s.tick + HZ * (39 + Math.floor(random(s) * 22))
  const listing = s.markets[port][good]
  listing.factor = event.multiplier
  // A bulletin can land between the regular five-second samples. Include the
  // changed ask in the sparkline immediately, once per tick.
  if (s.tick % (5 * HZ))
    record(
      w.goods.find((g) => g.id === good)!,
      listing,
    )
}

function settle(w: World, s: Game) {
  for (const p of ports(w)) {
    for (const g of w.goods) {
      const l = s.markets[p.id][g.id]
      const e = s.news.find((n) => n.port === p.id && n.good === g.id && s.tick - n.at < NEWS_TICKS)
      const shock = e ? (w.events[e.kind].multiplier - 1) * (1 - (s.tick - e.at) / NEWS_TICKS) : 0
      l.factor = 1 + shock
      // Normal imbalances decay slowly so repeat trips move the market.
      // Large surpluses and shortages attract extra NPC freight.
      const gap = l.normal - l.stock
      const freight = 0.038 * gap + 0.06 * (gap - clamp(gap, -40, 40))
      l.stock = clamp(l.stock + freight + (random(s) - 0.5) * 4.2, 0, LIMIT)
      record(g, l)
    }
  }
}
export function marketTick(w: World, s: Game) {
  if (s.tick >= s.due) breakNews(w, s)
  if (s.tick % (5 * HZ) === 0) settle(w, s)
}

export function refill(w: World, s: Game) {
  if (!s.dock) return 0
  const amount = Math.min(w.tank - s.fuel, Math.floor(s.credits / w.fuelRate))
  s.fuel += amount
  s.credits -= amount * w.fuelRate
  return amount
}
export function relief(w: World, s: Game) {
  if (!s.dock || s.credits >= 100 || cargo(s) > 0) return false
  // A port will offer enough work to restart with a small load.
  s.credits = 250
  s.fuel = Math.max(s.fuel, Math.floor(w.tank / 3))
  return true
}

export type Upgrade = 'rack' | 'drive' | 'ship'
export function nextUpgrade(w: World, s: Game, which: Upgrade) {
  if (w.demo) return null
  if (which === 'ship') {
    const next = w.ships[s.ship + 1]
    return next
      ? { cost: next.value - w.ships[s.ship].value, extra: next.hold - w.ships[s.ship].hold }
      : null
  }
  return (which === 'drive' ? w.drives[s.drive] : w.racks[s.rack]) ?? null
}
export function upgrade(w: World, s: Game, which: Upgrade) {
  if (!s.dock || !['rack', 'drive', 'ship'].includes(which)) return false
  const offer = nextUpgrade(w, s, which)
  if (!offer || s.credits < offer.cost) return false
  s.credits -= offer.cost
  s[which]++
  return true
}
