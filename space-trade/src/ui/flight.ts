import { inRange } from '../sim/flight.ts'
import { nearby } from '../sim/places.ts'
import { local, target, distance, HZ, marks, speed, station } from '../sim/state.ts'
import { button, dist, hud, key, number, progress, tag, watchBar, type Interface } from './common.ts'
import { icon } from './icons.ts'

export function flight(ui: Interface) {
  const { s, w } = ui
  const sys = local(w, s),
    port = target(w, s)
  const near = inRange(w, s)
  const mark = near ? null : nearby(w, s)
  const verb = !mark
    ? ''
    : 'kind' in mark
      ? { derelict: 'Salvage', anomaly: 'Scan', distress: 'Answer call' }[mark.kind]
      : 'Land'
  const bulletin = s.news[0]
  const location = button(
    'map',
    icon('route', 24) + `<span>${tag('Sector map')}<b>${sys.name} system</b></span>` + key('M'),
    'map-label',
  )
  return `<div class="flight screen ${ui.bot ? 'watch' : ''}">
   ${hud(ui, location)}
   <div class="waypoint" id="target" style="--port:${port.color}">
     <div class="reticle"><i></i><i></i><i></i><i></i></div>
     <div class="pointer">${icon('launch', 23)}</div>
     <div class="way-label"><strong>${port.name}</strong><span data-distance></span></div>
   </div>
   ${s.warp ? `<div class="warp">Jumping to ${sys.name}</div>` : ''}
   <div class="flight-bottom">
    <div class="instruments">
      ${button('map', '<canvas aria-hidden="true" id="radar" width="256" height="256"></canvas>', 'radar', false, 'Open sector map')}
      <div class="speedo"><div><b id="speed">${number(s.speed)}</b> <em>m/s</em></div><div class="meter"><i id="throttle"></i></div>${tag(w.ships[s.ship].name)}</div>
    </div>
    <div class="flight-action">
      ${
        near && near.id === s.target
          ? `<span class="ready">${near.name} · In range</span>${button('dock', icon('dock') + 'Dock' + key('E'), 'primary')}`
          : mark && mark.id === s.target
            ? `<span class="ready">${mark.name} · In range</span>${button('dock', icon(verb === 'Land' ? 'globe' : 'scan') + verb + key('E'), 'primary')}`
          : button(
              'auto',
              icon('target') + (s.auto ? 'Autopilot on' : 'Autopilot') + key('F'),
              'assist ' + (s.auto ? 'active' : ''),
              !!s.warp,
            )
      }
    </div>
    <div class="flight-panel">
     ${button('cycle', `<span>${tag('Destination')}<b>${port.name}</b></span><span data-distance></span>${icon('right', 16)}`, 'dest', !!s.warp, 'Next destination (R)')}
     ${progress(w, s)}
    </div>
   </div>
   ${button('cabin', icon('walk', 18) + 'Cabin' + key('C'), 'compact cabin-btn', !!s.warp, 'Walk the cabin (C)')}
   <div class="shortcuts">
     <span>${key('W') + key('S')}Throttle</span><span>${key('A') + key('D')}Turn</span>
     <span>${key('↑') + key('↓')}Pitch</span><span>${key('Shift')}Boost</span>
     <span>${key('Space')}Brake</span><span>${key('F')}Autopilot</span>
   </div>
   <div class="touch" aria-label="Flight controls">
     <div id="stick"><i></i></div>
     <div class="power">
      ${button('thrust', icon('launch'), '', false, 'Thrust')}
      ${button('brake', 'Brake', '', false, 'Brake')}
     </div>
   </div>
   ${bulletin && s.tick - bulletin.at < 8 * HZ ? button('news', icon('news') + station(w, bulletin.port).name + ' · ' + w.events[bulletin.kind].name, 'bulletin') : ''}
   ${watchBar(ui)}
 </div>`
}

type Target = { x: number; y: number; front: boolean }
export function instruments(ui: Interface, project: Target) {
  const { s, w } = ui
  const wp = document.getElementById('target')
  if (!wp) return
  const d = distance(s.pos, target(w, s).position)
  const near = inRange(w, s)
  const visible = project.front && Math.abs(project.x) < 0.88 && Math.abs(project.y) < 0.7
  wp.classList.toggle('offscreen', !visible)
  wp.classList.toggle('close', d < 650)
  if (visible) {
    wp.style.left = 50 + project.x * 50 + '%'
    wp.style.top = 50 - project.y * 50 + '%'
  } else {
    const direction = project.front ? 1 : -1
    const angle = Math.atan2(project.x * direction, project.y * direction)
    wp.style.left = 50 + 42 * Math.sin(angle) + '%'
    wp.style.top = 47 - 29 * Math.cos(angle) + '%'
    wp.style.setProperty('--turn', angle + 'rad')
  }
  wp.style.setProperty(
    '--scope',
    Math.max(32, Math.min(innerWidth * 0.59, innerHeight * 0.56, (innerHeight * 145) / (d + 35))) + 'px',
  )
  wp.classList.toggle('ready-to-dock', !!near)
  document.querySelectorAll('[data-distance]').forEach((node) => (node.textContent = dist(d)))
  document.getElementById('speed')!.textContent = number(s.speed)
  document.getElementById('throttle')!.style.width = Math.min(100, (s.speed / speed(w, s)) * 100) + '%'
  const radar = document.querySelector<HTMLCanvasElement>('#radar')!
  const ctx = radar.getContext('2d')!
  ctx.setTransform(2, 0, 0, 2, 128, 128)
  ctx.clearRect(-64, -64, 128, 128)
  ctx.lineWidth = 1
  ctx.strokeStyle = '#91c4e244'
  function circle(x: number, y: number, r: number, fill = false) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    if (fill) ctx.fill()
    else ctx.stroke()
  }
  circle(0, 0, 60)
  circle(0, 0, 38)
  circle(0, 0, 19)
  ctx.beginPath()
  ctx.moveTo(-58, 0)
  ctx.lineTo(58, 0)
  ctx.moveTo(0, -58)
  ctx.lineTo(0, 58)
  ctx.stroke()
  ctx.fillStyle = '#85e0ff0e'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, 59, -2.2, -0.94)
  ctx.fill()
  const ports = local(w, s).stations
  for (const p of marks(w, s.system)) {
    const [dx, , dz] = p.position.map((x, i) => x - s.pos[i])
    const angle = Math.atan2(dx, -dz) - s.yaw
    const t = Math.min(53, Math.max(12, Math.hypot(dx, dz) * 0.012))
    const x = Math.sin(angle) * t,
      y = -Math.cos(angle) * t
    ctx.fillStyle = p.color
    if (ports.some((port) => port.id === p.id)) circle(x, y, 3.5, true)
    else if (w.planets.some((planet) => planet.id === p.id)) {
      ctx.strokeStyle = p.color
      ctx.lineWidth = 1.6
      circle(x, y, 3.6)
      ctx.lineWidth = 1
    } else {
      ctx.beginPath()
      ctx.moveTo(x, y - 4)
      ctx.lineTo(x + 3.2, y)
      ctx.lineTo(x, y + 4)
      ctx.lineTo(x - 3.2, y)
      ctx.fill()
    }
    if (p.id === s.target) {
      ctx.strokeStyle = p.color
      circle(x, y, 6.5)
    }
  }
  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.moveTo(0, -6)
  ctx.lineTo(5, 6)
  ctx.lineTo(0, 3)
  ctx.lineTo(-5, 6)
  ctx.fill()
}
