// On-foot movement shared by the ship cabin and planet surfaces. Fixed 30 Hz steps.
import type { Planet, Spot } from './schema.ts'
import { clamp, HZ } from './state.ts'

export type Walker = { x: number; z: number; heading: number; speed: number; phase: number }
export type Box = [number, number, number, number]
export type Disc = [number, number, number]
export type Area = { bounds: Box; boxes: Box[]; discs: Disc[] }
export const BODY = 0.3

export const walker = (x: number, z: number, heading = 0): Walker => ({ x, z, heading, speed: 0, phase: 0 })

export function blocked(a: Area, x: number, z: number) {
  const [x0, z0, x1, z1] = a.bounds
  if (x < x0 || x > x1 || z < z0 || z > z1) return true
  for (const [a0, b0, a1, b1] of a.boxes)
    if (x > a0 - BODY && x < a1 + BODY && z > b0 - BODY && z < b1 + BODY) return true
  for (const [cx, cz, r] of a.discs) if (Math.hypot(x - cx, z - cz) < r + BODY) return true
  return false
}

// Input is a screen-space direction: +x right, +z towards the viewer. Length <= 1.
export function step(a: Area, m: Walker, ix: number, iz: number, top: number) {
  const len = Math.hypot(ix, iz)
  const k = len > 1 ? 1 / len : 1
  const want = Math.min(1, len) * top
  m.speed += clamp(want - m.speed, (-top * 6) / HZ, (top * 4) / HZ)
  if (len > 0.05) {
    const goal = Math.atan2(ix, -iz)
    const turn = Math.atan2(Math.sin(goal - m.heading), Math.cos(goal - m.heading))
    m.heading += clamp(turn, -9 / HZ, 9 / HZ)
  }
  const dx = len > 0.05 ? ix * k : Math.sin(m.heading),
    dz = len > 0.05 ? iz * k : -Math.cos(m.heading)
  const d = m.speed / HZ
  const nx = m.x + dx * d,
    nz = m.z + dz * d
  if (!blocked(a, nx, m.z)) m.x = nx
  if (!blocked(a, m.x, nz)) m.z = nz
  m.phase += (m.speed / HZ) * 2.6
  return m
}

// Steering toward a point. Returns an input vector that stops on arrival.
export function seek(m: Walker, x: number, z: number, stop = 0.5) {
  const dx = x - m.x,
    dz = z - m.z
  const d = Math.hypot(dx, dz)
  if (d < stop) return { x: 0, z: 0, d }
  const k = Math.min(1, (d - stop) / 1.2 + 0.25) / d
  return { x: dx * k, z: dz * k, d }
}

// Breadth-first search on a grid. Returns waypoints from (x, z) to near (tx, tz).
export function route(a: Area, x: number, z: number, tx: number, tz: number, cell = 0.25) {
  const [x0, z0, x1, z1] = a.bounds
  const cols = Math.floor((x1 - x0) / cell) + 1,
    rows = Math.floor((z1 - z0) / cell) + 1
  const index = (cx: number, cz: number) => cz * cols + cx
  const at = (i: number): [number, number] => [x0 + (i % cols) * cell, z0 + Math.floor(i / cols) * cell]
  const snap = (px: number, pz: number) =>
    index(clamp(Math.round((px - x0) / cell), 0, cols - 1), clamp(Math.round((pz - z0) / cell), 0, rows - 1))
  const start = snap(x, z)
  const prev = new Int32Array(cols * rows).fill(-1)
  prev[start] = start
  const queue = [start]
  let best = start,
    gap = Infinity
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q]
    const [px, pz] = at(i)
    const d = Math.hypot(px - tx, pz - tz)
    if (d < gap) {
      gap = d
      best = i
      if (d < cell) break
    }
    const cx = i % cols,
      cz = Math.floor(i / cols)
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx,
        nz = cz + dz
      if (nx < 0 || nz < 0 || nx >= cols || nz >= rows) continue
      const j = index(nx, nz)
      if (prev[j] !== -1) continue
      const [wx, wz] = at(j)
      if (blocked(a, wx, wz)) continue
      prev[j] = i
      queue.push(j)
    }
  }
  const path: [number, number][] = []
  for (let i = best; i !== start; i = prev[i]) path.push(at(i))
  path.reverse()
  // Keep every fourth point; the walker smooths the rest.
  return path.filter((_, i) => i % 4 === 3 || i === path.length - 1)
}

export function reach(spot: Spot) {
  return spot.kind === 'feature' || spot.kind === 'ship' ? 2.2 : 1.9
}
export function nearest<T extends Spot>(spots: T[], m: Walker) {
  let best: T | null = null,
    gap = Infinity
  for (const spot of spots) {
    const d = Math.hypot(spot.at[0] - m.x, spot.at[1] - m.z)
    if (d <= reach(spot) && d < gap) {
      best = spot
      gap = d
    }
  }
  return best
}

// Scenery and collision for a planet surface. Deterministic per planet so the
// renderer and the walking rules agree without sharing state.
export type Prop = { model: string; x: number; z: number; r: number; scale: number; turn: number }
const footprint: Record<string, number> = {
  dome: 3.7,
  greenhouse: 0,
  mast: 1.0,
  pad: 0,
  lantern: 0.3,
  crates: 1.1,
  tree: 0.6,
  bush: 1.0,
  boulder: 1.1,
}
export const EXTENT = 62
export function scenery(p: Planet): Prop[] {
  let seed = [...p.id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) >>> 0
  const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const props: Prop[] = []
  for (const spot of p.spots)
    if (spot.kind === 'feature' && spot.model)
      props.push({ model: spot.model, x: spot.at[0], z: spot.at[1], r: footprint[spot.model] ?? 0.8, scale: 1, turn: 0 })
  const clear = (x: number, z: number, gap: number) =>
    Math.hypot(x, z) > 13 &&
    p.spots.every((s) => Math.hypot(s.at[0] - x, s.at[1] - z) > gap + 2.5) &&
    props.every((q) => Math.hypot(q.x - x, q.z - z) > q.r + gap + 1.2)
  const kinds = ['tree', 'tree', 'bush', 'boulder', 'tree', 'bush']
  for (let i = 0; props.length < 70 && i < 800; i++) {
    const x = (rnd() * 2 - 1) * (EXTENT + 30),
      z = (rnd() * 2 - 1) * (EXTENT + 30)
    const model = kinds[Math.floor(rnd() * kinds.length)]
    const scale = 0.8 + rnd() * 0.7
    const r = footprint[model] * scale
    if (clear(x, z, r)) props.push({ model, x, z, r, scale, turn: rnd() * 6.28 })
  }
  return props
}
export function surfaceArea(p: Planet): Area {
  const discs: Disc[] = scenery(p)
    .filter((q) => q.r > 0)
    .map((q) => [q.x, q.z, q.r])
  // Parked ship: wings and hull around the pad centre.
  discs.push([0, 0, 4.6])
  const boxes: Box[] = p.spots
    .filter((s) => s.model === 'greenhouse')
    .map((s) => [s.at[0] - 1.7, s.at[1] - 3.1, s.at[0] + 1.7, s.at[1] + 3.1])
  return { bounds: [-EXTENT, -EXTENT, EXTENT, EXTENT], boxes, discs }
}
