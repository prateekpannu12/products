// Wish Fulfilled — deterministic Three.js frame renderer.
// window.renderAt(t) draws the exact frame for narration time t (seconds); render.mjs screenshots it.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SCENES } from './scenes.js';

const Q = new URLSearchParams(location.search);
const piece = Q.get('piece');
const AA = Q.get('aa') === '1', SHADOW = +(Q.get('shadow') || 1024), RS = +(Q.get('rs') || 1), MAT = Q.get('mat') || 'phong';
const data = await (await fetch(`/src/data/${piece}.json`)).json();
const V = piece.startsWith('short');
const W = V ? 1080 : 1920, H = V ? 1920 : 1080;
document.documentElement.className = V ? 'v' : 'h';
const scenes = SCENES[piece];
if (!scenes || scenes.length !== data.turns.length) throw new Error(`scene count ${scenes && scenes.length} != turns ${data.turns.length}`);

// ---------------------------------------------------------------- cue times
const norm = s => (s.toLowerCase().replace(/'s\b/g, '').match(/[a-z']+/g) || []);
function cue(turnIdx, phrase) {
  const turn = data.turns[turnIdx];
  if (phrase == null) return turn.start;
  if (typeof phrase === 'number') return turn.start + phrase;
  const ws = data.words.filter(w => w[0] === turn.turn), p = norm(phrase);
  for (let i = 0; i < ws.length; i++)
    if (p.every((x, k) => ws[i + k] && ws[i + k][1] === x)) return ws[i][2];
  // fallback: proportional position of the phrase among the turn's script words
  const tw = norm(turn.text);
  for (let i = 0; i < tw.length; i++)
    if (p.every((x, k) => tw[i + k] === x)) { console.log(`cue fallback: turn ${turn.turn} "${phrase}"`); return turn.start + turn.duration * i / tw.length; }
  throw new Error(`cue not found: turn ${turn.turn} "${phrase}"`);
}
// resolve every cue up-front so a bad cue fails the build, not a frame
scenes.forEach((s, i) => {
  const t = data.turns[i];
  // scenes share spec objects (MOOD, DONE1, PEN_WRITE...): clone so per-scene cue times don't clobber each other
  s.props = (s.props || []).map(p => ({ ...p })); s.bubbles = (s.bubbles || []).map(b => ({ ...b }));
  if (s.write) s.write = { ...s.write }; if (s.phone) s.phone = { ...s.phone }; if (s.lights) s.lights = { ...s.lights };
  s.start = t.start; s.end = t.start + t.duration;
  s.pts = (s.points || []).map(([text, c]) => ({ text, t: cue(i, c) }));
  for (const p of s.props || []) { p.t = p.at === undefined ? s.start : cue(i, p.at); p.tOut = p.out === undefined ? Infinity : cue(i, p.out); }
  for (const b of s.bubbles || []) b.t = cue(i, b.at);
  if (s.write) { s.write.t0 = cue(i, s.write.from); s.write.t1 = cue(i, s.write.to); }
  if (s.lights) s.lights.t = cue(i, s.lights.at);
});

// ---------------------------------------------------------------- DOM
const $ = id => document.getElementById(id);
const frame = $('frame');
const bars = $('bars');
bars.innerHTML = scenes.map(() => '<i><u></u></i>').join('');
const barFills = [...bars.querySelectorAll('u')];

