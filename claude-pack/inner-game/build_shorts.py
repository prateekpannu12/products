#!/usr/bin/env python3
"""Inner Game Shorts builder/uploader — 3 Shorts pushing the 21-day program.

Adapted from the proven cycle-1 builder (2026-11-24). Calm tone: TTS speed 90
(calm-batch setting). Foreground narration + soft hum 0.06 ONLY — no
subliminals, no whisper bed (verified with the calm-batch verify_mix.py using
a silence bed at 0.0). One host per Short. Captions ON. No watermark.
Backgrounds: seasonal-early-winter-2026 set (portrait webp), rotated per Short.

Phases: build | upload | all   [only_idx]
Resumable: skips steps whose outputs already exist.
"""
import json, os, re, subprocess, sys
from datetime import datetime
from zoneinfo import ZoneInfo

BASE = os.path.expanduser('~/workspace/youtube-shorts')
DIR = os.path.join(BASE, '2026-11-28', 'inner-game-shorts')
BGDIR = os.path.join(BASE, 'backgrounds', 'seasonal-early-winter-2026')
VERIFY_MIX = os.path.join(BASE, '2026-11-20', 'calm-batch', 'verify_mix.py')
YT = os.path.join(BASE, 'tools', 'yt_api.py')
TORONTO = ZoneInfo('America/Toronto')

VOICES = {'Mira': 'avocado_v2:MAI_01', 'Arjun': 'avocado_v2:MAI_03'}
SPEED = '90'
BG_FILES = {
    'aurora': 'media-generation-bg-aurora-lake-0-3524a4a5-d3d6-471a-b1d7-ed241ccc26bc.webp',
    'waterfall': 'media-generation-bg-frozen-waterfall-0-065ff182-2a74-4caf-aec0-f6fee0b15c90.webp',
    'pines': 'media-generation-bg-snowy-pines-dawn-0-89552094-c282-4c0e-a277-e7c9bfc12848.webp',
    'cabin': 'media-generation-bg-winter-cabin-0-0ffd5ccb-a289-4d5b-87b3-332e12075777.webp',
}


def bg_path(key):
    return os.path.join(BGDIR, BG_FILES[key])


def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode != 0:
        raise RuntimeError(f"cmd failed ({r.returncode}): {' '.join(map(str, cmd))[:200]}\n"
                           f"STDOUT: {r.stdout[-1500:]}\nSTDERR: {r.stderr[-1500:]}")
    return r


def probe_dur(path):
    r = run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
             '-of', 'csv=p=0', path])
    return float(r.stdout.strip())


