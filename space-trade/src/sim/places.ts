// Planets, points of interest and on-foot errands. Pure rules, no rendering.
import type { Vec, World } from './schema.ts'
import {
  capacity,
  cargo,
  distance,
  HZ,
  local,
  planet,
  random,
  RANGE,
  type Game,
} from './state.ts'
import { bearing } from './flight.ts'

export const REGROW = 150 * HZ
export const SITE_COOLDOWN = 240 * HZ

// The planet beacon or point of interest the ship is holding near, if any.
export function nearby(w: World, s: Game) {
  if (s.dock || s.warp || s.landed) return null
  const list = [...w.planets, ...w.sites].filter((p) => p.system === s.system)
  return list.find((p) => distance(p.position, s.pos) <= RANGE) ?? null
}
export function land(w: World, s: Game) {
  const p = nearby(w, s)
  if (!p || !w.planets.includes(p as never)) return false
  s.landed = p.id
  s.target = p.id
  s.pos = [...p.position] as Vec
  s.auto = false
  s.speed = 0
  s.throttle = 0
  s.bank = 0
  // Settlers top up a near-empty tank so nobody is stranded on the surface.
  const climb = Math.min(...local(w, s).stations.map((x) => ascent(w, s, x.id)!.fuel))
  s.fuel = Math.max(s.fuel, Math.min(w.tank, climb))
  return true
}
export function ascent(w: World, s: Game, to: string) {
  const p = planet(w, s.landed)
  const port = local(w, s).stations.find((x) => x.id === to)
  if (!p || !port) return null
  const span = distance(p.position, port.position)
  return { fuel: Math.ceil(span / 460) + 2, span }
}
export function liftoff(w: World, s: Game, to: string, auto = true) {
  const p = planet(w, s.landed)
  const trip = ascent(w, s, to)
  if (!p || !trip || s.fuel < trip.fuel) return false
  const dst = local(w, s).stations.find((x) => x.id === to)!
  s.fuel -= trip.fuel
  s.landed = null
  s.target = to
  s.pos = p.position.map((x, i) => x + (120 * (dst.position[i] - x)) / trip.span) as Vec
  s.auto = auto
  s.throttle = 0.72
  s.speed = 60
  s.bank = 0
  const aim = bearing(s.pos, dst.position)
  s.yaw = aim.yaw
  s.pitch = aim.pitch
  s.trips++
  return true
}
export const ready = (s: Game, key: string) => (s.cool[key] ?? 0) <= s.tick

// Load what the crew can carry from a resource spot. Field goods enter the hold at zero cost.
export function gather(w: World, s: Game, spotId: string) {
  const p = planet(w, s.landed)
  const spot = p?.spots.find((x) => x.id === spotId && x.kind === 'gather')
  if (!p || !spot) return null
  const key = p.id + '/' + spot.id
  if (!ready(s, key)) return { qty: 0, good: spot.good!, wait: Math.ceil((s.cool[key] - s.tick) / HZ) }
  const qty = Math.min(spot.qty!, capacity(w, s) - cargo(s))
  if (qty <= 0) return { qty: 0, good: spot.good!, wait: 0 }
  s.hold[spot.good!].qty += qty
  s.cool[key] = s.tick + REGROW
  return { qty, good: spot.good!, wait: 0 }
}

export function errandOf(w: World, s: Game) {
  const p = planet(w, s.landed)
  return p && s.tale.errand === p.errand.id ? p.errand : null
}
export function startErrand(w: World, s: Game) {
  const p = planet(w, s.landed)
  if (!p || s.tale.flags.includes(p.errand.done) || s.tale.errand === p.errand.id) return false
  s.tale.errand = p.errand.id
  s.tale.carried = []
  return true
}
export function pickUp(w: World, s: Game, spotId: string) {
  const e = errandOf(w, s)
  if (!e || !e.parcels.includes(spotId) || s.tale.carried.includes(spotId)) return false
  s.tale.carried.push(spotId)
  return true
}
export function finishErrand(w: World, s: Game) {
  const e = errandOf(w, s)
  if (!e || !e.parcels.every((id) => s.tale.carried.includes(id))) return 0
  s.credits += e.reward
  s.tale.flags.push(e.done)
  s.tale.errand = null
  s.tale.carried = []
  return e.reward
}

// Salvage a wreck, scan an anomaly or answer a distress call.
export function visitSite(w: World, s: Game) {
  const site = nearby(w, s)
  if (!site || !w.sites.includes(site as never)) return null
  const spot = w.sites.find((x) => x.id === site.id)!
  if (!ready(s, spot.id)) return { site: spot, good: null, qty: 0, credits: 0, wait: Math.ceil((s.cool[spot.id] - s.tick) / HZ) }
  const good = spot.goods[Math.floor(random(s) * spot.goods.length)] ?? null
  const qty = good ? Math.min(2 + Math.floor(random(s) * 3), capacity(w, s) - cargo(s)) : 0
  if (good && qty > 0) s.hold[good].qty += qty
  s.credits += spot.reward
  s.cool[spot.id] = s.tick + SITE_COOLDOWN
  if (!s.tale.flags.includes(spot.flag)) s.tale.flags.push(spot.flag)
  return { site: spot, good: qty > 0 ? good : null, qty: Math.max(0, qty), credits: spot.reward, wait: 0 }
}
