# Product B Long-Form Video — STATUS (HOLD, stopped 2026-11-28 ~15:01 EST)

Production stopped on the user's hold order. The background TTS process was killed;
no render was started. Everything below is saved in this directory and resumable.

## Done

- **Skill/pipeline confirmed:** `daily-close-video` skill read; using `render_long.py`
  podcast mode, Maya (`avocado_v2:MAI_01`) + Dev (`avocado_v2:MAI_03`), speed 95,
  avatars from `~/workspace/youtube-shorts/2026-11-18/avatar-{maya,dev}.png`.
- **Narration script built in full** — `build_script.py` converts all three product
  sources verbatim (playbook 7,477 words, vault 4,153, course 4,648) into spoken turns:
  markdown stripped, prompts read out with a "Here is the prompt." lead-in, %/$ spelled
  out, arrows spelled "to". Hand-written intro (6 turns: full pack free here, will be
  sold on WarriorPlus later, no-income-promise disclaimer), part interludes, and a
  3-turn outro with disclaimers.
  - `script.txt` / `turns.json`: **306 turns, 16,352 words** (full product content,
    nothing compressed — estimated final runtime ~1 h 50 min at the measured pace,
    well under the 4-hour cap).
  - `chapters_skeleton.json`: 74 chapter markers (turn index + title per unit:
    29 playbook units, 21 vault units, 20 course units, plus intro/interludes/outro).
- **Thumbnail done and visually verified:** `thumbnail.png`, 1280×720 —
  "THE DAILY CLOSE / AI AUTOMATION PACK / FULL COURSE — FREE /
  20 Automations • 50 Prompts • 18 Lessons", claims-safe, all text fully inside frame.
  Builder: `make_thumbnail.py`.
- **TTS started, partially done:** 17 of 306 turn MP3s in `audio/turns/`
  (turn000–turn016), all ffprobe-measured; `durations.json` rebuilt from the files on
  disk (17 turns, 5.2 min of audio). Note: TTS pace was slow (~22 s/turn observed),
  so the remaining 289 turns would take roughly 1¾ hours.
- **Assembly script written but NOT run:** `assemble.py` — concats turns in 6 parts of
  51, mixes a soft 100 Hz hum at volume 0.06 under the narration, renders each part
  with `render_long.py` (podcast mode, measured `--durations`, `--dots-offset/--dots-total`,
  kicker "THE DAILY CLOSE • FREE FULL PACK", footer "Free in full here • Education
  only — no income promises"), concats parts to `video/ai-automation-pack-full.mp4`,
  and writes `chapters.txt` from measured cumulative durations.

## Remaining (in order, when the hold is lifted)

1. Resume TTS: `python3 build_audio.py` — it skips the 17 finished turns automatically
   (file + duration check) and synthesizes turns 17–305.
2. Run `python3 assemble.py` — renders 6 parts and concatenates the final MP4
   (render estimate ~65 s per audio minute ≈ 2 hours for ~110 min).
3. Write `chapters.txt` (done automatically at the end of `assemble.py`).
4. Verify: ffprobe the final MP4 (exists, decodes, duration ≈ sum of turn durations),
   extract frames 1 s into several turns across all three parts and confirm captions
   are complete, on-screen text is not clipped, and the MAYA/DEV name labels show the
   correct speaker for that turn.
5. Report final MP4 path/size/duration + chapters. (Upload is handled separately —
   this job is render + verify only.)

## Files in this directory

- `build_script.py`, `script.txt`, `turns.json`, `chapters_skeleton.json` — script stage (complete)
- `build_audio.py`, `build_audio.log`, `durations.json`, `audio/turns/turn000–016.mp3` — TTS stage (17/306)
- `assemble.py` — render stage (written, not run)
- `make_thumbnail.py`, `thumbnail.png` — thumbnail (complete, verified)
- `video/`, `frames/` — empty, reserved for render output and verification frames