def build_one(entry):
    idx, slug = entry['idx'], entry['slug']
    adir = os.path.join(DIR, 'audio', f'{idx:02d}-{slug}')
    vdir = os.path.join(DIR, 'video')
    tdir = os.path.join(DIR, 'thumbnails')
    os.makedirs(adir, exist_ok=True)
    os.makedirs(vdir, exist_ok=True)
    os.makedirs(tdir, exist_ok=True)
    voice = VOICES[entry['character']]

    # --- TTS per turn (skip existing) ---
    parts = []
    for i, text in enumerate(entry['turns'], 1):
        p = os.path.join(adir, f'turn{i}.mp3')
        if not (os.path.exists(p) and os.path.getsize(p) > 1000):
            r = subprocess.run(['/opt/hatch/bin/tts', 'speak', '--voice', voice,
                                '--speed', SPEED, '--text-stdin', '--output', p],
                               input=text.encode(), capture_output=True)
            if r.returncode != 0:
                raise RuntimeError(f'TTS turn {i} failed: {r.stderr.decode()[-800:]}')
        parts.append(p)
    durs = [probe_dur(p) for p in parts]
    total = sum(durs)
    print(f'  TTS total {total:.1f}s over {len(parts)} turns', flush=True)

    # --- concat narration ---
    narr = os.path.join(adir, 'narration.mp3')
    lst = os.path.join(adir, 'list.txt')
    with open(lst, 'w') as f:
        for p in parts:
            f.write(f"file '{p}'\n")
    try:
        run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0',
             '-i', lst, '-c', 'copy', narr])
    except RuntimeError:
        run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0',
             '-i', lst, '-c:a', 'libmp3lame', '-b:a', '128k', narr])

    # --- hum bed + mix (narration + soft hum 0.06 only) ---
    hum = os.path.join(adir, 'hum.mp3')
    if not os.path.exists(hum):
        raw_hum = hum + '.raw.mp3'
        dur = total
        run(['ffmpeg', '-y',
             '-f', 'lavfi', '-i', f'sine=frequency=55:duration={dur:.2f}',
             '-f', 'lavfi', '-i', f'sine=frequency=110:duration={dur:.2f}',
             '-f', 'lavfi', '-i', f'sine=frequency=164.81:duration={dur:.2f}',
             '-filter_complex',
             '[0:a]volume=0.3[s0];[1:a]volume=0.3[s1];[2:a]volume=0.3[s2];'
             '[s0][s1][s2]amix=inputs=3:normalize=0,'
             'tremolo=f=0.1:d=0.5,'
             f'afade=t=in:st=0:d=3,afade=t=out:st={max(dur - 4, 0):.2f}:d=4[a]',
             '-map', '[a]', '-c:a', 'libmp3lame', '-q:a', '3', raw_hum])
        r = subprocess.run(['ffmpeg', '-i', raw_hum, '-af', 'volumedetect',
                            '-f', 'null', '-'], capture_output=True, text=True)
        m = re.search(r'mean_volume: (-?[\d.]+) dB', r.stderr)
        if not m:
            raise RuntimeError('volumedetect failed on hum: ' + r.stderr[-500:])
        rms_meas = 10 ** (float(m.group(1)) / 20.0)
        target_file_rms = 0.007 / 0.06
        factor = target_file_rms / rms_meas if rms_meas > 0 else 1.0
        run(['ffmpeg', '-y', '-i', raw_hum, '-af', f'volume={factor:.4f}',
             '-c:a', 'libmp3lame', '-q:a', '3', hum])
        os.remove(raw_hum)
    mixed = os.path.join(adir, 'mixed.mp3')
    if not os.path.exists(mixed):
        run(['ffmpeg', '-y', '-i', narr, '-i', hum,
             '-filter_complex',
             '[0:a]aresample=44100[a0];'
             '[1:a]aresample=44100,volume=0.06[hum];'
             '[a0][hum]amix=inputs=2:duration=first:normalize=0[a]',
             '-map', '[a]', '-c:a', 'libmp3lame', '-q:a', '3', mixed])

    # --- verify mix (narration + hum only, no whisper bed) ---
    sil = os.path.join(DIR, 'verify', 'silence.mp3')
    os.makedirs(os.path.dirname(sil), exist_ok=True)
    if not os.path.exists(sil):
        run(['ffmpeg', '-y', '-v', 'error', '-f', 'lavfi', '-i',
             'anullsrc=r=44100:cl=stereo', '-t', '1',
             '-c:a', 'libmp3lame', '-q:a', '3', sil])
    r = subprocess.run(['python3', VERIFY_MIX, narr, mixed, sil, '0.0', hum, '0.06'],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f'verify_mix FAILED: {r.stdout[-500:]} {r.stderr[-500:]}')
    print('  mix verified: narration + hum 0.06 only', flush=True)

    # --- render (serialized; captions ON; no watermark) ---
    out = os.path.join(vdir, f'{idx:02d}-{slug}.mp4')
    if not (os.path.exists(out) and os.path.getsize(out) > 100000):
        turns = entry['turns']
        captions = [turns[0], turns[1], turns[2] + ' ' + turns[3], turns[4]]
        bgs = [bg_path(k) for k in entry['bgs']]
        run(['python3', os.path.join(BASE, 'render_short.py'),
             '--audio', mixed, '--output', out, '--no-watermark',
             '--slides', ' || '.join(entry['slides']),
             '--captions', ' || '.join(captions),
             '--backgrounds', ' || '.join(bgs)], timeout=900)
    dur = probe_dur(out)

    # --- decode check ---
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', out, '-f', 'null', '-'],
                       capture_output=True, text=True)
    if r.returncode != 0 or r.stderr.strip():
        raise RuntimeError(f'decode check FAILED for {out}: {r.stderr[-500:]}')
    print(f'  decode OK, duration {dur:.1f}s', flush=True)

    # --- verification frames (one per slide) ---
    vfy = os.path.join(DIR, 'verify', f'{idx:02d}-{slug}')
    os.makedirs(vfy, exist_ok=True)
    for j, frac in enumerate([0.10, 0.37, 0.62, 0.87]):
        fp = os.path.join(vfy, f'slide{j+1}.jpg')
        if not os.path.exists(fp):
            run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{dur*frac:.1f}', '-i', out,
                 '-frames:v', '1', '-q:v', '4', fp])

    # --- thumbnail (vertical 1080x1920, first background) ---
    thumb = os.path.join(tdir, f'{idx:02d}-{slug}.png')
    if not os.path.exists(thumb):
        sys.path.insert(0, BASE)
        import importlib
        import make_shorts_thumbnail as mt
        importlib.reload(mt)
        palettes = [[mt.WHITE, mt.YELLOW, mt.WHITE], [mt.WHITE, mt.TEAL, mt.WHITE],
                    [mt.YELLOW, mt.WHITE, mt.YELLOW]]
        colors = palettes[idx % len(palettes)]
        mt.build(thumb, ('image', bg_path(entry['bgs'][0])), entry['thumb'], colors)
        problems = mt.verify(thumb, entry['thumb'])
        if problems:
            raise RuntimeError(f'thumbnail verify failed: {problems}')
    return {'video': out, 'thumb': thumb, 'duration': round(dur, 1)}


