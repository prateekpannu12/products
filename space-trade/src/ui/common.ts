import { capacity, cargo, worth, local, type Game } from '../sim/state.ts'
import type { World } from '../sim/schema.ts'
import type { Bot } from '../sim/trader.ts'
import type { Walker } from '../sim/walk.ts'
import { icon, wordmark } from './icons.ts'

export type Modal = 'help' | 'pause' | 'reset' | 'news' | 'map' | 'yard' | 'win' | 'hold' | 'ascent'
// An open conversation: a story scene (by id) or a single idle line.
export type Talk = {
  scene: string | null
  line: number
  who: string
  text: string
  choosing: boolean
  reply: string | null
  at: number
}
export type Interface = {
  w: World
  s: Game
  bot: Bot | null
  title: boolean
  saved: boolean
  muted: boolean
  modal: Modal | null
  selected: string
  to: string
  count: number
  auto: boolean
  read: number
  mapSystem: string
  helpFrom: Modal | null
  inside: boolean
  me: Walker
  juno: Walker
  spot: string | null
  talk: Talk | null
  leg: number
}
const nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
export const number = (n: number) => nf.format(n)
export const cr = (n: number) => number(n) + ' <small>cr</small>'
export const signed = (n: number) => (n > 0 ? '+' : '') + cr(n)
export const dist = (n: number) => (n < 1000 ? Math.round(n) + ' m' : (n / 1000).toFixed(2) + ' km')
export const key = (k: string) => `<kbd>${k}</kbd>`
export const tag = (name: string) => `<span class="tag">${name}</span>`
export const stripes = '<i class="stripes" aria-hidden="true"></i>'
export const button = (id: string, html: string, cls = '', disabled = false, label = '') =>
  `<button type="button" data-action="${id}" class="${cls}" ${disabled ? 'disabled' : ''} ${label ? `aria-label="${label}" title="${label}"` : ''}>${html}</button>`
export const square = (id: string, symbol: string, label: string, cls = '') =>
  button(id, icon(symbol), 'square ' + cls, false, label)
export const audioButton = (ui: Interface) =>
  square('audio', ui.muted ? 'mute' : 'audio', ui.muted ? 'Enable sound' : 'Mute sound')

export function titleScreen(ui: Interface) {
  const expand = !!document.fullscreenElement
  const w = ui.w,
    sys = local(w, ui.s)
  const ship = w.ships[ui.s.ship]
  return `<div class="title screen">
   <div class="utility">
     ${audioButton(ui)}
     ${document.fullscreenEnabled ? square('expand', expand ? 'shrink' : 'expand', expand ? 'Exit fullscreen' : 'Fullscreen') : ''}
   </div>
   <div class="title-main">
    <div class="eyebrow">${stripes} Space Trader <i></i></div>
    <h1>${wordmark}</h1>
    <div class="menu">
     ${button('start', icon('play', 21) + (ui.saved ? 'Continue' : 'Start game') + icon('next', 19), 'primary')}
     ${button('watch', icon('eye', 22) + 'Watch it play' + icon('right', 16))}
     ${button('help', icon('book', 22) + 'How to play' + icon('right', 16))}
     ${ui.saved ? button('reset', icon('reset', 16) + 'New game', 'subtle') : ''}
    </div>
   </div>
   <footer>
    <div class="build"><i></i>${sys.name} system<span></span>${w.demo ? 'Demo' : 'Flight log'} · v1.0</div>
    <div class="ship-id"><span>${ship.name}</span>${ship.role}${stripes}</div>
   </footer>
 </div>`
}

export function stats(w: World, s: Game) {
  return `<div class="stats">
  <div class="money">${icon('credits', 22)}<div>${tag('Credits')}<b>${number(s.credits)}</b></div></div>
  <div>${icon('cargo', 21)}<div>${tag('Cargo')}<b>${cargo(s)}<em> / ${capacity(w, s)} t</em></b></div></div>
  <div class="${s.fuel < 20 ? 'low' : ''}">${icon('fuel', 21)}<div>${tag('Fuel')}<b>${s.fuel}<em> / ${w.tank}</em></b></div></div>
 </div>`
}
export function progress(w: World, s: Game) {
  const n = worth(w, s),
    fraction = Math.min(100, (n / w.goal) * 100)
  return `<div class="goal" title="Net worth includes credits, cargo at cost and ship investment">
  <div>${tag(s.completed ? 'Goal reached' : 'Net worth')} <b>${number(n)} <em>/ ${number(w.goal)} cr</em></b></div>
  <div class="meter"><i style="width:${fraction}%"></i></div>
 </div>`
}
export function utilities(ui: Interface) {
  const news = ui.s.news[0]?.at > ui.read
  return `<div class="utility">
  ${square('news', 'news', 'Market news (N)', news ? 'unread' : '')}
  ${audioButton(ui)}
  ${square('pause', 'pause', 'Pause (Esc)')}
 </div>`
}

export function hud(ui: Interface, location: string) {
  return `<header>
   <div class="location">${location}</div>
   ${stats(ui.w, ui.s)}
   ${utilities(ui)}
 </header>`
}

export function watchBar(ui: Interface) {
  return ui.bot
    ? `<div class="watch-bar">${icon('eye', 18)}<strong>Watch mode</strong><span>${ui.bot.message}</span>${button('stop', 'Exit ' + icon('close', 15), 'compact')}</div>`
    : ''
}
