"""Run from this directory with Pillow, DejaVu Sans and ffmpeg."""
import json, math, subprocess, tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageColor

short = """Another job?|desk|AI ASSISTANT|Draft written|Find the quote|Check replies|Remember to send
Landscaping|garden|PATIO REPAIR|AI wrote the email|Find the estimate|Read the thread|Send it yourself
Two days later|mail|INBOX CHECK|Quote sent|Wait two days|Customer replied|Stop and notify owner
Owner review|paper|FOLLOW-UP DRAFT|Use original quote|To Alex|Patio repair   $800|Approve exact text
Send once|tray|SEND LOG|Recheck inbox|No changes|Approved email sent|Message #512 logged
AI Automation Quiz|gift|FREE SAMPLE|Take the free quiz|Enter your email|Get the sample"""
long = """Another job?|desk|AI ASSISTANT|Draft written|Find the quote|Check replies|Remember to send
Maya’s landscaping|garden|MONDAY   /   QUOTE 024|To Alex|Patio repair   $800|Sent Monday morning|Check on Wednesday
Before the prompt|desk|MAYA’S CHECKLIST|Write a reminder?|Find due quotes|Locate Alex’s thread|Check for a reply
Who does what?|blocks|FOLLOW-UP PLAN|Goal   Clear outcome|Software tracks dates|AI drafts the wording|Maya decides
Quote sent|paper|QUOTE 024   /   SAVED|Customer   Alex|Thread   Patio repair|Monday   9:00 AM|Check in two days
Wednesday inbox|mail|ALEX   /   NEW REPLY|Does the price|include hauling away|the old stone?|Skip the reminder
Pause here|pause|FOLLOW-UP PAUSED|Reminder stopped|Show Maya the question
No email reply?|phone|CHECK THE RECORD|Read quote status|Accepted by phone?|Close the reminder|Missing data? Review
An open quote|paper|DRAFT INSTRUCTIONS|Alex   /   Patio repair|Quoted price   $800|Two sentences only|No deals or promises
A first reminder|desk|DRAFT   /   TO ALEX|Hi Alex, did you get my|$800 patio repair quote?|Happy to answer|any questions.
Maya checks|paper|ORIGINAL VS. DRAFT|To Alex   /   Quote 024|Patio repair   $800|Remove “incl. materials”|Approve revised text
One last check|mail|BEFORE SENDING|Reread thread + quote|New reply from Alex|Cancel pending send|Show Maya the update
No changes|tray|SEND LOG   /   QUOTE 024|Approved email sent|#512   /   Wed 9:12 AM|Complete   /   Skip next|Unsure? Check Sent
A dry run|blocks|SENDING DISABLED|Three test quotes|01   Replied → Stop|02   No price → Review|03   Ready → Approval
AI Automation Pack|gift|FREE SAMPLE|Email triage|Lead follow-up drafts|Review replies|After quiz, enter email
AI Automation Quiz|gift|FREE SAMPLE|Take the free quiz|Enter your email|Get the sample"""
navy='#102435'
mint='#62EAC6'
orange='#FFAB68'
cream='#FBF6E7'
teal='#097361'
def model(kind,angle):
    faces=[]
    c,s=math.cos(angle),math.sin(angle)
    def box(x,y,z,w,h,d,color):
        def vertex(i,j,k):
            X,Y,Z=x+i*w/2,y+j*h/2,z+k*d/2
            a,b=X*c-Z*s,X*s+Z*c
            return a,b*.42-Y*.907,b*.907+Y*.42
        for normal,u,v,light in [(1,0,0,.69),(0,1,0,1),(0,0,1,.89)]:
            pts=[vertex(*((1,i,j) if normal else (i,1,j) if u else (i,j,1))) for i,j in [(-1,-1),(1,-1),(1,1),(-1,1)]]
            faces.append((sum(p[2] for p in pts),pts,tuple(int(q*light) for q in ImageColor.getrgb(color))))
    B=box
    blue='#48769A'
    if kind=='garden':
        B(0,0,0,8,.65,5,mint)
        for i in range(4):
            for j in range(3): B(i*1.29-.95,.46,j*1.32-.92,1.22,.26,1.24,cream)
        for x,z,h in [(-3,-1,3),(-2.65,1.35,2),(3,-1.9,2.4)]:
            B(x,1,z,.35,1.4,.35,orange)
            B(x,h/2+1,z,1.35,h,1.35,teal)
            B(x,h+1,z,.88,.72,.88,mint)
    elif kind in ('desk','phone','paper'):
        w=3 if kind=='phone' else 6
        B(0,2,0,w,4,.45,blue if kind!='paper' else orange)
        B(0,2,.26,w-.36,3.6,.1,cream)
        for i in range(4): B(-i*w*.05,3.1-i*.58,.35,w*(.69-i*.1),.24,.1,teal if i else orange)
        if kind=='desk':
            B(0,0,1.35,6,.25,3,mint)
            for j in range(3):
                for i in range(9): B((i-4)*.55,.16,.6+j*.44,.46,.08,.34,teal)
    elif kind in ('mail','tray'):
        B(0,0,0,6,.45,3,blue)
        for x in [-2.8,2.8]: B(x,.75,0,.4,1.5,3,teal)
        B(0,2,0,4.8,3,.32,cream)
        for i in range(-7,8): B(i*.3,2+abs(i)*.18,.23,.32,.26,.12,orange)
        B(0,.65,1.4,6,1.3,.35,mint)
        B(0,.7,1.64,2,.32,.15,cream)
    elif kind=='gift':
        B(0,1.5,0,4,3,3,mint)
        B(0,3,0,4.35,.65,3.35,cream)
        B(0,1.7,0,.75,3.45,3.42,orange)
        for i in [-1,1]: B(i*.64,3.75,0,1.1,.66,.72,orange)
    else:
        for i in range(2 if kind=='pause' else 3):
            h=4 if kind=='pause' else 1.4+i*1.3
            B(i*2, h/2,0,1.32,h,1.6,[orange,mint,cream][i])
    pts=[p for _,ps,_ in faces for p in ps]
    x,y=[(max(a)+min(a))/2 for a in list(zip(*pts))[:2]]
    im=Image.new('RGB',(1500,840),navy)
    g=ImageDraw.Draw(im)
    g.ellipse((240,620,1260,800),'#091A29')
    for _,ps,col in sorted(faces):
        g.polygon([(750+(a-x)*132,410+(b-y)*132) for a,b,_ in ps],col)
    return im.resize((750,420),Image.Resampling.LANCZOS)

