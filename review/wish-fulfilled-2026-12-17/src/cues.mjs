// Cue validator (no browser): resolves every scene cue of a piece exactly like app.js and reports
// cues that miss the aligned words (proportional fallback), point cues out of order, missing
// props, scene-count mismatch and over-long card lines.   usage: node src/cues.mjs long1
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SCENES } from './web/scenes.js';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const piece = process.argv[2];
const data = JSON.parse(fs.readFileSync(path.join(root, 'src/data', piece + '.json')));
const scenes = SCENES[piece];
const norm = s => (s.toLowerCase().replace(/'s\b/g, '').match(/[a-z']+/g) || []);
const problems = [];
if (!scenes || scenes.length !== data.turns.length) { console.log(`SCENE COUNT ${scenes && scenes.length} != turns ${data.turns.length}`); process.exit(1); }
function cue(i, phrase) {
  const turn = data.turns[i];
  if (phrase == null) return turn.start;
  if (typeof phrase === 'number') return turn.start + phrase;
  const ws = data.words.filter(w => w[0] === turn.turn), p = norm(phrase);
  for (let k = 0; k < ws.length; k++) if (p.every((x, j) => ws[k + j] && ws[k + j][1] === x)) return ws[k][2];
  const tw = norm(turn.text);
  for (let k = 0; k < tw.length; k++) if (p.every((x, j) => tw[k + j] === x)) { problems.push(`scene ${i + 1}: fallback cue "${phrase}"`); return turn.start + turn.duration * k / tw.length; }
  problems.push(`scene ${i + 1}: CUE NOT FOUND "${phrase}"`); return turn.start;
}
const MD = process.argv.includes('--md'), md = ['| # | start (s) | headline | focus points (highlight time) | 3D props / visual |', '|---|---|---|---|---|'];
const V = piece.startsWith('short'), maxPt = V ? 36 : 40;
scenes.forEach((s, i) => {
  const t = data.turns[i], end = t.start + t.duration;
  const pts = (s.points || []).map(([text, c]) => [text, cue(i, c)]);
  pts.forEach(([text, at], k) => {
    if (k && at <= pts[k - 1][1]) problems.push(`scene ${i + 1}: point ${k + 1} not after point ${k}`);
    if (at > end - .3) problems.push(`scene ${i + 1}: point ${k + 1} lands in the last 0.3 s`);
    if (text.replace(/<[^>]+>/g, '').length > maxPt) problems.push(`scene ${i + 1}: point "${text}" is ${text.length} chars (> ${maxPt})`);
  });
  for (const p of s.props || []) {
    if (!fs.existsSync(path.join(root, 'assets', p.m + '.glb'))) problems.push(`scene ${i + 1}: missing asset ${p.m}`);
    if (p.at !== undefined) cue(i, p.at); if (p.out !== undefined) cue(i, p.out);
  }
  for (const b of s.bubbles || []) cue(i, b.at);
  if (s.write) { cue(i, s.write.from); cue(i, s.write.to); }
  if (s.lights) cue(i, s.lights.at);
  const plain = x => x.replace(/<[^>]+>/g, '').replace(/\|/g, '/');
  if (MD) md.push(`| ${i + 1} | ${t.start.toFixed(2)} | ${plain(s.head)} | ${pts.map(([x, a]) => `${plain(x)} (${a.toFixed(1)}s)`).join('; ')} | ${[...new Set((s.props || []).map(p => p.m))].join(', ')}${s.set === 'snow' ? ' · snow base' : ''}${s.bubbles && s.bubbles.length ? ' · speech: ' + s.bubbles.map(b => '“' + b.text + '”').join(' ') : ''} |`);
  else console.log(`${String(i + 1).padStart(2)} ${t.start.toFixed(2).padStart(7)}  ${s.head.replace(/<[^>]+>/g, '').padEnd(46)} | ${pts.map(([x, a]) => `${x} @${a.toFixed(2)}`).join(' | ')}`);
});
if (MD) console.log(md.join('\n'));
console.log(problems.length ? 'PROBLEMS:\n' + problems.join('\n') : MD ? '' : 'cues OK');
