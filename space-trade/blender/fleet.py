"""Build Driftline's original kit in Blender 4.5. Run from any directory.
blender -b --factory-startup --python-exit-code 1 --python blender/fleet.py
One flat-shaded mesh per GLB. Vertex paint keeps all the panel colours in
three draw calls or fewer. Blender +Y (nose) becomes glTF -Z.
"""
from pathlib import Path
from math import sin, cos, pi, tau, sqrt
from random import Random
import bpy
from mathutils import Matrix, Vector
from mathutils.geometry import tessellate_polygon

OUT = Path(__file__).resolve().parents[1] / "src/assets"
OUT.mkdir(parents=True, exist_ok=True)
ALLOY = "d5d9da"
WHITE = "faf5e5"
ICE = "abbccb"
GREY = "778799"
STEEL = "445468"
DARK = "273040"
BLACK = "111827"
GLASS = "12475e"
GLINT = "358ca8"
ORANGE = "ff6826"
GOLD = "ffb454"
RED = "bc371f"
GLOW = "@"
WARN = "!"

def linear(x):
    return tuple(((int(x[i:i+2],16)/255+.055)/1.055)**2.4 for i in [0,2,4]) + (1,)

def material(name, color, lights=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = linear(color)
    bsdf.inputs["Metallic"].default_value = .16
    bsdf.inputs["Roughness"].default_value = .62
    if lights:
        bsdf.inputs["Emission Color"].default_value = linear(color)
        bsdf.inputs["Emission Strength"].default_value = 2.4
    return m

bpy.ops.wm.read_factory_settings(use_empty=True)
paints = [material("Enamel","ffffff"), material("Ice plasma","50e4ff",True),material("Signal","ff621a",True)]
def reset():
    global verts, faces, colors, transform
    verts, faces, colors = [], [], []
    transform = Matrix.Identity(4)

def frame(origin=(0,0,0), z=0, y=0, x=0):
    global transform
    transform = Matrix.Translation(Vector(origin)) @ Matrix.Rotation(z,4,'Z') @ Matrix.Rotation(y,4,'Y') @ Matrix.Rotation(x,4,'X')

def mesh(points, polygons, paint):
    i=len(verts)
    verts.extend([transform @ Vector(v) for v in points])
    for j,p in enumerate(polygons):
        faces.append(tuple(k+i for k in p))
        colors.append(paint[j%len(paint)] if isinstance(paint,list) else paint)

def export(name):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    for m in paints: data.materials.append(m)
    col=data.color_attributes.new(name="Paint",type="BYTE_COLOR",domain="CORNER")
    data.color_attributes.active_color=col
    for p, c in zip(data.polygons,colors):
        p.material_index=1 if c==GLOW else 2 if c==WARN else 0
        tint=linear(c if len(c)==6 else "ffffff")
        for i in p.loop_indices: col.data[i].color=tint
    data.update()
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+".glb")),export_format="GLB",
        use_selection=True,export_extras=False,export_texcoords=False,
        export_vertex_color="ACTIVE",export_materials="EXPORT",export_cameras=False,export_lights=False,
        export_animations=False,export_yup=True,export_apply=True)
    print(f"{name}: {len(verts)} verts, {len(faces)} faces")
    bpy.data.objects.remove(obj,do_unlink=True)
    reset()

def sweep(rings, paint):
    # Rings wind counter-clockwise looking back down their axis.
    n=len(rings[0])
    f=[list(reversed(range(n))),list(range((len(rings)-1)*n,len(rings)*n))]
    for layer in range(len(rings)-1):
        for a in range(n):
            b=(a+1)%n
            k=layer*n
            f.append((a+k,b+k,b+n+k,a+n+k))
    mesh([pt for r in rings for pt in r],f,paint)

def block(x,y,z,w,d,h,c,bevel=0):
    a,b=w/2,d/2
    t=min(bevel,.98*a,.98*b)
    xy=[(-a,-b),(a,-b),(a,b),(-a,b)] if not t else [(-a+t,-b),(a-t,-b),(a,-b+t),(a,b-t),(a-t,b),(-a+t,b),(-a,b-t),(-a,-b+t)]
    sweep([[(x+u,y+v,z+k) for u,v in xy] for k in [-h/2,h/2]],c)

