"""Build src/data/<piece>.json: turns + absolute word times (from align.py) + per-frame voice envelope."""
import json, re, subprocess, sys, os
import numpy as np
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(os.path.join(root, 'src/data'), exist_ok=True)
for piece in ['short1', 'short2', 'short3', 'short4', 'long1', 'long2']:
    timing = json.load(open(os.path.join(root, piece + '-timing.json')))
    for k, t in enumerate(timing['turns']): t['turn'] = k + 1
    words = []
    lines = open(os.path.join(root, '.build', piece + '.words')).read().strip().split('\n')
    for ln, turn in zip(lines, timing['turns']):
        num, *ws = ln.split(' ')
        assert int(num) == turn['turn'], (piece, num)
        for w in ws:
            word, t = w.rsplit(':', 1)
            words.append([turn['turn'], re.sub(r'\(\d\)', '', word), round(turn['start'] + float(t), 3)])
    pcm = subprocess.check_output(['ffmpeg', '-loglevel', 'error', '-i', os.path.join(root, piece + '-narration.mp3'),
                                   '-f', 's16le', '-ac', '1', '-ar', '24000', '-'])
    a = np.frombuffer(pcm, np.int16).astype(np.float32) / 32768
    hop = 800  # 1/30 s
    n = len(a) // hop
    rms = np.sqrt((a[:n * hop].reshape(n, hop) ** 2).mean(1))
    env = np.clip(rms / (np.percentile(rms, 95) + 1e-6), 0, 1)
    dur = float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0',
                                         os.path.join(root, piece + '-narration.mp3')]))
    out = {'piece': piece, 'audio_duration': dur, 'turns': timing['turns'], 'words': words,
           'env': [round(float(v), 3) for v in env]}
    json.dump(out, open(os.path.join(root, 'src/data', piece + '.json'), 'w'))
    print(piece, 'audio', dur, 'timing', timing['total'], 'words', len(words))
