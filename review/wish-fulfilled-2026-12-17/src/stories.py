"""Story props for the Wish Fulfilled batch (Blender 4.0.2, imported by model.py).

Same conventions as model.py: Z up, viewer at -Y, base of each prop at z=0,
procedural materials only (named colours from model.palette). Each function
builds one prop; model.export() joins and writes assets/<name>.glb.
"""
import random
from math import pi, sin, cos


def add_parts(parts, g):
    box, disk, ball, ring, rod, line = g['box'], g['disk'], g['ball'], g['ring'], g['rod'], g['line']
    typeface, star = g['typeface'], g['star']

    def phone():
        # Smartphone lying flat, screen up (+Z). Three.js adds the live recorder UI on top.
        box('coal', 0, 0, .06, 1.18, 2.34, .12, .1)
        box('black', 0, 0, .115, 1.1, 2.24, .02, .05)
        box('screen', 0, 0, .127, 1.02, 2.12, .006, 0)
        box('slate', -.6, .45, .07, .03, .3, .05, .01)       # volume rocker
        box('brass', .6, .3, .07, .03, .2, .05, .01)         # power key
        disk('black', 0, .98, .128, .045, .006, 0)           # selfie camera

    def stand():
        # Small walnut phone stand: base plus a tilted back rest.
        box('wood', 0, 0, .06, 1.5, .9, .12, .04)
        box('oak', 0, .18, .55, 1.3, .12, 1.0, .03, rot=(-14, 0, 0))
        box('brass', 0, -.28, .15, 1.3, .1, .08, .02)

    def vinyl():
        disk('vinyl', 0, 0, .015, 1.2, .03, .004, n=96)
        for r in [.55, .7, .85, 1.0, 1.12]:
            ring('groove', 0, 0, .031, r, .006)
        disk('wine', 0, 0, .033, .4, .006, 0, n=64)
        ring('brass', 0, 0, .037, .3, .01)
        disk('cream', 0, 0, .037, .045, .01, 0)

    def album():
        # The complete box set: five records in a lidded box, cover on top.
        box('ink', 0, 0, .22, 2.5, 2.5, .44, .05)
        box('night', 0, 0, .46, 2.56, 2.56, .06, .03)
        for k in range(5):
            box('cream', 1.27, -.8 + k * .4, .22, .02, .3, .36, 0)
        ring('gold', 0, .35, .5, .62, .03)
        ring('gold', 0, .35, .5, .44, .015)
        disk('wine', 0, .35, .5, .25, .02, 0)
        star('bright', 0, .35, .52, .3)
        typeface('cream', 'TRISTAN & ISOLDE', 0, -.55, .5, 2.0, .2, False, 'SerifDisplay-Bold')
        typeface('gold', 'COMPLETE  ·  5 RECORDS', 0, -.88, .5, 1.7, .12, False, 'SansDisplay-Bold')

    def shelf():
        # Record-shop shelving, front faces -Y; the top shelf holds one face-out album.
        W, D = 3.6, .7
        box('edge', 0, .3, 2.1, W, .08, 4.2, .02)            # back panel
        for s in [-1, 1]:
            box('wood', s * W / 2, 0, 2.1, .12, D, 4.2, .03)
        for z in [.1, 1.4, 2.7, 4.0]:
            box('oak', 0, 0, z, W, D, .1, .02)
        random.seed('shelf')
        cols = ['wine', 'teal', 'cream', 'clay', 'blue', 'plum', 'moss', 'gold', 'slate', 'coral']
        for z in [.15, 1.45]:
            x = -W / 2 + .18
            while x < W / 2 - .25:
                w = random.uniform(.05, .09)
                h = random.uniform(.95, 1.15)
                box(random.choice(cols), x + w / 2, 0, z + h / 2, w, .62, h, .005)
                x += w + .012
        # top shelf: a few sleeves on the left, the album face-out on the right
        x = -W / 2 + .18
        for i in range(9):
            w = .07
            box(random.choice(cols), x + w / 2, 0, 2.75 + .5, w, .62, 1.0, .005)
            x += w + .012
        box('ink', .75, .05, 3.3, 1.2, .1, 1.2, .02, rot=(-8, 0, 0))
        ring('gold', .75, -.04, 3.33, .34, .02, (90, 0, 0))
        disk('wine', .75, -.03, 3.33, .16, .02, 0, rot=(90, 0, 0))
        typeface('cream', 'RECORDS', 0, -.36, 4.35, 1.8, .32, True, 'SerifDisplay-Bold')
        box('night', 0, -.33, 4.35, 2.2, .04, .5, .02)

    def counter():
        box('wood', 0, 0, .55, 2.6, .9, 1.1, .04)
        box('oak', 0, 0, 1.13, 2.75, 1.0, .08, .03)
        box('slate', .75, .1, 1.35, .7, .5, .36, .04)       # register
        box('wave', .75, -.16, 1.45, .5, .02, .12, 0)
        box('cream', -.6, -.1, 1.18, .8, .55, .02, .01)      # order pad

    def person(c1, c2):
        def f():
            disk(c1, 0, 0, .65, .42, 1.3, .1, top=.26)
            ball(c2, 0, 0, 1.55, .27)
            disk(c1, 0, 0, 1.25, .3, .12, .04)
        return f

    def cottage():
        # Country house in snow: lit windows, chimney, two pines.
        box('cream', 0, 0, .7, 2.4, 1.6, 1.4, .03)
        for s in [-1, 1]:
            box('wine', 0, s * .46, 1.68, 2.62, 1.12, .1, .02, rot=(s * -38, 0, 0))
            box('snow', 0, s * .47, 1.74, 2.62, 1.0, .03, .01, rot=(s * -38, 0, 0))
        # gable fill
        for x in [-1.2, 1.2]:
            for k in range(6):
                box('cream', x * .995, 0, 1.42 + k * .1, .04, 1.5 - k * .26, .1, 0)
        box('brick', .75, .3, 2.0, .26, .26, .8, .02)
        for x in [-.7, .6]:
            box('window', x, -.81, .85, .42, .03, .5, 0)
            box('wood', x, -.83, .85, .5, .02, .06, 0)
            box('wood', x, -.83, .85, .06, .02, .58, 0)
        box('wood', -.02, -.81, .5, .4, .04, 1.0, .01)
        box('window', -.02, -.83, .9, .2, .01, .12, 0)
        for x, y, s in [(-1.75, .2, 1.0), (1.8, .4, .8)]:
            disk('wood', x, y, .15 * s, .07, .3 * s, 0, n=8)
            for k, (r, z) in enumerate([(.55, .6), (.45, 1.0), (.32, 1.38)]):
                disk('pine', x, y, z * s, r * s, .55 * s, .02, n=12, top=.02)
                disk('snow', x, y, z * s + .2 * s, r * s * .5, .12 * s, .01, n=12, top=.02)

    def apartment():
        # City block: tall, grid of windows, some lit.
        box('slate', 0, 0, 1.9, 2.0, 1.4, 3.8, .03)
        box('night', 0, 0, 3.85, 2.1, 1.5, .1, .02)
        random.seed('apartment')
        for r in range(6):
            for c in range(4):
                lit = (r, c) in [(1, 2), (3, 0), (4, 3), (2, 1), (5, 2)]
                box('window' if lit else 'ink', -.66 + c * .44, -.71, .75 + r * .52, .26, .03, .3, 0)
        box('wood', 0, -.72, .3, .5, .04, .6, .01)
        box('brass', 0, -.75, .66, .7, .05, .05, 0)
        box('snow', 0, 0, 3.92, 2.05, 1.45, .04, .01)

    def ranch():
        # One-story house.
        box('stone', 0, 0, .45, 3.2, 1.5, .9, .03)
        for s in [-1, 1]:
            box('roof', 0, s * .42, 1.05, 3.45, .95, .08, .02, rot=(s * -24, 0, 0))
            box('snow', 0, s * .43, 1.1, 3.45, .85, .025, .01, rot=(s * -24, 0, 0))
        for x in [-1.1, -.45, .9]:
            box('window', x, -.76, .5, .4, .03, .36, 0)
        box('wood', .25, -.76, .38, .36, .04, .72, .01)
        for x in [-1.6, 1.6]:
            box('stone', x, 0, 1.1, .02, 1.2, .25, 0)

    def oldhouse():
        # Two-story house at night with a SOLD sign on the lawn.
        box('brick', 0, 0, 1.15, 2.2, 1.6, 2.3, .03)
        for s in [-1, 1]:
            box('roof', 0, s * .45, 2.58, 2.4, 1.15, .1, .02, rot=(s * -40, 0, 0))
            box('snow', 0, s * .46, 2.64, 2.4, 1.0, .03, .01, rot=(s * -40, 0, 0))
        for x in [-1.1, 1.1]:
            for k in range(7):
                box('brick', x * .995, 0, 2.3 + k * .1, .04, 1.55 - k * .22, .1, 0)
        for x in [-.55, .55]:
            for z in [.75, 1.7]:
                box('ink', x, -.81, z, .4, .03, .5, 0)
                box('cream', x, -.83, z - .28, .5, .04, .05, 0)
        box('wood', 0, -.81, .5, .4, .04, .95, .01)
        # sign
        box('wood', 1.75, -1.1, .55, .06, .06, 1.1, .01)
        box('cream', 1.75, -1.12, .95, .95, .05, .5, .02)
        box('red', 1.75, -1.15, .95, .85, .02, .38, .01)
        typeface('white', 'SOLD', 1.75, -1.17, .95, .7, .26, True, 'SansDisplay-Bold')

    def bed():
        box('wood', 0, 0, .25, 2.2, 3.2, .3, .04)
        box('wood', 0, 1.62, .7, 2.3, .14, 1.4, .05)
        box('white', 0, .05, .52, 2.05, 3.0, .26, .1)
        box('teal', 0, -.45, .7, 2.12, 2.1, .14, .08)
        box('frost', 0, .55, .72, 2.14, .25, .16, .05)
        for x in [-.5, .5]:
            box('cream', x, 1.18, .8, .8, .5, .2, .1)

    def telegram():
        box('cream', 0, 0, .02, 2.8, 1.9, .04, .01)
        box('gold', 0, .72, .045, 2.5, .2, .004, 0)
        typeface('night', 'TELEGRAM', 0, .72, .05, 1.4, .14, False, 'SansDisplay-Bold')
        typeface('night', 'HOUSE SOLD', 0, .15, .05, 2.2, .3, False, 'SansDisplay-Bold')
        typeface('night', 'MIDNIGHT LAST', 0, -.3, .05, 2.2, .3, False, 'SansDisplay-Bold')
        for i in range(3):
            box('stone', -.3 + i * .25, -.72, .045, .18, .05, .004, 0)
        box('stone', .6, -.72, .045, .7, .05, .004, 0)

    def quiz():
        # Offer card: the free Imaginal Act quiz, tied with a ribbon.
        box('cream', 0, 0, .04, 3.0, 2.0, .08, .06)
        box('night', 0, .62, .085, 2.84, .62, .01, .02)
        typeface('gold', 'IMAGINAL ACT', .14, .62, .095, 2.05, .26, False, 'SerifDisplay-Bold')
        typeface('night', 'FREE QUIZ', .14, .02, .09, 1.6, .34, False, 'SansDisplay-Bold')
        typeface('wine', 'choose your scene', .14, -.42, .09, 1.5, .17, False, 'SerifDisplay-Italic')
        box('coral', -1.3, 0, .1, .16, 2.04, .04, .01)      # ribbon clear of the lettering
        ring('coral', -1.48, -.68, .14, .16, .045, (0, 0, 30))
        ring('coral', -1.12, -.68, .14, .16, .045, (0, 0, -30))
        ball('wine', -1.3, -.68, .16, .075)
        for k in range(3):
            disk('gold', .3 + k * .45, -.75, .09, .12, .02, 0)

    def train():
        box('night', 0, 0, .75, 4.2, 1.1, 1.1, .08)
        box('wine', 0, 0, .3, 4.2, 1.12, .2, .03)
        box('roof', 0, 0, 1.38, 4.3, 1.0, .16, .08)
        for i in range(7):
            box('window', -1.65 + i * .55, -.56, .9, .38, .03, .36, .03)
        for x in [-1.4, 1.4]:
            for s in [-1, 1]:
                ring('coal', x + s * .33, -.5, .14, .14, .04, (90, 0, 0))
        for s in [-1, 1]:
            box('stone', 0, s * .4, .01, 5.0, .06, .04, 0)
        for i in range(11):
            box('wood', -2.4 + i * .48, 0, -.01, .12, 1.1, .03, 0)

    def bridge():
        # Bridge of incident: arched span of planks with two lanterns.
        n = 17
        for i in range(n):
            u = i / (n - 1)
            x = -2.4 + 4.8 * u
            z = .15 + .9 * sin(pi * u)
            a = cos(pi * u) * 38
            box('oak', x, 0, z, .26, 1.1, .08, .02, rot=(0, -a, 0))
        for s in [-1, 1]:
            pts = [(-2.4 + 4.8 * i / 16, s * .55, .55 + .9 * sin(pi * i / 16)) for i in range(17)]
            line('brass', pts, .02)
            for i in range(0, 17, 4):
                rod('wood', (pts[i][0], s * .55, pts[i][2] - .45), pts[i], .025)
        for x in [-2.4, 2.4]:
            box('stone', x, 0, .08, .5, 1.3, .16, .03)
            rod('brass', (x, -.62, 0), (x, -.62, .9), .025)
            ball('window', x, -.62, .98, .09)

    def gift():
        box('wine', 0, 0, .45, 1.3, 1.3, .9, .04)
        box('wine', 0, 0, .95, 1.4, 1.4, .18, .04)
        box('gold', 0, 0, .55, .2, 1.42, 1.06, .01)
        box('gold', 0, 0, .55, 1.42, .2, 1.06, .01)
        ring('gold', -.2, 0, 1.2, .2, .05, (90, 0, 25))
        ring('gold', .2, 0, 1.2, .2, .05, (90, 0, -25))

    def keys():
        # House keys on a brass ring, lying flat: "the keys already in your pocket".
        ring('brass', 0, 0, .04, .42, .035)
        for k, (ang, col) in enumerate([(-25, 'brass'), (35, 'stone')]):
            a = ang * pi / 180
            cx, cy = sin(a) * .42, -cos(a) * .42
            dx, dy = sin(a), -cos(a)
            disk(col, cx + dx * .28, cy + dy * .28, .04, .26, .06, .01)         # bow
            disk('night', cx + dx * .28, cy + dy * .28, .072, .07, .02, 0)      # bow hole
            rod(col, (cx + dx * .5, cy + dy * .5, .04), (cx + dx * 1.55, cy + dy * 1.55, .04), .07)  # shank
            for j in range(3):
                t = 1.0 + j * .18
                px, py = cx + dx * t, cy + dy * t
                box(col, px + dy * .12, py - dx * .12, .04, .12, .12, .07, .01, rot=(0, 0, ang))  # bit teeth
        box('wine', .1, .62, .03, .55, .32, .05, .04, rot=(0, 0, 12))           # leather tag
        ring('brass', .1, .45, .04, .06, .015)

    new = {
        'keys': keys,
        'phone': phone, 'stand': stand, 'vinyl': vinyl, 'album': album, 'shelf': shelf,
        'counter': counter, 'fb': person('blue', 'cream'), 'salesman': person('wine', 'cream'),
        'woman': person('plum', 'cream'), 'cottage': cottage, 'apartment': apartment,
        'ranch': ranch, 'oldhouse': oldhouse, 'bed': bed, 'telegram': telegram, 'quiz': quiz,
        'train': train, 'bridge': bridge, 'gift': gift,
    }
    parts.update(new)
