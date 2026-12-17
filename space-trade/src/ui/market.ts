import { local, station, systemOf, type Listing } from '../sim/state.ts'
import { leg } from '../sim/flight.ts'
import { best, route } from '../sim/trader.ts'
import { lot, maxLoad, maxSell, rate } from '../sim/market.ts'
import { button, cr, hud, number, progress, signed, tag, watchBar, type Interface } from './common.ts'
import { icon } from './icons.ts'

export function spark(l: Listing) {
  const v = l.history
  const low = Math.min(...v) - 0.25,
    high = Math.max(...v) + 0.25
  const pts = v.map((x, i) => `${i * 4},${(22 - ((x - low) * 20) / (high - low)).toFixed(1)}`).join(' ')
  const last = v.at(-1)!
  return `<svg viewBox="0 0 92 24" class="spark ${last >= v[0] ? 'rise' : 'fall'}" role="img" aria-label="Rate history from ${v[0]} to ${last} credits"><polygon fill="currentColor" opacity=".09" points="0,24 ${pts} 92,24"/><polyline fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" points="${pts}"/></svg>`
}
export function selectLot(ui: Interface, id?: string) {
  const { w, s } = ui
  const aboard = w.goods.find((g) => s.hold[g.id].qty > 0)
  const pick = id ? w.goods.find((g) => g.id === id) : aboard
  const offer = best(w, s, pick ? [pick] : w.goods)
  ui.selected = offer.good.id
  ui.count =
    !s.hold[offer.good.id].qty && offer.net > 0 && offer.qty < maxLoad(w, s, offer.good) ? offer.qty : 0
  ui.to = offer.to
}
export function amounts(ui: Interface) {
  const { w, s, selected, count } = ui
  const g = w.goods.find((g) => g.id === selected)!
  const max = maxLoad(w, s, g),
    sell = maxSell(s, g)
  return { max, sell, qty: Math.min(count || max, max), sale: Math.min(count || sell, sell), g }
}

function order(ui: Interface) {
  const { w, s, selected } = ui
  const { max, sell, qty, sale, g } = amounts(ui)
  const here = station(w, s.dock!)
  const listing = s.markets[here.id][selected]
  const held = s.hold[g.id]
  const cost = lot(g, listing, 'load', qty),
    income = lot(g, listing, 'sell', sale)
  const net = sale ? income - Math.round((held.cost * sale) / held.qty) : 0
  const exportable = here.supplies.includes(g.id)
  const cat = exportable ? 'Local export' : here.needs.includes(g.id) ? 'In demand' : 'Commodity'
  const maxQty = Math.max(max, sell)
  const num = Math.min(maxQty, ui.count || maxQty)
  const empty = !max && held.qty === 0
  const suggested = !held.qty && qty < max && route(w, s, g, ui.to)?.qty === qty && qty > 0
  return `<section class="order" style="--good:${g.color}">
  <div class="product"><div class="glyph">${icon(g.symbol, 26)}</div><div>${tag(cat)}<h3>${g.name}</h3></div>${spark(listing)}</div>
  <div class="order-quotes">
    <span>Load <b>${cr(rate(g, listing, 'load'))}/t</b></span>
    <span>Sell <b>${cr(rate(g, listing, 'sell'))}/t</b></span>
    <span>Stock <b>${Math.floor(listing.stock)} t</b></span>
  </div>
  <div class="qty">
   ${button('minus', icon('minus', 17), 'compact', num <= 1, 'Reduce quantity')}
   <b>${num} t</b>
   ${button('plus', icon('plus', 17), 'compact', num >= maxQty, 'Increase quantity')}
   ${button('max', 'Max', 'compact' + (!ui.count ? ' on' : ''), !maxQty)}
  </div>
  <div class="trade-buttons ${held.qty ? 'loaded' : ''}">
   ${button('load', `<span>Load ${qty || ''}${qty ? ' t' : ''}</span><b>${qty ? cr(cost) : '—'}</b>`, 'primary', !qty)}
   ${button('sell', `<span>Sell ${sale || ''}${sale ? ' t' : ''}</span><b>${sale ? cr(income) : '—'}</b>`, 'positive', !sale)}
  </div>
  <div class="order-note">${sale ? `${held.qty} t aboard · Selling now <b class="${net >= 0 ? 'rise' : 'fall'}">${signed(net)}</b>` : empty ? (!Math.floor(listing.stock) ? 'Out of stock' : maxQty === 0 && Object.values(s.hold).some((h) => h.qty) ? 'Check hold space and credits' : 'Insufficient credits') : suggested ? 'Suggested lot for this route · Max fills the hold.' : 'Unit rates change with each tonne traded.'}</div>
 </section>`
}

