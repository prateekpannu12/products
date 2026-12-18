"""Blender 4.0.2. Coordinates are in tabletop units, Z up, viewer at -Y."""
import bpy, math, random, os, sys
from math import sin,cos,pi,radians as rad
from mathutils import Vector
B=bpy.ops
D=bpy.data
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
palette={
 'brass':'f2b458','bright':'ffe199','bronze':'985035','wood':'6e3b26',
 'oak':'b85b35','edge':'461f21','wine':'982e3f','coral':'f25a42','teal':'147077',
 'ink':'0d2337','blue':'1c4657','mint':'8ad9cc','paper':'ffe4b4','pages':'eabd80',
 'snow':'d6e7ff','coal':'101122','black':'090914','coffee':'34140d','clay':'ba5134',
 'pine':'11505b','spruce':'0d344c','light':'ffd073','bulb':'ffe4a0','red':'ff4732',
 'ice':'93bfdb','slate':'334363','white':'fff3d7','wave':'67ecdc',
 'screen':'0a1730','window':'ffc56a','brick':'8a3b2e','roof':'2b3a5c','stone':'8d97a8','vinyl':'0b0b10',
 'groove':'1d1d26','cream':'f3e6cc','night':'16213d','frost':'cfe3ff','gold':'e8a93c','plum':'5a2d55','moss':'3f6e4a'}
EMIT={'light':1.35,'bulb':1.35,'red':1.35,'wave':1.35,'window':2.2,'screen':.35}
def mat(name):
 if name in D.materials: return D.materials[name]
 rgb=tuple((v/255)**2.2 for v in bytes.fromhex(palette.get(name,name)))+(1,)
 m=D.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes['Principled BSDF'].inputs
 p['Base Color'].default_value=rgb
 p['Roughness'].default_value=.33
 if name in ('brass','bright','bronze'): p['Metallic'].default_value=.45
 if name in EMIT:
  p['Emission Color'].default_value=rgb;p['Emission Strength'].default_value=EMIT[name]
 return m
def finish(c,r=0,rot=(0,0,0),smooth=False):
 o=bpy.context.object
 o.data.materials.append(mat(c))
 if r:
  if hasattr(o.data,'use_auto_smooth'):o.data.use_auto_smooth=True;o.data.auto_smooth_angle=rad(35)  # Blender 4.0
  else:B.object.shade_smooth_by_angle(angle=rad(35))  # Blender 4.1+ (auto smooth removed)
  m=o.modifiers.new('Roundovers','BEVEL');m.width=r;m.segments=4;m.harden_normals=True
  o.modifiers.new('Normals','WEIGHTED_NORMAL')
 if smooth:
  for p in o.data.polygons:p.use_smooth=True
 o.rotation_euler=tuple(rad(i) for i in rot)
 return o
def box(c,x,y,z,w,d,h,r=.015,rot=(0,0,0)):
 B.mesh.primitive_cube_add(size=1,location=(x,y,z))
 o=bpy.context.object
 for v in o.data.vertices:v.co.x*=w;v.co.y*=d;v.co.z*=h
 return finish(c,r,rot)
def ring(c,x,y,z,r,t,rot=(0,0,0)):
 B.mesh.primitive_torus_add(major_radius=r,minor_radius=t,major_segments=64,minor_segments=10,location=(x,y,z))
 return finish(c,0,rot,True)
def ball(c,x,y,z,r,sy=1,sz=1):
 B.mesh.primitive_uv_sphere_add(segments=24,ring_count=14,radius=r,location=(x,y,z))
 o=finish(c,smooth=True);o.scale=(1,sy,sz);return o
def disk(c,x,y,z,r,h,b=.009,rot=(0,0,0),n=64,top=None):
 B.mesh.primitive_cone_add(vertices=n,radius1=r,radius2=r if top is None else top,depth=h,location=(x,y,z))
 return finish(c,b,rot)
