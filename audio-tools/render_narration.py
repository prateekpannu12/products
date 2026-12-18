#!/usr/bin/env python3
"""Portable narration renderer — the "pan" half of the audio sauce.

Renders an Astra delivery-tagged script to timed narration audio with
Kokoro-ONNX, loading the model ONCE (resident) and rendering every turn in a
single process. This is the fix for the Dec 17, 2026 Codex runs that took
17 min (Short) / 2 h 35 min (long): those reloaded the model per segment.
Resident, the same engine renders at ~1x realtime.

Script format (one turn per line; tags may also appear mid-line):
    [calm, confident] You're not using AI to automate your business.
    [pause]
    [slower, pointed] You're using it to give yourself another job.
    [firm, deliberate] If the customer replied, [brief pause] stop and notify the owner.

Tags are delivery cues only — they are stripped from the spoken text.
Speed map (from the approved Dec 17 samples):
    slower / pointed .................. 0.88
    firm / deliberate ................. 0.93
    clear / measured .................. 0.95
    confident / decisive .............. 0.97
    calm / conversational / default ... 1.00
    faster / building (frustration) ... 1.08
    [pause] ........................... 0.55 s of silence
    [brief pause] ..................... 0.30 s of silence

Usage:
    python3 render_narration.py --script tagged.txt --outdir out/ \
        [--voice af_heart] [--kokoro-dir /path/to/kokoro]

Kokoro model files (kokoro-v1.0.onnx, voices-v1.0.bin) are located via
--kokoro-dir, $KOKORO_DIR, ./kokoro/, or ~/kokoro-local/.

Outputs in --outdir: turnNN.wav per spoken segment, narration.wav,
narration.mp3 (if ffmpeg is present), timing.json with per-turn
{text, start, duration} measured from the rendered samples — cut video to it.
"""
import argparse, json, os, re, subprocess, sys, time

SPEED_RULES = [
    (("slower", "pointed"), 0.88),
    (("firm", "deliberate"), 0.93),
    (("clear", "measured"), 0.95),
    (("confident", "decisive"), 0.97),
    (("faster", "building", "frustration"), 1.08),
]
PAUSES = {"pause": 0.55, "brief pause": 0.30}
TAG_RE = re.compile(r"\[([^\]]+)\]")

def speed_for(tag, current):
    t = tag.lower()
    for keys, s in SPEED_RULES:
        if any(k in t for k in keys):
            return s
    return current

def parse(script_text):
    """Yield ('say', text, speed) and ('silence', seconds) segments."""
    segs = []
    for line in script_text.splitlines():
        line = line.strip()
        if not line:
            continue
        speed, pos = 1.00, 0
        for m in TAG_RE.finditer(line):
            text = line[pos:m.start()].strip()
            if text:
                segs.append(("say", text, speed))
            tag = m.group(1).strip().lower()
            if tag in PAUSES:
                segs.append(("silence", PAUSES[tag]))
            else:
                speed = speed_for(tag, speed)
            pos = m.end()
        tail = line[pos:].strip()
        if tail:
            segs.append(("say", tail, speed))
    return segs

def find_kokoro_dir(explicit):
    for cand in [explicit, os.environ.get("KOKORO_DIR"), "kokoro",
                 os.path.expanduser("~/kokoro-local"),
                 os.path.expanduser("~/workspace/kokoro-local")]:
        if cand and os.path.exists(os.path.join(cand, "kokoro-v1.0.onnx")):
            return cand
    sys.exit("Kokoro model files not found — pass --kokoro-dir or set KOKORO_DIR")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--script", required=True)
    ap.add_argument("--outdir", required=True)
    ap.add_argument("--voice", default="af_heart")
    ap.add_argument("--kokoro-dir")
    a = ap.parse_args()

    import numpy as np, soundfile as sf
    from kokoro_onnx import Kokoro

    kd = find_kokoro_dir(a.kokoro_dir)
    t0 = time.time()
    k = Kokoro(os.path.join(kd, "kokoro-v1.0.onnx"), os.path.join(kd, "voices-v1.0.bin"))
    load_s = time.time() - t0

    segs = parse(open(a.script).read())
    os.makedirs(a.outdir, exist_ok=True)
    SR, parts, timing, clock, turn = 24000, [], [], 0.0, 0
    for kind, *rest in segs:
        if kind == "silence":
            parts.append(np.zeros(int(rest[0] * SR), dtype=np.float32))
            clock += rest[0]
        else:
            text, speed = rest
            samples, sr = k.create(text, voice=a.voice, speed=speed, lang="en-us")
            samples = samples.astype(np.float32)
            d = len(samples) / sr
            turn += 1
            sf.write(os.path.join(a.outdir, f"turn{turn:02d}.wav"), samples, SR)
            timing.append({"turn": turn, "text": text, "speed": speed,
                           "start": round(clock, 2), "duration": round(d, 2)})
            parts.append(samples)
            clock += d
    audio = np.concatenate(parts)
    wav = os.path.join(a.outdir, "narration.wav")
    sf.write(wav, audio, SR)
    mp3 = None
    if subprocess.run(["which", "ffmpeg"], capture_output=True).returncode == 0:
        mp3 = os.path.join(a.outdir, "narration.mp3")
        subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav,
                        "-c:a", "libmp3lame", "-q:a", "3", mp3], check=True)
    json.dump({"voice": a.voice, "total_duration": round(clock, 2),
               "turns": timing}, open(os.path.join(a.outdir, "timing.json"), "w"), indent=1)
    wall = time.time() - t0
    print(f"turns={turn} audio={clock:.2f}s load={load_s:.1f}s wall={wall:.1f}s "
          f"realtime_x={clock/max(wall-load_s,0.01):.2f} out={a.outdir}")

if __name__ == "__main__":
    main()