function itinerary(ui: Interface) {
  const { s, w, to } = ui
  const { g, qty } = amounts(ui)
  const p = station(w, to)
  const trip = leg(w, s.dock!, to)!
  const count = s.hold[g.id].qty || qty
  const quote = route(w, s, g, to, count)!
  const short = s.fuel < trip.fuel
  const bill = Math.min((w.tank - s.fuel) * w.fuelRate, Math.floor(s.credits / w.fuelRate) * w.fuelRate)
  const canWork = s.credits < 100 && !Object.values(s.hold).some((h) => h.qty)
  return `<section class="route">
  <div class="route-title">${tag('Destination')} ${button('map', icon('route', 15) + 'Sector map', 'text-btn')}</div>
  <div class="route-choice">
    ${button('previous', icon('left', 16), 'compact', false, 'Previous port')}
    ${button('map', p.name, 'text-btn')}${button('next', icon('right', 16), 'compact', false, 'Next port')}
  </div>
  <div class="estimate">
    <span>${trip.jump ? systemOf(w, p.id).name + ' jump' : 'Flight'} · <span class="${short ? 'fall' : ''}">${trip.fuel} fuel</span></span>
    ${quote.qty ? `<span title="Current offer for ${quote.qty} t of ${g.name} less cost and ${trip.fuel * w.fuelRate} cr for fuel">Est. net <b class="${quote.net >= 0 ? 'rise' : 'fall'}">${signed(quote.net)}</b></span>` : '<span>No quote</span>'}
  </div>
  <div class="fuel-row">
   ${button('auto', icon('target', 16) + 'Auto ' + (ui.auto ? 'on' : 'off'), 'text-btn ' + (ui.auto ? 'rise' : ''))}
   ${canWork ? button('relief', 'Take a port job', 'text-btn') : button('refill', icon('fuel', 16) + (s.fuel === w.tank ? 'Tank full' : 'Refuel · ' + number(bill) + ' cr'), 'text-btn', !bill)}
  </div>
  ${button('launch', icon('launch') + (short ? 'Refuel to depart' : trip.jump ? 'Jump' : 'Launch') + icon('next', 19), 'primary', short)}
 </section>`
}

export function market(ui: Interface) {
  const { s, w } = ui
  const here = station(w, s.dock!),
    sys = local(w, s)
  const category = (g: string) => (here.supplies.includes(g) ? 0 : here.needs.includes(g) ? 1 : 2)
  const rows = [...w.goods]
    .sort((a, b) => category(a.id) - category(b.id))
    .map((g) => {
      const l = s.markets[here.id][g.id],
        n = s.hold[g.id].qty
      const kind = category(g.id)
      const row = `<span class="item" style="--good:${g.color}">${icon(g.symbol, 19)}<b>${g.name}</b></span>
    <span class="tag-cell">${kind === 0 ? '<em class="rise">Export</em>' : kind === 1 ? '<em class="gold">Demand</em>' : ''}</span>
    <span class="stock">${Math.floor(l.stock)}</span>
    <span class="chart">${spark(l)}</span>
    <b>${rate(g, l, 'load')}</b><b>${rate(g, l, 'sell')}</b>
    <span class="${n ? 'gold' : ''}">${n || '–'}</span>`
      return button('item-' + g.id, row, 'row' + (g.id === ui.selected ? ' selected' : ''))
    })
    .join('')
  const location = `<div class="station" style="--port:${here.color}">${icon('dock', 23)}
   <div>${tag('Docked · ' + sys.name)}<h2>${here.name}</h2></div></div>`
  return `<div class="market screen ${ui.bot ? 'watch' : ''}">
  ${hud(ui, location)}
  <div class="terminal">
   <div class="listing">
    <div class="market-top"><h2>Market</h2>
     ${button('yard', icon('tool', 18) + 'Shipyard' + (w.demo ? icon('lock', 13) : ''), 'compact')}
     ${button('map', icon('route', 18) + 'Sector map', 'compact')}
     ${button('cabin', icon('walk', 18) + 'Cabin', 'compact')}
    </div>
    <div class="row col-label"><span>Commodity</span><span class="tag-cell">Market</span><span class="stock">Stock</span><span class="chart">History</span><span>Load</span><span>Sell</span><span>Hold</span></div>
    <div class="rows" data-scroll>${rows}</div>
    <div class="market-foot">${progress(w, s)}<span>Rates in cr / t</span></div>
   </div>
   <aside>${order(ui)}${itinerary(ui)}</aside>
  </div>
  ${watchBar(ui)}
 </div>`
}
