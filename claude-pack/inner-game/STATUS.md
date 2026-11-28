# STATUS — Inner Game push Shorts (Sweet Romance)

**HOLD ordered by user — production stopped 2026-11-28 ~15:02 EST (20:02 UTC).**
Nothing was uploaded. No render is running. All state below is saved in this dir
(`~/workspace/youtube-shorts/2026-11-28/inner-game-shorts/`).

## Shared / setup — DONE
- Scripts for all 3 Shorts written: `spec.json` (turns, slide headlines,
  thumbnail text, titles, full descriptions, tags).
- Build script: `build_shorts.py` (adapted from the proven cycle-1 builder;
  resumable — skips any step whose output already exists). TTS speed 90 (calm),
  narration + soft hum 0.06 only, NO subliminals, captions on, no watermark,
  backgrounds = seasonal-early-winter-2026 portrait set, rotated per Short.
- YouTube API token checked valid before the hold (whoami → Sweet Romance,
  UCseMWK8HAG9TcrY3-sT9Qpw). Upload phase never started.

## Short 1 — Day 1 "The Watcher" (Mira) — AUDIO DONE, RENDER INCOMPLETE
- Title: "Day 1: The Watcher — You Are Not Your Thoughts"
- TTS: DONE — 5 turns in `audio/01-day1-the-watcher/` (turn1–5.mp3),
  narration.mp3 = 38.95s (in the 30–50s target).
- Hum bed: DONE (hum.mp3). Mix: DONE (mixed.mp3) and verified with
  verify_mix.py — narration + hum 0.06 only, no whisper bed.
- Render: INTERRUPTED by the hold during the final ffmpeg concat.
  `video/01-day1-the-watcher.mp4.partial` (4.7 MB) is INCOMPLETE — no moov
  atom, does not decode/play. Renamed to `.partial` on purpose so the
  resumable builder does not mistake it for a finished render.
- NOT done: frame extraction + on-screen text verification, thumbnail
  (`thumbnails/` is empty), upload.

## Short 2 — Day 2 "The Screen" (Arjun) — SCRIPT ONLY
- Title: "Day 2: The Screen — Rupert Spira's Cinema"
- Script, slides, thumbnail text, description, tags: in `spec.json`.
- NOT done: TTS, hum/mix, render, verification frames, thumbnail, upload.
  No audio directory exists yet for this Short.

## Short 3 — Day 5 "Observation Without the Observer" (Mira) — SCRIPT ONLY
- Title: "Day 5: Observation Without the Observer — Krishnamurti"
- Script, slides, thumbnail text, description, tags: in `spec.json`.
- NOT done: TTS, hum/mix, render, verification frames, thumbnail, upload.
  No audio directory exists yet for this Short.

## To resume (when the hold is lifted)
1. `python3 build_shorts.py build` — reuses Short 1's finished audio, renders
   all three MP4s, extracts verification frames, builds thumbnails.
2. Read the 4 frames per Short and confirm every headline + caption line is
   fully visible (verify_rendered_video_text skill) BEFORE uploading.
3. `python3 build_shorts.py upload` — uploads PUBLIC via tools/yt_api.py and
   sets each vertical thumbnail; results land in `manifest.json`.
