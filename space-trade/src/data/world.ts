import { validate, type World } from '../sim/schema.ts'
import { goods, home, starter, events } from './local.ts'
import { fleet, outer } from './outer.ts'
import { chapterOne, crew, solisPlanets, solisSites } from './tale.ts'
import { laterChapters, outerCast, outerPlanets, outerSites } from './saga.ts'

const common = { goods, events, start: 1400, tank: 100, fuelRate: 4, people: crew }

export function demoWorld(): World {
  return validate({
    ...common,
    demo: true,
    systems: [home],
    ships: [starter],
    racks: [],
    drives: [],
    cap: 12,
    goal: 12000,
    planets: solisPlanets,
    sites: solisSites,
    scenes: chapterOne,
  })
}
export function fullWorld(): World {
  return validate({
    ...common,
    demo: false,
    systems: [home, ...outer],
    ships: [starter, ...fleet],
    racks: [
      { cost: 2900, extra: 4 },
      { cost: 7300, extra: 6 },
      { cost: 14400, extra: 8 },
    ],
    drives: [
      { cost: 3400, extra: 45 },
      { cost: 8700, extra: 65 },
      { cost: 18200, extra: 80 },
    ],
    cap: 58,
    goal: 120000,
    people: [...crew, ...outerCast],
    planets: [...solisPlanets, ...outerPlanets],
    sites: [...solisSites, ...outerSites],
    scenes: [...chapterOne, ...laterChapters],
  })
}
