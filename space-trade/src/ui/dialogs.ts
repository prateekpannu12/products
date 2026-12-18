import { objective } from '../sim/story.ts'
import { leg } from '../sim/flight.ts'
import { nextUpgrade, rate } from '../sim/market.ts'
import { capacity, distance, HZ, local, marks, NEWS_TICKS, speed, station, worth } from '../sim/state.ts'
import { button, cr, dist, key, number, progress, square, tag, type Interface } from './common.ts'
import { icon } from './icons.ts'
import { ascentBody, holdBody } from './aboard.ts'

function sector(ui: Interface) {
  const { s, w } = ui
  const system = w.systems.find((sys) => sys.id === ui.mapSystem) ?? local(w, s)
  const target = s.dock ? ui.to : s.target
  const sysbuttons = w.systems
    .map((sys) =>
      button(
        'system-' + sys.id,
        sys.name + (sys.id === s.system ? ' •' : ''),
        'compact' + (system === sys ? ' on' : ''),
        !s.dock && sys.id !== s.system,
      ),
    )
    .join('')
  const all = marks(w, system.id)
  const xs = all.map((p) => p.position[0]),
    zs = all.map((p) => p.position[2])
  const coord = (a: number, b: number[]) =>
    18 + ((a - Math.min(...b)) * 64) / (Math.max(...b) - Math.min(...b))
  const points = system.stations.map((p) => ({
    p,
    x: coord(p.position[0], xs),
    y: coord(p.position[2], zs),
  }))
  const map = points
    .map(
      ({ p, x, y }) =>
        `<div style="--posx:${x}%;--posy:${y}%;--dot:${p.color}" class="node ${target === p.id ? 'aimed' : ''}">${button('port-' + p.id, `<i></i>${p.name}`, 'node-label', s.dock === p.id)}</div>`,
    )
    .join('')
  const extras = [...w.planets, ...w.sites].filter((p) => p.system === system.id)
  const beacons = extras
    .map((p) => {
      const x = coord(p.position[0], xs),
        y = coord(p.position[2], zs)
      const kind = 'kind' in p ? p.kind : 'planet'
      return `<div style="--posx:${x}%;--posy:${y}%;--dot:${p.color}" class="node beacon-node ${kind} ${target === p.id ? 'aimed' : ''}">${button('port-' + p.id, `<i></i>${p.name}`, 'node-label', !!s.dock || !!s.landed || !!s.warp || system.id !== s.system)}</div>`
    })
    .join('')
  const beaconRows =
    !s.dock && !s.landed && system.id === s.system
      ? `<div class="beacon-list">${extras
          .map((p) =>
            button(
              'port-' + p.id,
              `<div><b>${p.name}</b><em>${dist(distance(s.pos, p.position))}</em></div><span>${'kind' in p ? p.blurb : 'Landing beacon · ' + p.blurb}</span>`,
              'port' + (target === p.id ? ' on' : ''),
              !!s.warp,
            ),
          )
          .join('')}</div>`
      : ''
  const pilot = !s.dock
    ? `<div class="you" style="left:${Math.max(3, Math.min(97, coord(s.pos[0], xs)))}%;top:${Math.max(5, Math.min(95, coord(s.pos[2], zs)))}%;transform:translate(-50%,-50%) rotate(${s.yaw}rad)">${icon('launch', 18)}</div>`
    : ''
  const rows = system.stations
    .map((p) => {
      const cost = s.dock ? leg(w, s.dock, p.id) : null
      const selected = w.goods.find((g) => g.id === ui.selected)
      const text =
        p.id === s.dock
          ? 'Docked'
          : cost
            ? `${cost.jump ? 'Jump · ' : ''}${cost.fuel} fuel`
            : dist(distance(s.pos, p.position))
      const names = p.supplies.map((id) => w.goods.find((g) => g.id === id)!.name).join(', ')
      const note =
        s.dock && selected && p.id !== s.dock
          ? `<span class="rise">${selected.name} · ${rate(selected, s.markets[p.id][selected.id], 'sell')} cr/t</span>`
          : ''
      return button(
        'port-' + p.id,
        `<div><b>${p.name}</b><em>${text}</em></div><span>Exports · ${names}</span>${note}`,
        'port' + (target === p.id ? ' on' : ''),
        p.id === s.dock || !!s.warp,
      )
    })
    .join('')
  return `<div class="sys-buttons">${sysbuttons}</div>
 <div class="map-layout"><div class="map">
 <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polygon points="${points.map((v) => v.x + ',' + v.y).join(' ')}"/></svg>
 ${map}${beaconRows ? beacons : ""}${pilot}</div>
 <div class="port-list">${rows}${beaconRows}</div></div>
 <p>${s.dock ? 'Choose a departure route. Rates can change during flight.' : 'Select a destination, then use autopilot or steer manually.'} ${w.demo ? 'Demo flights stay in Solis.' : !s.dock ? 'Jump between systems from a dock.' : ''}</p>`
}

