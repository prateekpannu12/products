import * as T from 'three'
import dustUrl from '../assets/dust.webp'
import bandsUrl from '../assets/bands.webp'
import type { System } from '../sim/schema.ts'

// Visual-only randomness is never taken from the trading simulation.
export function noise(seed: number) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

const surfaceVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vUv;
varying vec3 vPosition;
void main(){
  vec4 p=modelMatrix*vec4(position,1.);
  vPosition=position;
  vNormal=normalize(mat3(modelMatrix)*normal);
  vView=cameraPosition-p.xyz;
  vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*p;
}`

const planetFragment = /* glsl */ `
uniform sampler2D clouds;
uniform vec3 cream;
uniform vec3 sand;
uniform vec3 clay;
uniform vec3 lightDir;
uniform float phase;
uniform bool moon;
varying vec3 vNormal;
varying vec3 vView;
varying vec2 vUv;
void main(){
  vec3 n=normalize(vNormal);
  float rim=1.-clamp(dot(n,normalize(vView)),0.,1.);
  float facing=dot(n,lightDir);
  vec2 uv=vUv+vec2(phase,0.);
  float f=texture2D(clouds,uv).r;
  vec3 albedo=mix(clay,sand,smoothstep(.13,.6,f));
  albedo=mix(albedo,cream,smoothstep(.52,.92,f));
  if(moon)albedo=vec3(.69,.66,.64)*(.76+.36*f);
  float lit=smoothstep(-.13,.66,facing);
  vec3 base=mix(vec3(.018,.032,.078),albedo*.29+vec3(.04,.02,.045),smoothstep(-.45,.25,facing));
  vec3 c=mix(base,albedo*1.23,lit);
  c+=pow(rim,2.8)*mix(vec3(.075,.17,.29),vec3(.97,.69,.385),smoothstep(-.26,.38,facing));
  c+=pow(rim,8.)*mix(vec3(.15,.33,.44),vec3(1.,.88,.7),smoothstep(-.12,.5,facing));
  gl_FragColor=vec4(c,1.);
}`

function gasGiant(texture: T.Texture, moon = false) {
  const palette = {
    cream: { value: new T.Color() },
    sand: { value: new T.Color() },
    clay: { value: new T.Color() },
  }
  const lightDir = { value: new T.Vector3(-0.87, 0.36, 0.18).normalize() }
  const phase = { value: 0 }
  const surface = new T.Mesh(
    new T.SphereGeometry(1, moon ? 32 : 100, moon ? 16 : 64),
    new T.ShaderMaterial({
      vertexShader: surfaceVertex,
      fragmentShader: planetFragment,
      uniforms: { ...palette, lightDir, phase, moon: { value: moon }, clouds: { value: texture } },
    }),
  )
  const body = new T.Group()
  body.add(surface)
  const glow = new T.Mesh(
    new T.SphereGeometry(1.11, 80, 42),
    new T.ShaderMaterial({
      vertexShader: surfaceVertex,
      uniforms: { lightDir },
      fragmentShader: /* glsl */ `
    uniform vec3 lightDir;
    varying vec3 vNormal;
    varying vec3 vView;
    void main(){
      vec3 n=normalize(vNormal);
      float l=smoothstep(-.45,.5,dot(n,lightDir));
      float edge=length(cross(n,normalize(vView)))*1.11;
      float intensity=pow(clamp((1.11-edge)/.11,0.,1.),4.);
      gl_FragColor=vec4(mix(vec3(.07,.18,.36),vec3(1.,.49,.17),l),intensity*.55);
    }`,
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  body.add(glow)
  if (!moon) {
    const ring = new T.Mesh(
      new T.RingGeometry(1.19, 2.15, 196),
      new T.ShaderMaterial({
        uniforms: { sun: lightDir, smoke: { value: texture } },
        vertexShader: surfaceVertex,
        fragmentShader: /* glsl */ `
      varying vec3 vPosition;
      varying vec2 vUv;
      uniform vec3 sun;
      uniform mat4 modelMatrix;
      uniform sampler2D smoke;
      void main(){
        float r=length(vPosition);
        float a=(r-1.19)/.96;
        float grain=texture2D(smoke,vec2(.43,a*.8)).r;
        float belts=smoothstep(.0,.19,a)*(1.-smoothstep(.32,.38,a))
                  +.63*smoothstep(.387,.464,a)*(1.-smoothstep(.65,.75,a))
                  +.47*smoothstep(.761,.778,a)*(1.-smoothstep(.78,.88,a))
                  +.24*smoothstep(.89,.947,a)*(1.-smoothstep(.951,1.,a));
        float stripes=.65+.21*sin(a*175.)+.15*sin(a*726.)+.24*sin(a*54.);
        vec3 p=normalize(mat3(modelMatrix)*vPosition)*r;
        float shadow=dot(p,sun)<0.?smoothstep(.95,1.1,length(cross(p,sun))):1.;
        vec3 color=mix(vec3(.17,.26,.34),mix(vec3(.75,.38,.21),vec3(1.,.88,.67),grain),.04+.96*shadow);
        gl_FragColor=vec4(color,clamp(belts*(.24+.74*grain+.32*stripes),0.,.92));
      }`,
        transparent: true,
        depthWrite: false,
        forceSinglePass: true,
        side: T.DoubleSide,
      }),
    )
    ring.rotation.x = Math.PI / 2
    body.add(ring)
  }
  function color(system: System) {
    for (const [i, c] of Object.values(palette).entries()) {
      c.value.set(system.palette[i]).convertLinearToSRGB()
    }
  }
  return { body, color, phase, lightDir }
}

function stars() {
  const rng = noise(621)
  const geometry = new T.BufferGeometry()
  const count = 26500,
    position = new Float32Array(count * 3),
    props = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    const a = rng() * Math.PI * 2,
      b = rng() * 2 - 1,
      r = Math.sqrt(1 - b * b)
    position.set([r * Math.cos(a), b, r * Math.sin(a)], i * 3)
    props.set([rng() ** 5, rng(), rng()], i * 3)
  }
  geometry.setAttribute('position', new T.BufferAttribute(position, 3))
  geometry.setAttribute('props', new T.BufferAttribute(props, 3))
  const uniforms = { clock: { value: 0 }, density: { value: 1 } }
  const particles = new T.Points(
    geometry,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: /* glsl */ `
      attribute vec3 props;
      uniform float clock;
      uniform float density;
      varying vec3 color;
      varying float star;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position*21700.,1.);
        gl_Position=projectionMatrix*mv;
        float glow=.65+.18*sin(1.2*clock+props.z*37.);
        star=smoothstep(.932,.99,props.x);
        gl_PointSize=density*(1.75+3.4*props.x+star*14.);
        color=mix(vec3(.55,.75,1.),vec3(1.,.85,.63),props.y)*(.55+props.x+props.z*.42)*glow;
      }`,
      fragmentShader: /* glsl */ `
      varying vec3 color;
      varying float star;
      void main(){
        vec2 p=abs(gl_PointCoord-.5);
        float dist=length(p);
        float value=pow(max(0.,1.-dist*2.),2.5+star*5.);
        value+=star*max(0.,1.-min(p.x,p.y)*36.)*pow(max(0.,1.-dist*2.),2.);
        gl_FragColor=vec4(color,value);
      }`,
    }),
  )
  particles.frustumCulled = false
  return { particles, uniforms }
}

export function flareTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128)
  for (const [r, a] of [
    [0, 1],
    [0.028, 0.99],
    [0.055, 0.78],
    [0.12, 0.48],
    [0.25, 0.2],
    [0.46, 0.076],
    [0.74, 0.018],
    [1, 0],
  ])
    gradient.addColorStop(r, `rgba(255,255,255,${a})`)
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 256, 256)
  return new T.CanvasTexture(canvas)
}

export function glow(map: T.Texture, tint: number, size: number, brightness = 1) {
  const light = new T.Sprite(
    new T.SpriteMaterial({
      color: tint,
      map,
      transparent: true,
      blending: T.AdditiveBlending,
      opacity: brightness,
      depthWrite: false,
    }),
  )
  light.scale.setScalar(size)
  return light
}

export async function cosmos(map: T.Texture) {
  const loader = new T.TextureLoader()
  const [dust, clouds] = await Promise.all([loader.loadAsync(dustUrl), loader.loadAsync(bandsUrl)])
  dust.wrapS = clouds.wrapS = T.RepeatWrapping
  const root = new T.Group()
  const field = new T.Mesh(
    new T.SphereGeometry(23900, 72, 48),
    new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader: surfaceVertex,
      depthWrite: false,
      uniforms: { dust: { value: dust } },
      fragmentShader: /* glsl */ `
      varying vec3 vPosition;
      uniform sampler2D dust;
      void main(){
        vec3 d=normalize(vPosition);
        vec2 uv=vec2(atan(d.x,-d.z),asin(d.y))/vec2(6.2831853,3.1415926)+.5;
        gl_FragColor=vec4(texture2D(dust,uv).rgb,1.);
      }`,
    }),
  )
  field.renderOrder = -100
  const sky = stars(),
    giant = gasGiant(clouds),
    moon = gasGiant(clouds, true)
  const sun = new T.Group()
  const disc = glow(map, 0xffb05e, 8800, 1.15)
  const white = glow(map, 0xfff5b6, 2100, 1.38)
  const gleam = glow(map, 0xffc179, 2100, 0.95)
  gleam.scale.y = 40
  sun.add(disc, white, gleam)
  root.add(field, sky.particles, giant.body, moon.body, sun)
  let current = ''
  function arrange(system: System, title: boolean, ratio: number, density: number) {
    const key = [system.id, title, ratio, density].join('-')
    if (current === key) return
    current = key
    const portrait = title && ratio < 1
    giant.color(system)
    const x = portrait ? 0.14 : title ? 0.38 : 0.43
    const y = portrait ? 0.24 : title ? 0.237 : 0.22
    const size = portrait ? 0.178 : title ? 0.294 : 0.31
    giant.body.position.set(x * 8400, y * 8400, -8400)
    giant.body.scale.setScalar(size * 8400)
    giant.body.rotation.set(0.377, 0, 0.27, 'ZXY')
    giant.lightDir.value.set(-0.82, 0.46, -0.12).normalize()
    moon.body.position.set(portrait ? -1400 : -4150, portrait ? 2760 : 2510, -9000)
    moon.body.scale.setScalar(portrait ? 210 : 245)
    sun.position.set((x - size * 1.073) * 14000, (y - size * 0.38) * 14000, -14000)
    sky.uniforms.density.value = density
  }
  function animate(time: number) {
    giant.phase.value = time * 0.00046
    sky.uniforms.clock.value = time
  }
  return { root, arrange, animate }
}