def slab(xy,z1,z2,c):
    if sum(x*y2-y*x2 for (x,y),(x2,y2) in zip(xy,xy[1:]+xy[:1]))<0: xy=list(reversed(xy))
    sweep([[(a,b,z) for a,b in xy] for z in [z1,z2]],c)

def body(slices,c,x=0):
    # y, half-width, bottom, top, chamfer fraction
    rings=[]
    for y,w,lo,hi,t in slices:
        u=w*(1-t)
        dz=(hi-lo)*t*.73
        rings.append([(x+a,y,b) for a,b in [(-u,lo),(-w,lo+dz),(-w,hi-dz),(-u,hi),(u,hi),(w,hi-dz),(w,lo+dz),(u,lo)]])
    sweep(rings,c)

def tube(x,y,z,axis,rings,c,n=12,phase=0):
    u=Vector(axis).normalized()
    a=u.orthogonal().normalized()
    b=u.cross(a)
    center=Vector((x,y,z))
    sweep([[center+u*k+(a*cos(i*tau/n+phase)+b*sin(i*tau/n+phase))*r for i in range(n)] for k,r in rings],c)

def cylinder(x,y,z,r,h,c,n=16):
    tube(x,y,z,(0,0,1),[(-h/2,r),(h/2,r)],c,n)

def rod(a,b,r,c,n=6):
    direction=Vector(b)-Vector(a)
    tube(*a,direction,[(0,r),(direction.length,r)],c,n)

def engine(x,y,z,r):
    # Bell with a recessed core, stepped ceramic sleeve and cooling vanes.
    def detail(offsets,color,n=16):
        tube(x,y,z,(0,-1,0),[(a*r,b*r) for a,b in offsets],color,n,pi/n)
    detail([(-1.1,.93),(-.45,1.03),(-.15,.94),(.02,.85)],DARK)
    detail([(-.78,1.02),(-.59,1.065),(-.49,1.04)],STEEL)
    detail([(-.4,1.04),(-.25,1.05),(.04,.92)],GREY)
    detail([(.045,.91),(.13,.94),(.22,.89)],BLACK)
    detail([(.21,.774),(.24,.77)],GLOW)
    detail([(.242,.69),(.265,.60)],GLINT)
    detail([(.269,.57),(.29,.55)],GLOW)
    for i in range(8):
        a=tau*i/8
        rod((x+sin(a)*r,y+.69*r,z+cos(a)*r),(x+sin(a)*r*.97,y+.27*r,z+cos(a)*r*.97),r*.068,ICE,4)

def cabin(x=0,y=0):
    frame((x,y,0))
    body([(1,.92,.47,1.33,.28),(2.7,.83,.42,1.25,.28),(4.32,.49,.28,.58,.3)],BLACK)
    body([(1.55,.898,.7,1.385,.3),(2.67,.851,.6,1.299,.3),(4.15,.54,.405,.735,.24)],GLASS)
    body([(2.65,.875,.56,1.324,.3),(2.76,.85,.57,1.29,.3)],STEEL)
    body([(1.05,.975,.66,1.46,.3),(1.72,.922,.68,1.412,.3)],ALLOY)
    for side in (-1,1):
        rod((.57*side,2.76,1.285),(.35*side,4.04,.77),.025,GLINT,4)
        rod((.8*side,2.69,.765),(.54*side,4.02,.555),.045,ICE,4)
    rod((0,2.72,1.29),(0,4.13,.72),.038,DARK,4)
    frame()

