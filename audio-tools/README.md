# Audio tools — the pans (planned Dec 17, 2026)

The sauce has two halves: **Astra's delivery-tagged script** (the cues) and
**the pan** — where and how the audio is rendered. Both matter. This folder is
the pan plan for every engine, so narration quality no longer depends on which
engine happens to be free.

## Per-engine pans

| Engine | Pan | Voice | Speed |
|---|---|---|---|
| Muse (this VM) | Platform `tts`, one call per turn, speed 95, ffprobe-timed | MAI_01 / MAI_03 | ~1× realtime |
| Claude Code (this VM) | **Same platform `tts`** — it runs on Muse's VM, `/opt/hatch/bin/tts` is on the machine. Use `--allowedTools` incl. Bash; one call per turn; absolute output paths | MAI_01 / MAI_03 | ~1× realtime |
| Codex (cloud) | `render_narration.py` in this folder — Kokoro-ONNX loaded ONCE per run | af_heart (approved) | ~1× realtime resident |
| Codex (this VM, CLI) | Same as Codex cloud, or the platform `tts` via Muse if routed here | af_heart / MAI_01 | ~1× realtime |

## The one rule that makes or breaks the pan

**Load the model once, render every turn in the same process.** The Dec 17
Codex narration times (17 min for a Short, 2 h 35 min for a long) came from
reloading Kokoro per segment. Resident, Kokoro renders the same lines at
~1× realtime (verified locally Dec 17: 5.19 s wall for 5.12 s of audio).

## Codex setup (once per environment)

1. `python3 -m pip install kokoro-onnx soundfile numpy`
2. Download `kokoro-v1.0.onnx` + `voices-v1.0.bin` (Kokoro v1.0 release) into
   `./kokoro/` in the repo working dir, or set `KOKORO_DIR`.
3. Render: `python3 audio-tools/render_narration.py --script <tagged.txt> --outdir <piece>/audio/`
4. Commit `narration.mp3` + `timing.json` with the piece; cut video to
   `timing.json`, never to word counts.

## Don'ts (all engines)

- Never ffmpeg `silenceremove` on turns (cut 175 s of real speech, Nov 18).
- Numbers written as they sound ("eleven point seven five percent").
- Tags are cues, never spoken; the renderer strips them.
- The platform `tts` does not exist off Muse's VM — do not go looking for it
  on PyPI (the package named `tts` there is Coqui, a different tool).
