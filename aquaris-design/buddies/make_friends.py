# Four more buddies for the store mockup, each its own animal (not a recolour of Pip):
# Onyx the cat, Moss the frog, Glimmer the jellyfish and Sunny the chick. Same 32x32 pixel style.
# Each only has the animations that suit it: a buddy with no drag frames simply never drags.
import math
from pixel import Frame, cyc, export

S = math.sin
# ======================= Onyx: a black cat (cheeky: pushes windows, like cups off a table) =======================
CAT = {"O": (14, 14, 20), "B": (58, 58, 76), "L": (98, 98, 122), "S": (36, 36, 50), "E": (8, 8, 10), "Y": (186, 232, 96),
       "P": (240, 140, 170), "W": (255, 255, 255), "w": (210, 210, 230)}
def cat(by=0, hx=0, hy=0, tail=0, legs=(0, 0), lift=(0, 0), eyes="open", stretch=0, lick=False, sit=False, mouth=False, crouch=0, look=0):
    f = Frame(); g = 31
    bcy = 23 + by + crouch
    # tail: an S curve up from the back
    pts = [(7, bcy - 1), (5, bcy - 4), (4 + tail * .5, bcy - 8), (5 + tail, bcy - 11), (7 + tail * 1.5, bcy - 12)]
    if stretch: pts = [(7, bcy - 3), (5, bcy - 7), (6, bcy - 11), (8, bcy - 13), (10, bcy - 13)]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]): f.line(x0, y0, x1, y1, "B", 2)
    # far legs
    a, b2 = legs; la, lb = lift
    if not sit:
        for x, d, l in ((20, -a, lb), (9, -b2, la)): f.rect(x + d, bcy + 2, 2, g - (bcy + 2) - l, "S", False)
    # body (a stretch pushes the back end up)
    f.ellipse(14, bcy - stretch * .5, 8, 4 - crouch * .3)
    if stretch: f.ellipse(9, bcy - stretch - 1, 5, 3.6)
    # near legs
    if sit:
        for x, d in ((19, a), (9, b2)): f.line(x, bcy + 2, x + d, g - 1, "B", 2)
    else:
        for x, d, l in ((18, a, la), (7, b2, lb)):
            f.rect(x + d, bcy + 2, 2, g - (bcy + 2) - l, "B", True); f.put(x + d + 2, g - 1 - l, "B", True)
    # head and ears
    hcx, hcy = 23 + hx, 17 + by + hy + crouch + stretch * .7
    f.poly([(hcx - 4.5, hcy - 2), (hcx - 3.5, hcy - 8), (hcx - .5, hcy - 4)], "B")
    f.poly([(hcx + .5, hcy - 4), (hcx + 3.5, hcy - 8), (hcx + 4.5, hcy - 1.5)], "B")
    f.ellipse(hcx, hcy, 5.6, 4.8)
    f.dot(hcx - 3.4, hcy - 5, "P"); f.dot(hcx + 3, hcy - 5, "P")
    ex = hcx - 1 + look
    for x0 in (ex - 1, ex + 2.5):
        if eyes == "open":
            f.dot(x0, hcy - 1, "Y"); f.dot(x0 + 1, hcy - 1, "Y"); f.dot(x0, hcy, "Y"); f.dot(x0 + 1, hcy, "E")
        elif eyes == "happy": f.dot(x0, hcy, "Y"); f.dot(x0 + 1, hcy - 1, "Y")
        else: f.dot(x0, hcy, "w"); f.dot(x0 + 1, hcy, "w")
    f.dot(hcx + 4, hcy + 1, "P")
    if mouth: f.dot(hcx + 3, hcy + 3, "P"); f.dot(hcx + 4, hcy + 3, "P")
    for k in (-1, 1): f.dot(hcx + 6, hcy + 1 + k, "w")    # whiskers
    if lick: f.limb(hcx - 1, bcy, hcx + 2, hcy + 3, 2)   # a paw up to the mouth
    return f.image(CAT)

