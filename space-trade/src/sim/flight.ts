import type { Vec, World } from './schema.ts'
import { marketTick } from './market.ts'
import {
  capacity,
  cargo,
  HISTORY,
  LIMIT,
  normalStock,
  clamp,
  distance,
  HZ,
  isPort,
  local,
  marks,
  newTale,
  planet,
  ports,
  RANGE,
  speed,
  station,
  systemOf,
  target,
  type Controls,
  type Game,
} from './state.ts'

export const WARP = 3 * HZ
export const IDLE: Controls = { yaw: 0, pitch: 0, power: 0, boost: false, brake: false }

export function leg(w: World, from: string, to: string) {
  const a = systemOf(w, from),
    b = systemOf(w, to)
  if (!a || !b || from === to) return null
  const jump = a !== b
  const span = jump ? 4200 : distance(station(w, from).position, station(w, to).position)
  const fuel = jump
    ? Math.ceil(10 + Math.hypot(a.map[0] - b.map[0], a.map[1] - b.map[1]) * 0.46)
    : Math.ceil(span / 460)
  return { fuel, span, jump }
}
export function launch(w: World, s: Game, to: string, auto = true) {
  if (!s.dock) return false
  const travel = leg(w, s.dock, to)
  if (!travel || s.fuel < travel.fuel) return false
  const src = station(w, s.dock),
    dst = station(w, to)
  s.fuel -= travel.fuel
  s.system = systemOf(w, to).id
  s.target = to
  if (travel.jump) {
    s.pos = [dst.position[0], dst.position[1] - 180, dst.position[2] + travel.span]
    s.warp = WARP
  } else {
    // Leave from the side of the station that faces the chosen port.
    s.pos = src.position.map((x, i) => x + (365 * (dst.position[i] - x)) / travel.span) as Vec
  }
  s.dock = null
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
export function inRange(w: World, s: Game) {
  if (s.dock || s.warp) return null
  return local(w, s).stations.find((p) => distance(p.position, s.pos) <= RANGE) ?? null
}
export function dock(w: World, s: Game) {
  const p = inRange(w, s)
  if (!p) return false
  s.dock = p.id
  s.target = p.id
  s.auto = false
  s.throttle = 0
  s.speed = 0
  s.bank = 0
  return true
}
export function aimAt(w: World, s: Game, id: string) {
  if (s.dock || s.warp || s.landed || !marks(w, s.system).some((p) => p.id === id)) return false
  s.target = id
  return true
}
export function bearing(from: Vec, to: Vec) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    dz = to[2] - from[2]
  return { yaw: Math.atan2(dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }
}
const angle = (v: number) => Math.atan2(Math.sin(v), Math.cos(v))

// Integrate at a fixed 30 Hz. The caller owns wall-clock pacing and pause.
export function tick(w: World, s: Game, input: Controls = IDLE) {
  s.tick++
  marketTick(w, s)
  if (s.dock || s.landed) return
  if (s.warp > 0) {
    s.warp--
    return
  }
  if (input.brake || input.boost || input.power || input.yaw || input.pitch) s.auto = false
  const top = speed(w, s),
    dest = target(w, s)
  let yaw = input.yaw,
    pitch = input.pitch
  if (distance(s.pos, [0, 0, 0]) > 16500) s.auto = true
  if (s.auto) {
    const aim = bearing(s.pos, dest.position)
    const dy = angle(aim.yaw - s.yaw),
      dp = aim.pitch - s.pitch
    const range = distance(s.pos, dest.position)
    yaw = clamp((dy * HZ) / 1.65, -1, 1)
    pitch = clamp((dp * HZ) / 1.25, -1, 1)
    const alignment = clamp(1 - Math.hypot(dy, dp), 0, 1)
    if (isPort(w, s)) {
      s.throttle = alignment * clamp((range - 155) / top, 0.16, 1)
      if (range < 224) {
        dock(w, s)
        return
      }
    } else {
      // Planets and points of interest: hold station inside interaction range.
      s.throttle = range < 230 ? 0 : alignment * clamp((range - 200) / top, 0.12, 1)
      if (range < 230) {
        yaw = pitch = 0
        if (s.speed < 1) s.auto = false
      }
    }
  } else s.throttle = input.brake ? 0 : clamp(s.throttle + (input.power * 1.1) / HZ, 0, 1)
  s.yaw = angle(s.yaw + (yaw * 1.65) / HZ)
  s.pitch = clamp(s.pitch + (pitch * 1.25) / HZ, -Math.PI / 2, Math.PI / 2)
  s.bank += (-yaw * 0.66 - s.bank) * 0.14
  const desired = input.boost ? top * 1.54 : s.throttle * top
  s.speed += clamp(desired - s.speed, (-top * (input.brake ? 2.2 : 1.25)) / HZ, (top * 0.69) / HZ)
  const advance = s.speed / HZ
  const horizontal = advance * Math.cos(s.pitch)
  s.pos[0] += Math.sin(s.yaw) * horizontal
  s.pos[1] += Math.sin(s.pitch) * advance
  s.pos[2] -= Math.cos(s.yaw) * horizontal
  // Docking fields catch a manually piloted ship, even on a fast approach.
  for (const p of local(w, s).stations) {
    const d = distance(s.pos, p.position)
    if (d < 145) {
      s.pos = s.pos.map(
        (x, i) => p.position[i] + ((x - p.position[i]) * 145) / Math.max(0.001, d),
      ) as Vec
      s.speed = 0
      s.throttle = 0
      if (!s.auto) s.target = p.id
    }
  }
}

export function restore(w: World, json: string | null): Game | null {
  // Recheck storage against the active data set, including edition limits.
  if (!json) return null
  try {
    const s: Game = JSON.parse(json)
    const nat = (val: number, max = Number.MAX_SAFE_INTEGER) =>
      Number.isSafeInteger(val) && val >= 0 && val <= max
    if (s && s.landed === undefined && s.cool === undefined && s.tale === undefined) {
      s.landed = null
      s.cool = {}
      s.tale = newTale()
    }
    if (!s || s.version !== 1 || s.demo !== w.demo || !local(w, s) || !target(w, s)) return null
    const t = s.tale
    const strings = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === 'string')
    if (
      !t ||
      !strings(t.flags) ||
      !strings(t.seen) ||
      !strings(t.carried) ||
      !nat(t.heart, 100) ||
      typeof t.romance !== 'boolean' ||
      !(t.errand === null || w.planets.some((p) => p.errand.id === t.errand)) ||
      !s.cool ||
      typeof s.cool !== 'object' ||
      !Object.values(s.cool).every((n) => nat(n))
    )
      return null
    if (s.landed !== null) {
      const p = planet(w, s.landed)
      if (!p || p.system !== s.system || s.dock || s.warp || distance(s.pos, p.position) > RANGE)
        return null
    }
    if (
      s.dock !== null &&
      (s.dock !== s.target || s.warp || distance(s.pos, target(w, s).position) > RANGE)
    )
      return null
    if (
      !nat(s.tick) ||
      !nat(s.seed, 0xffffffff) ||
      !nat(s.credits) ||
      !nat(s.fuel, w.tank) ||
      !nat(s.ship, w.ships.length - 1) ||
      !nat(s.rack, w.racks.length) ||
      !nat(s.drive, w.drives.length) ||
      !nat(s.due) ||
      !nat(s.warp, WARP) ||
      !nat(s.trips) ||
      !nat(s.sold) ||
      !Number.isSafeInteger(s.earnings)
    )
      return null
    if (
      !Array.isArray(s.pos) ||
      s.pos.length !== 3 ||
      !s.pos.every(Number.isFinite) ||
      distance(s.pos, [0, 0, 0]) > 18000 ||
      ![s.yaw, s.pitch, s.bank, s.throttle, s.speed].every(Number.isFinite) ||
      Math.abs(s.pitch) > Math.PI / 2 ||
      s.throttle < 0 ||
      s.throttle > 1 ||
      s.speed < 0 ||
      s.speed > speed(w, s) * 1.55 ||
      typeof s.completed !== 'boolean' ||
      typeof s.auto !== 'boolean'
    )
      return null
    if (
      Object.keys(s.hold).length !== w.goods.length ||
      Object.keys(s.markets).length !== ports(w).length
    )
      return null
    for (const g of w.goods) {
      const h = s.hold[g.id]
      if (!nat(h.qty) || !nat(h.cost) || (!h.qty && h.cost)) return null
      for (const p of ports(w)) {
        const l = s.markets[p.id][g.id]
        if (
          !Array.isArray(l.history) ||
          l.history.length !== HISTORY ||
          !l.history.every((n) => nat(n) && n > 0) ||
          !Number.isFinite(l.stock) ||
          l.stock < 0 ||
          l.stock > LIMIT ||
          l.normal !== normalStock(p, g.id) ||
          !Number.isFinite(l.factor) ||
          l.factor < 0.5 ||
          l.factor > 2
        )
          return null
      }
    }
    if (
      cargo(s) > capacity(w, s) ||
      !Array.isArray(s.news) ||
      s.news.length > 12 ||
      s.news.some(
        (n) =>
          !nat(n.at, s.tick) ||
          !nat(n.kind, w.events.length - 1) ||
          !systemOf(w, n.port) ||
          !w.events[n.kind].goods.includes(n.good),
      )
    )
      return null
    return s
  } catch {
    return null
  }
}
