"""Self-check passes for one rendered piece.  usage: python3 src/check.py <piece>

Pass 1  decode clean (ffmpeg -v error full decode), specs (codec/size/fps/pix_fmt), audio stream
        is the narration MP3 bit-for-bit (stream-copied packets hashed vs the source), audio/video
        durations within 0.1 s.
Pass 2  extracts one frame per scene (mid-point of the scene's focus beats) plus the narration text
        at that timestamp into .build/check/<piece>/ for visual review (done by eye, logged).
Pass 3  no blank/black frames (every 10th frame luma stats), and each scene cut lands on the
        timing boundary: the largest frame-to-frame change near each boundary must be at the
        frame ceil(start*30) (+/-1).
"""
import hashlib, json, os, subprocess, sys
import numpy as np

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
piece = sys.argv[1]
mp4 = os.path.join(root, piece + '.mp4')
mp3 = os.path.join(root, piece + '-narration.mp3')
data = json.load(open(os.path.join(root, 'src/data', piece + '.json')))
V = piece.startswith('short')
W, H = (1080, 1920) if V else (1920, 1080)
out = {'piece': piece}
run = lambda *a: subprocess.run(a, capture_output=True, text=True)

# ---------------- pass 1
probe = json.loads(run('ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', mp4).stdout)
v = next(s for s in probe['streams'] if s['codec_type'] == 'video')
a = next(s for s in probe['streams'] if s['codec_type'] == 'audio')
vdur = float(v['duration']); adur = float(a['duration'])
dec = run('ffmpeg', '-v', 'error', '-i', mp4, '-f', 'null', '-')
# per-packet MD5s of the stream-copied audio (timebases differ between containers, payloads must not)
pk = lambda f: [l.split(',')[5].strip() for l in subprocess.run(['ffmpeg', '-v', 'error', '-i', f, '-map', '0:a', '-c', 'copy', '-f', 'framemd5', '-'],
                capture_output=True, text=True).stdout.splitlines() if l and not l.startswith('#')]
src_pk = pk(mp3); out_pk = pk(mp4)
src_hash, out_hash = hashlib.sha256(''.join(src_pk).encode()).hexdigest(), hashlib.sha256(''.join(out_pk).encode()).hexdigest()
p1 = {
    'decode_errors': dec.stderr.strip()[:300] or 'none',
    'video': f"{v['codec_name']} {v['width']}x{v['height']} {v['r_frame_rate']} {v['pix_fmt']} frames={v.get('nb_frames')}",
    'audio': f"{a['codec_name']} {a['sample_rate']}Hz ch={a['channels']}",
    'video_s': round(vdur, 3), 'audio_s': round(adur, 3), 'narration_s': round(data['audio_duration'], 3),
    'av_diff_s': round(abs(vdur - adur), 3),
    'audio_packets': f'{len(out_pk)} in mp4 / {len(src_pk)} in narration mp3',
    'audio_identical_to_narration_mp3': src_hash == out_hash and len(src_pk) > 0,
}
p1['ok'] = (p1['decode_errors'] == 'none' and v['width'] == W and v['height'] == H and v['r_frame_rate'] == '30/1'
            and v['pix_fmt'] == 'yuv420p' and p1['av_diff_s'] <= .1 and p1['audio_identical_to_narration_mp3'])
out['pass1'] = p1

# ---------------- decode a small grey copy for pass 3
w, h = (108, 192) if V else (192, 108)
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', mp4, '-vf', f'scale={w}:{h},format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
fr = np.frombuffer(raw, np.uint8).reshape(-1, h, w).astype(np.float32)
means = fr.mean((1, 2)); stds = fr.std((1, 2))
blank = [int(i) for i in range(0, len(fr)) if means[i] < 12 or stds[i] < 6]
diff = np.abs(np.diff(fr, axis=0)).mean((1, 2))   # diff[k] = change from frame k to k+1
cuts = []
for t in data['turns'][1:]:
    want = int(np.ceil(t['start'] * 30 - 1e-6))   # first frame of the new turn
    lo, hi = max(1, want - 6), min(len(fr) - 1, want + 6)
    got = lo + int(np.argmax(diff[lo - 1:hi - 1])) if hi > lo else want
    cuts.append({'turn': t['turn'], 'start': t['start'], 'want_frame': want, 'peak_change_frame': got, 'ok': abs(got - want) <= 1})
out['pass3'] = {'frames': len(fr), 'blank_or_flat_frames': blank[:20], 'n_blank': len(blank),
                'min_luma': round(float(means.min()), 1), 'cuts': cuts,
                'ok': not blank and all(c['ok'] for c in cuts)}

# ---------------- pass 2 material: one frame per scene
d = os.path.join(root, '.build/check', piece); os.makedirs(d, exist_ok=True)
for k, t in enumerate(data['turns']):
    mid = t['start'] + t['duration'] * .6
    words = ' '.join(x[1] for x in data['words'] if x[0] == t['turn'] and abs(x[2] - mid) < 2.0)
    f = os.path.join(d, f'scene{k + 1:02d}.jpg')
    run('ffmpeg', '-v', 'error', '-y', '-ss', f'{mid:.3f}', '-i', mp4, '-frames:v', '1', '-vf', 'scale=iw/2:ih/2', '-q:v', '3', f)
    out.setdefault('pass2_frames', []).append({'scene': k + 1, 't': round(mid, 2), 'file': os.path.relpath(f, root), 'spoken_near_t': words})
json.dump(out, open(os.path.join(d, 'check.json'), 'w'), indent=1)
print(json.dumps(out, indent=1))
