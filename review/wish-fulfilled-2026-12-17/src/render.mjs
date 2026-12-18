// Render driver: serves the folder, opens src/web/index.html in headless Chrome (WebGL2 via
// SwiftShader), calls renderAt(t) for every 30 fps frame, screenshots, pipes JPEGs into ffmpeg,
// and muxes the narration MP3 stream-copied (bit-identical audio).
//   node src/render.mjs short1                 -> short1.mp4
//   node src/render.mjs short1 --stills a,b,c  -> .build/stills/short1-<t>.png at times a,b,c (s)
//   node src/render.mjs short1 --audit         -> per-scene layout audit + scene table JSON
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const piece = process.argv[2];
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const CHROME = process.env.CHROME || '/home/hatch/workspace/tools/chrome-linux64/chrome';
const FONTS = '/usr/share/fonts/truetype/noto';
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.ttf': 'font/ttf' };

const server = http.createServer((req, res) => {
  const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  const f = u.startsWith('/fonts/') ? path.join(FONTS, path.basename(u)) : path.join(root, path.normalize(u));
  if (!f.startsWith(root) && !f.startsWith(FONTS)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); res.end(b); });
});
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const port = server.address().port;

const V = piece.startsWith('short');
const W = V ? 1080 : 1920, H = V ? 1920 : 1080;
const browser = await puppeteer.launch({
  executablePath: CHROME, headless: true,
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist',
    '--disable-dev-shm-usage', '--disable-gpu-compositing', ...(process.env.FLAGS ? process.env.FLAGS.split(' ') : []), '--hide-scrollbars', '--force-color-profile=srgb', '--js-flags=--max-old-space-size=512'],
});
const page = await browser.newPage();
page.on('pageerror', e => { console.error('PAGE ERROR', e.message); process.exitCode = 2; });
page.on('console', m => { if (m.type() === 'error') console.error('console:', m.text()); });
await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
await page.goto(`http://127.0.0.1:${port}/src/web/index.html?piece=${piece}&${process.env.Q || ''}`);
await page.waitForFunction('window.ready === true', { timeout: 120000 });
const data = JSON.parse(fs.readFileSync(path.join(root, 'src/data', piece + '.json')));
const shot = (type = 'jpeg') => page.screenshot(type === 'png' ? { type: 'png' } : { type: 'jpeg', quality: 93, optimizeForSpeed: true });

if (arg('--stills')) {
  fs.mkdirSync(path.join(root, '.build/stills'), { recursive: true });
  for (const t of arg('--stills').split(',').map(Number)) {
    const f = Math.round(t * 30);
    const info = await page.evaluate(x => window.renderAt(x), f / 30);
    const out = path.join(root, '.build/stills', `${piece}-${t.toFixed(2)}.png`);
    fs.writeFileSync(out, await shot('png'));
    console.log(out, JSON.stringify(info));
  }
} else if (process.argv.includes('--profile')) {
  for (const t of [5, 5.033, 5.066, 5.1, 18, 18.033, 30, 30.033, 30.066]) {
    const a = Date.now(); await page.evaluate(x => window.renderAt(x), t);
    const b = Date.now(); await page.evaluate(() => window.syncGL());
    const c = Date.now(); await shot();
    const inf = await page.evaluate(x => window.renderAt(x), t); console.log(JSON.stringify(inf), `t=${t} render ${b - a}ms gl-sync ${c - b}ms shot ${Date.now() - c}ms`);
  }
} else if (process.argv.includes('--audit')) {
  const table = await page.evaluate(() => window.sceneTable());
  const report = [];
  for (const s of table) {
    const end = s.i < table.length ? table[s.i].start : data.audio_duration;
    // audit at every point change and at scene end: the widest states
    for (const t of [...s.points.map(p => p[1] + .5), end - .1]) {
      const f = Math.round(t * 30);
      await page.evaluate(x => window.renderAt(x), f / 30);
      const bad = await page.evaluate(() => window.audit());
      if (bad.length) report.push({ scene: s.i, t: +(f / 30).toFixed(2), bad });
    }
  }
  console.log(JSON.stringify({ table, problems: report }, null, 1));
} else if (arg('--range')) {
  // Resumable chunk: frames [a, b) -> .build/frames/<piece>/NNNNN.jpg, existing frames skipped.
  // Each chunk runs in a fresh browser (src/build.py), so a Chrome death costs one chunk at most.
  const i = process.argv.indexOf('--range'), a = +process.argv[i + 1], b = +process.argv[i + 2];
  const dir = path.join(root, '.build/frames', piece); fs.mkdirSync(dir, { recursive: true });
  const t0 = Date.now(); let n = 0;
  for (let f = a; f < b; f++) {
    const out = path.join(dir, String(f).padStart(5, '0') + '.jpg');
    if (fs.existsSync(out)) continue;
    await page.evaluate(x => window.renderAt(x), f / 30);
    const buf = await shot();
    fs.writeFileSync(out + '.tmp', buf); fs.renameSync(out + '.tmp', out); n++;
  }
  console.log(`${piece} chunk ${a}-${b}: ${n} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
} else {
  const frames = Math.ceil(data.audio_duration * 30);
  const out = path.join(root, piece + '.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '30', '-i', '-',
    '-i', path.join(root, piece + '-narration.mp3'), '-map', '0:v', '-map', '1:a',
    '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', '30', '-movflags', '+faststart',
    '-c:a', 'copy', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now();
  for (let f = 0; f < frames; f++) {
    await page.evaluate(x => window.renderAt(x), f / 30);
    const buf = await shot();
    if (!ff.stdin.write(buf)) await new Promise(ok => ff.stdin.once('drain', ok));
    if (f % 150 === 0) {
      const el = (Date.now() - t0) / 1000;
      console.log(`${piece} frame ${f}/${frames}  ${el.toFixed(0)}s elapsed  eta ${((frames - f) * el / Math.max(1, f)).toFixed(0)}s`);
    }
  }
  ff.stdin.end();
  await new Promise(ok => ff.on('close', ok));
  console.log(`${piece} done: ${frames} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s -> ${out}`);
}
await browser.close();
server.close();
