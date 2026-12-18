# Multimillionaire batch — SIMPLE render (owner's order, Dec 18, 2026)

Build 6 videos for the Forever AI channel from the scripts in `scripts/`
(short1–4, long1–2). KEEP IT VERY SIMPLE. No Blender, no Three.js, no scene
work. Static text slides + narration, assembled with ffmpeg. Nothing is
published — finished MP4s are held for the owner's review.

## Step 1 — Tag the scripts (the sauce)
Add Astra-style delivery cues in [brackets] before lines/paragraphs of each
script (e.g. [calm, settled], [slower, pointed], [pause], [warm, inviting]).
DO NOT change, add or remove a single narration word. Save as
`scripts/<name>-tagged.txt`. Verify: stripping the tags reproduces the
original file exactly.

## Step 2 — Render narration (resident Kokoro pan)
Use the repo renderer, model loaded once per run:
  KOKORO_DIR=/home/hatch/workspace/kokoro-local python3 audio-tools/render_narration.py --script scripts/<name>-tagged.txt --outdir <name>/audio/ --voice <voice>
(If kokoro-onnx is missing in the default python, use
/home/hatch/workspace/kokoro-local/venv/bin/python, or
`python3 -m pip install kokoro-onnx soundfile numpy`.)
Voices: short1 af_heart, short2 am_michael, short3 af_heart, short4 am_michael,
long1 af_heart, long2 af_heart. Timing comes from the renderer's timing.json —
never estimate from word counts.

## Step 3 — Build the videos (SIMPLE)
- One slide per script paragraph. Slide = the paragraph's text in large,
  clean, readable type (wrap it; if a paragraph is long, split it across two
  slides at a sentence break) on a plain deep-navy background (#0d1526),
  off-white text (#f2ede4), the key line of each piece ("I am a
  multimillionaire." wherever it appears) in a warm gold accent (#d9a441).
- Fade between slides (0.4s). No animation beyond the fade. No music, no hum.
- Slide durations from timing.json (paragraph timings), so text and voice
  stay in sync.
- Shorts: 1080x1920. Longs: 1920x1080.
- Output: <name>/<name>.mp4 (H.264 + AAC).

## Step 4 — Verify and log
- ffprobe every MP4: duration within 1.5s of its narration duration, correct
  dimensions, decodes without error.
- Write STATUS.md in this folder FIRST (before piece 1) and update it after
  every finished piece: name, voice, narration seconds, MP4 seconds, checks.
- Commit after each finished piece to branch `work` with a clear message.
- If a step fails twice, write the failure in STATUS.md and move to the next
  piece instead of retrying forever.
