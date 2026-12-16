# Pip, the example Aquaris buddy: a little pixel-art axolotl, 32x32, facing right.
# Writes pip/ (the zip layout) and pip.zip. Usage: python make_pip.py
import math
from PIL import ImageOps
from pixel import Frame, cyc, export

PAL = {
    "O": (74, 31, 51), "B": (244, 154, 193), "L": (255, 208, 227), "S": (215, 115, 156),
    "G": (226, 69, 122), "g": (168, 44, 88), "E": (26, 15, 23), "W": (255, 255, 255),
    "C": (255, 122, 168), "M": (122, 43, 72), "b": (150, 215, 245), "w": (220, 245, 255),
}

def pip(by=0, hx=0, lean=0, squash=0, legs=((0, 0), (0, 0)), sit=False, tail=0, gill=0,
        eyes="open", look=0, mouth="smile", paws=(), sweat=False, bubble=0, tuck=False):
    """One frame. paws = short front legs used as hands: [(dx, dy), ...] from the shoulder,
    each 4px at most, so they stay little stubs instead of long arms."""
    f = Frame()
    hy, bcy = 14 + by + squash, 25 + by + squash // 2
    for i in range(7):   # tail
        t = i / 6
        f.ellipse(11 - t * 8 + lean * -0.5, bcy + 1 - t * (2 + tail * 2) + math.sin(t * 3) * tail, 3 - t * 1.6, 2.6 - t * 1.4)
    ground = 31
    (fdx, fl), (bdx, bl) = legs
    f.ellipse(15.5 + lean, bcy, 7, 4.3 - squash * .3)          # body
    if sit:   # sitting on an edge: legs hang over it and swing
        for lx, d in ((19, fdx), (12, bdx)):
            f.line(lx, bcy + 2, lx + d, ground - 1, "B", 2); f.put(lx + d + 1, ground - 1, "B")
    else:     # two chunky legs with a rounded foot
        for lx, d, ll in ((18, fdx, fl), (11, bdx, bl)):
            yb = ground - 1 - ll - (2 if tuck else 0)
            for y in range(bcy + 1, yb + 1):
                for x in range(3): f.put(lx + d + lean + x, y, "B", True)
            f.put(lx + d + lean + 3, yb, "B", True)
    hcx = 17 + hx + lean
    for k, (sx, sy, ex, ey) in enumerate([(-7, -3, -11, -7), (-8, 0, -12, -1), (-7, 3, -10, 6)]):   # gills
        w = gill if k != 1 else -gill
        f.line(hcx + sx, hy + sy, hcx + ex + w * .5, hy + ey + w, "G", 2, False); f.put(hcx + ex + w * .5, hy + ey + w, "g")
    for k, (sx, sy, ex, ey) in enumerate([(6, -4, 9, -8), (7, -1, 11, -3)]):
        w = gill if k else -gill
        f.line(hcx + sx, hy + sy, hcx + ex + w * .5, hy + ey + w, "G", 2, False); f.put(hcx + ex + w * .5, hy + ey + w, "g")
    f.ellipse(hcx, hy, 8.3, 6.6)                                # head
    sx, sy = 19 + lean, bcy                                     # the front shoulder, low on the body
    for dx, dy in paws:
        f.limb(sx, sy, sx + dx, sy + dy)
    ex0, ey0 = hcx + 1 + look, hy - 1                           # face
    for x0 in (ex0, ex0 + 4):
        if eyes == "open":
            for dy in range(3):
                for dx in range(2): f.put(x0 + dx, ey0 + dy, "E")
            f.put(x0, ey0, "W")
        elif eyes == "happy":
            f.put(x0, ey0 + 1, "E"); f.put(x0 + 1, ey0, "E"); f.put(x0 + 2, ey0 + 1, "E")
        elif eyes == "squeeze":
            f.put(x0, ey0, "E"); f.put(x0 + 1, ey0 + 1, "E"); f.put(x0, ey0 + 2, "E")
        else:
            f.put(x0, ey0 + 2, "E"); f.put(x0 + 1, ey0 + 2, "E")
    f.put(hcx - 1 + look, hy + 2, "C"); f.put(ex0 + 7, hy + 2, "C")
    mx = hcx + 2 + look
    if mouth == "smile":
        f.put(mx, hy + 3, "M"); f.put(mx + 1, hy + 4, "M"); f.put(mx + 2, hy + 4, "M"); f.put(mx + 3, hy + 3, "M")
    elif mouth == "o":
        for p in ((mx + 1, hy + 3), (mx + 2, hy + 3), (mx + 1, hy + 4), (mx + 2, hy + 4)): f.put(*p, "E")
    elif mouth == "yawn":
        for y in range(3):
            for x in range(3): f.put(mx + x, hy + 3 + y, "E")
        f.put(mx + 1, hy + 5, "G")
    elif mouth == "grit":
        for x in range(4): f.put(mx + x, hy + 4, "M")
    elif mouth == "bite":   # teeth clamped on something above
        for x in range(4): f.put(mx + x, hy + 3, "W")
        for x in range(4): f.put(mx + x, hy + 4, "M")
    if sweat: f.put(hcx + 8, hy - 6, "w"); f.put(hcx + 8, hy - 5, "b"); f.put(hcx + 9, hy - 5, "b")
    if bubble:
        r = bubble; cx, cy = mx + 4 + r, hy + 3 - r
        for a in range(0, 360, 8): f.put(cx + math.cos(math.radians(a)) * r, cy + math.sin(math.radians(a)) * r, "b")
        f.put(cx - r / 2, cy - r / 2, "W")
    return f.image(PAL)

