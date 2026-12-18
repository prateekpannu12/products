"""Resumable render of one piece.  usage: python3 src/build.py <piece> [--chunk 300]

Renders frames in chunks (fresh headless Chrome per chunk, retried on failure) into
.build/frames/<piece>/, then assembles <piece>.mp4: H.264 yuv420p 30 fps + the narration MP3
stream-copied (bit-identical audio). Safe to re-run after a crash: finished frames are kept.
Progress goes to .build/<piece>.build.log; a final line 'BUILD OK' or 'BUILD FAILED' is written.
"""
import json, os, subprocess, sys, time, glob

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
piece = sys.argv[1]
chunk = int(sys.argv[sys.argv.index('--chunk') + 1]) if '--chunk' in sys.argv else 300
data = json.load(open(os.path.join(root, 'src/data', piece + '.json')))
frames = int(-(-data['audio_duration'] * 30 // 1))  # ceil
fdir = os.path.join(root, '.build/frames', piece)
log = open(os.path.join(root, '.build', piece + '.build.log'), 'a', buffering=1)
say = lambda m: (log.write(time.strftime('%H:%M:%S ') + m + '\n'), print(m, flush=True))

say(f'{piece}: {frames} frames, chunk {chunk}')
t0 = time.time()
for a in range(0, frames, chunk):
    b = min(frames, a + chunk)
    if all(os.path.exists(os.path.join(fdir, f'{f:05d}.jpg')) for f in range(a, b)):
        continue
    for attempt in range(4):
        r = subprocess.run(['node', 'src/render.mjs', piece, '--range', str(a), str(b)], cwd=root,
                           capture_output=True, text=True, timeout=3600)
        ok = r.returncode == 0 and all(os.path.exists(os.path.join(fdir, f'{f:05d}.jpg')) for f in range(a, b))
        if ok:
            say(f'frames {a}-{b} ok  ({time.time() - t0:.0f}s elapsed) {r.stdout.strip()[-80:]}')
            break
        say(f'frames {a}-{b} attempt {attempt + 1} FAILED rc={r.returncode}: {(r.stderr or r.stdout).strip()[-400:]}')
        time.sleep(3)
    else:
        say('BUILD FAILED'); sys.exit(1)

for t in glob.glob(os.path.join(fdir, '*.tmp')): os.remove(t)
out = os.path.join(root, piece + '.mp4')
cmd = ['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', os.path.join(fdir, '%05d.jpg'),
       '-i', os.path.join(root, piece + '-narration.mp3'), '-map', '0:v', '-map', '1:a', '-frames:v', str(frames),
       '-vf', 'scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p',
       '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-color_range', 'tv', '-colorspace', 'bt709',
       '-color_primaries', 'bt709', '-color_trc', 'bt709', '-r', '30', '-movflags', '+faststart', '-c:a', 'copy', out]
r = subprocess.run(cmd, capture_output=True, text=True)
if r.returncode:
    say('assemble failed: ' + r.stderr[-400:]); say('BUILD FAILED'); sys.exit(1)
say(f'BUILD OK {out} in {time.time() - t0:.0f}s')
