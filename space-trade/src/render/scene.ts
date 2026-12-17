import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import kestrel from '../assets/kestrel.glb'
import wheel from '../assets/wheel.glb'
import forge from '../assets/forge.glb'
import spire from '../assets/spire.glb'
import rock from '../assets/rock.glb'
import type { World } from '../sim/schema.ts'
import { local, target, type Game } from '../sim/state.ts'
import { cosmos, flareTexture, glow, noise } from './cosmos.ts'

const assets: Record<string, string> = { kestrel, wheel, forge, spire, rock }

function trails() {
  const root = new T.Group()
  const power = { value: 1 }
  const flare = flareTexture()
  const cone = new T.CylinderGeometry(0.065, 0.67, 1, 12, 1, true)
  cone.rotateX(Math.PI / 2)
  cone.translate(0, 0, 0.5)
  const exhaust = new T.ShaderMaterial({
    uniforms: { power },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      uniform float power;
      void main(){
        vec3 p=position;
        vUv=uv;
        p.z*=2.+power*18.;
        p.y-=power*1.28*pow(uv.y,2.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float power;
      void main(){
        float a=pow(1.-vUv.y,2.4);
        gl_FragColor=vec4(mix(vec3(.055,.48,1.),vec3(.75,1.,1.),pow(a,6.)),a*(.5+power*.43));
      }`,
  })
  const flares: T.Sprite[] = []
  for (const side of [-1, 1]) {
    for (const [x, y, z, r] of [
      [3.17, 0.025, 4.88, 1],
      [1.85, 0.03, 3.79, 0.43],
    ]) {
      const engine = new T.Group()
      engine.position.set(x * side, y, z)
      engine.scale.setScalar(r)
      const halo = glow(flare, 0x1fb2ff, 9, 1)
      halo.position.z = 0.31
      const core = glow(flare, 0x53efff, 3.2, 1)
      core.position.z = 0.35
      const flash = glow(flare, 0x53dafa, 8, 0.81)
      flash.position.z = 0.39
      flash.scale.y = 0.5
      const plume = new T.Mesh(cone, exhaust)
      flares.push(halo)
      engine.add(plume, halo, core, flash)
      root.add(engine)
    }
  }
  function set(t: number, p: number) {
    power.value = p * (1 + 0.018 * Math.sin(t * 20))
    for (const f of flares) f.material.opacity = 0.38 + 0.72 * power.value
  }
  return { root, set }
}

function asteroids(model: T.Object3D) {
  const mesh = model.getObjectByProperty('isMesh', true) as T.Mesh
  const count = 270
  const rng = noise(535)
  const stones = new T.InstancedMesh(mesh.geometry, mesh.material, count)
  const mat = new T.Object3D()
  for (let i = 0; i < count; i++) {
    const a = i < 85 ? (rng() - 0.5) * 1.6 : rng() * Math.PI * 2
    const y = (rng() - 0.5) * 0.41 - 0.18 + Math.sin(a * 2) * 0.16
    const r = 180 + rng() * 2400
    mat.position.set(Math.sin(a) * r, y * r, -Math.cos(a) * r)
    mat.rotation.set(rng() * 6, rng() * 6, rng() * 6)
    mat.scale.setScalar((0.00094 + 0.013 * rng() ** 5) * r)
    if (i === 0) {
      mat.position.set(-112, -59, -150)
      mat.scale.setScalar(16)
    }
    if (i === 1) {
      mat.position.set(125, -50, -170)
      mat.scale.setScalar(19)
    }
    if (i === 2) {
      mat.position.set(100, -26, -190)
      mat.scale.setScalar(5)
    }
    mat.updateMatrix()
    stones.setMatrixAt(i, mat.matrix)
  }
  return stones
}

export type Renderer = Awaited<ReturnType<typeof createRenderer>>
export async function createRenderer(canvas: HTMLCanvasElement, w: World) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    powerPreference: 'high-performance',
    antialias: true,
  })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(46, 1, 0.28, 28500)
  const loader = new GLTFLoader()
  const flare = flareTexture()
  const [sky, models] = await Promise.all([
    cosmos(flare),
    Promise.all(
      Object.entries(assets).map(
        async ([name, url]) => [name, (await loader.loadAsync(url)).scene] as const,
      ),
    ).then((items) => Object.fromEntries(items)),
  ])
  const key = new T.DirectionalLight(0xffdfb7, 2.8)
  key.position.set(3, 10, 3)
  const rim = new T.DirectionalLight(0xffb15c, 4.3)
  rim.position.set(-6, 3, -9)
  const fill = new T.DirectionalLight(0x72caff, 1.5)
  fill.position.set(-2, -3, 6)
  scene.add(key, rim, fill, new T.HemisphereLight(0xd8edff, 0x775b88, 1.12))
  const ship = new T.Group(),
    jets = trails()
  ship.add(models.kestrel, jets.root)
  const stations = w.systems[0].stations.map((p) => {
    const body = models[p.model]
    const hub = glow(flare, 0x54d8ff, 48, 0.83)
    hub.position.y = 55
    const node = new T.Group()
    node.add(body, hub)
    node.scale.setScalar(6.2)
    hub.position.y = 8
    hub.scale.setScalar(9)
    scene.add(node)
    return { node, body, model: p.model }
  })
  const rocks = asteroids(models.rock)
  scene.add(sky.root, ship, rocks)
  const attitude = new T.Quaternion()
  const view = new T.Vector3()
  const projection = new T.Vector3()
  const angles = new T.Euler(0, 0, 0, 'YXZ')
  let ratio = 0,
    density = 1,
    portrait = false,
    width = 0,
    height = 0
  function resize() {
    width = window.innerWidth
    height = window.innerHeight
    ratio = width / height
    portrait = ratio < 1
    density = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(3100000 / (width * height)))
    renderer.setPixelRatio(density)
    renderer.setSize(width, height, false)
    camera.aspect = ratio
  }
  resize()
  function draw(s: Game, title: boolean, time: number, mouseX = 0, mouseY = 0) {
    if (width !== window.innerWidth || height !== window.innerHeight) resize()
    const system = local(w, s)
    const fov = title ? 46 : s.warp > 0 ? 73 : 55
    camera.fov = fov
    camera.updateProjectionMatrix()
    sky.arrange(system, title, ratio, density)
    sky.animate(time)
    if (title) {
      camera.position.set(0, 0, 0)
      camera.rotation.set(0, 0, 0)
      const z = 24
      const wide = Math.min(1, ratio / 1.6)
      ship.scale.setScalar(portrait ? ratio * 1.06 : wide * 0.99)
      ship.position.set(portrait ? 0.95 : ratio * 4.1, portrait ? 3.98 : -1.92, z * -1)
      ship.position.x += mouseX * 0.15
      ship.position.y += Math.sin(time * 0.63) * 0.13 - mouseY * 0.13
      ship.rotation.set(
        0.38 + 0.022 * Math.sin(time * 0.51) + mouseY * 0.033,
        -0.92 + mouseX * 0.065,
        -0.23 + 0.039 * Math.sin(time * 0.46),
        'YXZ',
      )
      jets.set(time, 1)
    } else {
      attitude.setFromEuler(angles.set(s.pitch, -s.yaw, 0, 'YXZ'))
      camera.quaternion.copy(attitude)
      camera.rotateX(-0.105)
      camera.rotateZ(s.bank * 0.18)
      const follow = portrait ? Math.max(35, 22 / ratio) : 34
      view.set(0, follow * 0.313, follow + s.speed * 0.013).applyQuaternion(attitude)
      camera.position.fromArray(s.pos).add(view)
      ship.position.fromArray(s.pos)
      ship.position.y += Math.sin(time * 1.52) * 0.058
      ship.scale.setScalar(1)
      ship.quaternion.copy(attitude)
      ship.rotateZ(s.bank)
      jets.set(time, s.warp ? 1.8 : Math.min(1, s.speed / 192))
    }
    for (const entry of stations) {
      const p = system.stations.find((s) => s.model === entry.model)!
      entry.node.position.fromArray(p.position)
      entry.node.visible = !title
      entry.node.rotation.set(0.94, 0.29, 0.32)
      entry.body.rotation.y = time * 0.062
    }
    sky.root.position.copy(camera.position)
    rocks.position.copy(camera.position)
    rocks.rotation.y = 0.02 * Math.sin(time * 0.062)
    rocks.rotation.z = 0.027 * Math.cos(time * 0.097)
    renderer.render(scene, camera)
    if (title) projection.set(0, 0, 0)
    else projection.fromArray(target(w, s).position).project(camera)
    return {
      x: projection.x,
      y: projection.y,
      front: projection.z < 1,
      calls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
    }
  }
  return { draw, resize }
}
