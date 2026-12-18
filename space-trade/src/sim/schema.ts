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

// On-foot places. Coordinates are metres on the ground plane: x right, z towards the viewer.
export type Spot = {
  id: string
  kind: 'gather' | 'npc' | 'parcel' | 'ship' | 'feature'
  name: string
  at: [number, number]
  model?: string
  good?: string
  qty?: number
  person?: string
  verb?: string
}
export type Errand = {
  id: string
  giver: string
  title: string
  brief: string
  parcels: string[]
  reward: number
  done: string
}
export type Planet = {
  id: string
  name: string
  system: string
  // Orbital beacon in flight space, and the globe it hangs above.
  position: Vec
  globe: Vec
  radius: number
  // ocean, lowland, highland, sky
  palette: [string, string, string, string]
  color: string
  blurb: string
  terrain?: 'valley' | 'coast' | 'ember'
  spots: Spot[]
  errand: Errand
}
export type Site = {
  id: string
  system: string
  kind: 'derelict' | 'anomaly' | 'distress'
  name: string
  color: string
  position: Vec
  blurb: string
  goods: string[]
  reward: number
  flag: string
}
// Anything the flight computer can aim at: a port, a planet beacon or a point of interest.
export type Mark = { id: string; name: string; color: string; position: Vec }
export type Person = { id: string; name: string; role: string; color: string; idle: string[]; model?: string }
export type Choice = { text: string; reply: string; heart?: number; sets?: string[] }
export type Line = { who: string; text: string; choices?: Choice[] }
export type Scene = {
  id: string
  chapter: number
  // Where the scene plays: talk to a person, use the comms desk, or arrive somewhere.
  where: string
  hint: string
  needs: string[]
  trips?: number
  worth?: number
  romance?: boolean
  // Affection gates for the romance payoff: at least `heart`, or below `below`.
  heart?: number
  below?: number
  // Starting this scene hands the player the landed planet's errand.
  errand?: boolean
  sets: string[]
  lines: Line[]
}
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
  planets: Planet[]
  sites: Site[]
  people: Person[]
  scenes: Scene[]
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
  const goodsOk = (list: string[]) => list.every(known)
  for (const p of w.planets) {
    item(p)
    check(
      w.systems.some((sys) => sys.id === p.system) &&
        p.palette.every(color) &&
        color(p.color) &&
        p.radius > 0 &&
        [...p.position, ...p.globe].every(Number.isFinite),
      'planet ' + p.id,
    )
    for (const spot of p.spots) {
      check(
        /^[a-z][a-z0-9-]*$/.test(spot.id) &&
          spot.at.every(Number.isFinite) &&
          (spot.kind !== 'gather' || (!!spot.good && known(spot.good) && positive(spot.qty ?? 0))) &&
          (spot.kind !== 'npc' || w.people.some((x) => x.id === spot.person)),
        'spot ' + p.id + '/' + spot.id,
      )
    }
    check(
      p.errand.parcels.every((id) => p.spots.some((x) => x.id === id && x.kind === 'parcel')) &&
        p.spots.some((x) => x.kind === 'npc' && x.person === p.errand.giver) &&
        positive(p.errand.reward),
      'errand ' + p.id,
    )
  }
  for (const site of w.sites) {
    item(site)
    check(
      w.systems.some((sys) => sys.id === site.system) &&
        goodsOk(site.goods) &&
        site.reward >= 0 &&
        color(site.color) &&
        site.position.every(Number.isFinite),
      'site ' + site.id,
    )
  }
  const scenes = new Set<string>()
  for (const sc of w.scenes) {
    check(!scenes.has(sc.id) && sc.lines.length > 0, 'scene ' + sc.id)
    scenes.add(sc.id)
    for (const line of sc.lines)
      check(line.who === 'you' || w.people.some((x) => x.id === line.who), 'speaker ' + line.who)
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
