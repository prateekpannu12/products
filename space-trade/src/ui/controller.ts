import { aimAt, dock, launch, restore, tick } from '../sim/flight.ts'
import { newGame, refill, relief, trade, upgrade, type Upgrade } from '../sim/market.ts'
import { HZ, marks, planet, ports, systemOf, worth, type Controls } from '../sim/state.ts'
import { pilot, trader } from '../sim/trader.ts'
import type { Planet, Scene, World } from '../sim/schema.ts'
import { errandOf, finishErrand, gather, land, liftoff, nearby, pickUp, ready, startErrand, visitSite } from '../sim/places.ts'
import { choose, finish, sceneAt, setRomance } from '../sim/story.ts'
import { nearest, seek, step, surfaceArea, walker, type Area } from '../sim/walk.ts'
import { cabinArea, cabinSpots, cabinStart, junoPosts } from '../data/cabin.ts'
import { number, titleScreen, type Interface, type Modal } from './common.ts'
import { dialog } from './dialogs.ts'
import { flight } from './flight.ts'
import { amounts, market, selectLot } from './market.ts'
import { cabin, surface, talkPanel } from './aboard.ts'
import { chime } from './sound.ts'

export type Stride = { x: number; z: number; run: boolean }
const STILL: Stride = { x: 0, z: 0, run: false }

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
    inside: false,
    me: walker(...cabinStart),
    juno: walker(...junoPosts.galley),
    spot: null,
    talk: null,
    leg: 0,
  }
  const areas = new Map<string, Area>()
  const areaOf = (p: Planet) => areas.get(p.id) ?? areas.set(p.id, surfaceArea(p)).get(p.id)!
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
    root.innerHTML =
      (ui.title
        ? titleScreen(ui)
        : ui.inside
          ? cabin(ui)
          : ui.s.landed
            ? surface(ui)
            : ui.s.dock
              ? market(ui)
              : flight(ui)) +
      (ui.title ? '' : talkPanel(ui)) +
      dialog(ui)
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
    ui.bot = watch ? trader(true) : null
    ui.s = prev ?? newGame(w)
    ui.title = false
    ui.modal = null
    ui.read = 0
    ui.auto = true
    ui.helpFrom = null
    ui.inside = false
    ui.talk = null
    ui.spot = null
    if (ui.s.landed) disembark()
    if (ui.s.dock) selectLot(ui)
    if (ui.s.landed) cue('land:' + ui.s.landed)
    if (ui.s.dock) cue('dock:' + ui.s.dock)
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
    ui.inside = false
    ui.talk = null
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
    if (!ui.bot && !ui.talk) cue('dock:' + ui.s.dock)
    save()
  }

  // ----- Story playback
  function play(sc: Scene) {
    if (ui.inside && sc.needs.includes('ending')) {
      ui.me = walker(-0.65, -1.6, 0.24)
      ui.juno = walker(0.65, -1.6, -0.24)
      ui.spot = null
    }
    const first = sc.lines[0]
    ui.talk = { scene: sc.id, line: 0, who: first.who, text: first.text, choosing: !!first.choices, reply: null, at: ui.s.tick }
    if (sc.errand && startErrand(w, ui.s)) say('New errand · ' + errandOf(w, ui.s)!.title)
    sound('report')
  }
  function cue(where: string) {
    const sc = sceneAt(w, ui.s, where)
    if (sc) play(sc)
    return !!sc
  }
  function idle(who: string, text: string) {
    ui.talk = { scene: null, line: 0, who, text, choosing: false, reply: null, at: ui.s.tick }
  }
  function sceneOf() {
    return ui.talk?.scene ? w.scenes.find((sc) => sc.id === ui.talk!.scene)! : null
  }
  function proceed() {
    const t = ui.talk
    if (!t) return
    const sc = sceneOf()
    if (!sc) {
      ui.talk = null
      return
    }
    const reply = sc.lines[t.line].choices?.find((c) => c.reply === t.reply)
    if (reply) choose(ui.s, reply)
    t.line++
    t.at = ui.s.tick
    if (t.line >= sc.lines.length) {
      finish(ui.s, sc)
      ui.talk = null
      if (sc.sets.includes('ending')) cue('talk:juno')
      else if (ui.s.dock && !ui.bot) cue('dock:' + ui.s.dock)
      victory()
      return
    }
    const line = sc.lines[t.line]
    t.who = line.who
    t.text = line.text
    t.choosing = !!line.choices
    t.reply = null
  }
  function pick(i: number) {
    const t = ui.talk,
      sc = sceneOf()
    const c = t && sc?.lines[t.line].choices?.[i]
    if (!t || !c) return
    if (!t.choosing) return
    t.choosing = false
    t.reply = t.text = c.reply
    t.at = ui.s.tick
    if (c.heart && ui.s.tale.romance) sound('heart')
  }
  function talkTo(person: string) {
    const s = ui.s
    const p = planet(w, s.landed)
    if (p && p.errand.giver === person && !ui.inside) {
      const paid = finishErrand(w, s)
      if (paid) {
        say(`Errand complete · +${number(paid)} cr`)
        sound('sell')
        victory()
      }
    }
    const where = person === 'juno' && p && !ui.inside ? 'talk:juno@' + p.id : 'talk:' + person
    if (cue(where)) return
    const e = errandOf(w, s)
    if (e && e.giver === person) {
      const left = e.parcels.length - s.tale.carried.length
      idle(person, left ? `Still ${left} to find. Look for the orange markers out in the fields.` : 'You found them all!')
      return
    }
    const lines = w.people.find((x) => x.id === person)!.idle
    idle(person, lines[Math.floor(s.tick / HZ) % lines.length])
  }

  // ----- Moving between flight, the cabin and planet surfaces
  const trail: [number, number][] = []
  function disembark() {
    trail.length = 0
    const p = planet(w, ui.s.landed)!
    const ramp = p.spots.find((x) => x.kind === 'ship')!
    ui.me = walker(ramp.at[0] + 1.2, ramp.at[1] + 1.6, Math.PI * 0.85)
    ui.juno = walker(ramp.at[0] - 0.6, ramp.at[1] + 2.4, Math.PI)
  }
  function board() {
    const s = ui.s
    if (!s.dock && !s.landed && !s.warp && !s.auto) {
      s.auto = true
      say('Autopilot holds course to ' + marks(w, s.system).find((m) => m.id === s.target)!.name)
    }
    ui.inside = true
    ui.me = walker(...cabinStart)
    const post = junoPost()
    ui.juno = walker(post[0], post[1], post[2])
    ui.spot = null
  }
  function leave() {
    ui.inside = false
    ui.spot = null
    ui.talk = null
    if (ui.s.landed) disembark()
  }
  function junoPost() {
    const keys = Object.keys(junoPosts)
    return junoPosts[keys[Math.floor(ui.s.tick / (HZ * 45)) % keys.length]]
  }
  function arriveSurface() {
    const s = ui.s
    const p = planet(w, s.landed)!
    disembark()
    ui.inside = false
    sound('dock')
    say('Landed on ' + p.name)
    cue('land:' + p.id)
  }
  function approach() {
    const s = ui.s
    if (dock(w, s)) return arrive()
    const mark = nearby(w, s)
    if (!mark) return say('Approach within 340 m to dock or land')
    if (land(w, s)) return arriveSurface()
    const r = visitSite(w, s)
    if (!r) return
    if (r.wait && cue('site:' + r.site.id)) return
    if (r.wait) return say(`${r.site.name} · come back in ${r.wait} s`)
    const g = r.good ? w.goods.find((x) => x.id === r.good)! : null
    say(
      [r.site.name, g ? `+${r.qty} t ${g.name}` : '', r.credits ? `+${number(r.credits)} cr` : '']
        .filter(Boolean)
        .join(' · '),
    )
    sound('sell')
    cue('site:' + r.site.id)
    victory()
  }
  function use() {
    const s = ui.s
    const id = ui.spot
    if (!id) return
    if (id === 'juno') return talkTo('juno')
    if (ui.inside) {
      switch (id) {
        case 'helm':
          return s.landed ? show('ascent') : leave()
        case 'nav':
          return show(s.landed ? 'ascent' : 'map')
        case 'comms':
          if (!cue('comms')) show('news')
          return
        case 'bunk':
          save()
          return say('A short rest · progress saved')
        case 'cargo':
          return show('hold')
        case 'airlock':
          return s.dock || s.landed ? leave() : say('The airlock stays sealed in flight')
      }
      return
    }
    const p = planet(w, s.landed)
    const spot = p?.spots.find((x) => x.id === id)
    if (!p || !spot) return
    if (spot.kind === 'npc') return talkTo(spot.person!)
    if (spot.kind === 'ship') return board()
    if (spot.kind === 'parcel') {
      if (pickUp(w, s, spot.id)) {
        sound('trade')
        const e = errandOf(w, s)!
        say(`${spot.name} · ${s.tale.carried.length} of ${e.parcels.length}`)
      }
      return
    }
    if (spot.kind === 'gather') {
      const r = gather(w, s, spot.id)!
      const g = w.goods.find((x) => x.id === r.good)!
      if (r.qty) {
        sound('trade')
        say(`${spot.name} · +${r.qty} t ${g.name} in the hold`)
      } else say(r.wait ? `${spot.name} regrows in ${r.wait} s` : 'The hold is full')
    }
  }
  // Things you can use from where you stand, including Juno.
  function usable() {
    const s = ui.s
    const juno = { id: 'juno', kind: 'npc' as const, name: 'Juno', at: [ui.juno.x, ui.juno.z] as [number, number] }
    if (ui.inside) return [...cabinSpots, juno]
    const p = planet(w, s.landed)
    if (!p) return []
    const e = errandOf(w, s)
    return [
      ...p.spots.filter(
        (x) =>
          x.kind !== 'feature' &&
          (x.kind !== 'parcel' || (!!e && e.parcels.includes(x.id) && !s.tale.carried.includes(x.id))),
      ),
      juno,
    ]
  }
  // Spots to hide or shrink on a planet surface this frame.
  function surfaceState(p: Planet) {
    const s = ui.s
    const e = errandOf(w, s)
    return {
      hidden: p.spots
        .filter((x) => x.kind === 'parcel' && (!e || s.tale.carried.includes(x.id)))
        .map((x) => x.id),
      spent: p.spots.filter((x) => x.kind === 'gather' && !ready(s, p.id + '/' + x.id)).map((x) => x.id),
    }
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
    if (ui.talk && !ui.bot && !['romance', 'say', 'skip', 'audio', 'pause', 'close', 'help', 'home', 'reset', 'confirm'].includes(id) && !id.startsWith('choice-'))
      return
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
        approach()
        break
      case 'cabin':
        board()
        break
      case 'leave':
        leave()
        break
      case 'use':
        use()
        break
      case 'say':
        proceed()
        break
      case 'skip': {
        const sc = sceneOf()
        if (sc) finish(s, sc)
        ui.talk = null
        if (s.dock) cue('dock:' + s.dock)
        break
      }
      case 'romance':
        setRomance(s, !s.tale.romance)
        if (!s.tale.romance && sceneOf()?.romance) {
          ui.talk = null
          if (s.tale.flags.includes('ending')) cue('talk:juno')
        }
        say(s.tale.romance ? "Juno's story is on" : "Juno's story is off · the main story continues")
        break
      case 'hold':
        show('hold')
        break
      case 'auto':
        if (s.dock) ui.auto = !ui.auto
        else if (!s.warp) s.auto = !s.auto
        break
      case 'cycle': {
        const list = marks(w, s.system)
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
        if (id.startsWith('choice-')) pick(Number(id.slice(7)))
        if (id.startsWith('liftoff-')) {
          if (liftoff(w, s, id.slice(8))) {
            ui.inside = false
            ui.modal = null
            ui.talk = null
            sound('depart')
            say('Climbing to orbit')
          } else say('Not enough fuel for that climb')
        }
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
  function walk(stride: Stride) {
    const s = ui.s
    const p = planet(w, s.landed)
    const area = ui.inside ? cabinArea : areaOf(p!)
    const go = ui.talk ? STILL : stride
    step(area, ui.me, go.x, go.z, ui.inside ? 2.5 : go.run ? 7.2 : 4.4)
    // Juno keeps to her posts aboard, comes over when she has something to say,
    // and follows a few steps behind on a planet.
    const wants = ui.inside && !!sceneAt(w, s, 'talk:juno')
    let goal: [number, number] = [ui.me.x, ui.me.z],
      stop = 2.2
    if (ui.inside && !wants) {
      const post = junoPost()
      goal = [post[0], post[1]]
      stop = 0.3
    } else if (ui.inside) stop = 1.4
    else {
      // Follow the actual path round the pad and buildings, keeping enough
      // distance to avoid stealing prompts from people or parcels.
      const last = trail.at(-1)
      if (!last || Math.hypot(last[0] - ui.me.x, last[1] - ui.me.z) > 0.6) trail.push(goal)
      while (trail.length > 1 &&
        Math.hypot(trail[0][0] - ui.juno.x, trail[0][1] - ui.juno.z) < 0.8) trail.shift()
      if (trail.length > 6) {
        goal = trail[0]
        stop = 0.22
      } else if (sceneAt(w, s, 'talk:juno@' + s.landed)) stop = 1.58
    }
    const facing = ui.talk?.who === 'juno' || (ui.talk && !ui.inside)
    const j = facing ? { x: 0, z: 0, d: 0 } : seek(ui.juno, goal[0], goal[1], stop)
    step(area, ui.juno, j.x, j.z, ui.inside ? 2.2 : trail.length > 9 ? 7.5 : 4.8)
    if (facing || (j.d < stop + 0.1 && !ui.inside))
      ui.juno.heading = Math.atan2(ui.me.x - ui.juno.x, -(ui.me.z - ui.juno.z))
    if (ui.inside && !wants && j.d < 0.4) ui.juno.heading = junoPost()[2]
    const near = nearest(usable(), ui.me)?.id ?? null
    const changed = near !== ui.spot
    ui.spot = near
    return changed
  }
  function advance(input: Controls, stride: Stride = STILL) {
    const { s, bot } = ui
    if (ui.title || ui.modal) return false
    const onFoot = ui.inside || !!s.landed
    if (bot?.stage === 'walk') {
      const field = planet(w, s.landed)!.spots.find((x) => x.kind === 'gather')!
      stride = { ...seek(ui.me, ...field.at, 1), run: false }
    }
    const moved = onFoot ? walk(stride) : false
    const talking = ui.talk?.at
    const docked = s.dock,
      auto = s.auto,
      warping = !!s.warp,
      reports = s.news[0]?.at,
      stage = bot?.stage
    if (bot) {
      pilot(w, s, bot)
      if (ui.talk && (s.tick - ui.talk.at >= HZ * 3.5 || stage !== bot.stage)) {
        if (ui.talk.choosing) pick(0)
        else proceed()
      }
      if (stage !== bot.stage) {
        if (bot.stage === 'aboard') board()
        if (bot.stage === 'greeting') cue('talk:juno')
        if (bot.stage === 'radio') cue('comms')
        if (bot.stage === 'descent') leave()
        if (bot.stage === 'valley') arriveSurface()
        if (stage === 'walk') ui.spot = null
      }
    }
    tick(w, s, input)
    if (!docked && s.dock) arrive()
    if (bot && s.dock && stage !== bot.stage && bot.cargo) {
      ui.selected = bot.cargo
      if (bot.to && bot.to !== s.dock) ui.to = bot.to
    }
    if (reports !== s.news[0]?.at) sound('report')
    if (s.tick % (HZ * 3) === 0) save()
    if (ui.inside && !s.dock && !s.landed && !s.auto && !s.warp) s.auto = true
    return (
      moved ||
      talking !== ui.talk?.at ||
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
  return { ui, action, advance, paint, surfaceState }
}