// starry sky (static, seeded)
{
  const c = $('sky'); c.width = W; c.height = H; const g = c.getContext('2d');
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W, y = rnd() * H * (V ? .62 : .8), r = rnd() * 1.6 + .3;
    g.fillStyle = `rgba(220,232,255,${.15 + rnd() * .5})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
}

// ---------------------------------------------------------------- three
// WebGL draws only the stage rectangle (fill cost under SwiftShader); the projection is the
// full-frame one, cropped with setViewOffset, so framing is identical to a full-frame render.
const STAGE = V ? { x: 0, y: 430, w: 1080, h: 900 } : { x: 880, y: 110, w: 1040, h: 970 };
const SHIFT = V ? [0, 95] : [-440, -20];
const canvas = $('gl'); canvas.width = STAGE.w; canvas.height = STAGE.h;
Object.assign(canvas.style, { left: STAGE.x + 'px', top: STAGE.y + 'px' });
const renderer = new THREE.WebGLRenderer({ canvas, antialias: AA, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(RS); renderer.setSize(STAGE.w, STAGE.h, false); canvas.style.width = STAGE.w + 'px'; canvas.style.height = STAGE.h + 'px';
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = SHADOW ? THREE.PCFShadowMap : THREE.BasicShadowMap; renderer.shadowMap.enabled = SHADOW > 0;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(28, W / H, .5, 200);
// keep the 3D stage clear of the text: shift the projection centre
camera.setViewOffset(W, H, SHIFT[0] + STAGE.x, SHIFT[1] + STAGE.y, STAGE.w, STAGE.h);

scene.add(new THREE.HemisphereLight(0x8da6e8, 0x1d1530, 1.25));
const key = new THREE.DirectionalLight(0xffc07a, 3.0);
key.position.set(-5, 9, 7); key.castShadow = true;
key.shadow.mapSize.set(SHADOW || 512, SHADOW || 512); key.shadow.bias = -.0004; key.shadow.normalBias = .02;
Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
scene.add(key);
const rim = new THREE.DirectionalLight(0x7f9fff, 2.2); rim.position.set(6, 5, -7); scene.add(rim);
const lampLight = new THREE.PointLight(0xffb357, 0, 12, 1.6); scene.add(lampLight);

// snow: 2D overlay, deterministic in t (cheap compared with GL points under SwiftShader)
const snowC = $('snow'); snowC.width = W; snowC.height = H; const sg = snowC.getContext('2d');
const SNOW = V ? 170 : 190;
const flakes = Array.from({ length: SNOW }, (_, i) => { let x = Math.sin(i * 127.1 + 1) * 43758.5453; const r = k => { x = Math.sin(x * 12.9898 + k) * 43758.5453; return x - Math.floor(x); }; return { x: r(1), y: r(2), z: r(3), ph: r(4) * 6.28 }; });
function updateSnow(t) {
  sg.clearRect(0, 0, W, H);
  for (const f of flakes) {
    const size = 1.2 + f.z * 3.2, sp = 22 + f.z * 55;
    const y = ((f.y * (H + 40) + t * sp) % (H + 40)) - 20;
    const x = f.x * W + Math.sin(t * .7 + f.ph) * (10 + f.z * 14);
    sg.globalAlpha = .25 + f.z * .5; sg.fillStyle = '#e8f0ff';
    sg.beginPath(); sg.arc(x, y, size, 0, 6.283); sg.fill();
  }
  sg.globalAlpha = 1;
}

// glb props
const loader = new GLTFLoader();
const names = new Set(['desk', 'snowbase']);
scenes.forEach(s => (s.props || []).forEach(p => names.add(p.m)));
const glb = {};
await Promise.all([...names].map(n => new Promise((ok, bad) => loader.load(`/assets/${n}.glb`, g => {
  g.scene.traverse(o => { if (o.isMesh) {
    o.castShadow = o.receiveShadow = true;
    if (MAT === 'phong') { const m = o.material; o.material = new THREE.MeshPhongMaterial({ name: m.name, color: m.color, emissive: m.emissive, emissiveIntensity: m.emissiveIntensity, shininess: 30 + (1 - m.roughness) * 60, specular: new THREE.Color(m.metalness > .2 ? 0x8a6a3a : 0x222222) }); }
  } });
  glb[n] = g.scene; ok();
}, undefined, bad))));

// ---------------------------------------------------------------- dynamic textures
function canvasPlane(w, h, cw, ch) {
  const c = document.createElement('canvas'); c.width = cw; c.height = ch;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; return { c, g: c.getContext('2d'), tex, m };
}
function wrap(g, text, maxW) {
  const out = []; let line = '';
  for (const w of text.split(' ')) { const tryL = line ? line + ' ' + w : w; if (g.measureText(tryL).width > maxW && line) { out.push(line); line = w; } else line = tryL; }
  if (line) out.push(line); return out;
}
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3);
const back = x => { if (x <= 0) return 0; if (x >= 1) return 1; const c = 1.5; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const env = t => data.env[Math.max(0, Math.min(data.env.length - 1, Math.round(t * 30)))] || 0;

// ---------------------------------------------------------------- build a scene
const stage = new THREE.Group(); scene.add(stage);
let cur = -1, live = null, lastSig = '', renders = 0;
function build(i) {
  const s = scenes[i];
  stage.clear();
  live = { props: [], writer: null, phone: null, bubbles: [], windows: [] };
  if (s.set !== 'none') { const base = glb[s.set === 'snow' ? 'snowbase' : 'desk'].clone(); stage.add(base); }
  else { const sh = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .45 })); sh.rotation.x = -Math.PI / 2; sh.receiveShadow = true; stage.add(sh); }
  for (const p of s.props || []) {
    const o = glb[p.m].clone();
    const holder = new THREE.Group(); holder.add(o);
    holder.position.set(p.x || 0, p.y || 0.06, p.z || 0);
    holder.rotation.set((p.rx || 0) * Math.PI / 180, (p.ry || 0) * Math.PI / 180, (p.rz || 0) * Math.PI / 180);
    holder.userData = { s: p.s || 1, base: holder.position.clone(), p };
    holder.scale.setScalar(p.s || 1);
    stage.add(holder); live.props.push(holder);
    if (p.lightsOff || s.lights) {
      o.traverse(m => { if (m.isMesh && m.material.name === 'window') { m.material = m.material.clone(); live.windows.push(m.material); } });
    }
    if (p.m === 'journal' && s.write) {
      const w = canvasPlane(1.5, 1.32, 900, 792); w.m.position.set(.92, .365, .46); o.add(w.m);
      live.writer = { ...w, spec: s.write, pen: null };
    }
    if (p.m === 'phone' && s.phone) {
      const w = canvasPlane(1.0, 2.1, 500, 1050); w.m.position.set(0, .132, 0); o.add(w.m);
      live.phone = { ...w, spec: s.phone };
    }
    if (p.m === 'pen' && s.write) live.pen = holder;
  }
  if (live.pen && live.writer) live.writer.pen = live.pen;
  for (const b of s.bubbles || []) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 300; const g = c.getContext('2d');
    g.font = '700 84px UI'; const tw = Math.min(940, g.measureText(b.text).width + 110);
    g.fillStyle = '#fff3df'; g.beginPath(); g.roundRect((1024 - tw) / 2, 20, tw, 190, 60); g.fill();
    g.beginPath(); g.moveTo(462, 205); g.lineTo(512, 285); g.lineTo(560, 205); g.fill();
    g.fillStyle = '#1c1530'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(b.text, 512, 117, 900);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, toneMapped: false, depthTest: false }));
    sp.position.set(b.x || 0, b.y || 3, b.z || 0); sp.renderOrder = 10; sp.userData = { b, w: (b.w || 3.6) };
    stage.add(sp); live.bubbles.push(sp);
  }
  // lamp glow
  const lamp = (s.props || []).find(p => p.m === 'lamp');
  lampLight.intensity = lamp ? 26 : 0;
  if (lamp) lampLight.position.set(lamp.x || 0, (lamp.y || 0) + 1.8 * (lamp.s || 1), lamp.z || 0);
  // overlay
  $('counter').innerHTML = `<b>${String(i + 1).padStart(2, '0')}</b> / ${String(scenes.length).padStart(2, '0')}`;
  $('eyebrow').textContent = s.eyebrow || '';
  const head = $('head'); head.innerHTML = s.head;
  let fs = V ? 82 : 66; head.style.fontSize = fs + 'px';
  const maxH = V ? 300 : 290;
  while (head.scrollHeight > maxH && fs > 40) { fs -= 2; head.style.fontSize = fs + 'px'; }
  $('kicker').textContent = s.card || '';
  $('pts').innerHTML = s.pts.map(p => `<li>${p.text}</li>`).join('');
  if (V) { // Shorts: card sits at 1300 unless it is tall, then it compacts and anchors to the bottom
    const card = $('card'); card.style.top = '1300px';
    [...$('pts').children].forEach(li => { li.style.lineHeight = ''; li.style.marginTop = ''; });
    if (card.offsetHeight > 1840 - 1300) [...$('pts').children].forEach(li => { li.style.lineHeight = '80px'; li.style.marginTop = '4px'; });
    card.style.top = Math.min(1300, 1840 - card.offsetHeight) + 'px';
  }
  if (!V) { // card follows the headline on the left column
    const hb = $('headwrap').offsetTop + $('headwrap').offsetHeight;
    const card = $('card'); card.style.top = '0px';
    const ch = card.offsetHeight; card.style.top = Math.min(H - 56 - ch, Math.max(hb + 44, 420)) + 'px';
  }
  $('source').textContent = s.source || '';
  const moon = $('moon'); moon.style.opacity = s.moon ? 1 : 0;
  if (s.moon) { const r = V ? 120 : 110; Object.assign(moon.style, { width: r + 'px', height: r + 'px', left: (V ? 770 : 1640) + 'px', top: (V ? 560 : 160) + 'px' }); }
}

// ---------------------------------------------------------------- per-frame
function drawWriter(wr, t) {
  const { g, c, spec } = wr;
  const k = ease((t - spec.t0) / Math.max(.1, spec.t1 - spec.t0));
  const writing = t > spec.t0 && t < spec.t1 + .3;
  const key = (t < spec.t0 ? -1 : Math.floor(spec.text.length * k)) + (writing ? ':' + Math.floor(t * 15) : '');
  if (key === wr.sig) return; wr.sig = key;
  g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = '#1d3a78'; g.textBaseline = 'alphabetic';
  wr.tex.needsUpdate = true; if (t < spec.t0) return;
  g.font = '64px Hand'; g.fillText(spec.date || '', 30, 80);
  g.fillRect(30, 100, g.measureText(spec.date || '').width, 4);
  g.font = '80px Hand';
  const lines = wrap(g, spec.text, c.width - 60);
  let n = Math.floor(spec.text.length * k), y = 190, last = [30, 190];
  for (const ln of lines) {
    if (n <= 0) break; const part = ln.slice(0, n); g.fillText(part, 30, y); last = [30 + g.measureText(part).width, y]; n -= ln.length + 1; y += 106;
  }
  wr.tex.needsUpdate = true;
  if (wr.pen) { // nib follows the last written letter (canvas px -> journal-local -> stage)
    const lx = .92 - .75 + last[0] / c.width * 1.5, lz = .46 - .66 + last[1] / c.height * 1.32;
    const jp = live.props.find(h => h.userData.p.m === 'journal');
    const v = new THREE.Vector3(lx, .37, lz); jp.localToWorld(v); stage.worldToLocal(v);
    const tq = Math.floor(t * 15) / 15;
    wr.pen.position.copy(v).add(new THREE.Vector3(0, writing ? .02 + Math.abs(Math.sin(tq * 9)) * .04 : .5, 0));
  }
}
function drawPhone(ph, t) {
  const key = Math.floor(t * 15 + 1e-6); if (key === ph.sig) return; ph.sig = key; t = key / 15;
  const { g, c, spec } = ph, w = c.width, h = c.height;
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#13234a'); gr.addColorStop(1, '#070d1f');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#bcd3ff'; g.font = '700 34px UI'; g.textAlign = 'center'; g.fillText(spec.app || 'Voice Memos', w / 2, 110);
  g.fillStyle = '#fff3df'; g.font = '700 44px UI'; g.fillText(spec.title || 'Note from after', w / 2, 200);
  const el = Math.max(0, t - (spec.t0 ?? 0));
  g.font = '700 92px UI'; g.fillStyle = '#ffd894';
  g.fillText(`0:${String(Math.floor(el) % 60).padStart(2, '0')}`, w / 2, 360);
  // waveform from the real narration envelope
  const N = 34; for (let i = 0; i < N; i++) {
    const a = env(t - (N - 1 - i) * .06); const bh = 12 + a * 260;
    g.fillStyle = i === N - 1 ? '#ffb65c' : `rgba(255,${180 + i * 2},${92 + i * 3},${.35 + i / N * .65})`;
    g.fillRect(30 + i * 13.2, 600 - bh / 2, 8, bh);
  }
  if (spec.mode === 'idle') { // lock screen: clock, date, one notification
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff3df'; g.font = '700 150px UI'; g.fillText('9:41', w / 2, 330);
    g.fillStyle = '#bcd3ff'; g.font = '700 38px UI'; g.fillText('Thursday, December 17', w / 2, 170);
    g.fillStyle = 'rgba(188,211,255,.18)'; g.beginPath(); g.roundRect(40, 520, w - 80, 170, 34); g.fill();
    g.fillStyle = '#e0414f'; g.beginPath(); g.arc(110, 605, 38, 0, 7); g.fill();
    g.fillStyle = '#fff3df'; g.textAlign = 'left'; g.font = '700 34px UI'; g.fillText('Voice Memos', 170, 590);
    g.fillStyle = '#bcd3ff'; g.font = '30px UI'; g.fillText('Tap to record', 170, 640);
    g.textAlign = 'left'; ph.tex.needsUpdate = true; return;
  }
  if (spec.mode === 'play') {
    const u = Math.min(1, (t - spec.t0) / spec.len);
    g.fillStyle = 'rgba(188,211,255,.25)'; g.fillRect(50, 800, w - 100, 8);
    g.fillStyle = '#ffb65c'; g.fillRect(50, 800, (w - 100) * u, 8); g.beginPath(); g.arc(50 + (w - 100) * u, 804, 16, 0, 7); g.fill();
    g.fillStyle = '#fff3df'; g.beginPath(); g.arc(w / 2, 930, 64, 0, 7); g.fill();
    g.fillStyle = '#13234a'; g.fillRect(w / 2 - 22, 902, 14, 56); g.fillRect(w / 2 + 8, 902, 14, 56);
  } else {
    g.fillStyle = '#fff3df'; g.beginPath(); g.arc(w / 2, 930, 70, 0, 7); g.fill();
    g.fillStyle = '#e0414f'; g.globalAlpha = .75 + .25 * Math.sin(t * 5); g.beginPath(); g.arc(w / 2, 930, 50, 0, 7); g.fill(); g.globalAlpha = 1;
    g.fillStyle = '#e0414f'; g.font = '700 30px UI'; g.fillText('● REC', w / 2, 780);
  }
  g.textAlign = 'left'; ph.tex.needsUpdate = true;
}

window.renderAt = function (t) {
  let i = 0; while (i + 1 < scenes.length && t >= scenes[i + 1].start - 1e-6) i++;
  if (i !== cur) { build(i); cur = i; }
  const s = scenes[i], u = (t - s.start) / (s.end - s.start), ts = t - s.start;
  // props: entrance + idle
  for (const h of live.props) {
    const { p, s: sc, base } = h.userData; const e = back((t - p.t) / .55) * (1 - ease((t - p.tOut) / .4));
    h.scale.setScalar(sc * Math.max(.001, e));
    h.position.y = base.y + (1 - ease((t - p.t) / .55)) * .8 + (p.bob ? Math.sin(t * 1.6) * p.bob : 0);
    if (p.spin) h.rotation.y = (p.ry || 0) * Math.PI / 180 + t * p.spin;
    if (p.m === 'pen' && live.writer) h.scale.setScalar(sc);
  }
  if (live.writer) drawWriter(live.writer, t);
  if (live.phone) { if (live.phone.spec.t0 === undefined) live.phone.spec.t0 = s.start; drawPhone(live.phone, t); }
  for (const sp of live.bubbles) {
    const e = back((t - sp.userData.b.t) / .45), w = sp.userData.w;
    sp.scale.set(w * Math.max(.001, e), w * 300 / 1024 * Math.max(.001, e), 1); sp.visible = t >= sp.userData.b.t;
  }
  if (s.lights) { const k = ease((t - s.lights.t) / .8); for (const m of live.windows) m.emissiveIntensity = (s.lights.on ? k : 1 - k) * 2.2; }
  // camera: fixed per scene (3D re-render only when the 3D state changes); the slow push-in and
  // drift are applied to the stage canvas as a compositor transform.
  const c = Object.assign({ az: 0, el: 24, d: 1, tx: 0, ty: 1, tz: 0, drift: 5, push: .05 }, s.cam || {});
  const az = c.az * Math.PI / 180, el = c.el * Math.PI / 180;
  const D = (V ? 27 : 17) * c.d * (1 - c.push * .5);
  camera.position.set(c.tx + D * Math.cos(el) * Math.sin(az), c.ty + D * Math.sin(el), c.tz + D * Math.cos(el) * Math.cos(az));
  camera.lookAt(c.tx, c.ty, c.tz);
  canvas.style.transform = `translateX(${(-c.drift * 4 * (u - .5)).toFixed(2)}px) scale(${(1 + c.push * (u - .5)).toFixed(5)})`;
  updateSnow(t);
  // overlay
  barFills.forEach((b, k) => b.style.width = (k < i ? 100 : k > i ? 0 : Math.min(100, u * 100)) + '%');
  const lis = $('pts').children; let on = 0;
  s.pts.forEach((p, k) => { if (t >= p.t - .05) on = k; });
  [...lis].forEach((li, k) => li.className = k < on ? 'done' : k === on ? 'on' : '');
  const fade = ease(ts / .35);
  $('headwrap').style.opacity = fade; $('headwrap').style.transform = `translateY(${(1 - fade) * 24}px)`;
  $('card').style.opacity = fade; $('card').style.transform = `translateY(${(1 - fade) * 30}px)`;
  const sig = [i, ...live.props.map(h => h.scale.x.toFixed(4) + ',' + h.position.toArray().map(v => v.toFixed(4)) + ',' + h.rotation.y.toFixed(4)),
    ...live.bubbles.map(b => b.visible + b.scale.x.toFixed(4)), ...live.windows.map(m => m.emissiveIntensity.toFixed(3)),
    live.writer ? live.writer.sig : '', live.phone ? live.phone.sig : ''].join('|');
  if (sig !== lastSig) { renderer.render(scene, camera); lastSig = sig; renders++; }
  return { scene: i + 1, point: on + 1, renders, tris: renderer.info.render.triangles, calls: renderer.info.render.calls };
};

// layout audit for self-check pass 3: anything clipped or off-frame
window.audit = function () {
  const bad = [];
  const fr = frame.getBoundingClientRect();
  for (const el of [$('head'), $('card'), $('kicker'), $('label'), $('counter'), ...$('pts').children, $('source')]) {
    const r = el.getBoundingClientRect();
    if (el.scrollWidth > el.clientWidth + 1) bad.push(`overflow-x ${el.id || el.tagName}: ${el.textContent.slice(0, 40)}`);
    if (r.right > fr.right - 30 || r.bottom > fr.bottom - 10 || r.left < 30) if (r.width) bad.push(`off-frame ${el.id || el.tagName} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
  }
  const head = $('head').getBoundingClientRect(), card = $('card').getBoundingClientRect();
  if (head.bottom > card.top) bad.push('headline overlaps card');
  return bad;
};
window.sceneTable = () => scenes.map((s, i) => ({ i: i + 1, start: s.start, head: s.head.replace(/<[^>]+>/g, ''), card: s.card, points: s.pts.map(p => [p.text.replace(/<[^>]+>/g, ''), +p.t.toFixed(2)]), props: (s.props || []).map(p => p.m) }));
await document.fonts.load('64px Hand'); await document.fonts.load('700 40px UI'); await document.fonts.load('40px Display'); await document.fonts.load('40px DisplayItalic'); await document.fonts.load('40px UI');
await document.fonts.ready;
window.syncGL = () => { const g = renderer.getContext(); const px = new Uint8Array(4); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return px[3]; };
window.ready = true;
