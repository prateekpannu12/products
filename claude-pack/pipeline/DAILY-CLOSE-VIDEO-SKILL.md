# Daily Close Video — multi-slide graphics pipeline

Reusable graphics pipeline for The Daily Close (YouTube market-news channel).
Built Nov 18, 2026. Use it whenever rendering a Short or long video for the channel.

## What it does

- Turns a voiceover MP3 + script into a finished MP4 with ffmpeg + PIL (no Canva video, no Higgsfield).
- **Multi-slide:** 3-4 slides per video, one per beat/section. Each slide slowly zooms in (Ken Burns).
- **Moving captions:** the spoken lines for each beat slide up from the bottom as the beat starts (ffmpeg drawtext).
- **Colourful backgrounds:** each slide gets a different dark saturated gradient background + matching accent colour, cycling navy → teal → purple → crimson → green. White text stays readable on all of them.
- **Patterns:** each slide also gets a subtle low-contrast pattern on top of its gradient — dotted grid (slide 1), diagonal lines (slide 2), big faint rings (slide 3), plus signs (slide 4), diagonal stripes (slide 5). Patterns are drawn at ~5-10% white opacity so text stays readable; pattern and colour change together per slide.

## Renderers

- Shorts (1080x1920, vertical): `~/workspace/youtube-shorts/render_short.py`
- Long video (1920x1080, 16:9): `~/workspace/youtube-shorts/render_long.py`
- Both take the same flags. `--slides` and `--captions` are `||`-separated, one item per beat, in order.

```bash
python3 render_short.py --audio audio/short1.mp3 --output video/short1.mp4 \
  --kicker "NVDA • NOV 18" \
  --slides "Hook headline || Numbers headline || Why headline || Takeaway headline" \
  --captions "Spoken lines beat 1 || Spoken lines beat 2 || Spoken lines beat 3 || Spoken lines beat 4" \
  --footer "Not financial advice"
```

- Slide durations are split by caption word count (min 2.5s per slide). Render takes ~70s per Short, ~65s per minute for the long video.
- Always verify: `ffprobe` for size/duration, plus one extracted frame per slide — captions must be visible on every slide.

## Podcast mode (long video, from Nov 18 evening)

