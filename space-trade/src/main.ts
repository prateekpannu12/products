import { demoWorld, fullWorld } from './data/world.ts'
import { HZ, planet } from './sim/state.ts'
import { inRange } from './sim/flight.ts'
import { nearby } from './sim/places.ts'
import { createRenderer, type View } from './render/scene.ts'
import { session } from './ui/controller.ts'
import { controls } from './ui/controls.ts'
import { instruments } from './ui/flight.ts'
import './ui/style.css'

async function boot() {
  const w = DEMO ? demoWorld() : fullWorld()
  const canvas = document.querySelector<HTMLCanvasElement>('#sky')!
  const renderer = await createRenderer(canvas, w)
  const { ui, action, advance, paint, surfaceState } = session(w, document.getElementById('ui')!)
  const { input, stride, cursor } = controls(ui, action)
  const space: View = { place: 'space' }
  function view(): View {
    if (ui.title) return space
    const p = planet(w, ui.s.landed) ?? null
    const cabin = {
      me: ui.me,
      juno: ui.juno,
      spot: ui.spot,
      festival: !!ui.talk && ui.s.tale.flags.includes('ending'),
    }
    if (ui.inside) return { place: 'cabin', cabin, planet: p }
    if (p) return { place: 'surface', surface: { planet: p, ...cabin, ...surfaceState(p) } }
    return space
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let last = performance.now(),
    time = 0,
    ticks = 0
  let mouseX = 0,
    mouseY = 0
  let backdrop = ''
  function frame(t: number) {
    const dt = Math.max(0, Math.min(1, (t - last) / 1000))
    last = t
    const paused = ui.modal || document.hidden
    if (!paused) {
      if (!reduced.matches || !ui.title) time += dt
      if (!ui.title) {
        ticks += dt * HZ
        let dirty = false
        const prev = (inRange(w, ui.s) ?? nearby(w, ui.s))?.id
        const keys = input(),
          feet = stride()
        while (ticks >= 1) {
          dirty = advance(keys, feet) || dirty
          ticks--
        }
        if (dirty || prev !== (inRange(w, ui.s) ?? nearby(w, ui.s))?.id) paint()
      }
    }
    if (!reduced.matches) {
      mouseX += (cursor.x - mouseX) * 0.065
      mouseY += (cursor.y - mouseY) * 0.065
    }
    if (ui.s.landed && !ui.inside && !ui.title && !ui.bot) {
      const m = ui.me
      document
        .getElementById('walker')
        ?.setAttribute('transform', `translate(${m.x} ${m.z}) rotate(${(m.heading * 180) / Math.PI})`)
    }
    // A stationary dock backdrop needs only one frame. Keep the market
    // and autopilot ticking while avoiding work behind opaque menus.
    const still = !ui.title && !ui.inside && ui.s.dock
    const key = still ? [still, ui.s.ship, innerWidth, innerHeight].join('/') : ''
    if ((key && key === backdrop) || (paused && !key && !backdrop)) {
      requestAnimationFrame(frame)
      return
    }
    backdrop = key
    const data = renderer.draw(ui.s, ui.title, time, mouseX, mouseY, view())
    if (!ui.title && !ui.s.dock && !ui.inside && !ui.s.landed) instruments(ui, data)
    requestAnimationFrame(frame)
  }
  frame(last)
  document.documentElement.dataset.ready = 'yes'
}

boot().catch((reason) => {
  document.getElementById('ui')!.innerHTML =
    '<div id="boot">Could not prepare the flight. Check WebGL 2 support and reload.</div>'
  console.error(reason)
})
