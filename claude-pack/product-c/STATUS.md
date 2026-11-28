# Product C Long-Form Video — STATUS (ON HOLD, ordered 2026-11-28 ~15:01 EST)

Production stopped on the user's hold order. Nothing was rendered, no TTS was generated, no thumbnail was made, and nothing was uploaded.

## Done

- Read `~/workspace/custom-skills/daily-close-video/SKILL.md` and `render_long.py` in full.
- Extracted/read ALL product content into `src/`:
  - `setup_guide.txt` (Setup Guide PDF, 15 pp, all 15 chapters + 9A–9D + appendix)
  - `scripts_pack.txt` (all 30 scripts), `transaction_checklist.txt` (PDF checklist)
  - `calculator.txt` (both xlsx sheets incl. formulas), all 3 CSVs, open-house emails `.md`,
    Business OS Notion template `.md`, pack README + sales-page copy
- Worked the calculator's example deals by hand (defaults: 80% split, 25% referral, 0% franchise, $0 desk, 25% tax):
  - Mitchell $450k → take-home $6,750 · Okafor $725k → $10,875 · Sharma $598k → $6,727.50
  - Totals: net $32,470 · take-home $24,352.50. Goal-planner examples also worked (sheet defaults + guide Ch. 12).
- Wrote `gen_script.py` → generated `script.json` + `script.md`: **86 turns, 5,577 narration words, ≈40 min estimated**.
  Maya (MAI_01) / Dev (MAI_03) podcast format. Structure: free-pack intro + claims-safe disclaimer →
  Setup Guide Ch. 1–15 walkthrough with on-screen bodies (21 CRM columns, 4 example rows, 8 stages,
  7-Day Follow-Up table, worked calculator + planner, all 30 calendar days in 6 chunks, sign-in sheet,
  all 5 open-house emails in full, worked Tuesday example, open-house run-sheet, column-by-column ×2,
  sphere plan, six numbers) → all 30 scripts (on-screen text + narration incl. script text) →
  Business OS section-by-section (dashboard, Pipeline 17 properties/views/seed/template, Content
  Planner 11 properties + 30 seed posts, Sphere Tracker, Transactions 19 properties, full Notion
  checklist, printable-PDF checklist differences, Start Here + build checklist) → wrap-up + disclaimer.

## Known defects in script.json — MUST fix before TTS/render

1. **Scripts parser bug (turns 41–70):** the regex parser splits each script's "Use it when" text at the
   first newline, so the tail of the "when" sentence lands at the start of the on-screen body and in the
   narration out of order (e.g. Script 1 narration: "…details of a listing you. Here it is: posted.").
   Fix: line-based re-parse — body lines in `src/scripts_pack.txt` are the 4-space-indented lines;
   flush-left lines after the "Channel:" line belong to "when". Also strip the resulting double periods
   ("in play.. Here it is").
2. **Body-density violations** (body lines too long / too many for the slide area once the caption box is
   drawn; measured against ~105 chars/line, ~11–13 lines): turns 8 (CRM examples, 20 lines — split into
   2 turns of 2 rows), 12 (calculator), 15–20 (calendar chunks — re-chunk to 3 days × 10 turns),
   31–32, 34–35 (CRM columns), 72, 74–76, 80 (Pipeline properties col = 15 lines — split into 2 turns),
   81–82, 84. Planned approach: builder auto-fits body font (30→20) with caption-aware body region;
   split the worst turns as noted; trim narration on body-heavy turns to ≤ ~80 words.
3. Design decision already made (not yet implemented): `render_long.py`'s own slide layout cannot hold
   dense tables (summary region ≈4 lines), so the render step was to reuse its helpers/palettes/avatars/
   caption mechanics via import and add a body region + small top-right avatars on data slides.
   No renderer file has been written yet.

## Remaining (in order, when hold is lifted)

1. Fix the two defects above in `gen_script.py`, regenerate `script.json`/`script.md`, re-verify bodies.
2. Write the render/build script (TTS per turn at speed 95, measure with ffprobe, concat + soft hum 0.06,
   no subliminals; segments via render_long mechanics with `--durations`/`--dots-offset` discipline;
   cumulative frame rounding + 0.5s tail margin per the Nov 21 audio-cut fix).
3. Generate TTS for all turns (audio/turns/ is currently EMPTY), build full narration MP3.
4. Render the long MP4 to `video/`, compute `chapters.txt` from measured cumulative durations.
5. Verify: ffprobe (exists/decodes/duration), extract frames in every section and check on-screen text
   is complete and not cut off (especially tables), captions match the spoken turn.
6. Make the 1280x720 thumbnail ("REALTOR TEMPLATE PACK — FULL PACK FREE" style, claims-safe).
7. Final report: MP4 path/size/duration, chapters, verification results, thumbnail path, fidelity gaps.

## Not done / not attempted

- No audio, no MP4, no chapters.txt, no thumbnail exist yet.
- No upload attempted (upload was always out of scope for this job — Studio upload is handled separately).
