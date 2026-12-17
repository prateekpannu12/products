// The Kestrel's cabin, matching blender/scenes.py (Blender y becomes -z here).
// Bow and windscreen at -z, open stern towards the camera at +z.
import type { Spot } from '../sim/schema.ts'
import type { Area } from '../sim/walk.ts'

export const cabinArea: Area = {
  bounds: [-2.95, -5.75, 2.95, 5.75],
  boxes: [
    [-3.4, -7.2, 3.4, -5.85], // console row
    [-1.33, -5.45, -0.57, -4.62], // seats
    [0.57, -5.45, 1.33, -4.62],
    [1.9, -1.5, 3.3, 0.8], // bunk
    [-2.36, 0.86, -1.04, 1.74], // galley table
    [1.19, 2.59, 2.95, 5.45], // cargo stacks
    [-3.3, -2.2, -2.62, -0.6], // comms desk
    [-1.86, 5.08, -1.14, 5.52], // reactor panel
  ],
  discs: [
    [0, -3.1, 0.85], // nav table
    [-2.3, 4.55, 0.62], // reactor
  ],
}
export type CabinSpot = Spot & { label: string }
export const cabinSpots: CabinSpot[] = [
  { id: 'helm', kind: 'feature', name: 'Helm', at: [-0.95, -4.05], verb: 'Take', label: 'the helm' },
  { id: 'nav', kind: 'feature', name: 'Nav table', at: [0, -1.75], verb: 'Use', label: 'the nav table' },
  { id: 'comms', kind: 'feature', name: 'Comms desk', at: [-2.05, -1.4], verb: 'Use', label: 'the comms desk' },
  { id: 'bunk', kind: 'feature', name: 'Bunk', at: [1.4, -0.35], verb: 'Rest in', label: 'the bunk' },
  { id: 'cargo', kind: 'feature', name: 'Cargo terminal', at: [2.35, 2.1], verb: 'Check', label: 'the hold' },
  { id: 'airlock', kind: 'feature', name: 'Airlock', at: [2.35, 1.05], verb: 'Use', label: 'the airlock' },
]
// Juno's stations: by the reactor, at the galley table and at the windscreen.
export const junoPosts: Record<string, [number, number, number]> = {
  reactor: [-1.45, 4.1, -2.4],
  galley: [-1.1, 0.35, -2.6],
  window: [0.9, -3.9, 0],
}
export const cabinStart: [number, number, number] = [0.9, 1.6, 0]
