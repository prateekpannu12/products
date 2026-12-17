import { demoWorld, fullWorld } from './data/world.ts'
import { HZ } from './sim/state.ts'
import { inRange } from './sim/flight.ts'
import { createRenderer } from './render/scene.ts'
import { session } from './ui/controller.ts'
import { controls } from './ui/controls.ts'
import { instruments } from './ui/flight.ts'
import './ui/style.css'

async function boot() {
  const w = DEMO ? demoWorld() : fullWorld()
  const canvas = document.querySelector<HTMLCanvasElement>('#sky')!
  const renderer = await createRenderer(canvas, w)
  const { ui, action, advance, paint } = session(w, document.getElementById('ui')!)
  const { input, cursor } = controls(ui, action)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  let last = performance.now(),
    time = 0,
    ticks = 0
  let mouseX = 0,
    mouseY = 0
  function frame(t: number) {
    const dt = Math.max(0, Math.min(1, (t - last) / 1000))
    last = t
    const paused = ui.modal || document.hidden
    if (!paused) {
      if (!reduced.matches || !ui.title) time += dt
      if (!ui.title) {
        ticks += dt * HZ
        let dirty = false
        const prev = inRange(w, ui.s)?.id
        const keys = input()
        while (ticks >= 1) {
          dirty = advance(keys) || dirty
          ticks--
        }
        if (dirty || prev !== inRange(w, ui.s)?.id) paint()
      }
    }
    if (!reduced.matches) {
      mouseX += (cursor.x - mouseX) * 0.065
      mouseY += (cursor.y - mouseY) * 0.065
    }
    const data = renderer.draw(ui.s, ui.title, time, mouseX, mouseY)
    if (!ui.title && !ui.s.dock) instruments(ui, data)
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
