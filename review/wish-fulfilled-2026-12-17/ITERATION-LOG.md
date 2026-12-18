# ITERATION LOG — Wish Fulfilled batch

Pipeline (kept from the previous sessions, verified sound on resume Dec 18):
- `src/model.py` + `src/stories.py` — procedural Blender 4.0.2 generators → `assets/*.glb`.
- `src/align.py` (pocketsphinx forced alignment per turn) → `.build/<piece>.words`; `src/prep.py` → `src/data/<piece>.json`
  (turns from the CURRENT sauced `*-timing.json`, absolute word times, per-frame voice envelope).
- `src/web/` — Three.js scene renderer (`renderAt(t)` deterministic per frame) + HTML presentation overlay.
- `src/build.py` → `src/render.mjs --range` in fresh headless Chrome per 300-frame chunk (WebGL2 via SwiftShader),
  JPEG frames → ffmpeg H.264; narration MP3 stream-copied (bit-identical).
- `src/check.py` — self-check passes 1 and 3 automatically, pass 2 frames + spoken words for eye review;
  `src/sheet.py` — captioned contact sheets.

## Resume fixes (before short1 render)
- Verified all six `src/data/*.json` match the current timing files (turn lists identical, audio durations
  49.149 / 44.754 / 50.647 / 50.254 / 232.557 / 299.685 s).
- `assets/November.glb` had been exported with Blender 4.5.9; re-exported with Blender 4.0.2 (the brief's version).
- Discarded 124 partial short1 frames from the dead session (could not prove they matched current scene code).
- BUG FIX (app.js): scenes share spec objects (`MOOD` mug, `DONE1` finished page, `PEN_WRITE`); cue resolution wrote
  `t`/`t0` onto the shared object, so the LAST scene's times won. Effect seen in preview: mug missing in short1
  scenes 1 and 8 (entrance time = scene 11 start), finished journal page blank in scenes 5/6/7 (write time = scene 9).
  Fix: clone props/bubbles/write/phone/lights per scene before resolving cues. Re-rendered preview sheet: fixed.
- Journal handwriting enlarged 70→80 px (line pitch 96→106) for phone-size legibility.

## short1
- Pre-render preview (sheet.py stills from the live Three.js page): found + fixed the shared-spec bug above; mug
  and finished page now present in every scene that lists them.
- Render 1: `build.py short1` — 1475 frames, 868 s (slowed by an unrelated ffmpeg job on the box), BUILD OK.
- Layout audit (`render.mjs --audit`, every focus state): scene 4 point "The commute already feels normal"
  overflowed its card when highlighted (bold is wider). Fixed → "The commute feels normal"; deleted and
  re-rendered only scene 4's frames 407–575 (resumable build), re-assembled. Re-audit: no problems.
- Pass 1 (check.py): decode clean; h264 1080x1920 30/1 yuv420p, 1475 frames; video 49.167 s / audio 49.153 s /
  narration 49.149 s, A/V diff 0.014 s; audio 2050/2050 packets bit-identical to short1-narration.mp3. OK.
- Pass 2 (sheet.py --from-mp4, one frame per scene at 60% of the turn, captioned with that turn's text, plus
  aligned words near t): all 11 scenes match — headline, card highlight and props agree with the words being
  spoken (e.g. #4 t=16.94 "full week in the new role" → highlight "First full week in the new role", pen
  writing that line; #8 "assuming the feeling" → highlight "…assuming the feeling"). No mismatches.
- Pass 3: 0 blank/flat frames (min mean luma 26.1); all 10 cuts land exactly on ceil(start×30) (peak
  frame-difference = wanted frame for every boundary); overflow audit clean; at phone size the smallest
  on-screen text is the 28 px kicker/eyebrow, focus points are 46 px, headlines 82 px.