function yard(ui: Interface) {
  const { w, s } = ui
  const ship = w.ships[s.ship]
  const cards = (['rack', 'drive', 'ship'] as const)
    .map((item, i) => {
      const data = nextUpgrade(w, s, item)
      const label = ['Cargo rack', 'Engine', 'Next ship'][i]
      const detail = data
        ? item === 'rack'
          ? `+${data.extra} t of hold space`
          : item === 'drive'
            ? `+${data.extra} m/s cruise speed`
            : `${w.ships[s.ship + 1].name} · +${data.extra} t · hull trade-in included`
        : ''
      return `<div class="upgrade">${icon(['cargo', 'bolt', 'launch'][i], 24)}<div><b>${label}</b><span>${w.demo ? 'Locked' : detail || 'Fully upgraded'}</span></div>
    ${w.demo ? icon('lock', 18) : data ? button('upgrade-' + item, `${data.cost <= s.credits ? 'Fit' : 'Need'} ${number(data.cost)} cr`, 'compact on', data.cost > s.credits) : icon('check', 20)}
   </div>`
    })
    .join('')
  return `<div class="ship-summary"><div>${tag(ship.role)}<h3>${ship.name}</h3></div><div>${tag('Hold')}<b>${capacity(w, s)} t</b></div><div>${tag('Cruise')}<b>${speed(w, s)} m/s</b></div></div>
 ${cards}<p>${w.demo ? 'The demo uses a fixed Kestrel with a 12 t hold.' : 'Racks and engines transfer to your next ship. Equipment counts toward net worth.'}</p>`
}

function feed(ui: Interface) {
  const { s, w } = ui
  if (!s.news.length)
    return `<div class="dispatch"><h3>All routes open</h3><p>First bulletin in ${Math.ceil((s.due - s.tick) / HZ)} s of flight or trading. Reports show where demand or supply has shifted.</p></div>`
  return s.news
    .map((n) => {
      const ev = w.events[n.kind],
        p = station(w, n.port)
      const g = w.goods.find((item) => item.id === n.good)!
      const trend = Math.round((ev.multiplier - 1) * 100)
      const left = Math.ceil((n.at + NEWS_TICKS - s.tick) / HZ)
      return `<article><div>${tag(p.name)}<span>${left > 0 ? left + ' s left' : 'Ended'}</span></div>
    <h3>${ev.name}</h3><p>${ev.text}</p>
    <b class="${trend < 0 ? 'fall' : 'rise'}">${g.name} · ${trend > 0 ? '+' : ''}${trend}% at onset</b></article>`
    })
    .join('')
}

