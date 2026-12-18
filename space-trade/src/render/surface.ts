import * as T from 'three'
import type { Person, Planet } from '../sim/schema.ts'
import { scenery, type Walker } from '../sim/walk.ts'
import { beacon, figure, marker, type Figure } from './figures.ts'

export type SurfaceView = {
  planet: Planet
  me: Walker
  juno: Walker | null
  spot: string | null
  hidden: string[]
  spent: string[]
}

function hash(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function value(x: number, z: number) {
  const ix = Math.floor(x),
    iz = Math.floor(z)
  const fx = x - ix,
    fz = z - iz
  const u = fx * fx * (3 - 2 * fx),
    v = fz * fz * (3 - 2 * fz)
  const a = hash(ix, iz),
    b = hash(ix + 1, iz),
    c = hash(ix, iz + 1),
    d = hash(ix + 1, iz + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
const fbm = (x: number, z: number) =>
  value(x, z) * 0.5 + value(x * 2.03, z * 2.03) * 0.25 + value(x * 4.1, z * 4.1) * 0.125
type Terrain = Planet['terrain']
// Flat where people walk. Valleys rise into hills, coasts fall into the sea,
// ember worlds climb into tall crags.
export function heightAt(x: number, z: number, kind: Terrain = 'valley') {
  const r = Math.max(Math.abs(x), Math.abs(z))
  const rise = Math.min(1, Math.max(0, (r - 70) / 60))
  const ground = (fbm(x * 0.05, z * 0.05) - 0.45) * 0.3
  if (kind === 'coast') {
    const fall = Math.min(1, Math.max(0, (r - 66) / 30))
    return ground + (fbm(x * 0.03, z * 0.03) - 0.5) * 0.5 - fall * 7
  }
  const tall = kind === 'ember' ? 1.7 : 1
  return ground + rise * rise * (10 + 26 * fbm(x * 0.018 + 4, z * 0.018)) * tall
}

function footing(x: number, z: number, kind: Terrain) {
  return Math.hypot(x, z) < 9.1 ? 0.24 : heightAt(x, z, kind)
}

function terrain(p: Planet) {
  const size = 320,
    seg = 128
  const geo = new T.PlaneGeometry(size, size, seg, seg)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position as T.BufferAttribute
  const colors = new Float32Array(pos.count * 3)
  const [ocean, low, high] = p.palette.map((c) => new T.Color(c))
  const path = new T.Color('#d8c9a0')
  const c = new T.Color()
  const dome = p.spots.find((s) => s.id === 'dome')?.at ?? [0, 0]
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    const h = heightAt(x, z, p.terrain)
    pos.setY(i, h)
    const n = fbm(x * 0.09 + 9, z * 0.09)
    c.copy(low).lerp(high, Math.min(1, Math.max(0, (h - 3) / 22)))
    const patch = fbm(x * 0.022 + 2, z * 0.022 - 5)
    c.offsetHSL((patch - 0.5) * 0.05, (patch - 0.5) * 0.2, (n - 0.5) * 0.2 + (patch - 0.5) * 0.12)
    // Trodden path from the pad to the dome.
    const t = Math.max(0, Math.min(1, (x * dome[0] + z * dome[1]) / (dome[0] ** 2 + dome[1] ** 2)))
    const off = Math.hypot(x - dome[0] * t, z - dome[1] * t)
    if (off < 2.2) c.lerp(path, 0.55 * (1 - off / 2.2))
    if (h < -0.1) c.lerp(ocean, p.terrain === 'coast' ? Math.min(0.7, -h * 0.4) : 0.3)
    colors.set([c.r, c.g, c.b], i * 3)
  }
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return new T.Mesh(geo, new T.MeshLambertMaterial({ vertexColors: true }))
}

function skyDome(p: Planet) {
  const sky = new T.Color(p.palette[3])
  const sunY = p.terrain === 'ember' ? '.12' : '.42'
  return new T.Mesh(
    new T.SphereGeometry(420, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: { sky: { value: sky } },
      vertexShader: `varying vec3 vDir; void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: /* glsl */ `#define SUNY ${sunY}
      uniform vec3 sky; varying vec3 vDir;
        void main(){
          float h=max(vDir.y,0.);
          vec3 horizon=mix(sky,vec3(1.,.95,.86),.45);
          vec3 zen=sky*.62;
          vec3 c=mix(horizon,zen,pow(h,.55));
          vec3 sun=normalize(vec3(-.5,SUNY,-.75));
          float d=max(dot(vDir,sun),0.);
          c+=vec3(1.,.86,.62)*(pow(d,180.)*1.6+pow(d,8.)*.18);
          gl_FragColor=vec4(c,1.);
        }`,
    }),
  )
}

// Collect the meshes inside a named part so scenery can be instanced.
function meshes(part: T.Object3D) {
  const list: T.Mesh[] = []
  part.updateMatrixWorld(true)
  part.traverse((o) => {
    if ((o as T.Mesh).isMesh) list.push(o as T.Mesh)
  })
  return list
}

export function surfaceScene(models: Record<string, T.Object3D>, people: Person[]) {
  const camera = new T.PerspectiveCamera(50, 1, 0.2, 900)
  const kit = models.outpost
  const part = (name: string) => kit.getObjectByName(name)!
  const built = new Map<string, ReturnType<typeof build>>()
  const focus = new T.Vector3(),
    eye = new T.Vector3()
  let placed = ''
  const sight = new T.Raycaster()
  const towards = new T.Vector3()

  function build(p: Planet, model: string) {
    const scene = new T.Scene()
    const sky = new T.Color(p.palette[3])
    const ember = p.terrain === 'ember'
    scene.fog = new T.Fog(new T.Color(sky).lerp(new T.Color('#fff2dc'), ember ? 0.2 : 0.45), 70, 330)
    scene.add(skyDome(p), terrain(p))
    if (p.terrain === 'coast') {
      const sea = new T.Mesh(
        new T.PlaneGeometry(1200, 1200),
        new T.MeshLambertMaterial({
          color: p.palette[0],
          emissive: new T.Color(p.palette[0]).multiplyScalar(0.18),
        }),
      )
      sea.rotation.x = -Math.PI / 2
      sea.position.y = -0.6
      scene.add(sea)
    }
    const sun = new T.DirectionalLight(ember ? 0xffc49a : 0xfff1d6, ember ? 1.8 : 2.3)
    sun.position.set(-50, ember ? 18 : 60, -70)
    scene.add(sun, new T.HemisphereLight(sky.getHex(), 0x5a4a3a, 1.25))
    // Scenery: one instanced mesh per material group of each model.
    const props = scenery(p)
    const byModel = new Map<string, typeof props>()
    for (const q of props) byModel.set(q.model, [...(byModel.get(q.model) ?? []), q])
    const tmp = new T.Object3D()
    for (const [model, list] of byModel) {
      for (const mesh of meshes(part(model))) {
        const inst = new T.InstancedMesh(mesh.geometry, mesh.material, list.length)
        list.forEach((q, i) => {
          tmp.position.set(q.x, heightAt(q.x, q.z, p.terrain), q.z)
          tmp.rotation.set(0, q.turn, 0)
          tmp.scale.setScalar(q.scale * (model === 'pad' ? 1.3 : 1))
          tmp.updateMatrix()
          inst.setMatrixAt(i, tmp.matrix)
        })
        scene.add(inst)
      }
    }
    // A pond by the spring.
    const spring = p.spots.find((s) => s.model === 'spring')
    if (spring) {
      const pond = new T.Mesh(
        new T.CircleGeometry(4.2, 28),
        new T.MeshLambertMaterial({
          color: p.palette[0],
          emissive: new T.Color(p.palette[0]).multiplyScalar(0.25),
        }),
      )
      pond.rotation.x = -Math.PI / 2
      pond.position.set(spring.at[0] + 3.5, 0.06, spring.at[1] + 2.5)
      scene.add(pond)
    }
    // Current hull, parked on the pad with landing legs down.
    const ship = models[model].clone(true)
    ship.position.set(0, 1.55, 0)
    ship.rotation.y = 0.75
    scene.add(ship)
    const shade = new T.Mesh(
      new T.CircleGeometry(5.1, 32),
      new T.MeshBasicMaterial({ color: 0x0c1022, transparent: true, opacity: 0.38, depthWrite: false }),
    )
    shade.rotation.x = -Math.PI / 2
    shade.scale.y = 0.82
    shade.position.set(0.38, 0.255, 0.6)
    scene.add(shade)
    for (const [x, z] of [
      [0, -2.6],
      [-2.2, 2.2],
      [2.2, 2.2],
    ]) {
      const leg = new T.Mesh(
        new T.CylinderGeometry(0.09, 0.14, 1.5, 6),
        new T.MeshLambertMaterial({ color: 0x5b6878 }),
      )
      leg.position.set(x, -0.85, z)
      ship.add(leg)
    }
    // Interactable things.
    const items = new Map<string, T.Object3D>()
    const tips = new Map<string, T.Object3D>()
    const npcs = new Map<string, Figure>()
    const tint = { gather: 0xffc56e, npc: 0x9ee06b, parcel: 0xff964b, ship: 0x6fe7ff, feature: 0 }
    for (const spot of p.spots) {
      if (spot.kind === 'feature') continue
      const [x, z] = spot.at
      if (spot.kind === 'npc') {
        const kind = people.find((x) => x.id === spot.person)?.model ?? 'settler'
        const f = figure(models[kind], kind)
        npcs.set(spot.id, f)
        scene.add(f.root)
      } else if (spot.model) {
        const obj = part(spot.model).clone(true)
        obj.position.set(x, heightAt(x, z, p.terrain), z)
        items.set(spot.id, obj)
        scene.add(obj)
      }
      const tip = beacon(tint[spot.kind])
      tip.position.set(x, spot.kind === 'npc' ? 2.35 : spot.kind === 'ship' ? 3.4 : 2.1, z)
      tips.set(spot.id, tip)
      scene.add(tip)
    }
    // Fade just the parked hull if it crosses the camera's line of sight.
    const skin = meshes(ship).flatMap((mesh) => {
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => m.clone())
        return mesh.material
      }
      const material = mesh.material.clone()
      mesh.material = material
      return material
    })
    const me = figure(models.pilot, 'pilot')
    const juno = figure(models.juno, 'juno')
    const ring = marker()
    const shadows = [me, juno, ...npcs.values()].map((f) => {
      const blob = new T.Mesh(
        new T.CircleGeometry(0.42, 16),
        new T.MeshBasicMaterial({
          color: 0x000000,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        }),
      )
      blob.rotation.x = -Math.PI / 2
      scene.add(blob)
      return { f, blob }
    })
    scene.add(me.root, juno.root, ring)
    return { scene, items, tips, npcs, me, juno, ring, shadows, ship, skin }
  }

  function frame(v: SurfaceView, time: number, ratio: number, dt: number, model: string) {
    let b = built.get(v.planet.id + model)
    if (!b) {
      b = build(v.planet, model)
      built.set(v.planet.id + model, b)
    }
    const { me, juno, ring } = b
    const kind = v.planet.terrain
    me.set(v.me.x, footing(v.me.x, v.me.z, kind), v.me.z, v.me.heading, v.me.speed, v.me.phase, time)
    juno.root.visible = !!v.juno
    if (v.juno)
      juno.set(
        v.juno.x,
        footing(v.juno.x, v.juno.z, kind),
        v.juno.z,
        v.juno.heading,
        v.juno.speed,
        v.juno.phase,
        time,
      )
    for (const spot of v.planet.spots) {
      const item = b.items.get(spot.id),
        tip = b.tips.get(spot.id)
      const hidden = v.hidden.includes(spot.id),
        spent = v.spent.includes(spot.id)
      if (item) {
        item.visible = !hidden
        item.scale.setScalar(spent ? 0.45 : 1)
        if (spot.kind === 'parcel') item.rotation.y = time * 0.8
      }
      if (tip) {
        tip.visible = !hidden && !spent
        tip.position.y +=
          (2.1 +
            (spot.kind === 'npc' ? 0.25 : spot.kind === 'ship' ? 1.3 : 0) +
            0.1 * Math.sin(time * 2.2 + spot.at[0]) -
            tip.position.y) *
          0.5
        tip.rotation.y = time * 1.4
      }
      const person = b.npcs.get(spot.id)
      if (person) {
        const face = Math.hypot(v.me.x - spot.at[0], v.me.z - spot.at[1]) < 7
        const heading = face ? Math.atan2(v.me.x - spot.at[0], -(v.me.z - spot.at[1])) : 0.6
        person.set(spot.at[0], footing(spot.at[0], spot.at[1], kind), spot.at[1], heading, 0, 0, time)
      }
    }
    for (const { f, blob } of b.shadows) {
      blob.visible = f.root.visible
      blob.position.set(
        f.root.position.x,
        footing(f.root.position.x, f.root.position.z, kind) + 0.03,
        f.root.position.z,
      )
    }
    const spot =
      v.spot === 'juno' && v.juno
        ? { at: [v.juno.x, v.juno.z] }
        : v.planet.spots.find((s) => s.id === v.spot)
    ring.visible = !!spot
    if (spot) ring.position.set(spot.at[0], footing(spot.at[0], spot.at[1], kind) + 0.05, spot.at[1])
    ring.scale.setScalar(1.3 + 0.08 * Math.sin(time * 4))
    // High third-person camera that eases after the player.
    const portrait = ratio < 1
    camera.fov = portrait ? 64 : 56
    camera.aspect = ratio
    camera.updateProjectionMatrix()
    const back = portrait ? 16 : 12,
      up = portrait ? 7.9 : 5.1
    const snap = placed !== v.planet.id
    placed = v.planet.id
    focus.lerp(new T.Vector3(v.me.x, 1.45, v.me.z - 2.4), snap ? 1 : 1 - Math.exp(-dt * 9))
    eye.set(focus.x, focus.y + up, focus.z + back + 2.4)
    camera.position.copy(eye)
    camera.lookAt(focus)
    // A broadside wing can hide the pilot even on the near side of the pad.
    // Cast toward the torso only while the camera is passing over the ship.
    let occluded = false
    if (Math.abs(v.me.x) < 9 && v.me.z > -22 && v.me.z < 9) {
      towards.copy(me.root.position)
      towards.y += 0.95
      towards.sub(eye)
      sight.far = towards.length()
      sight.set(eye, towards.normalize())
      b.ship.updateMatrixWorld()
      occluded = sight.intersectObject(b.ship, true).length > 0
    }
    for (const mat of b.skin) {
      mat.opacity = T.MathUtils.damp(mat.opacity, occluded ? 0.1 : 1, 12, dt)
      mat.transparent = mat.opacity < 0.995
      mat.depthWrite = !mat.transparent
    }
    return b
  }
  // For the cabin's view out of the windscreen while landed.
  function backdrop(p: Planet, view: T.Camera, model: string) {
    let b = built.get(p.id + model)
    if (!b) {
      b = build(p, model)
      built.set(p.id + model, b)
    }
    b.me.root.visible = b.juno.root.visible = b.ring.visible = false
    b.ship.visible = false
    camera.position.set(0, 2.4, 0)
    camera.quaternion
      .copy(view.quaternion)
      .premultiply(new T.Quaternion().setFromEuler(new T.Euler(0, 0.75, 0)))
    camera.fov = (view as T.PerspectiveCamera).fov
    camera.aspect = (view as T.PerspectiveCamera).aspect
    camera.updateProjectionMatrix()
    placed = ''
    return { scene: b.scene, camera, restore: () => (b!.me.root.visible = b!.ship.visible = true) }
  }
  return { camera, frame, backdrop }
}
