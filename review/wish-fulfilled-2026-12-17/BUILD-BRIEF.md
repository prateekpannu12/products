# WISH FULFILLED BATCH — CODEX VIDEO BUILD BRIEF (Prateek's order, Dec 17, 2026)

Build SIX videos for the Forever AI channel from the materials in this repo folder
`review/wish-fulfilled-2026-12-17/` (branch `work`):
- short1..short4: vertical Shorts, 1080x1920, 30 fps
- long1, long2: long-form, 1920x1080, 30 fps

For each piece you are given: `<name>-narration.mp3` (USE UNMODIFIED — do not synthesize,
replace or process the voice), `<name>-timing.json` (per-turn start/duration/text — scene
changes land exactly on turn boundaries), `<name>.txt` (the script), `<name>-description.txt`
(YouTube description, for reference only — nothing is published in this task).

## Style (owner's spec for this batch)
- PRESENTATION style, like the Offer B v3 build: header with series label
  ("FOREVER AI / WISH FULFILLED"), scene counter (e.g. 03 / 07), progress segments,
  a headline per scene, supporting visual + a focus card whose highlight advances
  through the scene's points in step with the narration.
- THREE.JS for the 3D scenes and BLENDER for modelled assets: Blender 4.0.2 is installed
  on this machine (`blender` on PATH) — generate at least the hero props (journal/book,
  phone/voice recorder, record album + shelf, house, gift/offer card) as procedural
  Blender Python scripts exported to .glb, commit BOTH the .py generators and the .glb
  files, and render the scenes in Three.js. Procedural materials only, no external assets.
- A distinct scene per narration turn, aligned to the story at that timestamp (journal
  writing, voice-note recording/playback, record shop shelf, city apartment vs country
  house, the sold house at night, quiz/offer card at the end).
- Seasonal winter-evening mood (December): warm lamp light against deep blue night,
  subtle snowfall or frost accents allowed. Fresh look for this batch — do not reuse the
  Offer B palette/layout verbatim; keep the same presentation grammar.
- NO foreground subliminals, no whisper beds, no on-screen subliminal text. Clean
  narration over a very soft room tone only if the provided MP3 already contains it
  (it does not — do not add audio of any kind; the MP3 is the whole soundtrack).

## Iteration budget (owner's explicit order — this is the point of the task)
- Spend up to ~30 MINUTES of iteration per Short and up to ~50 MINUTES per long.
- Run AT LEAST THREE full self-check passes per piece before you call it done:
  (1) decode clean, specs correct, audio/video durations match within 0.1s;
  (2) extract a frame from EVERY scene and check it against the narration text at that
  timestamp — scene content, headline and focus highlight must match what is being said;
  fix any mismatch and re-render;
  (3) check text legibility at phone size (Shorts) and that no frame is blank/black,
  no text overflows its card, and scene cuts land on the timing boundaries.
- Keep an ITERATION-LOG.md in the output folder: per piece, the passes run, what you
  found, what you changed, and the final verification numbers. The owner reviews the log.

## Deliverables (commit to branch `work`, folder `review/wish-fulfilled-2026-12-17/`)
- short1.mp4..short4.mp4, long1.mp4, long2.mp4
- the Blender .py generators + .glb assets, the Three.js project/source used to render
- README.md (per piece: specs, scene table with start times and what each scene shows)
- ITERATION-LOG.md
- Do NOT publish or upload anything anywhere. Do NOT touch other folders, `main`,
  `docs/`, or the game build (`docs/space-trade/`).
- Commit after each finished piece and push, so progress is visible incrementally.