C = {}
C["idle"] = [cat(tail=t, eyes="shut" if i == 5 else "open") for i, t in enumerate([0, 1, 2, 2, 1, 0])]
C["walk"] = cyc(8, lambda i, a: cat(tail=round(S(a)), legs=(round(2 * S(a)), round(-2 * S(a))), lift=(max(0, round(S(a + 1.6))), max(0, round(-S(a + 1.6)))), by=-(i % 4 == 1)))
C["run"] = cyc(6, lambda i, a: cat(tail=-1, hx=1, by=-1 if i % 3 else 0, legs=(round(3 * S(a)), round(-3 * S(a))), lift=(max(0, round(2 * S(a + 1.6))), max(0, round(-2 * S(a + 1.6))))))
C["jump"] = [cat(crouch=2, eyes="happy"), cat(by=-2, legs=(2, -2), lift=(2, 0)), cat(by=-3, legs=(1, -1), lift=(3, 3), tail=2), cat(by=-1, legs=(2, -1), lift=(0, 2)), cat(crouch=2)]
C["sit"] = [cat(by=-2, sit=True, legs=(d, -d), tail=t, eyes="shut" if i == 3 else "open") for i, (d, t) in enumerate([(0, 0), (1, 1), (0, 2), (-1, 1)])]
C["idle-break-1"] = [cat(), cat(lick=True, eyes="shut"), cat(lick=True, eyes="shut", hy=1), cat(lick=True, eyes="shut"), cat(lick=True, eyes="shut", hy=1), cat()]   # lick a paw
C["idle-break-2"] = [cat(stretch=s, eyes="shut" if s > 1 else "open", mouth=s > 2) for s in (0, 1, 2, 3, 3, 3, 2, 1, 0)]                       # a big stretch
C["idle-break-3"] = [cat(look=l, tail=t) for l, t in ((0, 0), (-1, 1), (-2, 2), (-2, 2), (0, 1), (1, 0), (1, -1), (0, 0))]                     # look around
C["drag-right"] = cyc(6, lambda i, a: cat(crouch=1, hx=1, hy=2, tail=-1, eyes="happy" if i % 3 == 0 else "open", legs=(round(2 * S(a)) - 1, round(-2 * S(a)) - 1), lift=(max(0, round(S(a + 1.6))), max(0, round(-S(a + 1.6))))))
export("onyx", C, {"name": "Onyx", "by": "inkpot", "about": "A black cat. Pushes windows off the edge, like cups off a table.", "mood": "cheeky",
       "scale": 3, "speed": 1.1, "seat": 25, "fps": {"idle": 5, "walk": 10, "run": 14, "jump": 10, "sit": 4, "idle-break-1": 6, "idle-break-2": 7, "idle-break-3": 5, "drag-right": 8},
       "hold": {"drag-right": [30, 19]}, "push": True})

# ======================= Moss: a frog (calm: hops about, catches flies, never moves windows) =======================
FROG = {"O": (30, 50, 22), "B": (112, 172, 80), "L": (162, 212, 112), "S": (74, 124, 52), "Y": (218, 230, 156), "E": (10, 12, 8), "W": (255, 255, 255),
        "R": (232, 96, 116), "M": (40, 66, 30), "F": (60, 60, 60)}
def frog(by=0, squash=0, puff=0, eyes="open", leap=0, tongue=0, fly=None, look=0, wide=0):
    f = Frame(); g = 31
    cy = 23 + by + squash
    # back legs folded at the sides (stretched out behind when leaping)
    if leap:
        f.line(9, cy + 2, 3, g - 1 + min(0, by), "B", 3); f.line(23, cy + 2, 27, g - 1 + min(0, by), "S", 2, False)
    else:
        f.ellipse(8, cy + 3, 4.5, 3.4); f.ellipse(25, cy + 3, 4.2, 3.2, "S", False)
    f.ellipse(16.5, cy, 10 + wide, 6 - squash * .5)                  # body
    f.ellipse(17, cy + 2.5 + squash * .2, 6 + wide * .5, 3, "Y", False)   # belly
    for ex in (10, 22):                                             # big eye bumps on top
        f.ellipse(ex, cy - 6.5 + squash * .5, 4.2, 4)
    for ex in (10, 22):
        e, ey = round(ex + look * .5) - 1, round(cy - 7.5 + squash * .5)
        if eyes == "open":
            for dx in range(3):
                for dy in range(3): f.dot(e + dx, ey + dy, "W")
            for dx in range(2):
                for dy in range(2): f.dot(e + dx + (1 if look > 0 else 0), ey + dy + 1, "E")
        else:
            for dx in range(3): f.dot(e + dx, ey + 2, "M")
    for x in range(12, 23): f.dot(x, cy + (1 if x in (12, 22) else 0) - 1, "M")       # the wide smile
    if puff: f.ellipse(17, cy + 4, 2 + puff, 1 + puff * .7, "Y", False)                  # throat
    for x in (13, 20): f.rect(x, g - 1 - max(0, -by) if not leap else cy + 4, 3, 1 if not leap else 2, "B")   # front feet
    if tongue:
        for x in range(23, 23 + tongue): f.dot(x, cy, "R")
        f.dot(23 + tongue, cy - 1, "R"); f.dot(23 + tongue, cy, "R")
    if fly:
        fx, fy = fly; f.dot(fx, fy, "F"); f.dot(fx - 1, fy - 1, "W"); f.dot(fx + 1, fy - 1, "W")
    return f.image(FROG)

