import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import kestrel from '../assets/kestrel.glb'
import meridian from '../assets/meridian.glb?inline'
import atlas from '../assets/atlas.glb?inline'
import wheel from '../assets/wheel.glb'
import forge from '../assets/forge.glb'
import spire from '../assets/spire.glb'
import rock from '../assets/rock.glb'
import cabin from '../assets/cabin.glb'
import pilot from '../assets/pilot.glb'
import juno from '../assets/juno.glb'
import settler from '../assets/settler.glb'
import fisher from '../assets/fisher.glb?inline'
import keeper from '../assets/keeper.glb?inline'
import captain from '../assets/captain.glb?inline'
import outpost from '../assets/outpost.glb'
import relics from '../assets/relics.glb'
import type { Planet, World } from '../sim/schema.ts'
import { local, target, type Game } from '../sim/state.ts'
import { cosmos, flareTexture, glow, noise } from './cosmos.ts'
import { cabinScene, type CabinView } from './cabin.ts'
import { surfaceScene, type SurfaceView } from './surface.ts'

const assets: Record<string, string> = {
  kestrel,
  wheel,
  forge,
  spire,
  rock,
  cabin,
  pilot,
  juno,
  settler,
  outpost,
  relics,
}
if (!DEMO) Object.assign(assets, { fisher, keeper, captain, meridian, atlas })
export type View =
  | { place: 'space' }
  | { place: 'cabin'; cabin: CabinView; planet: Planet | null }
  | { place: 'surface'; surface: SurfaceView }