def wing(sign,paint=ORANGE):
    def pane(xy,a,b,c): slab([(sign*x,y) for x,y in xy],a,b,c)
    pane([(1.1,2.55),(3.75,.72),(6.45,-2.34),(6.5,-3.82),(3.8,-3.34),(1,-2.8)],-.36,.035,STEEL)
    pane([(3.69,.67),(6.35,-2.33),(6.41,-3.55),(3.62,-2.92)],.035,.19,ALLOY)
    pane([(3.82,.39),(4.25,-.04),(4.31,-2.63),(3.75,-2.72)],.19,.201,WHITE)
    pane([(5.44,-1.32),(5.95,-1.89),(5.97,-3.47),(5.45,-3.37)],.19,.21,paint)
    pane([(6.08,-2),(6.35,-2.34),(6.41,-3.55),(6.11,-3.51)],.19,.22,RED)
    pane([(4.55,-.56),(5.28,-1.37),(5.28,-2.18),(4.56,-1.95)],.19,.209,ICE)
    for i in range(4):
        block(sign*4.87,-2.26-i*.175,.23,.7,.09,.08,STEEL)
    block(sign*6.35,-2.93,.06,.29,2.94,.39,DARK,.1)
    block(sign*6.35,-2.36,.16,.3,1.25,.39,paint,.1)
    block(sign*6.35,-1.54,.08,.18,.44,.18,WARN)
    block(sign*6.35,-4.42,.09,.205,.1,.185,GLOW)
    # Pylon joining nacelle to pressure hull, with white armour and a recessed radiator.
    pane([(1.0,3.68),(2.91,2.06),(3.45,-2.8),(1.16,-3.63)],-.42,.38,ALLOY)
    pane([(1.26,2.87),(2.57,1.87),(2.67,-2.9),(1.32,-3.22)],.38,.415,DARK)
    for i in range(7):
        block(sign*1.87,1.83-i*.46,.474,1,.22,.13,GREY if i%3 else ICE,.05)
    block(sign*1.84,-2.02,.57,.92,1.53,.37,paint,.15)
    for i in range(3):
        block(sign*1.83,-1.64-i*.31,.76,.57,.12,.044,RED)
    engine(sign*1.85,-3.65,.03,.43)

def kestrel(paint=ORANGE):
    # Main pressure hull. Non-overlapping slices leave visible panel seams.
    body([(-4.36,1.08,-.65,.73,.24),(-2.1,1.5,-.95,1.08,.33),(1.76,1.21,-.84,.91,.38),(5.9,.49,-.30,.15,.25)],DARK)
    body([(-4.19,1.23,-.72,.815,.24),(-2.41,1.55,-.98,1.13,.29),(-.36,1.47,-.95,1.13,.3)],ALLOY)
    body([(-.285,1.45,-.94,1.13,.32),(.47,1.39,-.911,1.12,.33)],paint)
    body([(.51,1.385,-.91,1.12,.33),(1.2,1.339,-.9,1.1,.35),(4.1,.87,-.69,.65,.36),(5.66,.5,-.33,.22,.22)],WHITE)
    body([(4.33,.825,-.68,.645,.36),(5.08,.688,-.52,.419,.35)],paint)
    body([(5.69,.505,-.355,.215,.22),(6.06,.36,-.24,.11,.25)],STEEL)
    body([(-4.57,.83,-.65,.68,.16),(-4.1,.89,-.66,.76,.17)],STEEL)
    block(0,-4.6,-.065,1.41,.18,1.02,BLACK,.06)
    block(0,-4.705,-.06,1.09,.07,.68,GREY)
    for i in range(4):block(0,-4.751,.16-i*.15,.94,.035,.073,STEEL)
    block(0,-4.739,.45,.78,.055,.089,WARN)
    block(0,-1.61,1.16,1.91,1.83,.26,STEEL,.22)
    block(0,-1.66,1.31,1.61,1.62,.12,BLACK,.17)
    for i in range(6):block(0,-1.04-i*.245,1.387,1.31,.126,.06,GREY)
    block(0,.38,1.137,.57,1.48,.14,ICE,.09)
    for sign in (-1,1):
        wing(sign,paint)
        x=sign*3.17
        body([(-4.23,.796,-.69,.77,.43),(-2.54,.98,-.84,1.01,.3),(1.97,.87,-.56,.8,.31),(3.48,.53,-.31,.5,.28)],STEEL,x)
        body([(-3.91,.915,-.75,.84,.37),(-3.23,.989,-.82,1,.34)],paint,x)
        body([(-3.18,.995,-.835,1.026,.34),(-2.55,1.03,-.856,1.08,.3),(-.32,1.013,-.835,1.075,.36)],WHITE,x)
        body([(-.29,1.001,-.825,1.066,.37),(.63,.968,-.787,1.03,.33)],paint,x)
        body([(.69,.965,-.781,1.012,.33),(1.99,.908,-.623,.867,.32),(3.12,.659,-.45,.656,.28)],ALLOY,x)
        body([(3.14,.655,-.443,.65,.28),(3.595,.51,-.303,.52,.3)],paint,x)
        block(x,3.63,.13,.71,.1,.21,BLACK,.023)
        block(x,3.69,.13,.51,.04,.095,GLOW)
        block(x,-1.28,1.088,1.02,1.52,.083,STEEL,.14)
        for i in range(5):block(x,-.78-.24*i,1.14,.84,.113,.05,BLACK)
        for i in range(2):
            block(x+sign*1.015,-1.85-i*.32,.07,.06,.152,.71,STEEL)
        # Canted dorsal fins.
        frame((x+sign*.44,-2.57,.8),y=sign*.24)
        body([(-1.25,.11,0,1.23,.12),(-.63,.125,0,1.25,.14),(.96,.088,0,.08,.2)],paint)
        body([(-1.25,.115,1.04,1.29,.12),(-.65,.13,1.035,1.29,.14),(-.39,.113,1.04,1.09,.1)],WHITE)
        block(0,-1.276,.78,.124,.07,.35,GLOW)
        frame()
        engine(x,-4.6,.025,.926)
        block(sign*.896,-4.52,0,.179,.18,.595,WARN)
        rod((sign*.92,.75,1.04),(sign*1.08,-.36,1.95),.029,STEEL)
    cabin()

