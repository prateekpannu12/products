import type { Good, System, Hull, Shock } from '../sim/schema.ts'

export const goods: Good[] = [
  { id: 'grain', name: 'Grain', base: 32, color: '#ffcc74', symbol: 'grain' },
  { id: 'water', name: 'Water', base: 47, color: '#61d9ff', symbol: 'drop' },
  { id: 'iron', name: 'Iron ore', base: 57, color: '#eca582', symbol: 'ore' },
  { id: 'cells', name: 'Power cells', base: 79, color: '#f3df6c', symbol: 'bolt' },
  { id: 'poly', name: 'Polymers', base: 94, color: '#cbacfa', symbol: 'poly' },
  { id: 'meds', name: 'Medicine', base: 116, color: '#65edbe', symbol: 'cross' },
  { id: 'chips', name: 'Microchips', base: 142, color: '#85bfff', symbol: 'chip' },
  { id: 'spice', name: 'Solar spice', base: 166, color: '#ff9462', symbol: 'sun' },
  { id: 'tools', name: 'Machinery', base: 195, color: '#adc3dd', symbol: 'gear' },
  { id: 'silk', name: 'Star silk', base: 225, color: '#f29acd', symbol: 'silk' },
  { id: 'crystal', name: 'Prisms', base: 278, color: '#91e6f1', symbol: 'gem' },
  { id: 'cores', name: 'Flux cores', base: 340, color: '#b79fff', symbol: 'core' },
]

export const home: System = {
  id: 'solis',
  name: 'Solis',
  map: [22, 56],
  palette: ['#eeb56d', '#cb6135', '#733340'],
  stations: [
    {
      id: 'haven',
      name: 'Haven Port',
      type: 'Agriculture',
      model: 'wheel',
      color: '#73edcd',
      position: [0, 0, 0],
      supplies: ['grain', 'water', 'spice', 'silk'],
      needs: ['iron', 'tools', 'cells', 'meds'],
    },
    {
      id: 'cinder',
      name: 'Cinder Forge',
      type: 'Mining',
      model: 'forge',
      color: '#ffab63',
      position: [2640, 380, -1840],
      supplies: ['iron', 'cells', 'crystal'],
      needs: ['water', 'grain', 'chips', 'silk'],
    },
    {
      id: 'luma',
      name: 'Luma Spire',
      type: 'Research',
      model: 'spire',
      color: '#aaabff',
      position: [-1550, -190, -3130],
      supplies: ['chips', 'meds', 'poly', 'tools'],
      needs: ['spice', 'crystal', 'cells', 'cores'],
    },
  ],
}

export const starter: Hull = {
  id: 'swift',
  name: 'Kestrel',
  model: 'kestrel',
  role: 'Light freighter',
  hold: 12,
  speed: 208,
  value: 0,
}

export const events: Shock[] = [
  {
    name: 'Drought',
    goods: ['water', 'grain'],
    multiplier: 1.69,
    text: 'Reservoirs are running low. Relief ships are standing by.',
  },
  {
    name: 'Mining strike',
    goods: ['iron', 'crystal'],
    multiplier: 1.64,
    text: 'The miners have walked out. Ore shipments are on hold.',
  },
  {
    name: 'New deposit',
    goods: ['iron', 'crystal', 'cores'],
    multiplier: 0.58,
    text: 'A survey crew struck a rich vein in the outer belt.',
  },
  {
    name: 'Grid failure',
    goods: ['cells', 'tools', 'cores'],
    multiplier: 1.62,
    text: 'An overloaded reactor has triggered emergency orders.',
  },
  {
    name: 'Foundry surplus',
    goods: ['tools', 'chips', 'poly'],
    multiplier: 0.62,
    text: 'A factory expansion has filled the local warehouses.',
  },
  {
    name: 'Festival',
    goods: ['spice', 'silk'],
    multiplier: 1.72,
    text: 'The lantern fleet is in port for the solstice.',
  },
  {
    name: 'Record harvest',
    goods: ['grain', 'spice', 'silk'],
    multiplier: 0.6,
    text: 'Orbital farms delivered a bumper crop this cycle.',
  },
  {
    name: 'Rescue convoy',
    goods: ['meds', 'water', 'poly'],
    multiplier: 0.56,
    text: 'New supplies arrived ahead of the expected relief effort.',
  },
]