- The long video is now a **two-host podcast interview**: **Maya** (host, asks questions, voice `avocado_v2:MAI_01`, yellow) and **Dev** (markets analyst, explains, voice `avocado_v2:MAI_03`, teal). ~11 min, ~1,900 words, 40-50 short turns (40-80 words each, lots of Q&A).
- Avatars: `~/workspace/youtube-shorts/2026-11-18/avatar-maya.png` and `avatar-dev.png` — flat vector illustration portraits, dark navy background, Maya in a yellow blazer, Dev in a teal shirt + glasses. Reuse them; do not regenerate daily.
- Script file: `Maya: ...` / `Dev: ...` lines, numbers spelled as they sound, "percent" spelled out. Audio is built ONE TURN AT A TIME: `tts speak --voice <speaker voice> --speed 95 --text-stdin --output audio/turns/turnNN.mp3` per turn (Maya=avocado_v2:MAI_01, Dev=avocado_v2:MAI_03), each file measured with ffprobe, then concatenated with ffmpeg into the full MP3. **Voice genders verified by pitch Nov 18 (MAI_01 female ~190 Hz, MAI_03 male ~104 Hz) — the original mapping had them backwards, and the first published podcast went out with swapped voices. The tts CLI has no voice-list command, so verify any new voice's gender by pitch (median F0 over voiced frames: female ~165–255 Hz, male ~85–155 Hz) before assigning it to a character.** Do NOT use `tts synthesize-script` for the long video — its single output has no per-turn timing. Do NOT trim silence with ffmpeg `silenceremove` — Nov 18 it cut 175s of real speech across 45 turns (pauses between phrases read as silence); raw turn files start/end within ~0.4s of speech, so measure them as-is.
- Render with `render_long.py` v3 podcast mode: `--avatars "maya.png || dev.png" --hosts "Maya || Dev" --speakers "Maya || Dev || ..."` (one per turn), one slide per turn, PLUS `--durations "d1 || d2 || ..."` with the measured per-turn seconds — MANDATORY. `--hosts` is MANDATORY too: it names the host for each avatar IN AVATAR ORDER (positional pairing). Without it the renderer guesses names from first-appearance order in --speakers, which breaks whenever the first speaker is not the first avatar — found Nov 19 in a split GTA render whose second half started with Zoe: every slide in that half rang the wrong face (Max's portrait labelled ZOE). Speaking host gets an accent ring + name label under the avatars; the other is dimmed. For split renders (halves, used when runtime restarts kill long renders), also pass `--dots-offset` (turns before this part) and `--dots-total` (whole-video turn count) so the progress dots run continuously instead of restarting per part. Without it the renderer falls back to a word-count split, which drifts because real speech rate varies per turn, and captions lead the conversation (spotted by the user on the Nov 18 video; fixed the same evening in `build_podcast_synced.py`, verified on frames at turns 4/15/27, then the published video was swapped for the synced version).
- Verify frames from several turns: captions visible AND the MAYA/DEV name labels present under the avatars AND the caption matches the turn being spoken at that timestamp (extract a frame 1s after a turn's measured start). (First v3 render lost the labels — they were drawn on the pre-composite layer. Fixed: labels are drawn on the composited RGBA layer.)
- Chapters: compute from MEASURED per-turn cumulative durations (never word counts).

## Thumbnails

- **Shorts (Nov 22 fix):** Shorts custom thumbnails are 1080x1920 vertical (9:16) — NEVER 1280x720 landscape. Build them with `~/workspace/youtube-shorts/make_shorts_thumbnail.py`. Text goes in short stacked lines in the central safe area (20–55% of height), clear of the bottom third and the side edges, so it survives YouTube's 4:5 crop on Home / Explore / Subscriptions. Every Shorts thumbnail built before this fix was 1280x720 landscape — YouTube replaces those with an auto-generated 4:5 crop and cuts text off.
- **Longs:** keep 1280x720 landscape thumbnails (Canva `create-design` + `export-design`).

## Gotchas (learned the hard way)

- **ffmpeg drawtext drops any caption containing a bare `%`** ("Stray %"). The renderers spell it out in captions only: `103%` → `103 percent`. Slide headlines (drawn with PIL) keep `%`.
- **Ken Burns zoom crops the edges — keep the zoom cap inside the text margins.** `zoompan` zooms toward the centre, so at cap `z` each side loses `960*(1-1/z)` px on the 1920-wide long renderer. With cap 1.12 the crop is ~103px, which cut the first letters off the kicker, headlines, dots and footer (all drawn at x=90). Long renderer cap is now **1.06** (crop ~54px, inside the 90px margin) — verified Nov 18. The Shorts renderer (1080 wide, crop ~58px at 1.12) does not clip and keeps cap 1.12. If a headline ever looks clipped at the edge, lower the cap, don't re-render hoping it settles — the zoom hits its cap within ~2 seconds and stays there.
- Canva cannot render/export MP4 — thumbnails only (1280x720 PNG via `create-design` + `export-design`).
- Postiz is GONE — the user deleted his Postiz account Nov 18, 2026. No Postiz drafts exist anymore and there is no API upload route; every video goes up via YouTube Studio web upload only.

## Channel rules baked into every video

- Buy-and-hold, no-hype. Script opens with "Welcome to The Daily Close — what actually moved markets today, and what it means if you're holding for the long term." and closes with "That's the close. If you're holding for the long term, today is a headline, not a plan. Subscribe for tomorrow's close." plus the regular-accumulation point (small amounts, same amount, same schedule).
- Story style (Nov 21, from the weekly recap the user praised): tell what happened, in sequence — chronological narrative, each event with its cause and effect, numbers inside the story rather than as a stat list, a question that moves the story forward ("A beat that big, and the market still sold it. Why?"), and a one-line summary at the end. Applies to Daily Close batches, Sweet Romance hype videos, and manifestation videos (there: tell the story behind the teaching — what happened, who said it, what followed — then the practice).
- Big names (Nov 21): put a recognizable big name (a person, company, or product) in the title, thumbnail, and script whenever the story honestly supports one — the Elon Musk video likely outperformed because the name was in the title. Never invent a connection to a name the story doesn't genuinely involve.
- Jokes (Nov 21, long form only): one or two light, on-topic jokes per long video as host banter — dry and self-aware, never at the holders' expense, never inventing facts for a punchline. Shorts stay joke-free and tight.
- Winning formula (Nov 22 analytics — copy what works): topics from YouTube Trending and popular videos, never the home feed. Facts LISTED OUT — dense, rapid-fire, numbered facts, one clear fact per beat (the Nov 21 experiment's multi-topic Shorts pulled 267 views combined vs 11 for the previous afternoon batch's Shorts). Shorts: one trending/popular topic, facts listed out rapid-fire, ~50s. Longs: pack in MULTIPLE viral/trending topics, facts listed out, full length — the half-length 10-topic long flopped (2 views vs 40 for the single-topic Riemann long) because its topics were not viral (user, Nov 22), not because it packed many topics or because of its length; every topic packed into a long must itself be viral/trending — the 20-30 min long target stays open. Visuals: prefer REAL pictures related to the facts — source real photos from freely-licensed sources (Wikimedia Commons, official press kits) with attribution in the description where required; never use random copyrighted news photos. Add motion so the video feels real, not static slides: slow zoom/pan on stills, and where it fits, short animated loops (Three.js is ~40x cheaper than Blender — see ~/workspace/custom-skills/blender-threejs-video/SKILL.md).
- No picks, no price targets, "Not financial advice" everywhere. Never publish — drafts/private only, user reviews first.
- Description template: intro line → story + sources with full URLs → "For holders:" buy-and-hold advice → regular-accumulation advice → outro → "Watch more from The Daily Close:" own-video links FIRST → at the very END "More market news:" verified similar-channel links (Nov 18: Kyla Scanlon first, https://www.youtube.com/@KylaScanlon). YouTube description links are nofollow — no SEO boost, they are for viewer trust.

## Related tools (not a single graphics skill)

There is no one built-in "graphics" skill in Muse's catalog. The pieces that exist:
- **Canva connector** (`/opt/hatch/bin/canva`) — designs, thumbnails, `generate-image`; cannot render video.
- **Muse media generation** (`media.generate_image`) — AI images for slides/thumbnails.
- **`image-search` skill** — find real web images/photos for visual references.
- **`smb-product-shots` skill** — polish product photos (not for this channel).
- This skill file + the two renderers above are the reusable graphics setup for this channel.