function help(ui: Interface) {
  const { w } = ui
  return `<ol class="guide">
 <li><h3>Dock at Haven Port</h3><p>Start in docking range. Choose <b>Dock</b> or press ${key('E')} within 340 m of a station.</p></li>
 <li><h3>Load an export</h3><p>Try <b>Star silk</b> for <b>Cinder Forge</b>. Select a good and quantity, then press <b>Load</b>. Bulk trades change the rate with every tonne.</p></li>
 <li><h3>Fly and sell</h3><p>Select a destination, then <b>Launch</b>. Autopilot docks for you. At the next port, select your cargo and press <b>Sell</b>. Refuel while docked for ${w.fuelRate} cr per unit.</p></li>
 <li><h3>Reach ${number(w.goal)} cr</h3><p>Net worth counts credits, cargo at cost and ship investments. Follow market news for opportunities. ${w.demo ? 'This demo covers three ports in Solis.' : 'Visit the shipyard for upgrades and select other systems at a dock.'}</p></li>
 </ol>
 <div class="controls-info"><b>Off the bridge</b><p>Press <b>Cabin</b> or ${key('C')} to walk the ship. Talk to Juno, use the comms desk for story calls and the nav table to plot a course. Fly to a planet beacon to <b>Land</b> and explore on foot: harvest goods for your hold, run errands and meet the locals. Wrecks, anomalies and distress calls appear on the radar too.</p></div>
 <div class="controls-info"><b>Manual flight</b><p>Drag to steer, or use A / D to turn and ↑ / ↓ to pitch. W / S adjust throttle, Shift boosts and Space brakes. Press F for autopilot, M for the map and Esc to pause. On touchscreens use the stick and thrust buttons.</p></div>
 ${button('close', 'Got it', 'primary')}`
}

export function dialog(ui: Interface) {
  if (!ui.modal) return ''
  const { modal, s, w } = ui
  const titles = {
    help: 'How to play',
    map: 'Sector map',
    news: 'Market news',
    yard: 'Shipyard',
    pause: 'Paused',
    reset: 'New game?',
    win: 'Goal reached',
    hold: 'Cargo hold',
    ascent: 'Lift off',
  }
  let body = ''
  switch (modal) {
    case 'help':
      body = help(ui)
      break
    case 'map':
      body = sector(ui)
      break
    case 'news':
      body = feed(ui)
      break
    case 'yard':
      body = yard(ui)
      break
    case 'hold':
      body = holdBody(ui)
      break
    case 'ascent':
      body = ascentBody(ui)
      break
    case 'pause':
      body = `${progress(w, s)}<div class="menu">${button('close', icon('play') + 'Resume' + icon('right', 16), 'primary')}
    ${button('help', icon('book') + 'How to play' + icon('right', 16))}
    ${button('home', icon('left') + 'Title screen' + icon('right', 16))}
    ${!ui.bot ? button('romance', icon('heart') + "Juno's story · " + (s.tale.romance ? 'On' : 'Off') + icon('right', 16)) : ''}
    ${!ui.bot ? button('reset', icon('reset', 17) + 'Reset progress', 'subtle') : ''}</div>`
      break
    case 'reset':
      body = `<p>This will replace the current flight, including its cargo, credits and upgrades.</p><div class="choices">${button('close', 'Cancel')}${button('confirm', 'Start over', 'primary')}</div>`
      break
    case 'win':
      body = `<div class="trophy">${icon('trophy', 46)}<h3>${cr(worth(w, s))}</h3>
    <p>You reached ${number(w.goal)} cr in net worth after ${s.trips} flights and ${s.sold} tonnes sold.</p>${!w.demo && objective(w,s) ? '<p>Lantern run · ' + objective(w,s)!.scene.hint + '</p>' : ''}</div>
    ${button('close', 'Keep flying', 'primary')}${button('home', 'Title screen', 'subtle')}`
      break
  }
  return `<div class="overlay"><section class="dialog ${modal}" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
   <div class="dialog-header"><h2 id="dialog-title">${titles[modal]}</h2>${square('close', 'close', 'Close')}</div><div data-scroll class="dialog-body">${body}</div>
 </section></div>`
}