F = {}
F["idle"] = [frog(puff=p, eyes="shut" if i == 6 else "open") for i, p in enumerate([0, 1, 2, 2, 1, 0, 0, 0])]
F["walk"] = [frog(squash=1), frog(by=-2, leap=1), frog(by=-4, leap=1), frog(by=-2, leap=1), frog(squash=1), frog()]      # little hops
F["run"] = [frog(squash=2), frog(by=-4, leap=1), frog(by=-6, leap=1), frog(by=-3, leap=1), frog(squash=2)]
F["jump"] = [frog(squash=2, eyes="shut"), frog(by=-3, leap=1), frog(by=-5, leap=1), frog(by=-2, leap=1), frog(squash=2)]
F["sit"] = [frog(by=-3, puff=p) for p in (0, 1, 2, 1)]
F["idle-break-1"] = [frog(fly=(29, 12)), frog(look=2, fly=(28, 14)), frog(look=2, fly=(29, 17)), frog(tongue=4, fly=(28, 22)), frog(tongue=7), frog(tongue=3), frog(eyes="shut", puff=1), frog(eyes="shut", puff=2), frog()]   # catch a fly
F["idle-break-2"] = [frog(puff=p, wide=w) for p, w in ((0, 0), (2, 0), (4, 1), (5, 1), (4, 1), (2, 0), (0, 0))]        # a big croak
F["idle-break-3"] = [frog(look=l) for l in (0, -2, -3, -3, 0, 2, 3, 3, 0)]
export("moss", F, {"name": "Moss", "by": "greenbyte", "about": "A frog. Hops along the dock and catches the odd fly. Never moves your windows.", "mood": "calm",
       "scale": 3, "speed": .8, "seat": 27, "fps": {"idle": 5, "walk": 9, "run": 12, "jump": 10, "sit": 4, "idle-break-1": 8, "idle-break-2": 7, "idle-break-3": 5}, "hold": {}})

# ======================= Glimmer: a jellyfish (calm: floats, glows, naps on title bars) =======================
JELLY = {"O": (40, 70, 150), "B": (156, 202, 250), "L": (218, 238, 255), "S": (112, 158, 230), "T": (196, 156, 244), "t": (142, 110, 214),
         "E": (24, 30, 70), "W": (255, 255, 255), "C": (250, 172, 214), "Z": (120, 140, 200)}
def jelly(by=0, pulse=0, wave=0, trail=0, eyes="open", spark=0, droop=0, zz=0, look=0):
    f = Frame()
    top = 5 + by + pulse
    w = 9.5 - pulse * .6
    # tentacles: wavy lines hanging from the bell
    for k, x0 in enumerate((10, 13, 16, 19, 22)):
        col = "T" if k % 2 == 0 else "t"
        pts = []
        L = 10 - abs(k - 2) - droop * 2
        for j in range(L + 1):
            yy = top + 12 + j
            xx = x0 + (x0 - 16) * pulse * .15 - trail * j * .35 + S(j * .8 + wave + k) * (1 if j > 1 else 0)
            pts.append((xx, yy))
        for (x1, y1), (x2, y2) in zip(pts, pts[1:]): f.line(x1, y1, x2, y2, col, 1, False)
    # the bell: a dome with a scalloped rim
    f.ellipse(16, top + 8, w, 8 - pulse * .4)
    for y in range(int(top + 12), 32):
        for x in range(32): f.px.pop((x, y), None) if (x, y) in f.body else None
    for k in range(5):
        f.ellipse(16 - w + 2 + k * (w * 2 - 4) / 4, top + 11.5, 2.2, 1.6)
    for x, y in ((12, top + 3), (13, top + 2), (14, top + 2)): f.dot(x, y, "W")      # shine
    ey = top + 8
    for x0 in (14 + look, 18 + look):
        if eyes == "open": f.dot(x0, ey, "E"); f.dot(x0, ey + 1, "E"); f.dot(x0 + 1, ey, "E"); f.dot(x0 + 1, ey + 1, "E"); f.dot(x0, ey, "W")
        else: f.dot(x0, ey + 1, "E"); f.dot(x0 + 1, ey + 1, "E")
    f.dot(13 + look, ey + 2, "C"); f.dot(21 + look, ey + 2, "C")
    f.dot(16 + look, ey + 2, "E"); f.dot(17 + look, ey + 2, "E")
    if spark:
        for k in range(6):
            a = k / 6 * math.tau + spark * .6
            r = 11 + spark
            f.dot(16 + math.cos(a) * r, top + 8 + math.sin(a) * r * .8, "W")
    if zz:
        for k in range(zz): f.dot(25 + k * 2, top - k * 2, "Z"); f.dot(26 + k * 2, top - k * 2, "Z"); f.dot(25 + k * 2, top + 1 - k * 2, "Z"); f.dot(26 + k * 2, top + 1 - k * 2, "Z")
    return f.image(JELLY)

