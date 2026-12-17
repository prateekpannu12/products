import { aimAt, dock, launch, restore, tick } from '../sim/flight.ts'
import { newGame, refill, relief, trade, upgrade, type Upgrade } from '../sim/market.ts'
import { HZ, local, ports, systemOf, worth, type Controls } from '../sim/state.ts'
import { pilot, trader } from '../sim/trader.ts'
import type { World } from '../sim/schema.ts'
import { number, titleScreen, type Interface, type Modal } from './common.ts'
import { dialog } from './dialogs.ts'
import { flight } from './flight.ts'
import { amounts, market, selectLot } from './market.ts'
import { chime } from './sound.ts'

export function session(w: World, root: HTMLElement) {
  const saveName = 'driftline.v1.' + (w.demo ? 'demo' : 'full')
  const muteName = 'driftline.muted'
  let failed = false
  function read(key: string) {
    try {
      return localStorage.getItem(key)
    } catch {
      return null
    }
  }
  function write(key: string, value: string) {
    try {
      localStorage.setItem(key, value)
    } catch {
      if (!failed) {
        failed = true
        say('Storage unavailable · progress is temporary')
      }
    }
  }
  const load = () => restore(w, read(saveName))
  const prior = load()
  const ui: Interface = {
    w,
    s: prior ?? newGame(w),
    title: true,
    bot: null,
    modal: null,
    saved: !!prior,
    muted: read(muteName) === 'true',
    selected: w.goods[0].id,
    to: '',
    count: 0,
    auto: true,
    mapSystem: w.systems[0].id,
    read: 0,
    helpFrom: null,
  }
  let messageTimer = 0
  function say(message: string) {
    const el = document.getElementById('alert')!
    el.textContent = message
    window.clearTimeout(messageTimer)
    messageTimer = window.setTimeout(() => (el.textContent = ''), 2900)
  }
  function save() {
    if (ui.bot || ui.title) return
    write(saveName, JSON.stringify(ui.s))
    ui.saved = !failed
  }
  function sound(id: Parameters<typeof chime>[0]) {
    chime(id, ui.muted)
  }
  function paint() {
    const focus = (document.activeElement as HTMLElement | null)?.dataset.action
    const previous = root.dataset.modal
    const scroll = root.querySelector<HTMLElement>('[data-scroll]')?.scrollTop ?? 0
    const aside = root.querySelector<HTMLElement>('aside')?.scrollTop ?? 0
    const wasDocked = !!root.querySelector('.market')
    const selection = root.querySelector<HTMLElement>('.row.selected')?.dataset.action
    root.innerHTML = (ui.title ? titleScreen(ui) : ui.s.dock ? market(ui) : flight(ui)) + dialog(ui)
    root.dataset.modal = ui.modal || ''
    const screen = root.querySelector<HTMLElement>('.screen')!
    screen.inert = !!ui.modal
    if (ui.modal) {
      root.querySelector<HTMLElement>('.dialog button')!.focus({ preventScroll: true })
    } else if (focus && previous === '') {
      root.querySelector<HTMLElement>(`[data-action="${focus}"]`)?.focus({ preventScroll: true })
    }
    const rows = root.querySelector<HTMLElement>('.rows')
    if (rows) {
      rows.scrollTop = scroll
      root.querySelector<HTMLElement>('aside')!.scrollTop = aside
      if (!wasDocked || selection !== 'item-' + ui.selected || ui.bot)
        rows.querySelector('.selected')?.scrollIntoView({ block: 'nearest' })
    }
  }
  function start(reset: boolean, watch = false) {
    const prev = watch || reset ? null : load()
    ui.bot = watch ? trader() : null
    ui.s = prev ?? newGame(w)
    ui.title = false
    ui.modal = null
    ui.read = 0
    ui.auto = true
    ui.helpFrom = null
    if (ui.s.dock) selectLot(ui)
    save()
  }
  function home() {
    save()
    const restored = load()
    ui.saved = !!restored
    ui.s = restored ?? newGame(w)
    ui.bot = null
    ui.modal = null
    ui.title = true
    ui.helpFrom = null
    say('')
  }
  function show(which: Modal) {
    if (which === 'news') ui.read = ui.s.tick
    if (which === 'map') ui.mapSystem = ui.s.dock ? systemOf(w, ui.to).id : ui.s.system
    ui.helpFrom = which === 'reset' || which === 'help' ? ui.modal : null
    ui.modal = which
  }
  function close() {
    ui.modal = ui.helpFrom
    ui.helpFrom = null
  }
  function arrive() {
    selectLot(ui)
    sound('dock')
    save()
  }
  function victory() {
    if (!ui.bot && !ui.s.completed && worth(w, ui.s) >= w.goal) {
      ui.s.completed = true
      show('win')
      sound('win')
      save()
    }
  }
  function action(id: string) {
    const s = ui.s
    if (ui.bot && !['home', 'stop', 'audio', 'pause', 'close', 'help', 'news'].includes(id)) return
    if (id !== 'audio') sound('tap')
    switch (id) {
      case 'start':
        start(false)
        break
      case 'watch':
        start(true, true)
        break
      case 'pause':
      case 'reset':
      case 'news':
      case 'map':
      case 'yard':
      case 'help':
        show(id)
        break
      case 'confirm':
        start(true)
        break
      case 'close':
        close()
        break
      case 'home':
      case 'stop':
        home()
        break
      case 'audio':
        ui.muted = !ui.muted
        write(muteName, String(ui.muted))
        sound('tap')
        break
      case 'expand':
        void (
          document.fullscreenElement
            ? document.exitFullscreen()
            : document.documentElement.requestFullscreen()
        ).catch(() => say('Fullscreen unavailable'))
        break
      case 'dock':
        if (dock(w, s)) arrive()
        else say('Approach within 340 m to dock')
        break
      case 'auto':
        if (s.dock) ui.auto = !ui.auto
        else if (!s.warp) s.auto = !s.auto
        break
      case 'cycle': {
        const list = local(w, s).stations
        aimAt(w, s, list[(list.findIndex((p) => p.id === s.target) + 1) % list.length].id)
        break
      }
      case 'minus':
      case 'plus':
      case 'max': {
        const { max, sell } = amounts(ui)
        const limit = Math.max(max, sell)
        ui.count =
          id === 'max' ? 0 : Math.max(1, Math.min(limit, ui.count || limit) + (id === 'minus' ? -1 : 1))
        break
      }
      case 'load':
      case 'sell': {
        const { g, qty, sale } = amounts(ui)
        const n = id === 'sell' ? sale : qty
        const result = trade(w, s, g.id, id, n)
        if (!result) {
          say('Order unavailable')
          break
        }
        const net = result.profit
        say(
          id === 'sell'
            ? `Sold ${n} t · ${net >= 0 ? '+' : ''}${number(net)} cr on cargo`
            : `Loaded ${n} t · −${number(result.total)} cr`,
        )
        ui.count = 0
        if (id === 'sell' && !s.hold[g.id].qty) selectLot(ui)
        sound(id === 'sell' ? 'sell' : 'trade')
        victory()
        break
      }
      case 'launch':
        if (launch(w, s, ui.to, ui.auto)) {
          sound('depart')
          say('')
        } else say('Refuel before departure')
        break
      case 'next':
      case 'previous': {
        const choices = ports(w).filter((p) => p.id !== s.dock)
        const i = choices.findIndex((p) => p.id === ui.to)
        ui.to = choices[(i + choices.length + (id === 'next' ? 1 : -1)) % choices.length].id
        break
      }
      case 'refill':
        say(`Added ${refill(w, s)} fuel`)
        break
      case 'relief':
        if (relief(w, s)) say('Port job complete · Ready to trade')
        break
      default:
        if (id.startsWith('item-')) selectLot(ui, id.slice(5))
        if (id.startsWith('port-')) {
          if (s.dock) ui.to = id.slice(5)
          else aimAt(w, s, id.slice(5))
          close()
        }
        if (id.startsWith('system-')) ui.mapSystem = id.slice(7)
        if (id.startsWith('upgrade-') && upgrade(w, s, id.slice(8) as Upgrade)) {
          sound('sell')
          say('Shipyard fitting complete')
        }
    }
    save()
    paint()
  }
  function advance(input: Controls) {
    const { s, bot } = ui
    if (ui.title || ui.modal) return false
    const docked = s.dock,
      auto = s.auto,
      warping = !!s.warp,
      reports = s.news[0]?.at,
      stage = bot?.stage
    if (bot) pilot(w, s, bot)
    tick(w, s, input)
    if (!docked && s.dock) arrive()
    if (bot && s.dock && stage !== bot.stage && bot.cargo) {
      ui.selected = bot.cargo
      if (bot.to && bot.to !== s.dock) ui.to = bot.to
    }
    if (reports !== s.news[0]?.at) sound('report')
    if (s.tick % (HZ * 3) === 0) save()
    return (
      docked !== s.dock ||
      auto !== s.auto ||
      warping !== !!s.warp ||
      stage !== bot?.stage ||
      reports !== s.news[0]?.at ||
      s.tick - (reports ?? -1) === 8 * HZ ||
      (!!s.dock && s.tick % (HZ * 5) === 0)
    )
  }
  root.addEventListener('click', (e) => {
    const btn = (e.target as Element).closest<HTMLButtonElement>('button')
    if (btn?.dataset.action && !btn.disabled) action(btn.dataset.action)
    else if ((e.target as Element).classList.contains('overlay')) action('close')
  })
  document.addEventListener('fullscreenchange', paint)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      save()
      if (!ui.title && !ui.modal && !ui.bot) {
        show('pause')
        paint()
      }
    }
  })
  window.addEventListener('pagehide', save)
  paint()
  return { ui, action, advance, paint }
}
