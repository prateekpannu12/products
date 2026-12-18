import type { Controls } from '../sim/state.ts'
import { clamp } from '../sim/state.ts'
import type { Interface } from './common.ts'

export function controls(ui: Interface, action: (id: string) => void) {
  const pressed = new Set<string>()
  let steer: { x: number; y: number; id: number } | undefined
  let power: { id: number; value: number } | undefined
  let x = 0,
    y = 0
  const cursor = { x: 0, y: 0 }
  function reset() {
    steer = power = undefined
    pressed.clear()
    x = y = 0
  }
  function active() {
    return !ui.title && !ui.modal && !ui.bot && !ui.talk && !ui.s.dock && !ui.inside && !ui.s.landed
  }
  function walking() {
    return !ui.title && !ui.modal && !ui.bot && !ui.talk && (ui.inside || !!ui.s.landed)
  }
  window.addEventListener('blur', reset)
  document.addEventListener('visibilitychange', reset)
  window.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (ui.modal) {
      if (e.code === 'Escape') {
        action('close')
        e.preventDefault()
      }
      if (e.code === 'Tab') {
        const btns = [...document.querySelectorAll<HTMLButtonElement>('.dialog button:enabled')]
        const i = btns.indexOf(document.activeElement as HTMLButtonElement)
        const next = btns[(i + (e.shiftKey ? -1 : 1) + btns.length) % btns.length]
        next?.focus()
        e.preventDefault()
      }
      return
    }
    if (e.code === 'Enter' && ui.title && !(e.target instanceof HTMLButtonElement)) action('start')
    if (ui.title) return
    if (e.code === 'Escape' && !e.repeat) {
      action(ui.bot ? 'stop' : 'pause')
      reset()
      return
    }
    if (ui.bot) return
    if (ui.talk) {
      const pick = /^Digit([1-3])$/.exec(e.code)
      if (pick && ui.talk.choosing) action('choice-' + (Number(pick[1]) - 1))
      else if (['Space', 'Enter', 'KeyE'].includes(e.code) && !e.repeat && !ui.talk.choosing) action('say')
      e.preventDefault()
      return
    }
    const shortcuts: Record<string, string> = { KeyM: 'map', KeyN: 'news' }
    if (walking()) Object.assign(shortcuts, { KeyE: 'use', Enter: 'use', KeyC: ui.inside ? 'leave' : 'cabin' })
    else if (!ui.s.dock && !ui.s.landed && !ui.inside) Object.assign(shortcuts, { KeyC: 'cabin' })
    else if (ui.s.dock && !ui.inside) Object.assign(shortcuts, { KeyC: 'cabin' })
    if (active()) Object.assign(shortcuts, { KeyE: 'dock', KeyF: 'auto', KeyR: 'cycle' })
    if (e.code in shortcuts) {
      e.preventDefault()
      if (!e.repeat) {
        reset()
        action(shortcuts[e.code])
      }
      return
    }
    if (
      (active() || walking()) &&
      [
        'KeyW',
        'KeyS',
        'KeyA',
        'KeyD',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'ShiftRight',
        'ShiftLeft',
        'Space',
      ].includes(e.code)
    ) {
      e.preventDefault()
      pressed.add(e.code)
    }
  })
  window.addEventListener('keyup', (e) => pressed.delete(e.code))
  window.addEventListener('pointerdown', (e) => {
    if (!active() && !walking()) return
    const target = e.target as Element
    const btn = target.closest('button')
    if (btn) {
      if (btn.dataset.action === 'thrust' || btn.dataset.action === 'brake') {
        power = { id: e.pointerId, value: btn.dataset.action === 'brake' ? -1 : 1 }
      }
      return
    }
    if (e.button !== 0 || steer) return
    // On foot, only the on-screen stick steers. Clicks elsewhere stay clicks.
    if (walking() && !target.closest('#stick')) return
    const rect = target.closest('#stick')?.getBoundingClientRect()
    steer = {
      id: e.pointerId,
      x: rect ? rect.left + rect.width / 2 : e.clientX,
      y: rect ? rect.top + rect.height / 2 : e.clientY,
    }
    move(e)
  })
  function move(e: PointerEvent) {
    if (ui.title) {
      cursor.x = (2 * e.clientX) / innerWidth - 1
      cursor.y = (2 * e.clientY) / innerHeight - 1
    }
    if (steer?.id !== e.pointerId) return
    x = clamp((e.clientX - steer.x) / 55, -1, 1)
    y = clamp((steer.y - e.clientY) / 55, -1, 1)
    const pad = document.querySelector<HTMLElement>('#stick i')
    if (pad) pad.style.transform = `translate(${x * 25}px,${-y * 25}px)`
  }
  function stop(e: PointerEvent) {
    if (power?.id === e.pointerId) power = undefined
    if (steer?.id !== e.pointerId) return
    steer = undefined
    x = y = 0
    const pad = document.querySelector<HTMLElement>('#stick i')
    if (pad) pad.style.transform = ''
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', stop)
  window.addEventListener('pointercancel', stop)
  const down = (...codes: string[]) => (codes.some((c) => pressed.has(c)) ? 1 : 0)
  function input(): Controls {
    if (!active()) return { yaw: 0, pitch: 0, power: 0, boost: false, brake: false }
    return {
      yaw: x || down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
      pitch: y || down('ArrowUp') - down('ArrowDown'),
      power: power?.value ?? down('KeyW') - down('KeyS'),
      boost: !!down('ShiftLeft', 'ShiftRight'),
      brake: !!down('Space') || power?.value === -1,
    }
  }
  // On-foot direction in screen space: +x right, +z towards the viewer.
  function stride() {
    if (!walking()) {
      if (!active()) reset()
      return { x: 0, z: 0, run: false }
    }
    const kx = down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft'),
      kz = down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp')
    return { x: x || kx, z: -y || kz, run: !!down('ShiftLeft', 'ShiftRight') }
  }
  return { input, stride, cursor }
}