def rod(c,a,b,r):
 v=Vector(b)-Vector(a)
 o=disk(c,*((Vector(a)+Vector(b))/2),r,v.length,0,n=12)
 o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
def line(c,points,r):
 for a,b in zip(points,points[1:]):rod(c,a,b,r)
def typeface(c,words,x,y,z,width,height,face=False,font='SerifDisplay-Bold'):
 B.object.text_add(location=(x,y,z))
 o=bpy.context.object;d=o.data;d.body=words;d.align_x=d.align_y='CENTER'
 d.font=D.fonts.load('/usr/share/fonts/truetype/noto/Noto'+font+'.ttf',check_existing=True)
 d.extrude=.003;d.resolution_u=5
 bpy.context.view_layer.update()
 f=min(width/o.dimensions.x,height/o.dimensions.y)
 o.scale=(f,f,1)
 if face:o.rotation_euler.x=pi/2
 d.materials.append(mat(c))
def star(c,x,y,z,size,face=False):
 for a in range(4):
  t=a*pi/4;dx=cos(t)*size*(.6 if a%2 else 1);dy=sin(t)*size*(.6 if a%2 else 1)
  u=Vector((dx,0,dy) if face else (dx,dy,0));v=Vector((x,y,z));rod(c,v-u,v+u,.028*size)
 ball(c,x,y,z,.17*size)
def export(name):
 B.object.select_all(action='SELECT')
 B.object.convert(target='MESH')
 # Combining static parts keeps draw calls small in Three.js.
 bpy.context.view_layer.objects.active=bpy.context.selected_objects[0]
 B.object.join()
 B.object.transform_apply(location=True,rotation=True,scale=True)
 bpy.context.object.name=name
 B.export_scene.gltf(filepath=os.path.join(root,'assets',name+'.glb'),export_format='GLB',export_yup=True,export_cameras=False,export_lights=False,export_animations=False)
 B.object.select_all(action='SELECT');B.object.delete()
def plinth(snow=False):
 disk('ink',0,0,-.18,3.09,.3,.11,n=128)
 disk('brass',0,0,-.115,3.105,.045,.012,n=128)
 disk('snow' if snow else 'wood',0,0,-.035,3.17,.15,.067,n=128)
 if not snow:
  disk('blue',0,0,.035,2.92,.025,n=128)
  ring('brass',0,0,.05,2.87,.018)
  ring('brass',0,0,.05,2.77,.008)
def lamp():
 disk('bronze',0,0,.06,.48,.12,.035)
 disk('brass',0,0,.14,.39,.08,.035)
 ball('teal',0,0,.34,.27,1,1.23)
 disk('brass',0,0,1,.06,1.48)
 for z in [.57,.69,1.54,2.45]:ball('brass',0,0,z,.1)
 disk('light',0,0,1.97,.77,.91,.015,n=48,top=.43)
 disk('bulb',0,0,1.51,.71,.018)
 for i in range(32):
  t=i*pi/16
  rod('brass',(.768*cos(t),.768*sin(t),1.52),(.434*cos(t),.434*sin(t),2.42),.012)
 for z,r in [(1.52,.77),(1.57,.75),(2.42,.44)]:ring('brass',0,0,z,r,.024)
def mug():
 disk('teal',0,0,.38,.41,.74,.035,top=.48)
 ring('brass',0,0,.733,.469,.022)
 disk('coffee',0,0,.755,.438,.008,0)
 ring('bronze',0,0,.761,.422,.009)
 ring('teal',.47,0,.405,.234,.061,(90,0,0))
 ring('brass',0,0,.112,.416,.018)
 star('bright',0,-.453,.43,.193,True)