reset()
kestrel()
export('kestrel')

# Larger freighters use the same four-drive mounting pattern and landing pad.
def drives(side):
    engine(side*3.17,-4.6,.025,.926)
    engine(side*1.85,-3.65,.03,.43)
    block(side*1.85,-2.1,0,1,2.6,.92,STEEL,.13)

def meridian():
    # Long split bow, forward canards and swept ventral stabilisers.
    teal="109caa"
    sea="12436b"
    body([(-4.1,.75,-.52,.59,.23),(-2,1.37,-.9,.83,.35),
          (2.5,1.09,-.63,.80,.28),(5.9,.29,-.27,.10,.21)],ALLOY)
    cabin(0,.6)
    block(0,-1.18,.91,1.6,4.2,.34,sea,.23)
    for i in range(9):
        block(0,-2.8+i*.39,1.1,1.24,.14,.08,teal if i%3 else GLOW)
    for side in [-1,1]:
        x=3.17*side
        drives(side)
        slab([(side*a,b) for a,b in [(1,-2.6),(4,-3.4),(7.7,-4.6),(7,-3),(2.8,2.4),(1,2.55)]],-.32,.1,sea)
        slab([(side*a,b) for a,b in [(4.1,-2.9),(7.3,-4.2),(4.1,.43)]],.1,.19,teal)
        slab([(side*a,b) for a,b in [(5.3,-3.4),(5.85,-3.58),(5.85,-2.56),(5.3,-1.7)]],.19,.21,WHITE)
        block(side*7,-3.91,.15,.32,.52,.19,WARN,.1)
        body([(-4.05,.83,-.77,.77,.36),(-1.5,1.03,-1.04,1.1,.32),
              (2.7,1,-.81,.86,.32),(6.7,.38,-.21,.31,.32)],sea,x)
        for a,b in [(-3.6,-2.7),(-2.63,-.45),(-.38,1.68),(1.75,2.96)]:
            body([(y,1.06,-.84,1.15,.4) for y in [a,b]],teal if a < -2.65 or a > 1 else WHITE,x)
            block(x,(a+b)/2,1.166,.34,b-a,.038,sea)
        body([(3,.97,-.75,.94,.39),(6.37,.47,-.25,.44,.35)],teal,x)
        block(x,6.69,0,.5,.14,.14,GLOW)
        frame((x,-2,.89),y=side*.55)
        body([(-1.9,.1,0,2.23,.1),(-1.24,.12,0,2.21,.1),(.85,.07,0,.1,.1)],teal)
        block(0,-1.94,1.77,.15,.09,.58,GLOW)
        frame()
        rod((side*.8,2.9,.34),(x,4.1,.24),.14,STEEL)
        block(side*1.62,-.73,.49,.3,3.35,.18,GOLD,.07)