def slide(vertical,count,index,row,step):
    title,kind,label,*items=row
    W,H=(1080,1920) if vertical else (1920,1080)
    im=Image.new('RGB',(W,H),navy)
    d=ImageDraw.Draw(im)
    def write(x,y,t,size,col,width,b=True):
        while True:
            font=ImageFont.truetype('DejaVuSans'+('-Bold' if b else '')+'.ttf',size)
            if d.textlength(t,font)<=width:break
            size-=1
        assert size>=32,(t,size)
        d.text((x,y),t,font=font,fill=col,anchor='lm')
    write(88,94,'B  /  AI AUTOMATION PACK',37,mint,660)
    write(W-249,94,f'{index+1:02} / {count:02}',34,cream,170)
    for i in range(count):
        a=(W-176)/count
        d.rectangle((88+a*i,151,88+a*(i+1)-10,162),mint if i<=index else '#395466')
    write(88,310 if vertical else 345,title,98,orange,904 if vertical else 810)
    im.paste(model(kind,.35+.07*step),(165,422) if vertical else (107,476))
    x,y=(80,935) if vertical else (966,276)
    d.rounded_rectangle((x,y,x+874,y+663),46,cream)
    write(x+54,y+85,label,40,teal,770)
    d.line((x+54,y+147,x+820,y+147),navy,3)
    for i,t in enumerate(items):
        cy=y+149+int((i+.5)*474/len(items))
        if i==step:d.rounded_rectangle((x+30,cy-51,x+844,cy+51),24,'#C6F3E5')
        d.ellipse((x+55,cy-11,x+77,cy+11),teal if i<=step else '#A7BDBA')
        write(x+102,cy,t,55,navy,710,i==step)
    return im

def build(name,data,folder):
    turns=json.load(open(name+'-timing.json'))['turns']
    ends=[round(t['start']*30) for t in turns]+[round((turns[-1]['start']+turns[-1]['duration'])*30)]
    listing=[]
    doc.write(f'\n## {name.title()}\n\nStart (s) | 3D model | Scene and focus sequence\n---|---|---\n')
    for i,line in enumerate(data.splitlines()):
        row=line.split('|')
        doc.write(f"{turns[i]['start']:.3f} | {row[1]} | **{row[0]}** — "+' → '.join(row[3:])+'\n')
        n=len(row)-3
        for j in range(n):
            path=folder/f'{name}{i}_{j}.png'
            frame=slide(name=='short',len(turns),i,row,j)
            frame.save(path,compress_level=1)
            if j==0:frame.resize((180,320) if name=='short' else (320,180)).save(f'/tmp/{name}{i}.png')
            span=ends[i+1]-ends[i]
            length=round(span*(j+1)/n)-round(span*j/n)
            listing.extend([f'file {path}','option framerate 30',f'duration {length/30:.8f}'])
    manifest=folder/'slides.txt'
    manifest.write_text('\n'.join(listing+listing[-3:-1])+'\n')
    subprocess.run(f'ffmpeg -y -v error -f concat -safe 0 -i {manifest} -i {name}-narration-mai01.mp3 -vf fps=30,trim=end_frame={ends[-1]},format=yuv420p -c:v libx264 -preset veryfast -crf 16 -c:a aac -b:a 160k -movflags +faststart {name}.mp4'.split(),check=True)
with tempfile.TemporaryDirectory() as tmp,open('README.md','w') as doc:
    doc.write("""# Offer B · Quote follow-up

Run `python render.py` with Pillow, DejaVu Sans and FFmpeg with libx264. Each MP3 passes directly to the AAC encoder with no filters or edits. Each cut uses the nearest 30 fps frame to the absolute JSON start. Within each slide, the highlight advances in equal steps.

The software renderer projects shaded cuboid faces from 3D coordinates with a changing camera angle at each step. Garden shows trees and patio pavers, desk shows a laptop, paper shows a quote, mail and tray show an envelope in a mail tray. Blocks represent roles or test cases. The phone, pause symbol and gift mark the call, stop and sample. IDs and clock times are illustrative.
""")
    build('short',short,Path(tmp))
    build('long',long,Path(tmp))
