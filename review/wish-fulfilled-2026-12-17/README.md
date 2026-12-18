# Wish Fulfilled — December batch (video build)

Six presentation-style videos built from the sauced narrations (Dec 17, 8:39 PM ET audio):

| piece | format | narration | scenes |
|---|---|---|---|
| short1.mp4 | 1080x1920, 30 fps, H.264 + narration MP3 (stream copy) | 49.15 s | 11 |
| short2.mp4 | 1080x1920, 30 fps | 44.75 s | 10 |
| short3.mp4 | 1080x1920, 30 fps | 50.65 s | 12 |
| short4.mp4 | 1080x1920, 30 fps | 50.25 s | 11 |
| long1.mp4 | 1920x1080, 30 fps | 232.55 s | 41 |
| long2.mp4 | 1920x1080, 30 fps | 299.68 s | 49 |

One scene per narration turn; every cut lands on the turn start in `<piece>-timing.json`. The focus-card
highlight advances on word times from forced alignment of the narration (pocketsphinx), so it moves with
the voice. Audio is the provided `<piece>-narration.mp3`, stream-copied bit-for-bit (verified per packet
in `src/check.py`). Nothing has been published.

## How it is built
- **Props:** `src/model.py` + `src/stories.py` — procedural Blender 4.0.2 Python (procedural materials only),
  exported to `assets/*.glb`. Rebuild one prop: `blender -b --python src/model.py -- <name>`.
- **Scenes:** `src/web/scenes.js` (one entry per turn: headline, focus points + word cues, props, camera),
  rendered by `src/web/app.js` — Three.js r180 scene (lamp key light, rim light, shadows) under an HTML
  presentation overlay (series label, scene counter, progress segments, headline, focus card), canvas snow.
- **Frames:** `python3 src/build.py <piece>` — headless Chrome (WebGL2/SwiftShader) via puppeteer, 300-frame
  chunks in fresh browsers (resumable), then ffmpeg H.264 yuv420p BT.709 + narration stream copy.
- **Checks:** `node src/cues.mjs <piece>` (cue validation), `node src/render.mjs <piece> --audit` (layout
  overflow audit), `python3 src/check.py <piece>` (passes 1 and 3 + pass-2 frames), `python3 src/sheet.py <piece> --from-mp4`.

## Scene tables
