"""Driftline expansion kit: ship cabin, crew figures, planet outpost and space relics.
blender -b --factory-startup --python-exit-code 1 --python blender/scenes.py
Runs on Blender 4.0 and 4.5. Flat-shaded, vertex-painted meshes with the same
three-material scheme as fleet.py. Blender +Y becomes glTF -Z (forward), +Z is up.
Multi-part GLBs keep each named part as its own object, with its origin at the
part's pivot, so the game can swing limbs or place props by name.
"""
from pathlib import Path
from math import sin, cos, pi, tau
from random import Random
import bpy
from mathutils import Matrix, Vector

OUT = Path(__file__).resolve().parents[1] / "src/assets"
OUT.mkdir(parents=True, exist_ok=True)
GLOW = "@"   # cyan emissive
WARN = "!"   # orange emissive
LAMP = "*"   # warm emissive

def linear(x):
    return tuple(((int(x[i:i+2],16)/255+.055)/1.055)**2.4 for i in [0,2,4]) + (1,)

def material(name, color, lights=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = linear(color)
    bsdf.inputs["Metallic"].default_value = .1
    bsdf.inputs["Roughness"].default_value = .7
    if lights:
        key = "Emission Color" if "Emission Color" in bsdf.inputs else "Emission"
        bsdf.inputs[key].default_value = linear(color)
        bsdf.inputs["Emission Strength"].default_value = 2.2
    return m

bpy.ops.wm.read_factory_settings(use_empty=True)
paints = [material("Enamel","ffffff"), material("Ice plasma","50e4ff",True),
          material("Signal","ff621a",True), material("Lamp","ffd27a",True)]
MARKS = {GLOW: (1, "50e4ff"), WARN: (2, "ff621a"), LAMP: (3, "ffd27a")}

def reset():
    global verts, faces, colors, transform
    verts, faces, colors = [], [], []
    transform = Matrix.Identity(4)
reset()
parts = []

def frame(origin=(0,0,0), z=0):
    global transform
    transform = Matrix.Translation(Vector(origin)) @ Matrix.Rotation(z,4,'Z')

def mesh(points, polygons, paint):
    i=len(verts)
    verts.extend([transform @ Vector(v) for v in points])
    for j,p in enumerate(polygons):
        faces.append(tuple(k+i for k in p))
        colors.append(paint[j%len(paint)] if isinstance(paint,list) else paint)

def part(name, pivot=(0,0,0)):
    """Close the current mesh as a named object whose origin sits at pivot."""
    data=bpy.data.meshes.new(name)
    p=Vector(pivot)
    data.from_pydata([v-p for v in verts],[],faces)
    for m in paints: data.materials.append(m)
    col=data.color_attributes.new(name="Paint",type="BYTE_COLOR",domain="CORNER")
    data.color_attributes.active_color=col
    for poly, c in zip(data.polygons,colors):
        index, tint = MARKS.get(c, (0, c))
        poly.material_index=index
        for i in poly.loop_indices: col.data[i].color=linear(tint)
    data.update()
    obj=bpy.data.objects.new(name,data)
    obj.location=p
    bpy.context.collection.objects.link(obj)
    parts.append(obj)
    print(f"  {name}: {len(verts)} verts, {len(faces)} faces")
    reset()

def export(name):
    for o in bpy.context.scene.objects: o.select_set(o in parts)
    options=dict(filepath=str(OUT/(name+".glb")),export_format="GLB",use_selection=True,
        export_extras=False,export_texcoords=False,export_materials="EXPORT",export_cameras=False,
        export_lights=False,export_animations=False,export_yup=True,export_apply=True)
    known={p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    if "export_vertex_color" in known: options["export_vertex_color"]="ACTIVE"
    else: options["export_colors"]=True
    bpy.ops.export_scene.gltf(**options)
    print(f"{name}.glb · {len(parts)} parts")
    for o in parts: bpy.data.objects.remove(o,do_unlink=True)
    parts.clear()

def sweep(rings, paint, caps=True):
    n=len(rings[0])
    f=[list(reversed(range(n))),list(range((len(rings)-1)*n,len(rings)*n))] if caps else []
    for layer in range(len(rings)-1):
        for a in range(n):
            b=(a+1)%n
            k=layer*n
            f.append((a+k,b+k,b+n+k,a+n+k))
    mesh([pt for r in rings for pt in r],f,paint)

def block(x,y,z,w,d,h,c,bevel=0):
    """Box centred on x, y with its base at z."""
    a,b=w/2,d/2
    t=min(bevel,.98*a,.98*b)
    xy=[(-a,-b),(a,-b),(a,b),(-a,b)] if not t else [(-a+t,-b),(a-t,-b),(a,-b+t),(a,b-t),(a-t,b),(-a+t,b),(-a,b-t),(-a,-b+t)]
    sweep([[(x+u,y+v,z+k) for u,v in xy] for k in [0,h]],c)

def tube(x,y,z,axis,rings,c,n=12,phase=0,caps=True):
    u=Vector(axis).normalized()
    a=u.orthogonal().normalized()
    b=u.cross(a)
    center=Vector((x,y,z))
    sweep([[center+u*k+(a*cos(i*tau/n+phase)+b*sin(i*tau/n+phase))*r for i in range(n)] for k,r in rings],c,caps)

def cylinder(x,y,z,r,h,c,n=16):
    """Upright cylinder with its base at z."""
    tube(x,y,z,(0,0,1),[(0,r),(h,r)],c,n)

def rod(a,b,r,c,n=6):
    d=Vector(b)-Vector(a)
    tube(*a,d,[(0,r),(d.length,r)],c,n)

def dome(x,y,z,r,c,n=16,rings=6,squash=1.):
    tube(x,y,z,(0,0,1),[(r*squash*sin(i*pi/2/rings),r*cos(i*pi/2/rings)+.001) for i in range(rings+1)],c,n)

# ---------------------------------------------------------------- Cabin
DECK="2c3747"; PLATE="364254"; WALL="c3cbd3"; PANEL="9aa7b5"; TRIM="5b6878"
DARK="1d2533"; ORANGE="ff7a33"; TEAL="2a9d93"; CLOTH="e9e2cf"; WOOD="8a6a4f"

def cabin():
    # Deck plates with a lit walkway. The camera looks in from the open stern.
    for i in range(13):
        for j in range(4):
            block(-2.4+j*1.6,-5.5+i,-.1,1.56,.96,.1,DECK if (i+j)%2 else PLATE)
    for x in (-.55,.55):
        block(x,.5,0,.05,12.6,.012,GLOW)
    # Side walls with ribs, lights along the top and portholes.
    for side in (-1,1):
        block(3.3*side,.5,0,.2,13,2.6,WALL)
        for k in range(9):
            y=-5.5+k*1.5
            block(3.14*side,y,0,.14,.22,2.6,PANEL)
        block(3.15*side,.5,2.42,.12,12.4,.06,LAMP)
        block(3.15*side,.5,.0,.12,12.4,.14,TRIM)
    # Bow: windscreen frame with open panes and a wraparound console.
    block(0,7.1,0,6.8,.25,.95,WALL)
    block(0,7.1,2.35,6.8,.25,.3,WALL)
    for x in (-3.3,-1.15,1.15,3.3):
        block(x,7.1,.95,.16,.25,1.4,TRIM)
    for x,rot in ((-2.1,.28),(0,0),(2.1,-.28)):
        frame((x,6.35,0),rot)
        block(0,0,0,2.0,.9,.82,DARK)
        block(0,.05,.82,1.9,.7,.06,TRIM)
        block(0,.18,.88,1.5,.36,.02,GLOW)
        block(-.55,-.15,.88,.3,.2,.02,WARN)
        frame()
    for x in (-.95,.95):
        block(x,5.05,0,.18,.18,.45,TRIM)
        block(x,5.05,.45,.72,.68,.14,ORANGE,.08)
        block(x,4.75,.55,.72,.14,.82,ORANGE,.05)
        block(x,4.75,1.37,.5,.1,.18,DARK)
    # Nav table: pedestal, ring and holo disc.
    cylinder(0,3.1,0,.32,.78,TRIM,12)
    cylinder(0,3.1,.78,.85,.1,DARK,20)
    cylinder(0,3.1,.88,.7,.02,GLOW,20)
    # Comms bay on the port wall.
    block(-2.9,1.4,.7,.5,1.6,.08,TRIM)
    block(-3.13,1.4,1.05,.06,1.3,.75,DARK)
    block(-3.09,1.4,1.12,.02,1.1,.55,GLOW)
    block(-3.08,1.85,1.75,.02,.18,.08,WARN)
    cylinder(-2.3,1.4,0,.05,.5,TRIM,6)
    cylinder(-2.3,1.4,.5,.22,.07,TEAL,10)
    # Bunk on the starboard wall.
    block(2.55,.35,0,1.3,2.3,.42,WOOD)
    block(2.55,.35,.42,1.18,2.15,.16,CLOTH)
    block(2.5,.05,.58,1.1,1.45,.07,ORANGE)
    block(2.6,1.15,.58,.8,.36,.12,"ffffff")
    block(3.1,.35,1.5,.15,2.3,.06,TRIM)
    block(2.55,.35,1.9,1.3,2.3,.08,PANEL)
    # Galley table with stools and two mugs.
    cylinder(-1.7,-1.3,0,.08,.74,TRIM,8)
    block(-1.7,-1.3,.74,1.3,.9,.06,WOOD,.12)
    for dx,dy in ((-.85,0),(.85,0),(0,-.75)):
        cylinder(-1.7+dx,-1.3+dy,0,.2,.45,TRIM,10)
        cylinder(-1.7+dx,-1.3+dy,.45,.22,.05,TEAL,10)
    cylinder(-1.45,-1.15,.8,.05,.1,"f2f2f2",8)
    cylinder(-1.95,-1.4,.8,.05,.1,ORANGE,8)
    # Engineering: reactor column at the port stern.
    cylinder(-2.3,-4.55,0,.6,.25,TRIM,14)
    cylinder(-2.3,-4.55,.25,.4,1.9,DARK,14)
    for z in (.5,.95,1.4,1.85):
        cylinder(-2.3,-4.55,z,.43,.05,GLOW,14)
    block(-1.5,-5.3,0,.7,.4,1.0,PANEL)
    block(-1.5,-5.09,.55,.5,.02,.32,WARN)
    # Cargo racks and a terminal at the starboard stern.
    rng=Random(41)
    for i,(x,y) in enumerate(((1.6,-5.0),(2.5,-5.0),(2.5,-4.0),(1.6,-4.0),(2.5,-3.0))):
        h=.6+.2*(i%2)
        block(x,y,0,.82,.82,h,rng.choice(["b46a3c","6b7f93","c9a256","58707a"]))
        block(x,y,h,.84,.84,.04,DARK)
        if i<3:
            block(x,y,h+.04,.7,.7,.5,rng.choice(["d0d6dc","a24f2e","3e6a7d"]))
    block(3.12,-2.1,.9,.06,.7,.55,DARK)
    block(3.08,-2.1,.97,.02,.56,.4,GLOW)
    # Airlock on the starboard wall, with hazard trim and an orange lamp.
    block(3.18,-1.05,0,.1,1.2,2.2,TRIM)
    block(3.13,-1.05,.05,.04,.95,2.0,"55606e")
    for k in range(5):
        block(3.1,-1.4+k*.18,.05,.03,.09,.12,"ffc23a")
    block(3.1,-1.05,2.25,.04,.35,.08,WARN)
    # Low stern wall keeps the cutaway view open.
    block(0,-6.05,0,6.8,.2,.7,WALL)
    block(0,-6.05,.7,6.8,.24,.05,TRIM)
    part("cabin")
    export("cabin")

# ---------------------------------------------------------------- Figures
SKINS=["c98d6a","8d5a3f","e6b99a","a8714f","5e3b2b"]
def figure(name, suit, trim, legs, hair, skin, style):
    """Each limb is a part pivoting at its joint. Height about 1.76 m."""
    for side,label in ((-1,"legL"),(1,"legR")):
        x=.11*side
        block(x,0,.1,.16,.2,.82,legs,.03)
        block(x,.04,0,.17,.3,.12,DARK,.04)
        part(name+"-"+label,(x,0,.92))
    block(0,0,.86,.36,.22,.18,legs,.05)            # hips
    block(0,0,1.0,.42,.26,.46,suit,.08)            # chest
    block(0,.13,1.12,.3,.02,.18,trim)              # chest panel
    block(0,0,1.44,.2,.16,.06,suit,.05)            # collar
    if style=="juno":
        block(0,-.15,1.05,.26,.06,.3,"35424f",.02)  # tool pack
    if style=="settler":
        block(0,0,.9,.46,.3,.08,"7a5a3a",.04)      # belt
    part(name+"-torso",(0,0,.92))
    tube(0,0,1.47,(0,0,1),[(0,.055),(.05,.055)],skin,8)
    tube(0,0,1.52,(0,0,1),[(0,.07),(.03,.11),(.1,.125),(.18,.115),(.23,.075),(.25,.01)],skin,10)
    # Hair: a cap over the crown and back of the head.
    if style=="juno":
        tube(0,-.02,1.6,(0,0,1),[(0,.13),(.08,.135),(.14,.11),(.18,.02)],hair,10)
        tube(0,-.1,1.42,(0,0,1),[(0,.1),(.12,.12),(.22,.11)],hair,8)
    elif style=="settler":
        cylinder(0,0,1.73,.21,.03,hair,12)
        tube(0,0,1.76,(0,0,1),[(0,.12),(.08,.1),(.1,.01)],hair,10)
    else:
        tube(0,-.015,1.63,(0,0,1),[(0,.13),(.06,.132),(.12,.1),(.15,.02)],hair,10)
    for side in (-1,1):
        block(.055*side,.115,1.61,.035,.02,.03,DARK)   # eyes
    part(name+"-head",(0,0,1.47))
    for side,label in ((-1,"armL"),(1,"armR")):
        x=.27*side
        block(x,0,.9,.13,.15,.5,suit,.04)
        block(x,0,.8,.11,.12,.1,skin,.03)
        block(x,0,1.33,.15,.17,.1,trim,.04)
        part(name+"-"+label,(x,0,1.38))
    export(name)

# ---------------------------------------------------------------- Planet outpost kit
def outpost():
    # Habitat dome with a door, porthole band and lamp.
    dome(0,0,0,3.4,"e8e4da",20,7)
    tube(0,0,0,(0,0,1),[(0,3.45),(.35,3.45)],"8c96a0",20)
    tube(0,0,1.25,(0,0,1),[(0,3.3),(.18,3.3)],GLOW,20,caps=False)
    block(0,3.15,0,1.4,1.2,2.1,"c9cfd6")
    block(0,3.76,.05,.9,.04,1.85,"4a5868")
    block(0,3.78,2.1,.5,.05,.1,LAMP)
    part("dome")
    # Greenhouse: arched frame and glass.
    for k in range(7):
        y=-3+k
        tube(0,y,0,(0,1,0),[(-.05,1.6),(.05,1.6)],"d6dade",12,0)
    tube(0,-3,0,(0,1,0),[(0,1.55),(6,1.55)],"7fd4cc",12,0,caps=False)
    block(0,0,0,3.4,6.4,.25,"8c96a0")
    for x in (-.8,0,.8):
        block(x,0,.25,.5,5.6,.35,"6a4a32")
        for y in range(-2,3):
            cylinder(x,y,.6,.18,.4,"4fae5a",6)
    part("greenhouse")
    # Comms mast.
    cylinder(0,0,0,.9,.3,"8c96a0",8)
    for a in range(3):
        ang=a*tau/3
        rod((cos(ang)*.7,sin(ang)*.7,.3),(0,0,6.5),.06,"c9cfd6",5)
    cylinder(0,0,.3,.12,7,"d6dade",6)
    tube(0,0,5.5,(0,.4,1),[(0,1.0),(.25,.7),(.4,.1)],"e8e4da",12)
    cylinder(0,0,7.3,.16,.25,WARN,8)
    part("mast")
    # Landing pad with edge lights.
    cylinder(0,0,0,7,.18,"5d6875",24)
    cylinder(0,0,.18,6.2,.01,"76818e",24)
    for k in range(12):
        a=k*tau/12
        cylinder(cos(a)*6.6,sin(a)*6.6,.18,.14,.08,LAMP,6)
    block(0,0,.19,.4,4,.01,"ffc23a")
    block(0,0,.19,4,.4,.01,"ffc23a")
    part("pad")
    # Lantern post (the story's emblem).
    cylinder(0,0,0,.18,.15,"5b6878",8)
    cylinder(0,0,.15,.05,2.2,"3c4654",6)
    rod((0,0,2.2),(.45,0,2.35),.03,"3c4654")
    tube(.45,0,1.95,(0,0,1),[(0,.06),(.06,.14),(.26,.14),(.32,.05)],LAMP,8)
    part("lantern")
    # Supply crates.
    block(0,0,0,1,1,.9,"b46a3c",.04)
    block(1.05,.1,0,.9,.9,.7,"6b7f93",.04)
    block(.5,0,.9,.8,.8,.6,"c9a256",.04)
    part("crates")
    # Parcel for errands: small case with a bright stripe.
    block(0,0,0,.6,.42,.34,"e8e4da",.04)
    block(0,0,.34,.62,.1,.02,"ff7a33")
    block(0,0,.36,.18,.06,.06,LAMP)
    part("parcel")
    # Resource nodes.
    rng=Random(7)
    for k in range(7):   # pod plant: harvestable crop clump
        a=k*tau/7; r=.35+rng.random()*.3
        h=.7+rng.random()*.6
        rod((0,0,0),(cos(a)*r,sin(a)*r,h),.04,"3f8a3c",4)
        tube(cos(a)*r,sin(a)*r,h-.05,(0,0,1),[(0,.05),(.08,.13),(.22,.05)],LAMP if k%2 else "f2b24b",6)
    dome(0,0,0,.45,"3d7d3a",8,3)
    part("pods")
    cylinder(0,0,0,1.0,.35,"8c96a0",10)   # spring well with a pump head
    cylinder(0,0,.35,.85,.02,GLOW,10)
    block(.75,0,.35,.25,.25,1.1,"c9cfd6")
    rod((.75,0,1.4),(.2,0,1.3),.05,"5b6878")
    part("spring")
    for k in range(6):   # crystal outcrop
        a=k*tau/6+rng.random()
        tip=(cos(a)*.6,sin(a)*.6,1.0+rng.random()*.9)
        rod((cos(a)*.2,sin(a)*.2,0),tip,.16,GLOW,5)
    dome(0,0,0,.7,"5a5560",7,2)
    part("shards")
    # Scenery.
    cylinder(0,0,0,.22,2.2,"6b4c35",7)
    for z,r in ((1.6,1.6),(2.6,1.25),(3.5,.8)):
        tube(0,0,z,(0,0,1),[(0,r),(1.4,.05)],"3e8a4f",9)
    part("tree")
    for k in range(5):
        a=k*tau/5
        dome(cos(a)*.45,sin(a)*.45,0,.55+.1*(k%2),"4d9a52",8,3)
    part("bush")
    rng2=Random(5)
    import bmesh
    bm=bmesh.new()
    bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1)
    bm.verts.ensure_lookup_table(); bm.verts.index_update()
    for v in bm.verts:
        v.co*=rng2.uniform(.85,1.15); v.co.z=max(v.co.z*.7,-.2)
    mesh([v.co.copy() for v in bm.verts],[[v.index for v in f.verts] for f in bm.faces],
         [rng2.choice(["8a8076","7c7268","958a7d","6f675e"]) for f in bm.faces])
    bm.free()
    part("boulder")
    export("outpost")

# ---------------------------------------------------------------- Space relics
def relics():
    # A broken freighter section with exposed ribs, drifting cargo and a dead light.
    tube(0,0,0,(0,1,0),[(-6,1.6),(-4,2.2),(3,2.2),(4.2,1.4)],["4b5361","3d4450","565e6b"],10)
    for k in range(6):
        y=4.6+k*.7
        tube(0,y,0,(0,1,0),[(-.08,2.0-k*.2),(.08,2.0-k*.2)],"2d333d",10,caps=False)
    rod((0,4.2,0),(0,8.6,0),.12,"2d333d")
    block(-2.6,-1,-.4,1.2,3,.8,"8c4a2c")
    block(2.4,1,-.6,1.4,2.2,.9,"5b6878")
    block(0,-6.3,-.5,1.8,.6,1,"323843")
    cylinder(0,-6.3,.5,.25,.2,WARN,8)
    for x,y,z in ((-3.5,6,1.5),(3.8,7.5,-1.2),(1.5,10,2.2)):
        block(x,y,z,.9,.9,.9,"b46a3c",.05)
    part("derelict")
    # Distress buoy.
    tube(0,0,-1.5,(0,0,1),[(0,.2),(.4,.9),(2.6,.9),(3,.2)],"e8e4da",10)
    tube(0,0,-.3,(0,0,1),[(0,.95),(.5,.95)],"ff7a33",10)
    rod((0,0,1.5),(0,0,4.2),.06,"c9cfd6")
    cylinder(0,0,4.2,.3,.4,WARN,8)
    for a in range(3):
        rod((0,0,.5),(cos(a*tau/3)*2.2,sin(a*tau/3)*2.2,-.6),.05,"c9cfd6")
    part("buoy")
    # Anomaly: a slow cluster of glowing prisms around a dark core.
    rng=Random(13)
    dome(0,0,-1.2,1.4,"201a2c",10,4,1)
    tube(0,0,-1.2,(0,0,-1),[(0,1.4),(.8,1.0),(1.2,.1)],"201a2c",10)
    for k in range(14):
        a=rng.random()*tau; e=(rng.random()-.4)*1.4
        d=Vector((cos(a)*cos(e),sin(a)*cos(e),sin(e)))
        rod(tuple(d*1.0),tuple(d*(2.6+rng.random()*2.2)),.22+rng.random()*.15,GLOW if k%3 else "b79fff",5)
    part("anomaly")
    export("relics")

cabin()
figure("pilot","e86b2c","2b3442","3a4350","2a1e19",SKINS[0],"pilot")
figure("juno","2a9d93","e9e2cf","34404e","8a3b22",SKINS[1],"juno")
figure("settler","c7b48a","6f8b5a","5c5040","dcd6c4",SKINS[2],"settler")
figure("fisher","f2c230","3a4350","3c4a5a","4a3a30",SKINS[3],"settler")
figure("keeper","b9a3e3","f0e3c4","5b4a78","e8e2f0",SKINS[4],"juno")
figure("captain","27466b","ffb454","2b3442","c9c9c9",SKINS[2],"pilot")
outpost()
relics()
