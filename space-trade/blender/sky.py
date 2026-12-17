"""Bake original, seamless nebula and gas-giant materials in Blender.
No texture inputs. Each material uses one seeded, domain-warped noise field.
blender -b --factory-startup --python-exit-code 1 --python blender/sky.py
"""
from pathlib import Path
import bpy
import numpy as np

out=Path(__file__).resolve().parents[1]/"src/assets"
out.mkdir(parents=True,exist_ok=True)
rng=np.random.default_rng(721)
grid=rng.standard_normal((1024,1024),dtype=np.float32)

def noise(x,y,scale=1,ys=None,seed=0):
    ys=ys or scale
    x=x*scale
    y=y*ys
    i=np.floor(x).astype(np.int32)
    j=np.floor(y).astype(np.int32)
    dx=x-i.astype(np.float32)
    dy=y-j.astype(np.float32)
    dx=dx*dx*(3-2*dx)
    dy=dy*dy*(3-2*dy)
    def sample(u,v):
        return grid[(v+seed*2107)%1024,((u%scale)+seed*127)%1024]
    a=sample(i,j)*(1-dx)+sample(i+1,j)*dx
    b=sample(i,j+1)*(1-dx)+sample(i+1,j+1)*dx
    return a*(1-dy)+b*dy

def fbm(x,y,s,n,seed=42,persist=.55):
    return sum(noise(x,y,s*2**i,seed=seed+i)*persist**i for i in range(n))

def nebula(x,y):
    # A broad, irregular band with cooler molecular clouds and a thin warm core.
    ax=fbm(x,y,9,6,1)
    ay=fbm(x,y,10,6,9)
    u=x+.011*ax
    v=y+.014*ay
    f=fbm(u,v,21,8,18,.63)
    d=fbm(u+.006*f,v-.007*f,34,7,33,.67)
    band=y-.018-.06*np.sin(x*12.566)-.027*np.sin(x*25.132)+.018*ax+.014*ay
    warm=np.exp(-np.square((band-.011*f)/.053))
    veil=np.exp(-np.square((band+.02*f)/.137))
    density=np.clip(.75+.34*f+.24*d+.21*ax,.04,2.9)
    shadow=np.clip(.77+.27*d+.26*ay,.05,1.7)
    smoke=veil*density*shadow
    bkg=np.clip(.7+.14*ay+.13*ax+.11*d,.02,1.2)
    polarity=.5+.5*np.cos(2*np.pi*(x*3.0-.24))
    amber=warm*polarity*np.power(density,1.38)*np.clip(1-.89*shadow,.08,1.45)
    filaments=np.exp(-np.abs(band-.016*f+.007*d)*110)*warm*shadow**2
    # At the poles, blend to a constant to suppress azimuth seams.
    coverage=np.clip((.245-np.abs(y))*38,0,1)
    r=3+coverage*(4*bkg+smoke*7+amber*84+filaments*30)
    g=6+coverage*(10*bkg+smoke*23+amber*37+filaments*17)
    b=15+coverage*(20*bkg+smoke*33+amber*21+filaments*14)
    return r,g,b

def bands(x,y):
    # Differential rotation winds the storms into narrow latitudinal bands.
    n=fbm(x,y,12,7,24,.52)
    v=y+.0032*n+.0009*noise(x,y,71,210,2)
    warp=fbm(x+.12*n,v,20,4,4)
    v+=.00036*warp
    broad=noise(x*.0,v,1,24,3)+.32*noise(x*.0,v,1,81,5)
    thin=noise(x*.0,v,1,171,8)+.58*noise(x*.0,v,1,343,6)
    eddies=fbm(x+.061*n,v,40,6,42)
    q=132+38*broad+16*thin+11*n+6*eddies+5*warp
    return q,q,q

def bake(name,w,sample,quality):
    h=w//2
    image=bpy.data.images.new(name,w,h,alpha=False,float_buffer=True)
    buf=np.empty((h,w,4),dtype=np.float32)
    x=(np.arange(w,dtype=np.float32)+.5)/w-.5
    for row in range(0,h,128):
        y=((np.arange(row,row+128,dtype=np.float32)+.5)/h-.5)[:,None]/2
        rgb=sample(x,y)
        for i in range(3):
            c=np.clip(rgb[i]/255,0,1)
            buf[row:row+128,:,i]=np.where(c>.04045,((c+.055)/1.055)**2.4,c/12.92)
        buf[row:row+128,:,3]=1
    image.pixels.foreach_set(buf.ravel())
    scene=bpy.context.scene
    scene.view_settings.view_transform='Standard'
    scene.render.image_settings.file_format='WEBP'
    scene.render.image_settings.color_mode='RGB'
    scene.render.image_settings.quality=quality
    image.save_render(str(out/(name+'.webp')),scene=scene)
    bpy.data.images.remove(image)
    print("Baked",name,w,h,flush=True)

bake("dust",4096,nebula,93)
bake("bands",2048,bands,88)
