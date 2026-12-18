# Word-level forced alignment of each narration turn (pocketsphinx, pip --target .build/pkgs).
# Output: .build/<piece>.words — one line per turn, word:seconds-from-turn-start.
from pocketsphinx import Decoder
import glob, json,subprocess,re
d=Decoder(lm=None,loglevel='ERROR')
for w,p in {'imaginal':'IH M AE JH AH N AH L','flagstad':'F L AE G S T AE D','isolde':'IH Z OW L D AH','reissuing':'R IY IH SH UW IH NG','sublets':'S AH B L EH T S','goddard':'G AA D ER D','neville':'N EH V AH L','kirsten':'K IH R S T AH N','patronised':'P EY T R AH N AY Z D','ordinariness':'AO R D AH N EH R IY N AH S'}.items():
 if not d.lookup_word(w): d.add_word(w,p)
for f in sorted(glob.glob('*-timing.json'),reverse=True):
 n=f.split('-')[0]
 a=subprocess.check_output(['ffmpeg','-loglevel','error','-i',n+'-narration.mp3','-f','s16le','-ar','16000','-'])
 with open('.build/'+n+'.words','w') as out:
  for k,t in enumerate(json.load(open(f))['turns']):
   t['turn']=k+1
   s=t['start']
   words=re.findall("[a-z']+",t['text'].lower().replace("'s","").replace('RCA','R C A'))
   unknown=[w for w in words if not d.lookup_word(w)]
   if unknown: print(n,unknown,flush=True)
   line=' '.join(w for w in words if d.lookup_word(w))
   try:
    d.set_align_text(line)
    d.start_utt()
    d.process_raw(a[round(s*16000)*2:round((s+t['duration'])*16000)*2],False,True)
    d.end_utt()
    print(t['turn'], ' '.join('%s:%.2f'%(seg.word,seg.start_frame/100) for seg in d.seg() if not seg.word.startswith('<')),file=out,flush=True)
   except Exception as e: print(t['turn'],e,file=out)
