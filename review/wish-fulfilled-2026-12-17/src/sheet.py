"""Scene preview / review sheets.  usage: python3 src/sheet.py <piece> [--from-mp4] [--frac .6] [--only 3,4]

Without --from-mp4: renders one still per scene through the real Three.js page (render.mjs --stills).
With --from-mp4: extracts the same timestamps from the finished <piece>.mp4 (self-check pass 2).
Writes captioned contact sheets (scene number, time, narration text) to .build/sheets/<piece>-NN.jpg.
"""
import json, os, subprocess, sys, textwrap
from PIL import Image, ImageDraw, ImageFont

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
piece = sys.argv[1]
arg = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
frac = float(arg('--frac', .6))
data = json.load(open(os.path.join(root, 'src/data', piece + '.json')))
turns = data['turns']
only = [int(x) for x in arg('--only', '').split(',') if x]
idx = [k for k in range(len(turns)) if not only or k + 1 in only]
times = [round(round((turns[k]['start'] + turns[k]['duration'] * frac) * 30) / 30, 3) for k in idx]
V = piece.startswith('short')
os.makedirs(os.path.join(root, '.build/sheets'), exist_ok=True)
files = []
if '--from-mp4' in sys.argv:
    d = os.path.join(root, '.build/check', piece); os.makedirs(d, exist_ok=True)
    for k, t in zip(idx, times):
        f = os.path.join(d, f'scene{k + 1:02d}.png')
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{t:.3f}', '-i', os.path.join(root, piece + '.mp4'), '-frames:v', '1', f], check=True)
        files.append(f)
else:
    r = subprocess.run(['node', 'src/render.mjs', piece, '--stills', ','.join(map(str, times))], cwd=root, capture_output=True, text=True)
    if r.returncode: print(r.stderr[-2000:]); sys.exit(1)
    files = [l.split(' ')[0] for l in r.stdout.splitlines() if l.startswith('/')]
    for l in (r.stderr or '').splitlines()[:20]: print('stderr:', l)
font = ImageFont.truetype('/usr/share/fonts/truetype/noto/NotoSans-Regular.ttf', 22)
per, cols = (6, 6) if V else (6, 3)
tw, th = (360, 640) if V else (640, 360)
for s in range(0, len(files), per):
    grp = list(zip(idx, times, files))[s:s + per]
    rows = (len(grp) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * tw, rows * (th + 150)), (20, 20, 20))
    dr = ImageDraw.Draw(sheet)
    for n, (k, t, f) in enumerate(grp):
        x, y = (n % cols) * tw, (n // cols) * (th + 150)
        sheet.paste(Image.open(f).convert('RGB').resize((tw, th)), (x, y))
        cap = f'#{k + 1} t={t:.2f}  ' + turns[k]['text']
        for j, line in enumerate(textwrap.wrap(cap, 32 if V else 58)[:6]):
            dr.text((x + 6, y + th + 4 + j * 24), line, fill=(235, 235, 235), font=font)
    out = os.path.join(root, '.build/sheets', f'{piece}-{s // per + 1:02d}.jpg')
    sheet.save(out, quality=82); print(out)