def load_manifest():
    mp = os.path.join(DIR, 'manifest.json')
    if os.path.exists(mp):
        return json.load(open(mp))
    return {'channel': 'Sweet Romance', 'channel_id': 'UCseMWK8HAG9TcrY3-sT9Qpw',
            'series': 'The Inner Game of Manifestation — push Shorts', 'shorts': []}


def save_manifest(m):
    with open(os.path.join(DIR, 'manifest.json'), 'w') as f:
        json.dump(m, f, indent=1, ensure_ascii=False)


def upload_one(entry, built):
    r = subprocess.run(['python3', YT, 'upload', built['video'],
                        '--title', entry['title'], '--description', entry['description'],
                        '--tags', entry['tags'], '--privacy', 'public',
                        '--synthetic', 'true', '--made-for-kids', 'false', '--wait'],
                       capture_output=True, text=True, timeout=1800)
    if r.returncode != 0:
        raise RuntimeError(f"upload failed: STDOUT {r.stdout[-800:]} STDERR {r.stderr[-800:]}")
    vid = r.stdout.strip().splitlines()[-1].strip()
    if not re.fullmatch(r'[A-Za-z0-9_-]{11}', vid):
        raise RuntimeError(f'unexpected upload output: {r.stdout[-300:]}')
    uploaded_at = datetime.now(TORONTO).isoformat()
    thumb_ok = False
    r2 = subprocess.run(['python3', YT, 'thumbnail', vid, built['thumb']],
                        capture_output=True, text=True, timeout=300)
    if r2.returncode == 0:
        thumb_ok = True
    else:
        print(f'  !! thumbnail set failed for {vid}: {r2.stderr[-300:]}', flush=True)
    return {'index': entry['idx'], 'day': entry['day'], 'title': entry['title'],
            'character': entry['character'], 'video_id': vid,
            'url': f'https://youtube.com/shorts/{vid}',
            'uploaded_at': uploaded_at, 'thumbnail_set': thumb_ok}


def main():
    phase = sys.argv[1] if len(sys.argv) > 1 else 'all'
    only = int(sys.argv[2]) if len(sys.argv) > 2 else None
    spec = json.load(open(os.path.join(DIR, 'spec.json')))
    state_path = os.path.join(DIR, 'build_state.json')
    state = json.load(open(state_path)) if os.path.exists(state_path) else {}

    if phase in ('build', 'all'):
        for e in spec:
            if only and e['idx'] != only:
                continue
            key = str(e['idx'])
            if state.get(key, {}).get('built'):
                print(f"[{e['idx']:02d}] already built, skipping", flush=True)
                continue
            print(f"[{e['idx']:02d}] building {e['slug']} ({e['character']})...", flush=True)
            built = build_one(e)
            state[key] = {'built': True, **built}
            json.dump(state, open(state_path, 'w'), indent=1)
            print(f"[{e['idx']:02d}] built OK — {built['duration']}s", flush=True)

    if phase in ('upload', 'all'):
        manifest = load_manifest()
        done = {s['index'] for s in manifest['shorts']}
        for e in spec:
            if only and e['idx'] != only:
                continue
            if e['idx'] in done:
                print(f"[{e['idx']:02d}] already uploaded, skipping", flush=True)
                continue
            key = str(e['idx'])
            built = state.get(key)
            if not built or not built.get('built'):
                raise RuntimeError(f"[{e['idx']:02d}] not built — cannot upload")
            print(f"[{e['idx']:02d}] uploading {e['slug']}...", flush=True)
            rec = upload_one(e, built)
            manifest['shorts'].append(rec)
            save_manifest(manifest)
            print(f"[{e['idx']:02d}] LIVE {rec['url']} thumb={rec['thumbnail_set']}", flush=True)


if __name__ == '__main__':
    main()
