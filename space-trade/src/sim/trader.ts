import { land, liftoff } from './places.ts'
import { dock, leg, launch } from './flight.ts'
import { lot, maxLoad, maxSell, nextUpgrade, rate, refill, relief, trade, upgrade } from './market.ts'
import { capacity, cargo, HZ, LIMIT, ports, type Game } from './state.ts'
import type { World, Good } from './schema.ts'

export type Offer = {
  good: Good
  to: string
  qty: number
  cost: number
  return: number
  fuel: number
  net: number
}

// Shared by the human pilot's route planner and the unattended trader.
// Estimates use the current book. The market can move in transit.
export function route(w: World, s: Game, g: Good, to: string, qty?: number): Offer | null {
  if (!s.dock) return null
  const trip = leg(w, s.dock, to)
  if (!trip) return null
  const origin = s.markets[s.dock][g.id]
  const dest = s.markets[to][g.id]
  const held = s.hold[g.id]
  const reserve = Math.max(0, trip.fuel - s.fuel) * w.fuelRate
  const count = qty ?? (held.qty || maxLoad(w, s, g, reserve))
  let amount = Math.min(count, Math.floor(LIMIT - dest.stock))
  // The marginal bid falls while the marginal ask rises. On a large ship a
  // smaller lot can earn more. Always honour a pilot's explicit quantity.
  if (qty === undefined && !held.qty) {
    let n = 0
    while (n < amount && rate(g, dest, 'sell', n) > rate(g, origin, 'load', n)) n++
    if (n) amount = n
  }
  const cost = held.qty ? Math.round((held.cost * amount) / held.qty) : lot(g, origin, 'load', amount)
  const income = lot(g, dest, 'sell', amount)
  return {
    good: g,
    to,
    qty: amount,
    cost,
    return: income,
    fuel: trip.fuel,
    net: income - cost - trip.fuel * w.fuelRate,
  }
}
export function offers(w: World, s: Game, goods = w.goods) {
  const list: Offer[] = []
  for (const p of ports(w)) {
    for (const g of goods) {
      const o = route(w, s, g, p.id)
      if (o) list.push(o)
    }
  }
  return list.sort((a, b) => b.net - a.net)
}
export function best(w: World, s: Game, goods = w.goods) {
  return offers(w, s, goods)[0]
}
export type Bot = {
  due: number
  stage:
    | 'depart'
    | 'approach'
    | 'aboard'
    | 'greeting'
    | 'radio'
    | 'descent'
    | 'valley'
    | 'walk'
    | 'start'
    | 'sell'
    | 'choose'
    | 'fit'
    | 'load'
    | 'leave'
    | 'cruise'
  cargo: string
  to: string
  message: string
  trades: number
}
export function trader(intro = false): Bot {
  return {
    due: intro ? 0 : HZ * 2,
    stage: intro ? 'depart' : 'start',
    cargo: '',
    to: '',
    message: 'Approaching port',
    trades: 0,
  }
}

export function pilot(w: World, s: Game, b: Bot) {
  if (s.tick < b.due) return
  function wait(stage: Bot['stage'], seconds: number, msg: string) {
    b.stage = stage
    b.due = s.tick + Math.round(seconds * HZ)
    b.message = msg
  }
  if (
    ['depart', 'approach', 'aboard', 'greeting', 'radio', 'descent', 'valley', 'walk'].includes(b.stage)
  )
    return tour(w, s, b)
  if (!s.dock) {
    s.auto = true
    if (b.stage === 'start') dock(w, s)
    return
  }
  if (b.stage === 'cruise' || b.stage === 'start') {
    b.cargo = w.goods.find((g) => s.hold[g.id].qty)?.id || ''
    wait('sell', 1.65, b.cargo ? 'Checking local offers' : 'Reading the market')
    return
  }
  if (b.stage === 'sell') {
    for (const g of w.goods) {
      const n = maxSell(s, g)
      if (!n) continue
      const receipt = trade(w, s, g.id, 'sell', n)!
      b.trades++
      wait('choose', 2.15, `Sold ${n} t · ${receipt.profit > 0 ? '+' : ''}${receipt.profit} cr`)
      return
    }
  }
  if (b.stage === 'choose' || b.stage === 'sell' || b.stage === 'fit') {
    relief(w, s)
    if (s.fuel < 42) refill(w, s)
    if (!w.demo && b.stage === 'choose' && !cargo(s)) {
      const fittings = (['rack', 'drive', 'ship'] as const).flatMap((kind) => {
        const data = nextUpgrade(w, s, kind)
        return data ? [{ kind, ...data }] : []
      })
      const item = fittings.sort((a, b) => a.cost - b.cost)[0]
      if (item) {
        // Leave enough working capital for the next trip, even after a hull exchange.
        const room = capacity(w, s) + (item.kind === 'drive' ? 0 : item.extra)
        if (s.credits >= item.cost + room * 150 && upgrade(w, s, item.kind)) {
          const name =
            item.kind === 'ship' ? w.ships[s.ship].name : item.kind === 'rack' ? 'cargo rack' : 'engine'
          wait('fit', 2.2, `Fitted ${name} · −${item.cost} cr`)
          return
        }
      }
    }
    const available = cargo(s) ? w.goods.filter((g) => s.hold[g.id].qty) : w.goods
    const choices = offers(w, s, available).filter(
      (o) => o.qty && o.fuel <= s.fuel && (o.net > 0 || cargo(s)),
    )
    const plan = choices[0]
    if (!plan) {
      wait('choose', 2, 'Waiting for fresh stock')
      return
    }
    b.to = plan.to
    b.cargo = plan.good.id
    wait('load', 1.7, `Planning a ${plan.good.name.toLowerCase()} run`)
    return
  }
  if (b.stage === 'load') {
    const g = w.goods.find((x) => x.id === b.cargo)!
    if (!cargo(s)) {
      const plan = route(w, s, g, b.to)
      if (!plan || plan.net <= 0 || !trade(w, s, g.id, 'load', plan.qty)) {
        wait('choose', 1, 'Rechecking supply')
        return
      }
    }
    wait('leave', 2, `Loaded ${cargo(s)} t of ${g.name.toLowerCase()}`)
    return
  }
  if (launch(w, s, b.to)) wait('cruise', 0, 'Autopilot engaged')
  else wait('choose', 1, 'Recalculating route')
}

// Watch opens with a short voyage. The balancing pilot can run the same
// itinerary without a renderer. Presentation follows the stages in the UI.
function tour(w: World, s: Game, b: Bot) {
  const p = w.planets[0]
  const next = (stage: Bot['stage'], seconds: number, message: string) => {
    b.stage = stage
    b.message = message
    b.due = s.tick + seconds * HZ
  }
  switch (b.stage) {
    case 'depart':
      s.target = p.id
      s.auto = true
      return next('approach', 4, 'Course set for ' + p.name)
    case 'approach':
      return next('aboard', 3, 'Checking in with the crew')
    case 'aboard':
      return next('greeting', 11, 'A message from Haven Port')
    case 'greeting':
      return next('radio', 19, 'The missing courier')
    case 'radio':
      return next('descent', 3, 'Approaching the landing beacon')
    case 'descent':
      if (land(w, s)) next('valley', 8, 'Touchdown on ' + p.name)
      return
    case 'valley':
      return next('walk', 7, 'Exploring the settlement')
    case 'walk':
      if (liftoff(w, s, w.systems[0].stations[0].id)) next('cruise', 0, 'Returning to orbit')
  }
}
