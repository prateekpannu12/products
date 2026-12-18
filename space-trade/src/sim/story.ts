// Story progress is a set of flags plus seen scenes. Pure, saved with the game.
import type { Choice, Scene, World } from './schema.ts'
import { clamp, worth, type Game } from './state.ts'

export function eligible(w: World, s: Game, sc: Scene): boolean {
  const t = s.tale
  return (
    !t.seen.includes(sc.id) &&
    (!sc.romance ||
      (t.romance &&
        !t.flags.includes('r-friends') &&
        (!t.flags.includes('ending') || sc.needs.includes('ending')))) &&
    (!sc.needs.includes('ending') || (!t.flags.includes('r-crew') && !t.flags.includes('r-together'))) &&
    sc.needs.every((f) => t.flags.includes(f)) &&
    (sc.trips === undefined || s.trips >= sc.trips) &&
    (sc.worth === undefined || s.completed || worth(w, s) >= sc.worth * w.goal) &&
    (sc.heart === undefined || t.heart >= sc.heart) &&
    (!sc.fallbackFor ||
      !w.scenes.some((x) => x.id === sc.fallbackFor && !x.fallbackFor && eligible(w, s, x)))
  )
}
// The next scene for a place key: talk:juno, talk:juno@verdance, comms, land:verdance, site:x, dock:y.
export function sceneAt(w: World, s: Game, where: string) {
  return w.scenes.find((sc) => sc.where === where && eligible(w, s, sc)) ?? null
}
export function waiting(w: World, s: Game, prefix: string) {
  return w.scenes.some((sc) => sc.where.startsWith(prefix) && eligible(w, s, sc))
}
// Main-line objective: the first unseen scene with a hint. Side and romance scenes never block it.
export function objective(w: World, s: Game) {
  const next = w.scenes.find((sc) => !!sc.hint && !sc.romance && !s.tale.seen.includes(sc.id))
  return next ? { scene: next, ready: eligible(w, s, next) } : null
}
export function chapter(w: World, s: Game) {
  return objective(w, s)?.scene.chapter ?? Math.max(...w.scenes.map((sc) => sc.chapter))
}
export function choose(s: Game, c: Choice) {
  if (s.tale.romance) s.tale.heart = clamp(s.tale.heart + (c.heart ?? 0), 0, 100)
  for (const f of c.sets ?? []) if (!s.tale.flags.includes(f)) s.tale.flags.push(f)
}
// Finishing or skipping a scene records it and applies its story flags.
// Skipping a romance scene forgoes its affection but keeps the main story moving.
export function finish(s: Game, sc: Scene) {
  if (!s.tale.seen.includes(sc.id)) s.tale.seen.push(sc.id)
  for (const f of sc.sets) if (!s.tale.flags.includes(f)) s.tale.flags.push(f)
}
export function setRomance(s: Game, on: boolean) {
  s.tale.romance = on
}