J = {}
J["idle"] = [jelly(by=b, pulse=p, wave=i * .8) for i, (b, p) in enumerate([(0, 0), (-1, 1), (-2, 2), (-2, 1), (-1, 0), (0, 0)])]
J["walk"] = [jelly(by=b, pulse=p, wave=i, trail=1) for i, (b, p) in enumerate([(0, 0), (-1, 1), (-2, 2), (-1, 1), (0, 0), (0, 0)])]
J["run"] = [jelly(by=b, pulse=p, wave=i * 1.4, trail=2) for i, (b, p) in enumerate([(0, 0), (-2, 2), (-3, 2), (-1, 0)])]
J["jump"] = [jelly(pulse=2), jelly(by=-2, pulse=1, trail=-1), jelly(by=-3, trail=-2), jelly(by=-2, pulse=1), jelly(pulse=2)]
J["sit"] = [jelly(by=4, droop=1, pulse=1, wave=i, eyes="shut" if i == 3 else "open") for i in range(4)]
J["idle-break-1"] = [jelly(spark=s, wave=s) for s in (1, 2, 3, 4, 5)] + [jelly(), jelly()]                       # a glow
J["idle-break-2"] = [jelly(by=2, droop=1, eyes="shut", zz=z, wave=z) for z in (0, 1, 2, 3, 3, 2, 1, 0)]          # a little nap
J["idle-break-3"] = [jelly(look=l, wave=i) for i, l in enumerate((0, -1, -2, -2, 0, 1, 2, 2, 0))]
export("glimmer", J, {"name": "Glimmer", "by": "tidepool", "about": "A jellyfish. Floats about, glows now and then, naps on your title bars.", "mood": "calm",
       "scale": 3, "speed": .7, "seat": 26, "fps": {"idle": 5, "walk": 6, "run": 9, "jump": 9, "sit": 3, "idle-break-1": 8, "idle-break-2": 4, "idle-break-3": 5}, "hold": {}, "floats": True})

# ======================= Sunny: a chick (helpful: nudges stray windows back on screen) =======================
CHICK = {"O": (122, 78, 18), "B": (255, 214, 82), "L": (255, 242, 168), "S": (232, 170, 40), "K": (250, 140, 40), "k": (200, 100, 30),
         "E": (24, 16, 8), "W": (255, 255, 255), "C": (255, 152, 120), "N": (90, 120, 220)}
