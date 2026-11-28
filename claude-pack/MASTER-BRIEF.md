# Production Brief for Claude — YouTube Video Pipeline (4 jobs)

You are taking over video production that was started and then paused. All source
material is in this pack. Work one job at a time, in the order given. After each
job, report: output file paths, durations, sizes, and verification results.

## Environment you need
- Python 3 with PIL/Pillow, ffmpeg/ffprobe on PATH.
- A TTS command that can speak text in a named voice and write MP3/WAV.
  The original pipeline's render scripts (pipeline/render_long.py,
  pipeline/render_short.py) show exactly how TTS was invoked and how the
  soft hum bed (gain 0.06) is mixed. Adapt them to this machine; keep the
  same behaviour: foreground narration + soft hum ONLY.
- Read pipeline/DAILY-CLOSE-VIDEO-SKILL.md fully before rendering anything.
  It is the rulebook for this pipeline.

## Standing rules (do not break)
- NO subliminals of any kind: no whisper beds, no faint on-screen text.
  Foreground narration + soft hum (0.06) only.
- Voices: Sweet Romance hosts are Mira (female) and Arjun (male).
  The Daily Close hosts are Maya (female) and Dev (male).
- Long-form thumbnails: 1280x720. Shorts thumbnails: vertical 1080x1920,
  text inside the central 20–55% safe area (use
  pipeline/make_shorts_thumbnail.py).
- One character per Short; alternate guy/gal between Shorts.
- Claims-safe: no income promises, no guaranteed outcomes (money, love,
  health). Products carry their own disclaimers — keep them in.
- Verify every rendered MP4 before calling it done: file exists, decodes
  with ffprobe, duration is plausible, and spot-check frames at several
  timestamps to confirm on-screen text is complete and not cut off.
- Do NOT upload anything unless the job says to. Upload credentials are
  NOT in this pack.

## Job 1 — Inner Game of Manifestation: 3 Shorts (Sweet Romance)
Folder: inner-game/
- spec.json has all 3 scripts, titles, descriptions, tags. build_shorts.py
  is the resumable builder. STATUS.md (shorts section) has exact state:
  Short 1 audio is complete (38.95s, hum mixed); its render was interrupted
  and must be redone. Shorts 2–3 are script-only.
- Finish: render all 3, verify frames + text, make 1080x1920 thumbnails.
- Hold the finished MP4s for upload instructions (do not upload).

## Job 2 — Inner Game of Manifestation: full 21-day long (Sweet Romance)
Folder: inner-game/
- ALL 21 day scripts are already written: scripts/day-01.md … day-21.md
  (~1,000–1,200 words each). PRODUCT.md is the source spec (structure,
  tone, the no-guaranteed-outcomes line — include that line in the video
  description and keep the narration claims-safe).
- Build ONE long video: short intro, the 21 days in order with day-title
  transitions, alternating lead host by day (Mira odd, Arjun even).
  Record chapter timestamps per day into chapters.txt as you assemble.
- Make a 1280x720 thumbnail. Verify as per standing rules.
- Title: "The Inner Game of Manifestation — The Full 21-Day Program
  (Mira & Arjun)". Hold for upload instructions.

## Job 3 — Product B: AI Automation Pack long (The Daily Close)
Folder: product-b/
- script.txt + turns.json contain the COMPLETE narration: 306 Maya/Dev
  turns, 16,352 words — the full product (playbook + prompt vault + all
  18 course lessons), with claims-safe intro/outro already written.
  chapters_skeleton.json has 74 chapter markers. thumbnail.png is DONE.
- STATUS.md has exact state: 17 of 306 TTS turns were synthesized before
  the pause; if those MP3s are not in this pack, just re-synthesize all
  turns. Then assemble (narration + hum 0.06), write chapters.txt from
  measured durations, verify frames across several chapters.
- Hold for upload instructions.

## Job 4 — Product C: Realtor Template Pack long (The Daily Close)
Folder: product-c/
- script.md / script.json: 86 Maya/Dev turns, 5,577 words (~40 min),
  covering the whole pack (guide, all templates, 30 scripts, Business OS).
- STATUS.md lists TWO DEFECTS TO FIX BEFORE TTS:
  (1) turns 41–70: each script's "Use it when" sentence is split
      mid-sentence between on-screen body and narration — re-parse
      line-based so sentences stay whole.
  (2) ~17 turns have on-screen bodies too dense for the slide area —
      split them (CRM examples → 2 turns, calendar → 3-day chunks,
      Pipeline properties → 2 turns).
- Then: TTS, assemble, chapters.txt, verify (tables must be fully
  readable, nothing cut off), 1280x720 thumbnail
  ("REALTOR TEMPLATE PACK — FULL PACK FREE" style, claims-safe).
- Hold for upload instructions.

## Optional upgrade (only if asked)
3D backgrounds with Three.js (preferred, much cheaper) or Blender are a
known option for this pipeline, but the current jobs use AI still-image
backgrounds + PIL/ffmpeg. Do not switch methods unless instructed.
