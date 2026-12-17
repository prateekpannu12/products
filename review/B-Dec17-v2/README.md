# December 17 voice review

Both videos use one local Kokoro v1.0 narrator, **af_heart** through kokoro-onnx 0.6.1 at 24 kHz. No Azure or fallback voice. The spoken wording follows the original English scripts.

| Video | Duration | Change from v1 | Format | Cues | Max pause | Render work |
| --- | ---: | ---: | --- | ---: | ---: | ---: |
| Short | 48.250 s | 0.000 s | 1080×1920 at 24 fps | 12 across 6 slides | 0.477 s | 98.2 s |
| Long | 198.400 s | −0.017 s | 1920×1080 at 30 fps | 93 across 15 slides | 0.583 s | 738.9 s |

Times sum measured stages including overlapping passes, excluding setup and QA. Short synthesis took 26.8 + 61.5 s and fitting/muxing took 9.9 s. Long synthesis took 251.7 + 192.3 s, fitting took 5.6 s and Remotion took 289.4 s. The second pass kept sentences continuous across cue breaks.

The December 17 build script, source slides and original cue map were absent. The Short preserves the exact v1 H.264 stream and replaces the narration. The long uses Agents365-ai/video-podcast-maker-lite (577e462) with a local TTS override and Remotion 4.0.550. It uses the original slide images and 3D sequence recovered from v1, with captions and chapter progress. The sectioned script, SRT and JSON files describe the long video. Cue boundaries within sentences are estimates.

Both H.264/AAC files passed ffprobe inspection and full FFmpeg decode. Cue text matches the scripts in order, and every cue contains audio within its slide. Long slide starts differ by at most 16.7 ms. Pauses measure consecutive samples below −40 dBFS between audible samples. These checks do not assess pronunciation by ear.
