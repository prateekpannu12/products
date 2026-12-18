// On-foot screens: the Kestrel's cabin and planet surfaces, plus the dialogue panel.
import { cabinSpots } from '../data/cabin.ts'
import { ascent, errandOf, ready } from '../sim/places.ts'
import { capacity, cargo, local, planet, station, target, type Game } from '../sim/state.ts'
import { chapter, objective, sceneAt } from '../sim/story.ts'
import type { World } from '../sim/schema.ts'
import { button, hud, key, number, tag, watchBar, type Interface } from './common.ts'
import { icon } from './icons.ts'

export function status(w: World, s: Game) {
  if (s.dock) return 'Docked · ' + station(w, s.dock).name
  if (s.landed) return 'Landed · ' + planet(w, s.landed)!.name
  if (s.warp) return 'Jumping to ' + local(w, s).name
  return (s.auto ? 'Autopilot · ' : 'Drifting · ') + target(w, s).name
}

// The nearest usable thing, with the words for its button.
export function prompt(ui: Interface) {
  const { w, s } = ui
  if (!ui.spot) return null
  if (ui.spot === 'juno') return { verb: 'Talk to', name: 'Juno' }
  if (ui.inside) {
    const c = cabinSpots.find((x) => x.id === ui.spot)!
    if (c.id === 'helm' && s.landed) return { verb: 'Lift off from', name: planet(w, s.landed)!.name }
    if (c.id === 'airlock' && s.landed)
      return { verb: 'Step outside onto', name: planet(w, s.landed)!.name }
    if (c.id === 'airlock' && s.dock) return { verb: 'Step out to', name: 'the market' }
    return { verb: c.verb!, name: c.label }
  }
  const p = planet(w, s.landed)
  const spot = p?.spots.find((x) => x.id === ui.spot)
  if (!p || !spot) return null
  if (spot.kind === 'ship') return { verb: 'Board', name: w.ships[s.ship].name }
  if (spot.kind === 'gather' && !ready(s, p.id + '/' + spot.id))
    return { verb: 'Regrowing ·', name: spot.name }
  return { verb: spot.verb ?? 'Use', name: spot.name }
}

function objectiveCard(ui: Interface) {
  const { w, s } = ui
  if (ui.talk && s.tale.flags.includes('ending'))
    return '<div class="objective">' + tag('Solstice') + '<p>Forty vaults · Nine ports</p></div>'
  const next = objective(w, s)
  const ch = chapter(w, s)
  const text = next
    ? next.scene.hint
    : w.demo
      ? 'Chapter one complete. Keep trading toward your goal.'
      : sceneAt(w, s, 'talk:juno')
        ? 'Join Juno at the windscreen.'
        : 'The lantern story is complete. Fly on, captain.'
  return `<div class="objective">${tag(next ? 'Chapter ' + ch : 'Story')}<p>${text}</p>${!ui.inside && s.landed && sceneAt(w, s, 'talk:juno@' + s.landed) ? '<p>Juno would like a word before lift-off.</p>' : ''}</div>`
}

export function heartMeter(ui: Interface) {
  const t = ui.s.tale
  if (!t.romance || !t.flags.includes('met-juno')) return ''
  return `<div class="heart" title="Juno's trust and affection">${icon('heart', 16)}<span>Juno</span><div class="meter"><i style="width:${t.heart}%"></i></div></div>`
}

function errandCard(ui: Interface) {
  const e = errandOf(ui.w, ui.s)
  if (!e) return ''
  const got = ui.s.tale.carried.length
  return `<div class="errand">${tag('Errand · ' + e.title)}<p>${e.brief}</p><b>${got} / ${e.parcels.length}${got === e.parcels.length ? ' · Return to ' + ui.w.people.find((x) => x.id === e.giver)!.name.split(' ')[0] : ''}</b></div>`
}

function footBar(ui: Interface, exit: string) {
  if (ui.bot) return ''
  const p = prompt(ui)
  const use = p
    ? button('use', `<span>${p.verb} <b>${p.name}</b></span>${key('E')}`, 'primary use')
    : `<span class="walk-hint">${key('W')}${key('A')}${key('S')}${key('D')} Walk · ${key('Shift')} Jog · ${key('E')} Use</span>`
  return `<div class="foot-bottom">
   <div class="foot-left">${objectiveCard(ui)}${errandCard(ui)}</div>
   <div class="foot-action">${use}</div>
   <div class="foot-right">${heartMeter(ui)}${exit}</div>
  </div>
  <div class="touch walk-touch" aria-label="Walking controls"><div id="stick"><i></i></div>
   ${button('use', icon('target'), 'touch-use', !p, 'Use')}</div>`
}