def atlas():
    # Armoured tug with a raised bridge, gold gantry and ribbed cargo pods.
    ochre="ed9726"
    brick="a53a2c"
    body([(-4.77,1.17,-1.1,1.48,.2),(-3,1.52,-1.22,1.62,.24),
          (4.4,1.3,-1.04,1.32,.23),(6.04,.86,-.67,.82,.32)],STEEL)
    block(0,-4.79,.22,1.7,.16,1.75,BLACK,.06)
    for i in range(6):
        block(0,-4.9,-.37+i*.23,1.37,.09,.12,GREY if i<5 else WARN)
    block(0,2.9,1.66,3.82,2.67,1.1,ochre,.47)
    block(0,3.5,2.3,3.43,1.9,.72,GLASS,.35)
    block(0,3.42,2.69,3.72,2.34,.22,WHITE,.39)
    for x in [-1,0,1]:
        block(x,4.47,2.32,.09,.13,.61,BLACK)
    for i in range(8):
        block(0,-3.84+i*.59,1.68,2.04,.36,.24,ochre if i%3 else DARK,.06)
    for side in [-1,1]:
        drives(side)
        block(side*3.23,.39,.05,2.43,8.68,1.96,DARK,.4)
        block(side*2.26,.84,.89,2.47,6.85,.51,ochre,.16)
        block(side*4.83,.3,-.42,3.93,8.26,.65,STEEL,.33)
        for i in range(3):
            y=-2.8+i*3
            x=side*5.04
            block(x,y,.44,2.64,2.89,2.71,brick,.19)
            block(x,y,1.82,2.48,2.62,.12,ochre,.18)
            for dy in [-1.17,1.17]:
                block(x,y+dy,.45,2.79,.27,2.96,ICE,.05)
            for j in range(5):
                block(x,y-.74+j*.37,1.91,2.02,.13,.11,GOLD)
            block(x,y-1.46,.43,2.17,.055,2.16,DARK)
            for j in range(5):
                block(x,y-1.52,-.22+j*.34,1.94,.09,.22,ochre)
            block(x+side*.79,y-1.57,1.23,.26,.08,.16,WARN)
        block(side*3.17,-3.2,1.2,1.04,1.5,.43,ALLOY,.18)
        rod((1.23*side,2.98,2.7),(1.23*side,2.98,3.43),.036,DARK)
        cylinder(1.23*side,2.98,3.42,.071,.11,WARN,6)

for hull in [meridian, atlas]:
    hull()
    export(hull.__name__)


def arc(r, width, height, z, lo, hi, color, n=16):
    # Wound around the local vertical. Four exposed bands plus the two caps.
    rings=[]
    for j in range(n+1):
        a=lo+(hi-lo)*j/n
        rings.append([(rad*cos(a),rad*sin(a),z+dz) for rad,dz in (
            (r-width/2,-height/2),(r-width/2,height/2),(r+width/2,height/2),(r+width/2,-height/2))])
    sweep(rings,color)

def ring(r,w,h,z,panel=WHITE,n=12):
    arc(r,w*.84,h*.76,z,0,tau,DARK,n*3)
    for i in range(n):
        start=tau*i/n
        end=tau*(i+1)/n
        arc(r,w,h,z,start+.014,end-.014,panel if i%3 else ICE,3)
        arc(r,w*1.02,h*1.04,z,start+.035,start+.09,ORANGE,1)
        arc(r+w*.516,.08,h*.28,z,start+.11,end-.05,BLACK,2)
        arc(r+w*.537,.07,h*.127,z,start+.122,end-.104,GLOW if i%3 else WARN,2)

def spindle(h, radius):
    cylinder(0,0,0,radius*.66,h*1.63,STEEL,12)
    for sign in (-1,1):
        def rz(start,end,r1,r2,c):
            rings=[(sign*start*h,radius*r1),(sign*end*h,radius*r2)]
            tube(0,0,0,(0,0,1),sorted(rings),c,12)
        rz(.08,.29,1,1.03,ALLOY)
        rz(.3,.35,1.04,1.02,ORANGE)
        rz(.35,.43,.82,.79,DARK)
        rz(.39,.407,.84,.84,GLOW)
        rz(.43,.56,.94,.72,ICE)
        rz(.58,.69,.61,.61,ORANGE)
        rz(.7,.87,.51,.42,WHITE)
        rz(.87,.92,.47,.47,STEEL)
        rz(.92,.94,.36,.32,GLOW)
        for i in range(4):
            a=tau*i/4
            x,y=cos(a)*radius*.48,sin(a)*radius*.48
            rod((x,y,sign*h*.75),(x,y,sign*h*1.07),.07,BLACK)
            cylinder(x,y,sign*h*1.067,.085,.23,WARN,6)

