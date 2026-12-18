You are taking over a video build mid-flight. Read BUILD-BRIEF.md in this folder completely and follow it. Context: a previous agent (Codex) started and left partial, UNCOMMITTED work here — src/model.py (Blender prop models), src/stories.py (stub), package.json/package-lock.json, node_modules, an assets/ folder, and a .gitignore. Inspect what exists, keep what is sound, fix or replace what is not.

Deliverables per the brief: short1-4.mp4 (1080x1920) and long1-2.mp4 (1920x1080), built with Three.js scenes using Blender-generated .glb props (blender 4.0.2 is on PATH), presentation style, one scene per narration turn aligned to the *-timing.json files, the provided *-narration.mp3 files used UNMODIFIED as the only audio. No publishing anywhere.

Working rules:
- Maintain STATUS.md in this folder: after each finished piece, append the piece name, specs, self-check results and the commit hash. This is how your progress is monitored.
- Run the brief's three self-check passes per piece (decode/specs/durations; a frame from EVERY scene checked against the narration text at that timestamp; legibility/no-blank/no-overflow). Log passes, findings and fixes in ITERATION-LOG.md.
- Commit after each finished piece to branch `work` and push (git identity is already configured in this repo).
- If a full Three.js render of a piece proves impractical in this environment after a genuine attempt, fall back to rendering the same presentation design with the strongest method that works here (e.g. HTML/canvas frames via headless Chromium, or Python-rendered frames), still using the Blender .glb props where the method allows, and record the substitution and why in ITERATION-LOG.md and STATUS.md.
- Work piece by piece in order: short1, short2, short3, short4, long1, long2.

## UPDATE Dec 17, 8:39 PM ET — audio re-rendered with the sauce
All six narrations were RE-RENDERED from Astra delivery-tagged scripts (words
unchanged; cues mapped to per-turn speeds, pauses as real silence). The MP3s
and timing JSONs in this folder are the NEW versions — durations changed
(short1 49.15s, short2 44.75s, short3 50.65s, short4 50.25s, long1 232.55s,
long2 299.68s). Build ONLY against these timing files. Do not use any older
audio from git history.
