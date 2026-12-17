import * as T from 'three'
import { cabinSpots } from '../data/cabin.ts'
import type { Walker } from '../sim/walk.ts'
import { beacon, figure, marker } from './figures.ts'

export type CabinView = { me: Walker; juno: Walker; spot: string | null }

// A cutaway of the Kestrel's cabin. The camera looks in from the open stern;
// space (or the planet outside) is drawn behind it by the main renderer.
export function cabinScene(models: Record<string, T.Object3D>) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(48, 1, 0.1, 80)
  const room = models.cabin.clone(true)
  scene.add(room)
  scene.add(new T.HemisphereLight(0xdfeeff, 0x3a3048, 1.35))
  const key = new T.DirectionalLight(0xfff0dc, 1.6)
  key.position.set(2, 8, 5)
  scene.add(key)
  for (const [x, z, color, power] of [
    [0, -3.1, 0x6fe7ff, 9],
    [-2.3, 4.5, 0x5fdcff, 6],
    [2.2, -0.4, 0xffc27a, 5],
    [-1.7, 1.3, 0xffd9a0, 5],
  ] as const) {
    const lamp = new T.PointLight(color, power, 6.5, 1.6)
    lamp.position.set(x, 2.1, z)
    scene.add(lamp)
  }
  // Hologram above the nav table: a slowly turning sector chart.
  const holo = new T.Group()
  const glass = new T.MeshBasicMaterial({ color: 0x7ff3ff, transparent: true, opacity: 0.55, wireframe: true })
  holo.add(new T.Mesh(new T.IcosahedronGeometry(0.34, 1), glass))
  const orbit = new T.Mesh(
    new T.TorusGeometry(0.55, 0.012, 6, 48),
    new T.MeshBasicMaterial({ color: 0xffc56e, transparent: true, opacity: 0.8 }),
  )
  orbit.rotation.x = Math.PI / 2
  holo.add(orbit)
  holo.position.set(0, 1.42, -3.1)
  scene.add(holo)
  const me = figure(models.pilot, 'pilot')
  const juno = figure(models.juno, 'juno')
  scene.add(me.root, juno.root)
  const ring = marker()
  scene.add(ring)
  const tips = cabinSpots.map((spot) => {
    const b = beacon(0x6fe7c3)
    b.position.set(spot.at[0], 2.0, spot.at[1])
    scene.add(b)
    return b
  })
  const junoTip = beacon(0x4fd1c1)
  scene.add(junoTip)
  const look = new T.Vector3()
  function frame(v: CabinView, time: number, ratio: number) {
    me.set(v.me.x, 0, v.me.z, v.me.heading, v.me.speed, v.me.phase, time)
    juno.set(v.juno.x, 0, v.juno.z, v.juno.heading, v.juno.speed, v.juno.phase, time)
    holo.rotation.y = time * 0.4
    holo.children[0].rotation.x = time * 0.13
    const spot = v.spot === 'juno' ? { at: [v.juno.x, v.juno.z] } : cabinSpots.find((s) => s.id === v.spot)
    ring.visible = !!spot
    if (spot) ring.position.set(spot.at[0], 0.03, spot.at[1])
    ring.scale.setScalar(1 + 0.06 * Math.sin(time * 4))
    tips.forEach((t, i) => (t.position.y = 2.0 + 0.08 * Math.sin(time * 2 + i)))
    junoTip.position.set(v.juno.x, 2.15 + 0.08 * Math.sin(time * 2), v.juno.z)
    // Dollhouse camera: high behind the open stern, easing towards the player.
    const portrait = ratio < 1
    const back = portrait ? 12.5 / Math.max(0.55, ratio) : 8.6
    camera.fov = portrait ? 56 : 48
    camera.aspect = ratio
    camera.updateProjectionMatrix()
    const cx = v.me.x * (portrait ? 0.25 : 0.45),
      cz = v.me.z * 0.5
    camera.position.set(cx, portrait ? 9.5 : 6.9, cz + back)
    look.set(cx, 0.6, cz - (portrait ? 0.6 : 1.4))
    camera.lookAt(look)
  }
  return { scene, camera, frame }
}