def chick(by=0, tilt=0, wing=0, legs=(0, 0), lift=(0, 0), eyes="open", peck=0, beak="shut", note=0, squash=0, sit=False, push=0):
    f = Frame(); g = 31
    cy = 21 + by + squash + push
    a, b2 = legs; la, lb = lift
    # legs: thin orange sticks with three-toed feet
    if not sit:
        for x, d, l in ((15, a, la), (19, b2, lb)):
            yb = g - 1 - l
            for y in range(int(cy + 7), int(yb) + 1): f.dot(x + d - push, y, "K")
            for dx in (-1, 0, 1, 2): f.dot(x + d + dx - push, yb, "K")
    f.ellipse(16 + tilt * .5 - push, cy, 8.2, 7.6 - squash * .4)        # round body
    for x, y in ((15, -8), (16, -9), (17, -8), (16, -10)): f.put(x + tilt - push, cy + y, "B", True)   # top tuft
    # wing
    wy = cy + 1 - wing
    f.ellipse(12 + tilt * .5 - push, wy, 3.6, 2.6 if wing < 2 else 3.4, "S", False)
    if wing >= 2: f.ellipse(11 - push, wy - 2, 3, 2.2, "S", False)
    hx = 19 + tilt - push + push * .5
    ey = cy - 3 + peck
    if eyes == "open": f.dot(hx, ey, "E"); f.dot(hx, ey + 1, "E"); f.dot(hx + 1, ey, "E"); f.dot(hx + 1, ey + 1, "E"); f.dot(hx, ey, "W")
    elif eyes == "happy": f.dot(hx, ey + 1, "E"); f.dot(hx + 1, ey, "E"); f.dot(hx + 2, ey + 1, "E")
    else: f.dot(hx, ey + 1, "E"); f.dot(hx + 1, ey + 1, "E")
    f.dot(hx - 1, ey + 3, "C")
    bx, byy = hx + 4, cy - 1 + peck * 1.5
    if beak == "open":
        f.dot(bx, byy - 1, "K"); f.dot(bx + 1, byy - 1, "K"); f.dot(bx + 2, byy - 1, "K"); f.dot(bx, byy + 1, "k"); f.dot(bx + 1, byy + 1, "k")
    else:
        f.dot(bx, byy, "K"); f.dot(bx + 1, byy, "K"); f.dot(bx + 2, byy, "K"); f.dot(bx, byy + 1, "k"); f.dot(bx + 1, byy + 1, "k")
    if note:
        nx, ny = 26, cy - 8 - note
        for y in range(3): f.dot(nx + 1, ny + y, "N")
        f.dot(nx, ny + 2, "N"); f.dot(nx + 1, ny, "N"); f.dot(nx + 2, ny, "N")
    if sit:
        for x in (14, 18): f.dot(x, g - 2, "K"); f.dot(x, g - 1, "K"); f.dot(x + 1, g - 1, "K")
    return f.image(CHICK)

K = {}
K["idle"] = [chick(by=b, eyes="shut" if i == 5 else "open") for i, b in enumerate([0, 0, -1, -1, 0, 0])]
K["walk"] = cyc(6, lambda i, a: chick(tilt=round(S(a)), legs=(round(S(a)), round(-S(a))), lift=(max(0, round(1.5 * S(a))), max(0, round(-1.5 * S(a)))), by=-(i % 3 == 1)))
K["run"] = cyc(6, lambda i, a: chick(tilt=1, wing=2 * (i % 2), legs=(round(2 * S(a)), round(-2 * S(a))), lift=(max(0, round(2 * S(a))), max(0, round(-2 * S(a)))), by=-1, beak="open"))
K["jump"] = [chick(squash=2), chick(by=-2, wing=2, lift=(2, 2)), chick(by=-3, wing=0, lift=(3, 3)), chick(by=-2, wing=2, lift=(1, 1)), chick(squash=2)]
K["sit"] = [chick(by=3, squash=1, sit=True, eyes="shut" if i == 3 else "open", tilt=t) for i, t in enumerate([0, 1, 0, -1])]
K["idle-break-1"] = [chick(), chick(peck=1), chick(peck=3), chick(peck=1), chick(peck=3), chick(), chick(eyes="happy")]   # peck the ground
K["idle-break-2"] = [chick(wing=w, by=-(w > 1)) for w in (0, 2, 0, 2, 0, 2, 0)]                                         # flap
K["idle-break-3"] = [chick(beak="open", note=n, eyes="happy") for n in (0, 1, 2, 3, 4)] + [chick()]                   # chirp a song
K["drag-right"] = cyc(6, lambda i, a: chick(push=1, tilt=1, eyes="happy" if i % 3 == 0 else "open", legs=(round(S(a)) - 1, round(-S(a)) - 1), lift=(max(0, round(S(a))), max(0, round(-S(a))))))
export("sunny", K, {"name": "Sunny", "by": "lantern.works", "about": "A chick. Nudges windows back on screen when they wander off the edge.", "mood": "helpful",
       "scale": 3, "speed": 1, "seat": 27, "fps": {"idle": 5, "walk": 10, "run": 14, "jump": 10, "sit": 4, "idle-break-1": 8, "idle-break-2": 10, "idle-break-3": 6, "drag-right": 9},
       "hold": {"drag-right": [26, 20]}, "push": True})
print("friends ok")