legcyc = lambda a, r=2, up=1.2, k=0: ((round(r * math.sin(a)) + k, max(0, round(up * math.cos(a)))), (round(-r * math.sin(a)) + k, max(0, round(-up * math.cos(a)))))
A = {}
A["idle"] = [pip(by=[0, 0, 1, 1, 0, 0][i], gill=[0, 1, 1, 0, -1, 0][i], eyes="shut" if i == 5 else "open") for i in range(6)]
A["walk"] = cyc(6, lambda i, a: pip(by=-1 if i in (1, 4) else 0, tail=round(math.sin(a)), gill=round(math.sin(a)), legs=legcyc(a, up=1.6)))
A["run"] = cyc(6, lambda i, a: pip(by=-2 if i in (1, 4) else -1, hx=1, lean=1, tail=-1, gill=-1, mouth="o", legs=legcyc(a, r=3, up=2.5)))
A["jump"] = [pip(squash=2, legs=((1, 0), (-1, 0)), eyes="shut", mouth="grit"),
             pip(by=-2, mouth="o", paws=[(3, -2)]),
             pip(by=-3, tuck=True, mouth="o", gill=-1, paws=[(4, -3)]),
             pip(by=-1, gill=1, paws=[(4, 1)]),
             pip(squash=2, legs=((1, 0), (-1, 0)))]
A["sit"] = [pip(by=-2, sit=True, legs=((d, 0), (-d, 0)), eyes="shut" if i == 3 else "open", gill=[0, 1, 0, -1][i]) for i, d in enumerate([0, 1, 0, -1])]
A["idle-break-1"] = [pip(), pip(eyes="shut", mouth="o"), pip(by=-1, squash=-1, eyes="shut", mouth="yawn", gill=-1),
                     pip(by=-2, squash=-1, eyes="shut", mouth="yawn", gill=-1, paws=[(3, -1)]), pip(eyes="shut", mouth="o"), pip()]
A["idle-break-2"] = [pip(eyes="happy", paws=[(4, -3 - (i % 2))], gill=i % 2) for i in range(6)]       # a little wave
A["idle-break-3"] = [pip(look=l) for l in (0, -1, -2, -2, 0, 1, 1, 0)]
A["idle-break-4"] = [pip(mouth="o", bubble=b) for b in (0, 1, 2, 3, 4)] + [pip(eyes="happy"), pip(eyes="happy"), pip()]
# Dragging. Pip grabs with its teeth (it has no long arms): the window's edge sits in its mouth.
# drag-right: pulling a window toward the right. Pip faces the window (on its left), bites the edge and
# walks backwards to the right. Aquaris mirrors it for drag-left. (Drawn facing right, then flipped.)
back = lambda frames: [ImageOps.mirror(im) for im in frames]
A["drag-right"] = back(cyc(6, lambda i, a: pip(lean=-2, hx=2, mouth="bite", eyes="squeeze" if i % 3 == 0 else "open", sweat=i < 3, gill=1, tail=1, legs=legcyc(a, k=-1))))
A["drag-up-right"] = back(cyc(6, lambda i, a: pip(lean=-2, hx=2, by=1, mouth="bite", gill=-1, sweat=i % 3 == 0, legs=legcyc(a, up=1.6, k=-1))))
A["drag-down-right"] = back(cyc(6, lambda i, a: pip(lean=-2, hx=2, by=-1, squash=1, mouth="bite", gill=1, sweat=i % 3 == 0, legs=legcyc(a, k=-1))))
A["drag-up"] = [pip(by=-4, tuck=True, legs=((i % 2, i % 2), (-(i % 2), 1 - i % 2)), mouth="bite", gill=-1, sweat=i % 4 == 0) for i in range(6)]
A["drag-down"] = [pip(by=3, sit=True, legs=((d, 0), (-d, 0)), mouth="bite", gill=1, eyes="squeeze" if i == 2 else "open") for i, d in enumerate([1, 0, -1, 0, 1, 0])]

FPS = {"idle": 5, "walk": 10, "run": 14, "jump": 10, "sit": 4, "idle-break-1": 6, "idle-break-2": 8, "idle-break-3": 5,
       "idle-break-4": 6, "drag-right": 9, "drag-up-right": 9, "drag-down-right": 9, "drag-up": 7, "drag-down": 6}
# where the window's edge is held, in sprite pixels: the mouth (x of the teeth, y of the bite)
flipx = lambda p: [31 - p[0], p[1]]
MOUTH = lambda lean, hx, by, squash=0: [17 + hx + lean + 2 + 3, 14 + by + squash + 3]
export("pip", A, {"name": "Pip", "by": "Aquaris", "about": "A small axolotl. Sits on your windows, and sometimes drags them about with its teeth.",
       "mood": "cheeky", "scale": 3, "speed": 1, "seat": 24, "fps": FPS,
       "hold": {"drag-right": flipx(MOUTH(-2, 2, 0)), "drag-up-right": flipx(MOUTH(-2, 2, 1)), "drag-down-right": flipx(MOUTH(-2, 2, -1, 1)),
                "drag-up": MOUTH(0, 0, -4), "drag-down": MOUTH(0, 0, 3)}}, zipname="pip.zip")
print("pip ok")
