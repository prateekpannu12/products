import type { Mark, Station, Vec, World } from './schema.ts'

export const HZ = 30
export const RANGE = 340
export const LIMIT = 200
export const HISTORY = 24
export const NEWS_TICKS = 85 * HZ
export type Inventory = { qty: number; cost: number }
export type Listing = { stock: number; normal: number; history: number[]; factor: number }
export type Bulletin = { port: string; good: string; kind: number; at: number }
export type Game = {
  version: 1
  demo: boolean
  seed: number
  tick: number
  due: number
  markets: Record<string, Record<string, Listing>>
  news: Bulletin[]
  credits: number
  fuel: number
  hold: Record<string, Inventory>
  ship: number
  rack: number
  drive: number
  dock: string | null
  system: string
  target: string
  pos: Vec
  yaw: number
  pitch: number
  bank: number
  auto: boolean
  speed: number
  throttle: number
  warp: number
  trips: number
  sold: number
  earnings: number
  completed: boolean
  // Expansion state. Older saves gain defaults on restore.
  landed: string | null
  cool: Record<string, number>
  tale: Tale
}
export type Tale = {
  flags: string[]
  seen: string[]
  heart: number
  romance: boolean
  errand: string | null
  carried: string[]
}
export const newTale = (): Tale => ({
  flags: [],
  seen: [],
  heart: 0,
  romance: true,
  errand: null,
  carried: [],
})
export type Controls = { yaw: number; pitch: number; power: number; boost: boolean; brake: boolean }

export function clamp(x: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, x))
}
export function random(s: Pick<Game, 'seed'>) {
  // Full-period 32-bit LCG. The state is part of the save so a replay sees the same news.
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0
  return s.seed / 4294967296
}
export const distance = (a: Vec, b: Vec) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])
export const ports = (w: World) => w.systems.flatMap((s) => s.stations)
export const systemOf = (w: World, id: string) =>
  w.systems.find((sys) => sys.stations.some((s) => s.id === id))!
export const local = (w: World, s: Game) => w.systems.find((sys) => sys.id === s.system)!
export const marks = (w: World, system: string): Mark[] => [
  ...w.systems.find((sys) => sys.id === system)!.stations,
  ...w.planets.filter((p) => p.system === system),
  ...w.sites.filter((p) => p.system === system),
]
export const target = (w: World, s: Game) => marks(w, s.system).find((p) => p.id === s.target)!
export const isPort = (w: World, s: Game, id = s.target) => local(w, s).stations.some((p) => p.id === id)
export const planet = (w: World, id: string | null) => w.planets.find((p) => p.id === id)
export const station = (w: World, id: string) => systemOf(w, id).stations.find((p) => p.id === id)!
export const cargo = (s: Game) => Object.values(s.hold).reduce((n, item) => n + item.qty, 0)
const extra = (list: { extra: number }[], level: number) =>
  list.slice(0, level).reduce((n, l) => n + l.extra, 0)
export const capacity = (w: World, s: Game) =>
  Math.min(w.cap, w.ships[s.ship].hold + extra(w.racks, s.rack))
export const speed = (w: World, s: Game) => w.ships[s.ship].speed + extra(w.drives, s.drive)
export const worth = (w: World, s: Game) =>
  s.credits +
  Object.values(s.hold).reduce((n, item) => n + item.cost, 0) +
  w.ships[s.ship].value +
  [...w.racks.slice(0, s.rack), ...w.drives.slice(0, s.drive)].reduce((n, l) => n + l.cost, 0)

export function normalStock(p: Station, id: string) {
  return p.supplies.includes(id) ? 119 : p.needs.includes(id) ? 28 : 68
}