// Earth-like globe for planets with a landing beacon. Procedural continents and clouds.
function globe(p: Planet) {
  const [ocean, low, high, sky] = p.palette.map((c) => new T.Color(c))
  const uniforms = {
    ocean: { value: ocean },
    low: { value: low },
    high: { value: high },
    sky: { value: sky },
    lightDir: { value: new T.Vector3(0.1, 0.35, -0.93).normalize() },
    clock: { value: 0 },
  }
  const vertex = `varying vec3 vN; varying vec3 vP; varying vec3 vV;
    void main(){ vP=position; vec4 w=modelMatrix*vec4(position,1.); vN=normalize(mat3(modelMatrix)*normal); vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`
  const body = new T.Mesh(
    new T.SphereGeometry(1, 96, 64),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader: `uniform vec3 ocean,low,high,sky,lightDir; uniform float clock;
      varying vec3 vN; varying vec3 vP; varying vec3 vV;
      float h(vec3 p){ return fract(sin(dot(p,vec3(127.1,311.7,74.7)))*43758.5453); }
      float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n3(p); p*=2.07; a*=.5; } return s; }
      void main(){
        vec3 n=normalize(vN), d=normalize(vP);
        float e=fbm(d*2.4+3.1);
        float land=smoothstep(.5,.53,e), hills=smoothstep(.6,.72,e);
        vec3 c=mix(ocean*(.75+.5*e),mix(low,high,hills),land);
        float ice=smoothstep(.82,.9,abs(d.y)); c=mix(c,vec3(.93,.96,1.),ice);
        float cl=smoothstep(.52,.7,fbm(d*4.3+vec3(clock*.004,0.,0.)));
        c=mix(c,vec3(1.),cl*.85);
        float lit=dot(n,lightDir);
        float rim=1.-clamp(dot(n,normalize(vV)),0.,1.);
        vec3 col=c*(smoothstep(-.15,.7,lit)*1.15+.05)+sky*pow(rim,2.5)*smoothstep(-.3,.4,lit)*.9;
        gl_FragColor=vec4(col,1.);
      }`,
    }),
  )
  const halo = new T.Mesh(
    new T.SphereGeometry(1.045, 64, 32),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.BackSide,
      fragmentShader: `uniform vec3 sky,lightDir; varying vec3 vN; varying vec3 vV;
      void main(){ vec3 n=normalize(vN); float f=pow(1.-abs(dot(n,normalize(vV))),3.);
        gl_FragColor=vec4(sky*1.3,f*smoothstep(-.4,.5,dot(-n,-lightDir))*.85); }`,
    }),
  )
  const root = new T.Group()
  root.add(body, halo)
  root.position.fromArray(p.globe)
  root.scale.setScalar(p.radius)
  return { root, uniforms }
}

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
  // All twelve engine glows share one texture and one instanced draw.
  const plane = new T.PlaneGeometry()
  const quads = new T.InstancedBufferGeometry()
  quads.setIndex(plane.index)
  quads.setAttribute('uv', plane.attributes.uv)
  quads.setAttribute('position', plane.attributes.position)
  const centers: number[] = [],
    scales: number[] = [],
    colors: number[] = []
  for (const side of [-1, 1]) {
    for (const [x, y, z, r] of [
      [3.17, 0.025, 4.88, 1],
      [1.85, 0.03, 3.79, 0.43],
    ]) {
      const engine = new T.Group()
      engine.position.set(x * side, y, z)
      engine.scale.setScalar(r)
      for (const [size, height, dz, color, strength] of [
        [9, 9, 0.31, 0x1fb2ff, -1],
        [3.2, 3.2, 0.35, 0x53efff, 1],
        [8, 0.5, 0.39, 0x53dafa, 0.81],
      ]) {
        centers.push(x * side, y, z + dz * r)
        scales.push(size * r, height * r, strength)
        colors.push(...new T.Color(color).toArray())
      }
      engine.add(new T.Mesh(cone, exhaust))
      root.add(engine)
    }
  }
  quads.instanceCount = centers.length / 3
  for (const [name, values] of Object.entries({ centers, scales, colors }))
    quads.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(values), 3))
  const lights = new T.Mesh(
    quads,
    new T.ShaderMaterial({
      uniforms: { power, flare: { value: flare } },
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
      attribute vec3 centers, scales, colors;
      varying vec2 coord;
      varying vec4 tint;
      uniform float power;
      void main() {
        coord = uv;
        tint = vec4(colors, scales.z < 0. ? .38 + .72 * power : scales.z);
        vec4 p = modelViewMatrix * vec4(centers, 1.);
        p.xy += position.xy * scales.xy * length(modelMatrix[0].xyz);
        gl_Position = projectionMatrix * p;
      }`,
      fragmentShader: `
      varying vec2 coord;
      varying vec4 tint;
      uniform sampler2D flare;
      void main() {
        gl_FragColor = texture2D(flare, coord) * tint;
        #include <colorspace_fragment>
      }`,
    }),
  )
  lights.frustumCulled = false
  root.add(lights)
  function set(t: number, p: number) {
    power.value = p * (1 + 0.018 * Math.sin(t * 20))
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
  // Three culls an InstancedMesh as a single object. Compact only the
  // visible instances before submitting the belt to the GPU.
  const belt = Array.from({ length: count }, (_, i) => {
    const matrix = new T.Matrix4()
    stones.getMatrixAt(i, matrix)
    return { matrix, bounds: new T.Sphere(new T.Vector3(), 2).applyMatrix4(matrix) }
  })
  const bounds = new T.Frustum()
  const projection = new T.Matrix4()
  stones.frustumCulled = false
  const cull = (camera: T.Camera) => {
    camera.updateMatrixWorld()
    stones.updateMatrixWorld()
    projection
      .multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      .multiply(stones.matrixWorld)
    bounds.setFromProjectionMatrix(projection)
    stones.count = 0
    for (const rock of belt)
      if (bounds.intersectsSphere(rock.bounds)) stones.setMatrixAt(stones.count++, rock.matrix)
    stones.instanceMatrix.needsUpdate = true
  }
  return Object.assign(stones, { cull })
}

export type Renderer = Awaited<ReturnType<typeof createRenderer>>
export async function createRenderer(canvas: HTMLCanvasElement, w: World) {
  // Recording mode favours clean edges and a stable pixel grid over speed.
  const capture = new URLSearchParams(location.search).get('capture') === '1'
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    powerPreference: 'high-performance',
    antialias: capture,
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
  const hulls = w.ships.map((h) => models[h.model])
  ship.add(...hulls, jets.root)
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
  // Planets with landing beacons, and points of interest.
  const worlds = w.planets.map((p) => {
    const g = globe(p)
    const mark = glow(flare, new T.Color(p.color).getHex(), 90, 1)
    mark.position.fromArray(p.position)
    const ring = new T.Mesh(
      new T.TorusGeometry(60, 1.6, 6, 64),
      new T.MeshBasicMaterial({ color: p.color, transparent: true, opacity: 0.7 }),
    )
    ring.position.fromArray(p.position)
    ring.lookAt(new T.Vector3().fromArray(p.globe))
    scene.add(g.root, mark, ring)
    return { p, g, mark, ring }
  })
  const kinds = { derelict: 'derelict', anomaly: 'anomaly', distress: 'buoy' }
  const points = w.sites.map((site) => {
    const node = new T.Group()
    const body = models.relics.getObjectByName(kinds[site.kind])!.clone(true)
    body.position.set(0, 0, 0)
    node.add(body)
    const halo = glow(flare, new T.Color(site.color).getHex(), 70, 0.8)
    node.add(halo)
    node.scale.setScalar(site.kind === 'derelict' ? 7 : 9)
    halo.scale.divideScalar(node.scale.x)
    node.position.fromArray(site.position)
    scene.add(node)
    return { site, node, body }
  })
  const aboard = cabinScene(models)
  const ground = surfaceScene(models, w.people)
  const attitude = new T.Quaternion()
  const offset = new T.Vector3()
  const projection = new T.Vector3()
  const angles = new T.Euler(0, 0, 0, 'YXZ')
  let scale = 1,
    slow = 0,
    fast = 0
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
    density = Math.min(window.devicePixelRatio || 1, 1.75, Math.sqrt(3100000 / (width * height))) * scale
    renderer.setPixelRatio(density)
    renderer.setSize(width, height, false)
    camera.aspect = ratio
  }
  resize()
  let previous = 0
  function draw(
    s: Game,
    title: boolean,
    time: number,
    mouseX = 0,
    mouseY = 0,
    view: View = { place: 'space' },
  ) {
    const dt = Math.max(0, time - previous)
    previous = time
    // React to sustained frame pressure, ignoring single scene compilation stalls.
    slow = dt > 1 / 36 ? slow + 1 : 0
    fast = dt > 0 && dt < 1 / 55 ? fast + 1 : 0
    if (!capture && ((slow >= 9 && scale > 0.55) || (fast >= 180 && scale < 1))) {
      scale = slow ? Math.max(0.55, scale - 0.225) : Math.min(1, scale + 0.225)
      slow = fast = 0
      resize()
    }
    hulls.forEach((body, i) => (body.visible = i === s.ship))
    if (width !== window.innerWidth || height !== window.innerHeight) resize()
    if (!title && view.place === 'surface') {
      const b = ground.frame(view.surface, time, ratio, dt, w.ships[s.ship].model)
      renderer.render(b.scene, ground.camera)
      return {
        x: 0,
        y: 0,
        front: false,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      }
    }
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
      ship.scale.setScalar((portrait ? ratio * 1.06 : wide * 0.99) * (s.ship ? 0.9 : 1))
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
      offset.set(0, follow * 0.313, follow + s.speed * 0.013).applyQuaternion(attitude)
      camera.position.fromArray(s.pos).add(offset)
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
    for (const { p, g, mark, ring } of worlds) {
      const here = !title && p.system === system.id
      g.root.visible = mark.visible = ring.visible = here
      g.uniforms.clock.value = time
      ring.rotation.z = time * 0.2
    }
    for (const { site, node, body } of points) {
      node.visible = !title && site.system === system.id
      body.rotation.y = time * (site.kind === 'anomaly' ? 0.12 : 0.03)
      body.rotation.x = site.kind === 'derelict' ? 0.3 + time * 0.01 : 0
    }
    if (!title && view.place === 'cabin') {
      // Inside the ship: draw the outside world from the cabin camera's angle,
      // then the cutaway cabin on top.
      aboard.frame(view.cabin, time, ratio)
      ship.visible = false
      renderer.autoClear = false
      renderer.clear()
      if (view.planet) {
        const out = ground.backdrop(view.planet, aboard.camera, w.ships[s.ship].model)
        renderer.render(out.scene, out.camera)
        out.restore()
      } else {
        camera.position.fromArray(s.pos)
        camera.quaternion.copy(attitude).multiply(aboard.camera.quaternion)
        camera.fov = aboard.camera.fov
        camera.updateProjectionMatrix()
        sky.root.position.copy(camera.position)
        rocks.position.copy(camera.position)
        rocks.cull(camera)
        renderer.render(scene, camera)
      }
      renderer.clearDepth()
      renderer.render(aboard.scene, aboard.camera)
      renderer.autoClear = true
      ship.visible = true
      return {
        x: 0,
        y: 0,
        front: false,
        calls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
      }
    }
    sky.root.position.copy(camera.position)
    rocks.position.copy(camera.position)
    rocks.rotation.y = 0.02 * Math.sin(time * 0.062)
    rocks.rotation.z = 0.027 * Math.cos(time * 0.097)
    rocks.cull(camera)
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