def spokes(n,r,z=0):
    for i in range(n):
        frame((0,0,z),z=i*tau/n)
        block(0,r*.54,0,.68,r*.94,.67,STEEL)
        block(0,r*.61,.39,.55,r*.66,.23,ALLOY)
        block(0,r*.61,-.39,.55,r*.66,.23,ICE)
        rod((0,r*.16,2.6),(0,r*.98,.5),.095,GREY)
        rod((0,r*.16,-2.6),(0,r*.98,-.5),.095,GREY)
        block(0,r*.59,.54,.25,r*.51,.038,GLOW)
        block(0,r*.93,0,1.43,1.39,1.52,ORANGE,.13)
        block(0,r,.86,.83,.8,.34,DARK)
    frame()

def array(x,y,z,width,length):
    block(x,y,z,width,length,.27,STEEL)
    for i in range(4):
        block(x,y+(i-1.5)*length/4,z,width*.93,length*.224,.32,'325875')
    block(x,y,z,.11,length,.44,ICE)
    block(x,y+length/2,z,width,.09,.29,GLOW)

def wheel():
    spindle(7.1,2.43)
    ring(10,1.63,1.56,0,ALLOY,16)
    spokes(6,9.45)
    ring(6,.83,.82,-1.1,WHITE,9)
    for i in range(12):
        a=tau*(i+.5)/12
        frame(z=a)
        block(0,10.12,.86,2.1,1.26,.5,WHITE,.19)
        block(0,10.12,1.15,1.48,.78,.13,GLASS)
        block(0,10.12,1.23,1.21,.13,.04,GLOW)
    for i in range(3):
        frame(z=i*tau/3)
        rod((0,10,0),(0,13.6,0),.23,GREY)
        block(0,12.21,0,1.7,2.16,1.44,WHITE,.31)
        block(0,12.31,.7,1.46,.76,.35,ORANGE)
        block(0,13.61,0,.29,.4,.38,WARN)
    frame()

def forge():
    spindle(8.8,3.06)
    ring(5.1,1.5,2.34,1.3,ORANGE,8)
    ring(5.1,1.3,1.86,-2.1,ALLOY,8)
    spokes(4,5.34)
    for i in range(4):
        frame(z=tau*i/4)
        block(0,6.78,0,2.7,5.2,1.47,DARK)
        for sign in (-1,1):
            x=sign*1.36
            cylinder(x,7.95,0,1.28,6,STEEL,8)
            cylinder(x,7.95,.66,1.32,2.45,ORANGE,8)
            for top in (-1,1):
                cylinder(x,7.95,top*3,1.31,1.3,ICE,8)
                cylinder(x,7.95,top*3.7,1.13,.17,WARN,8)
                cylinder(x,7.95,top*3.92,1,.43,DARK,8)
        block(0,10,0,4,.52,1.54,GREY)
        array(0,11.98,0,2.73,3.74)
    frame()

def spire():
    spindle(11.4,2.12)
    ring(4.24,1.56,1.24,0,ICE,8)
    spokes(3,4.37)
    for i in range(3):
        frame(z=tau*i/3)
        block(0,6.7,0,1.64,5.9,1.2,ALLOY,.18)
        block(0,7.67,0,1.47,4.45,1.41,STEEL)
        for sign in (-1,1):
            x=sign*1.97
            array(x,8.9,0,2.32,6.45)
            rod((0,4,0),(x,6.3,0),.23,DARK)
        cylinder(0,6.13,0,1.05,4,ICE,10)
        cylinder(0,6.13,1.56,1.09,.58,ORANGE,10)
        cylinder(0,6.13,2,.85,.21,GLOW,10)
        rod((0,6.13,0),(0,12.2,0),.24,WHITE)
        cylinder(0,12.2,0,.27,.34,WARN)
    frame()

def rock():
    import bmesh
    rng=Random(8432)
    bm=bmesh.new()
    bmesh.ops.create_icosphere(bm,subdivisions=3,radius=1)
    bm.verts.ensure_lookup_table()
    bm.verts.index_update()
    for v in bm.verts:
        v.co*=rng.uniform(.83,1.17)
        v.co.z*=.74
        v.co.x*=1.22
        v.co.y+=.14*sin(v.co.z*6)
    mesh([v.co.copy() for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces],
         [rng.choice(['564f50','554a44','655855','574e4f','514a4c','434148']) for f in bm.faces])
    bm.free()

for build in [wheel, forge, spire, rock]:
    build()
    export(build.__name__)
