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

## Pre-render previews for short2–4, long1, long2 (done while short1/short2 rendered)
- long1 (41 scenes) and long2 (49 scenes) had no scenes at all from the dead session; written fresh in
  `src/web/scenes.js` with the existing prop library + new `keys` prop (Blender, for "the keys already in your
  pocket"). `node src/cues.mjs` validates every cue against the aligned words: all cues resolve on real word
  times (no proportional fallbacks), point cues strictly increasing, none in the last 0.3 s of a turn.
- Layout audit on all pieces: overflow when highlighted (bold) in short2 #4 "Signed before the coffee went cold"
  → "Signed before coffee went cold"; short4 #4 "…imagining she was already there" → "…as if already there".
  long1/long2/short3: clean.
- Preview sheets (one still per scene from the live renderer) reviewed against the turn text:
  - quiz prop: ribbon covered the "I" of "IMAGINAL ACT" → lettering shifted right, ribbon moved to the card
    edge (stories.py, re-exported with Blender 4.0.2); quiz scenes' camera pulled back (plinth was cropped).
  - pen stood upright where the line says "put the pen down" (long1 #31) / "not because ink is magic"
    (long2 #43) → laid flat (rz 88°).
  - long1 #33 phone too small to read → larger; long-form camera distance 18.5 → 17 (stage read small).
  - long2 #29: removed an invented "It rented!" bubble — the narration doesn't say what she said on the call.
  - short3 #1: "?" / "!" bubbles were unreadably small → real imagined lines "Do you have it?" / "Yes, I have.",
    second bubble lowered so it never touches the headline; #9 "No." bubble enlarged; #12 camera pulled back
    (plinth cropped at both edges).
  - short2, short4: all scenes matched the narration; no changes.

## short2
- Pre-render: overflow fix (#4, see above); layout audit before render: none.
- Render: 1343 frames in 585 s, BUILD OK (single pass, no re-render needed).
- Pass 1: decode clean; h264 1080x1920 30/1 yuv420p, 1343 frames; video 44.767 s / audio 44.761 s, A/V diff
  0.006 s; audio 1867/1867 packets bit-identical to short2-narration.mp3. OK.
- Pass 2: 10 frames from the MP4 vs narration — all match. Two looked early and were verified against word
  times: #5 t=20.13 no November calendar yet → "in November" is spoken at 20.35 (prop enters on that word);
  #7 t=31.90 highlight still "In the message…" → "it has" starts at 32.11. Both correct.
- Pass 3: 0 blank frames (min luma 26.6); 9/9 cuts exact on turn frames; overflow audit clean.

## short3
- Pre-render: preview found tiny "?"/"!" bubbles (#1), small "No." (#9), cropped plinth (#12) → fixed (see
  previews section); a check still showed the 2nd bubble touching the headline → lowered, re-checked. Audit: none.
- Render: 1520 frames in 671 s, BUILD OK.
- Pass 1: decode clean; h264 1080x1920 30/1 yuv420p, 1520 frames; video 50.667 s / audio 50.665 s, A/V diff
  0.002 s; audio 2113/2113 packets bit-identical to short3-narration.mp3. OK.
- Pass 2: 12 frames vs narration — all match. Verified against word times where the frame looked early:
  #1 t=2.70 "Yes, I have." bubble small → its cue word "and" is at 2.64, frame is 0.06 s into the pop-in;
  #8 t=32.33 shop not yet shown → "that afternoon" at 32.47; #11 t=46.30 highlight on point 1 → "it rarely" at 46.96.
- Pass 3: 0 blank frames (min luma 26.6); 11/11 cuts exact; overflow audit clean.

## short4
- Pre-render: overflow fix (#4, see previews section). Audit before render: none.
- Render: 1508 frames in 377 s, BUILD OK.
- Pass 1: decode clean; h264 1080x1920 30/1 yuv420p, 1508 frames; video 50.267 s / audio 50.257 s, A/V diff
  0.010 s; audio 2096/2096 packets bit-identical to short4-narration.mp3. OK.
- Pass 2: 11 frames vs narration — all match. #8 checked further: a still at 36.6 s shows the apartment windows
  dark at the turn start; they light on "move in" (37.59 s), so the 38.33 s pass-2 frame shows them lit — the
  intended beat.
- Pass 3: 0 blank frames (min luma 28.8); 10/10 cuts exact; overflow audit clean.
