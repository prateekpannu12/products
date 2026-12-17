// Pure input types. Screen, device, storage and rendering concerns stay outside sim/.
export type Vec = [number, number, number]
export type Good = { id: string; name: string; base: number; color: string; symbol: string }
export type Station = {
  id: string
  name: string
  type: string
  model: string
  position: Vec
  supplies: string[]
  needs: string[]
  color: string
}
export type System = {
  id: string
  name: string
  map: [number, number]
  palette: [string, string, string]
  stations: Station[]
}
export type Hull = {
  id: string
  name: string
  model: string
  hold: number
  speed: number
  value: number
  role: string
}
export type Shock = { name: string; goods: string[]; multiplier: number; text: string }
export type World = {
  demo: boolean
  systems: System[]
  goods: Good[]
  ships: Hull[]
  events: Shock[]
  racks: { cost: number; extra: number }[]
  drives: { cost: number; extra: number }[]
  start: number
  goal: number
  tank: number
  fuelRate: number
  cap: number
}

export function validate(w: World): World {
  function check(ok: unknown, message: string): asserts ok {
    if (!ok) throw new Error('Invalid world data · ' + message)
  }
  const ids = new Set<string>()
  function item(v: { id: string; name: string }) {
    check(
      typeof v.name === 'string' &&
        v.name.trim().length &&
        /^[a-z][a-z0-9-]*$/.test(v.id) &&
        !ids.has(v.id),
      'duplicate or missing id/name ' + v.id,
    )
    ids.add(v.id)
  }
  const positive = (n: number) => Number.isSafeInteger(n) && n > 0
  const color = (x: string) => /^#[0-9a-f]{6}$/i.test(x)
  const known = (id: string) => w.goods.some((g) => g.id === id)
  check(
    typeof w.demo === 'boolean' &&
      [w.tank, w.start, w.goal, w.cap, w.fuelRate].every(positive) &&
      w.goal > w.start,
    'limits',
  )
  check(
    w.goods.length >= 10 &&
      w.events.length >= 3 &&
      w.ships.length &&
      w.systems.length === (w.demo ? 1 : 3),
    'size',
  )
  for (const g of w.goods) {
    item(g)
    check(positive(g.base) && color(g.color) && !!g.symbol, 'commodity ' + g.id)
  }
  for (const h of w.ships) {
    item(h)
    check(
      [h.hold, h.speed].every(positive) &&
        h.hold <= w.cap &&
        Number.isSafeInteger(h.value) &&
        h.value >= 0 &&
        !!h.role &&
        !!h.model,
      'ship ' + h.id,
    )
  }
  check(w.ships[0].value === 0, 'starter hull')
  for (const level of [...w.racks, ...w.drives])
    check(positive(level.cost) && positive(level.extra), 'upgrade')
  for (const system of w.systems) {
    item(system)
    check(
      system.map.length === 2 &&
        system.map.every((n) => Number.isFinite(n) && n > 0 && n < 100) &&
        system.stations.length === 3 &&
        system.palette.length === 3 &&
        system.palette.every(color),
      'system ' + system.id,
    )
    for (const s of system.stations) {
      item(s)
      const list = [...s.supplies, ...s.needs]
      check(
        !!s.type &&
          !!s.model &&
          color(s.color) &&
          s.position.length === 3 &&
          s.position.every(Number.isFinite),
        'port ' + s.id,
      )
      check(
        s.supplies.length && s.needs.length && list.every(known) && new Set(list).size === list.length,
        'market ' + s.id,
      )
      check(
        system.stations.every(
          (other) =>
            other === s || Math.hypot(...other.position.map((p, i) => p - s.position[i])) > 1000,
        ),
        'overlapping ports',
      )
    }
  }
  for (const e of w.events) {
    check(
      e.goods.length &&
        e.goods.every(known) &&
        e.name &&
        e.text &&
        Number.isFinite(e.multiplier) &&
        e.multiplier > 0 &&
        e.multiplier !== 1,
      'news ' + e.name,
    )
  }
  return w
}