def journal():
 for i in [-1,1]:
  x=i*.912
  box('wine',x,0,.067,1.92,2.57,.134,.062)
  box('pages',x,0,.204,1.82,2.45,.198,.04)
  for j in range(3):box('paper',x,0,.168+j*.044,1.827,2.462,.012,.005)
  box('paper',x,0,.321,1.83,2.453,.056,.024)
  for j in range(10):
   y=.66-.172*j
   box('pages',x,y,.35,1.475,.009,.003,0)
   if i==-1 or j<3:
    points=[]
    for k in range(random.randint(38,54)):
     points.append((x-.71+k*.026,y+random.uniform(.02,.099),.357))
    for k in range(0,len(points),10):line('blue',points[k:k+8],.009)
  star('bronze',x,.958,.353,.116)
  for s in [-1,1]:box('bronze',x+.41*s,.958,.352,.54,.013,.004,0)
 disk('wine',0,0,.151,.127,2.56,.018,(90,0,0))
 box('coral',-.19,-.37,.36,.102,2.22,.016,.005)
 box('brass',-.19,-1.46,.375,.11,.047,.019)
def pen():
 disk('coal',0,0,.89,.085,1.51,.045)
 for z in [.29,.37,1.23,1.28,1.6]:disk('brass',0,0,z,.09,.034)
 disk('bright',0,0,.103,.009,.206,.003,top=.078)
 box('brass',0,-.09,1.38,.037,.024,.37)
def book(title='Journal',color='teal'):
 box('pages',0,0,.22,2.14,2.91,.33,.056)
 for z in [.056,.42]:box(color,0,0,z,2.27,3.04,.11,.054)
 box(color,-1.055,0,.24,.23,3.045,.48,.109)
 for y in [-1.18,-1,1,1.18]:box('brass',-1.06,y,.24,.24,.079,.492,.036)
 box('coral',.68,-1.4,.20,.16,.79,.036)
 for w,h in [(1.77,2.67),(1.68,2.58)]:
  for s in [-1,1]:
   box('brass',.052,s*h/2,.477,w,.016,.008,0);box('brass',.052+s*w/2,0,.477,.016,h,.008,0)
 star('bright',.05,.657,.483,.321)
 typeface('bright',title,.05,-.06,.49,1.47,.64)
 typeface('bright','1961' if title!='Journal' else '✦  ✦  ✦'.replace('✦','•'),.05,-.908,.49,1,.114)
def letter():
 box('paper',0,0,.044,2.17,2.74,.082,.034)
 for i in range(7):box('bronze',0,.74-.187*i,.088,1.61 if i%3 else 1.36,.022,.008,0)
 ring('wine',.594,-.857,.1,.24,.037)
 star('wine',.594,-.857,.11,.163)
 line('blue',[(-.78+.027*i,-.9+random.random()*.165,.097) for i in range(31)],.015)
def calendar(word):
 box('wine',0,0,1,2.32,.32,2,.078)
 box('white',0,-.18,.9,2.21,.084,1.67,.042)
 for x in [-.8,-.4,0,.4,.8]:ring('brass',x,0,1.969,.229,.044,(0,90,0))
 typeface('wine',word,0,-.231,1.22,1.79,.53,True,'SansDisplay-Bold')
 for x in range(7):disk('brass' if x<5 else 'pages',(x-3)*.264,-.24,.467,.084,.03,.007,(90,0,0))
def build():
 B.object.select_all(action='SELECT');B.object.delete()
 parts={'desk':plinth,'snowbase':lambda:plinth(True),'lamp':lamp,'mug':mug,'journal':journal,'pen':pen,'book':book,
        'law':lambda:book('The Law and\nthe Promise','wine'),'letter':letter}
 for name in ['Week 1','Monday','Tuesday','7 nights','Dec 27','Friday','Spring','Thursday','Saturday','June','March','November']:
  parts[name.replace(' ','')]=lambda n=name:calendar(n)
 from stories import add_parts
 add_parts(parts,globals())
 only=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
 for name,create in parts.items():
  if only and name not in only:continue
  random.seed(name);create();export(name)
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
build()