export function cabin(ui: Interface) {
  const { w, s } = ui
  const where = `<div class="station foot-place" style="--port:#4fd1c1">${icon('ship', 23)}<div>${tag(w.ships[s.ship].name + ' · Cabin')}<h2>${status(w, s)}</h2></div></div>`
  const exit = button(
    'leave',
    icon('left', 16) + (s.landed ? 'Step outside' : s.dock ? 'Market' : 'Cockpit') + key('C'),
    'compact',
  )
  return `<div class="aboard screen ${ui.bot ? 'watch' : ''}">${hud(ui, where)}${footBar(ui, exit)}${watchBar(ui)}</div>`
}

function survey(ui: Interface) {
  const { w, s } = ui
  const p = planet(w, s.landed)!
  const active = errandOf(w, s)
  const dots = p.spots
    .map((spot) => {
      if (spot.kind === 'feature') return ''
      if (spot.kind === 'parcel' && (!active || s.tale.carried.includes(spot.id))) return ''
      const [x, z] = spot.at
      const color = { npc: '#acf786', parcel: '#ff964b', gather: '#ffd67c', ship: '#69e9ff' }[spot.kind]
      const ring = spot.kind === 'gather' ? 2.3 : 4
      return `<circle cx="${x}" cy="${z}" r="${ring}" fill="${color}"/>`
    })
    .join('')
  return `<svg viewBox="-68 -68 136 136" class="survey" aria-label="Surface map. Green people, orange parcels, gold resources, blue ship.">
    <path d="M-62 0H62 M0-62V62" stroke="#adccf533"/>
    ${dots}
    <path id="walker" fill="white" stroke="#062134" d="M0 -8L5 6L0 4L-5 6Z"/>
  </svg>`
}

export function surface(ui: Interface) {
  const { w, s } = ui
  const p = planet(w, s.landed)!
  const where = `<div class="station foot-place" style="--port:${p.color}">${icon('globe', 23)}<div>${tag(local(w, s).name + ' · Surface')}<h2>${p.name}</h2></div></div>`
  const exit = button('cabin', icon('ship', 16) + 'Board' + key('C'), 'compact')
  return `<div class="surface screen ${ui.bot ? 'watch' : ''}">${hud(ui, where)}${ui.bot ? '' : survey(ui)}${footBar(ui, exit)}${watchBar(ui)}</div>`
}

export function talkPanel(ui: Interface) {
  const t = ui.talk
  if (!t) return ''
  const { w, s } = ui
  const person = w.people.find((x) => x.id === t.who)
  const name = t.who === 'you' ? 'You' : (person?.name ?? '')
  const scene = t.scene ? w.scenes.find((sc) => sc.id === t.scene) : null
  const line = scene?.lines[t.line]
  const choices =
    !ui.bot && t.choosing && line?.choices
      ? `<div class="choices-list">${line.choices.map((c, i) => button('choice-' + i, `${key(String(i + 1))}<span>${c.text}</span>${c.heart && s.tale.romance ? icon('heart', 14) : ''}`, 'choice')).join('')}</div>`
      : ''
  const romance = scene?.romance
  return `<section class="talk ${romance ? 'tender' : ''}" style="--who:${person?.color ?? '#ff964b'}" aria-live="polite">
   <div class="portrait"><b>${name.slice(0, 1)}</b></div>
   <div class="talk-body">
    <div class="talk-head"><strong>${name}</strong>${person ? `<span>${person.role}</span>` : ''}${romance ? `<em>${icon('heart', 13)} Juno's story</em>` : ''}</div>
    <p>${t.text}</p>
    ${choices}
    <div class="talk-buttons">${ui.bot || t.choosing ? '' : button('say', 'Continue' + key('Space'), 'compact on')}${scene && !ui.bot ? button('skip', 'Skip scene', 'compact subtle') : ''}</div>
   </div>
  </section>`
}

export function holdBody(ui: Interface) {
  const { w, s } = ui
  const rows = w.goods
    .filter((g) => s.hold[g.id].qty)
    .map(
      (g) =>
        `<div class="manifest-row" style="--good:${g.color}">${icon(g.symbol, 18)}<b>${g.name}</b><span>${s.hold[g.id].qty} t</span><em>${s.hold[g.id].cost ? number(Math.round(s.hold[g.id].cost / s.hold[g.id].qty)) + ' cr/t paid' : 'Gathered'}</em></div>`,
    )
    .join('')
  return `<p>${cargo(s)} of ${capacity(w, s)} t in use.</p><div class="manifest">${rows || '<p>The hold is empty. Load cargo at a port or gather on a planet.</p>'}</div>${button('close', 'Close', 'primary')}`
}

export function ascentBody(ui: Interface) {
  const { w, s } = ui
  const rows = local(w, s)
    .stations.map((p) => {
      const trip = ascent(w, s, p.id)!
      return button(
        'liftoff-' + p.id,
        `<div><b>${p.name}</b><em>${trip.fuel} fuel</em></div><span>Exports · ${p.supplies.map((id) => w.goods.find((g) => g.id === id)!.name).join(', ')}</span>`,
        'port',
        s.fuel < trip.fuel,
      )
    })
    .join('')
  return `<p>Choose a port. Autopilot flies you there after the climb to orbit.</p><div class="port-list">${rows}</div>`
}
