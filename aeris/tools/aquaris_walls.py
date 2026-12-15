# Aquaris wallpapers, round 2. 1920x1080 SVG, scales to any screen.
# Minimal (m-*): five different calm ideas: silk folds, a bloom of petals, layered hills, an eclipse,
#                glass panes.
# Aquaris Sea (s-*): the gel language done like a real wallpaper: big glassy waves with a sharp
#                shine on top, a lit rim, soft light, fine grain so gradients never band.
import math, sys, os

OUT = sys.argv[1]
HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">\n'
FILTERS = (
    '<filter id="soft" filterUnits="userSpaceOnUse" x="-400" y="-400" width="2720" height="1880"><feGaussianBlur stdDeviation="24"/></filter>'
    '<filter id="haze" filterUnits="userSpaceOnUse" x="-400" y="-400" width="2720" height="1880"><feGaussianBlur stdDeviation="70"/></filter>'
    '<filter id="mist" filterUnits="userSpaceOnUse" x="-400" y="-400" width="2720" height="1880"><feGaussianBlur stdDeviation="8"/></filter>'
    '<filter id="edge" filterUnits="userSpaceOnUse" x="-400" y="-400" width="2720" height="1880"><feGaussianBlur stdDeviation="1.3"/></filter>'
    '<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" stitchTiles="stitch"/>'
    '<feColorMatrix values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 .9 0"/></filter>'
)
GRAIN = '<rect width="1920" height="1080" filter="url(#grain)" opacity=".05" style="mix-blend-mode:overlay"/>'

def save(name, defs, body):
    with open(os.path.join(OUT, name + ".svg"), "w", encoding="utf-8", newline="\n") as f:
        f.write(HEAD + "<defs>" + FILTERS + "\n" + "\n".join(defs) + "\n</defs>\n" + "\n".join(body) + "\n" + GRAIN + "\n</svg>\n")

def stops(st):
    return "".join(f'<stop offset="{o}" stop-color="{c}"' + (f' stop-opacity="{a}"' if a != 1 else "") + "/>" for o, c, a in st)
def lin(id, st, x1=0, y1=0, x2=0, y2=1, user=False):
    u = ' gradientUnits="userSpaceOnUse"' if user else ""
    return f'<linearGradient id="{id}"{u} x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}">{stops(st)}</linearGradient>'
def rad(id, st, cx=.5, cy=.5, r=.5, user=False, fx=None, fy=None):
    u = ' gradientUnits="userSpaceOnUse"' if user else ""
    f = f' fx="{fx}" fy="{fy}"' if fx is not None else ""
    return f'<radialGradient id="{id}"{u} cx="{cx}" cy="{cy}" r="{r}"{f}>{stops(st)}</radialGradient>'

# A smooth wave across the screen, as 4 Bezier points
def wave(y0, c1, c2, y3):
    return [(-200, y0), (560, c1), (1300, c2), (2120, y3)]
def d_of(p, dy=0):
    (a, b, c, d) = [(x, y + dy) for x, y in p]
    return f"M{a[0]} {a[1]} C{b[0]} {b[1]} {c[0]} {c[1]} {d[0]} {d[1]}"
def d_back(p, dy=0):
    (a, b, c, d) = [(x, y + dy) for x, y in p]
    return f"L{d[0]} {d[1]} C{c[0]} {c[1]} {b[0]} {b[1]} {a[0]} {a[1]}"
def band(top, bot):        # the area between two waves
    return d_of(top) + " " + d_back(bot) + " Z"
def below(p):              # the area under a wave
    return d_of(p) + " L2120 1500 L-200 1500 Z"

# =============================== MINIMAL ===============================

# 1. Silk: three warm folds, each lit on its top edge and shaded beneath
def m_silk():
    defs = [lin("bg", [(0, "#f7f1e8", 1), (1, "#e4d3c6", 1)], 0, 0, 1, 1)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>']
    folds = [(wave(300, 60, 520, 140), "#f6ebe0", "#d9c2b4"),
             (wave(560, 300, 800, 420), "#e6d0c3", "#b9a2a6"),
             (wave(820, 560, 1040, 700), "#c7adb0", "#8d7f9c")]
    for i, (p, a, b) in enumerate(folds):
        y = p[0][1]
        defs.append(lin(f"f{i}", [(0, a, 1), (1, b, 1)], 0, y - 200, 0, y + 500, True))
        body += [f'<path d="{below(p)}" fill="#3a2a30" opacity=".16" filter="url(#soft)" transform="translate(0 34)"/>',
                 f'<path d="{below(p)}" fill="url(#f{i})"/>',
                 f'<path d="{d_of(p)}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="40" filter="url(#soft)"/>',
                 f'<path d="{d_of(p)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="2" filter="url(#edge)"/>']
    save("m-silk", defs, body)

# 2. Bloom: soft see-through petals opening from the lower left, like a flower seen up close
def m_bloom():
    defs = [lin("bg", [(0, "#eef6fb", 1), (1, "#cfe6f2", 1)], 0, 0, 1, 1)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>']
    cx, cy = 260, 1180
    cols = ["#9fd3ea", "#7cc0e3", "#5aa9d8", "#8fc8e8", "#b7def0", "#6ab4de", "#4f9dd0"]
    for i in range(7):
        a = math.radians(-88 + i * 13)
        L = 1500 - abs(i - 3) * 90
        ex, ey = cx + L * math.cos(a), cy + L * math.sin(a)
        nx, ny = -math.sin(a), math.cos(a)
        w = 260
        d = (f"M{cx} {cy} C{cx + L * .35 * math.cos(a) + nx * w} {cy + L * .35 * math.sin(a) + ny * w} "
             f"{ex + nx * w * .7} {ey + ny * w * .7} {ex} {ey} "
             f"C{ex - nx * w * .7} {ey - ny * w * .7} {cx + L * .35 * math.cos(a) - nx * w} {cy + L * .35 * math.sin(a) - ny * w} {cx} {cy}Z")
        defs.append(lin(f"p{i}", [(0, cols[i], .9), (1, "#ffffff", .55)], cx, cy, ex, ey, True))
        body += [f'<path d="{d}" fill="#0b4a73" opacity=".08" filter="url(#soft)" transform="translate(10 18)"/>',
                 f'<path d="{d}" fill="url(#p{i})"/>',
                 f'<path d="{d}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2" filter="url(#edge)"/>']
    defs.append(rad("sun", [(0, "#ffffff", .8), (1, "#ffffff", 0)], 1500, 200, 700, True))
    body.insert(1, '<rect width="1920" height="1080" fill="url(#sun)"/>')
    save("m-bloom", defs, body)

# 3. Hills: an evening sky over layered round hills, each further one paler (air in between)
def m_hills():
    defs = [lin("sky", [(0, "#f9d9b8", 1), (.55, "#f4b89a", 1), (1, "#e9a08f", 1)]),
            rad("sun", [(0, "#fff6df", 1), (.25, "#ffe6bd", .9), (1, "#ffd9a8", 0)], 1300, 520, 520, True)]
    body = ['<rect width="1920" height="1080" fill="url(#sky)"/>', '<rect width="1920" height="1080" fill="url(#sun)"/>',
            '<circle cx="1300" cy="520" r="95" fill="#fff4dc" opacity=".95"/>']
    hills = [(wave(600, 470, 560, 520), "#e49a87", "#d98c7f"),
             (wave(700, 760, 560, 640), "#c97a77", "#b86e71"),
             (wave(820, 700, 900, 760), "#9c5d68", "#8a5262"),
             (wave(930, 1000, 820, 900), "#6e4458", "#5b3a50")]
    for i, (p, a, b) in enumerate(hills):
        y = min(p[0][1], p[3][1]) - 100
        defs.append(lin(f"h{i}", [(0, a, 1), (1, b, 1)], 0, y, 0, y + 500, True))
        body += [f'<path d="{below(p)}" fill="url(#h{i})"/>',
                 f'<path d="{d_of(p)}" fill="none" stroke="#ffe7d0" stroke-opacity=".35" stroke-width="2" filter="url(#edge)"/>']
        if i < 3:
            body.append(f'<rect width="1920" height="1080" fill="#f4b89a" opacity=".10"/>')
    save("m-hills", defs, body)

# 4. Eclipse: a dark sky, a big planet edge-lit by a hidden light (for dark mode)
def m_eclipse():
    defs = [rad("bg", [(0, "#1d2433", 1), (1, "#07090f", 1)], .5, .4, .9),
            rad("glow", [(0, "#7fb0ff", .55), (.5, "#5a6fd8", .18), (1, "#5a6fd8", 0)], 1180, 1220, 1050, True),
            rad("planet", [(0, "#0b0e16", 1), (.93, "#10141f", 1), (1, "#1a2233", 1)], 1180, 1520, 1000, True),
            lin("rim", [(0, "#cfe0ff", .95), (.35, "#8fb0ff", .5), (1, "#8fb0ff", 0)], 1180, 520, 1180, 1100, True)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>', '<rect width="1920" height="1080" fill="url(#glow)"/>',
            '<circle cx="1180" cy="1520" r="1000" fill="url(#planet)"/>',
            '<circle cx="1180" cy="1520" r="1000" fill="none" stroke="url(#rim)" stroke-width="5" filter="url(#edge)"/>',
            '<circle cx="1180" cy="1520" r="1004" fill="none" stroke="url(#rim)" stroke-width="40" opacity=".5" filter="url(#soft)"/>']
    for x, y, r, o in [(220, 160, 1.6, .8), (520, 90, 1.1, .6), (860, 230, 1.3, .7), (1600, 140, 1.8, .8), (1760, 360, 1.1, .5),
                       (380, 420, 1.2, .5), (1450, 300, 1, .5), (120, 600, 1.4, .6), (700, 380, 1, .4), (1850, 80, 1.2, .6)]:
        body.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="#fff" opacity="{o}"/>')
    save("m-eclipse", defs, body)

# 5. Panes: tilted sheets of frosted glass overlapping in violet light
def m_panes():
    defs = [lin("bg", [(0, "#2b2150", 1), (.6, "#3d2a73", 1), (1, "#1a1435", 1)], 0, 0, 1, 1),
            rad("glow", [(0, "#ff8fd0", .45), (1, "#ff8fd0", 0)], 1500, 820, 700, True)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>', '<rect width="1920" height="1080" fill="url(#glow)"/>']
    panes = [(300, 120, 900, 760, -14, "#a98bff"), (780, 260, 900, 700, -14, "#7f6bff"), (1160, 60, 820, 820, -14, "#c79bff"),
             (520, 620, 760, 560, -14, "#6c58e0")]
    for i, (x, y, w, h, rot, c) in enumerate(panes):
        defs.append(lin(f"g{i}", [(0, c, .55), (1, c, .12)], 0, 0, 1, 1))
        defs.append(lin(f"e{i}", [(0, "#fff", .9), (.5, "#fff", .15), (1, "#fff", .5)], 0, 0, 1, 1))
        t = f'transform="rotate({rot} {x + w / 2} {y + h / 2})"'
        body += [f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="60" fill="#0a0620" opacity=".3" filter="url(#soft)" {t} dy="30"/>',
                 f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="60" fill="url(#g{i})" {t}/>',
                 f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="60" fill="none" stroke="url(#e{i})" stroke-width="2" {t}/>']
    save("m-panes", defs, body)

# =============================== AQUARIS SEA ===============================
# A glassy gel wave: deep colour inside, a sharp shine band that follows the curve on its top,
# a lit rim, and a shadow it casts on what's behind it.
def gel_wave(i, p, top, deep, shine=.55, band_h=120, shadow=.3):
    defs, body = [], []
    y = min(p[0][1], p[3][1], p[1][1], p[2][1])
    defs.append(lin(f"w{i}", [(0, top, 1), (.35, deep, 1), (1, deep, 1)], 0, y - 60, 0, y + 700, True))
    defs.append(lin(f"sh{i}", [(0, "#fff", shine), (.85, "#fff", shine * .25), (.9, "#fff", 0)], 0, y - 20, 0, y + band_h + 120, True))
    body.append(f'<path d="{below(p)}" fill="#001233" opacity="{shadow}" filter="url(#haze)" transform="translate(0 50)"/>')
    body.append(f'<path d="{below(p)}" fill="url(#w{i})"/>')
    # the shine: between the wave and the same wave a little lower, so it bends with it
    q = [(x, yy + 14) for x, yy in p]
    body.append(f'<path d="{d_of(q)} {d_back(q, band_h)} Z" fill="url(#sh{i})" filter="url(#edge)"/>')
    body.append(f'<path d="{d_of(p)}" fill="none" stroke="#fff" stroke-opacity=".95" stroke-width="2.5" filter="url(#edge)"/>')
    body.append(f'<path d="{d_of(p)}" fill="none" stroke="#bff0ff" stroke-opacity=".45" stroke-width="30" filter="url(#soft)"/>')
    return defs, body

def light_from_above(color, op):
    return "\n".join(f'<path d="M{x} -80 L{x + w} -80 L{x + w + 420} 1200 L{x + 300} 1200 Z" fill="{color}" opacity="{op}" filter="url(#haze)"/>'
                     for x, w in [(260, 110), (640, 180), (1080, 90), (1420, 150)])

# 1. Sea Glass: three glassy waves rolling in, deep blue
def s_seaglass():
    defs = [rad("bg", [(0, "#5cc4ff", 1), (.55, "#1173d4", 1), (1, "#04307a", 1)], .55, 0, 1.1)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>', light_from_above("#d8f3ff", .16)]
    for i, (p, a, b) in enumerate([(wave(700, 140, 900, 260), "#4cc0f7", "#0d62c2"),
                                   (wave(620, 980, 420, 620), "#2fa3ee", "#0a4ea8"),
                                   (wave(1000, 700, 1120, 820), "#1f8ae0", "#073a87")]):
        d, b2 = gel_wave(i, p, a, b)
        defs += d; body += b2
    save("s-seaglass", defs, body)

# 2. Ribbon: one wide glossy gel ribbon sweeping through a dark sea, glowing from inside
def s_ribbon():
    top = wave(640, 360, 760, 300)
    bot = wave(860, 720, 900, 460)
    defs = [rad("bg", [(0, "#0f3f86", 1), (.6, "#061a42", 1), (1, "#020713", 1)], .5, .45, .9),
            rad("glow", [(0, "#2fa8ff", .5), (1, "#2fa8ff", 0)], 1000, 620, 800, True),
            lin("rib", [(0, "#b6ecff", 1), (.3, "#3fb0f5", 1), (.75, "#0d5fc7", 1), (1, "#062f7a", 1)], 0, 300, 0, 900, True),
            lin("ribsh", [(0, "#fff", .8), (.8, "#fff", .18), (.86, "#fff", 0)], 0, 300, 0, 620, True),
            lin("across", [(0, "#000", .45), (.25, "#000", 0), (.75, "#000", 0), (1, "#000", .5)], 0, 0, 1, 0)]
    q = [(x, y + 12) for x, y in top]
    mid = [(x, (y1 + y2) / 2 - 30) for (x, y1), (_, y2) in zip(top, bot)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>', '<rect width="1920" height="1080" fill="url(#glow)"/>',
            f'<path d="{band(top, bot)}" fill="#000" opacity=".45" filter="url(#haze)" transform="translate(0 60)"/>',
            f'<path d="{band(top, bot)}" fill="url(#rib)"/>',
            f'<path d="{band(top, bot)}" fill="url(#across)"/>',
            f'<path d="{d_of(q)} {d_back(mid)} Z" fill="url(#ribsh)" filter="url(#edge)"/>',
            f'<path d="{d_of(top)}" fill="none" stroke="#fff" stroke-opacity=".95" stroke-width="2.5" filter="url(#edge)"/>',
            f'<path d="{d_of(bot)}" fill="none" stroke="#7fd0ff" stroke-opacity=".6" stroke-width="2" filter="url(#edge)"/>',
            f'<path d="{d_of(bot)}" fill="none" stroke="#2fa8ff" stroke-opacity=".5" stroke-width="40" filter="url(#soft)"/>']
    save("s-ribbon", defs, body)

# 3. Surface: looking up at the sea's surface from just below; bright light and its ripples
def s_surface():
    defs = [lin("bg", [(0, "#c9f6ff", 1), (.3, "#46c8ec", 1), (.75, "#0b7fbf", 1), (1, "#04457f", 1)]),
            rad("sun", [(0, "#ffffff", .95), (.2, "#effdff", .6), (1, "#ffffff", 0)], 1180, -60, 620, True)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>', '<rect width="1920" height="1080" fill="url(#sun)"/>',
            light_from_above("#ffffff", .22)]
    # the underside of the surface: soft patches of light, smaller and flatter further away
    import random
    rnd = random.Random(5)
    for k in range(5):
        y = 30 + k * k * 22
        for j in range(12 - k):
            x = rnd.uniform(-100, 2020)
            w = rnd.uniform(140, 300) * (1 - k * .12)
            body.append(f'<ellipse cx="{x:.0f}" cy="{y + rnd.uniform(-10, 10):.0f}" rx="{w:.0f}" ry="{w * (.18 - k * .025):.0f}" fill="#fff" opacity="{.55 - k * .09:.2f}" filter="url(#mist)"/>')
    save("s-surface", defs, body)

# 4. Droplets: a few big gel drops resting on pale glass, light coming through them (light mode)
def s_droplets():
    defs = [lin("bg", [(0, "#eafaff", 1), (1, "#bfe9f7", 1)], 0, 0, 1, 1)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>']
    for i, (x, y, r) in enumerate([(1360, 420, 230), (1660, 760, 120), (980, 780, 90), (1780, 250, 60), (560, 260, 44)]):
        defs.append(rad(f"in{i}", [(0, "#e9fbff", .35), (.7, "#8bdcf2", .35), (.94, "#2a9fd0", .7), (1, "#0f6f9e", .85)], x - r * .15, y + r * .25, r, True))
        defs.append(lin(f"tp{i}", [(0, "#fff", .95), (.85, "#fff", .25), (.9, "#fff", 0)], 0, y - r, 0, y, True))
        defs.append(rad(f"cs{i}", [(0, "#0f6f9e", .35), (1, "#0f6f9e", 0)], x + r * .25, y + r * .95, r * .9, True))
        body += [f'<ellipse cx="{x + r * .25}" cy="{y + r * .95}" rx="{r * 1.05}" ry="{r * .32}" fill="url(#cs{i})"/>',
                 f'<circle cx="{x}" cy="{y}" r="{r}" fill="url(#in{i})"/>',
                 f'<ellipse cx="{x - r * .32}" cy="{y - r * .48}" rx="{r * .3}" ry="{r * .2}" fill="url(#tp{i})" transform="rotate(-30 {x - r * .32} {y - r * .48})"/>',
                 f'<path d="M{x - r * .7} {y + r * .35} A{r * .78} {r * .78} 0 0 0 {x + r * .7} {y + r * .35}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="{r * .08}" stroke-linecap="round" filter="url(#mist)"/>',
                 f'<circle cx="{x}" cy="{y}" r="{r}" fill="none" stroke="#0b5d8a" stroke-opacity=".5" stroke-width="2"/>']
    save("s-droplets", defs, body)

# 5. Midnight: two dark glassy waves edge-lit in cyan (dark mode)
def s_midnight():
    defs = [rad("bg", [(0, "#0d2a5c", 1), (.6, "#06142f", 1), (1, "#01040c", 1)], .5, .2, 1)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>', light_from_above("#3fb4ff", .08)]
    for i, (p, a, b) in enumerate([(wave(640, 420, 860, 480), "#1d5fae", "#06204f"),
                                   (wave(860, 720, 1020, 740), "#14468a", "#030f2a")]):
        d, b2 = gel_wave(i + 10, p, a, b, shine=.35, band_h=100, shadow=.5)
        defs += d; body += b2
    save("s-midnight", defs, body)

# Minimal 4 (new): Aura: soft colour light glowing out of the dark, with grain like a photo
def m_aura():
    defs = ['<filter id="fog" filterUnits="userSpaceOnUse" x="-600" y="-600" width="3120" height="2280"><feGaussianBlur stdDeviation="150"/></filter>']
    body = ['<rect width="1920" height="1080" fill="#0c0d18"/>', '<g filter="url(#fog)">',
            '<ellipse cx="1380" cy="420" rx="520" ry="380" fill="#3a5bff" opacity=".85"/>',
            '<ellipse cx="1100" cy="760" rx="560" ry="300" fill="#b13cff" opacity=".7"/>',
            '<ellipse cx="1650" cy="880" rx="380" ry="260" fill="#ff5f8f" opacity=".75"/>',
            '<ellipse cx="760" cy="300" rx="360" ry="260" fill="#1fc8c8" opacity=".55"/>',
            '<ellipse cx="1500" cy="640" rx="160" ry="140" fill="#ffb36b" opacity=".6"/>', '</g>',
            '<rect width="1920" height="1080" filter="url(#grain)" opacity=".09" style="mix-blend-mode:overlay"/>']
    save("m-aura", defs, body)

# Sea 2 (new): Caustics: the moving net of light on a sunny pool floor, fading into deep water
def s_caustics():
    defs = [lin("bg", [(0, "#0a6fb3", 1), (.45, "#16a8d8", 1), (1, "#47d6e8", 1)]),
            '<filter id="net" x="0" y="0" width="100%" height="100%">'
            '<feTurbulence type="turbulence" baseFrequency=".0042 .0068" numOctaves="2" seed="11"/>'
            '<feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -2.4 0 0 0 1"/>'
            '<feComponentTransfer><feFuncA type="gamma" amplitude="1" exponent="3.2" offset="0"/></feComponentTransfer>'
            '<feGaussianBlur stdDeviation="1.6"/></filter>',
            lin("fade", [(0, "#fff", 0), (.35, "#fff", .35), (1, "#fff", 1)]),
            '<mask id="m"><rect width="1920" height="1080" fill="url(#fade)"/></mask>',
            rad("sun", [(0, "#e8fbff", .7), (1, "#e8fbff", 0)], 900, -100, 900, True)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>', '<rect width="1920" height="1080" fill="url(#sun)"/>',
            light_from_above("#ffffff", .14),
            '<g mask="url(#m)" opacity=".85"><rect width="1920" height="1080" filter="url(#net)"/></g>',
            '<g mask="url(#m)" opacity=".5"><rect width="1920" height="1080" filter="url(#net)" transform="translate(6 4)" style="mix-blend-mode:screen"/></g>']
    save("s-caustics", defs, body)

# Sea 4 (new): Drop: one big glossy gel water drop, the Aquaris mark, floating in soft light
def s_drop():
    cx, cy, R = 1300, 600, 250
    d = (f"M{cx} {cy - R * 1.75} C{cx + R * .25} {cy - R * 1.2} {cx + R} {cy - R * .55} {cx + R} {cy} "
         f"A{R} {R} 0 0 1 {cx - R} {cy} C{cx - R} {cy - R * .55} {cx - R * .25} {cy - R * 1.2} {cx} {cy - R * 1.75}Z")
    top = cy - R * 1.75
    defs = [rad("bg", [(0, "#f2fdff", 1), (.55, "#bfeefa", 1), (1, "#5cbfe6", 1)], 1300, 380, 1300, True),
            lin("body", [(0, "#b9f2ff", 1), (.45, "#36b8f0", 1), (1, "#0a5fc0", 1)], 0, top, 0, cy + R, True),
            rad("inner", [(0, "#d9fbff", .9), (1, "#d9fbff", 0)], cx + R * .1, cy + R * .45, R * .75, True),
            lin("shine", [(0, "#fff", .92), (.86, "#fff", .25), (.9, "#fff", 0)], 0, top, 0, cy, True),
            f'<clipPath id="dc"><path d="{d}"/></clipPath>',
            rad("shadow", [(0, "#0a5f9e", .35), (1, "#0a5f9e", 0)], cx + 40, cy + R + 70, R * 1.1, True)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>',
            f'<ellipse cx="{cx + 40}" cy="{cy + R + 70}" rx="{R * 1.15}" ry="{R * .22}" fill="url(#shadow)"/>',
            f'<path d="{d}" fill="url(#body)"/>',
            f'<g clip-path="url(#dc)"><rect x="{cx - R}" y="{top}" width="{2 * R}" height="{R * 2.75}" fill="url(#inner)"/>'
            f'<ellipse cx="{cx - R * .05}" cy="{cy - R * .55}" rx="{R * .78}" ry="{R * 1.05}" fill="url(#shine)"/>'
            f'<ellipse cx="{cx + R * .15}" cy="{cy + R * .62}" rx="{R * .55}" ry="{R * .22}" fill="#e6fdff" opacity=".55" filter="url(#soft)"/></g>',
            f'<path d="{d}" fill="none" stroke="#0a4fa6" stroke-opacity=".55" stroke-width="3"/>',
            f'<ellipse cx="{cx - R * .42}" cy="{cy - R * .62}" rx="{R * .1}" ry="{R * .2}" fill="#fff" opacity=".95" transform="rotate(25 {cx - R * .42} {cy - R * .62})"/>']
    save("s-drop", defs, body)

# A lit surface: soft noise used as a height map, shaded and given a sharp specular shine, over a
# colour gradient. Looks like real silk (low shine) or thick glossy gel (high shine).
def lit(name, grad, freq, seed, height, shine, exp, light=(235, 48), blur=6, spec_k=.9):
    defs = [grad,
            f'<filter id="lit" filterUnits="userSpaceOnUse" x="-200" y="-200" width="2320" height="1480" color-interpolation-filters="sRGB">'
            f'<feTurbulence type="fractalNoise" baseFrequency="{freq}" numOctaves="3" seed="{seed}" result="n"/>'
            f'<feGaussianBlur in="n" stdDeviation="{blur}" result="h0"/>'
            f'<feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="1" seed="2" result="dz"/>'
            f'<feComposite in="h0" in2="dz" operator="arithmetic" k2="1" k3=".035" k4="-.017" result="h1"/>'
            f'<feGaussianBlur in="h1" stdDeviation="1.5" result="h"/>'
            f'<feDiffuseLighting in="h" surfaceScale="{height}" diffuseConstant="1" lighting-color="#fff" result="d"><feDistantLight azimuth="{light[0]}" elevation="{light[1]}"/></feDiffuseLighting>'
            f'<feSpecularLighting in="h" surfaceScale="{height}" specularConstant="{shine}" specularExponent="{exp}" lighting-color="#fff" result="s"><feDistantLight azimuth="{light[0]}" elevation="{light[1] + 6}"/></feSpecularLighting>'
            f'<feComposite in="SourceGraphic" in2="d" operator="arithmetic" k1="1.25" k2=".15" result="shaded"/>'
            f'<feComposite in="s" in2="shaded" operator="arithmetic" k2="{spec_k}" k3="1"/></filter>']
    body = ['<rect x="-200" y="-200" width="2320" height="1480" fill="url(#bg)" filter="url(#lit)"/>']
    save(name, defs, body)

def m_satin():
    lit("m-satin", lin("bg", [(0, "#4a4f5c", 1), (.6, "#2b2f3a", 1), (1, "#171a22", 1)], 0, 0, 1, 1),
        ".0011 .002", 4, 26, .5, 16, (225, 40), 22, .5)

def s_gel():
    lit("s-gel", lin("bg", [(0, "#4fd0ff", 1), (.5, "#1188e0", 1), (1, "#063f99", 1)], 0, 0, .6, 1),
        ".0018 .003", 9, 20, 1.2, 34, (235, 50), 16, .9)

# Minimal 4 (new): Arcs: soft pastel bands curving up from the corner, each softly shaded
def m_arcs():
    defs = [lin("bg", [(0, "#f6f1ea", 1), (1, "#ece4da", 1)], 0, 0, 1, 1)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>']
    cols = ["#7fb6e8", "#a58fe0", "#ef8fa8", "#f6a77a", "#f5cf72", "#8fd0a2"]
    cx, cy, r0, w = -120, 1260, 520, 120
    for i, c in reversed(list(enumerate(cols))):
        r = r0 + (i + 1) * w
        defs.append(rad(f"a{i}", [(0, c, 1), ((r - w) / r, c, 1), ((r - w * .5) / r, c, 1), (1, "#000", 1)], cx, cy, r, True))
        defs.append(rad(f"h{i}", [((r - w) / r, "#fff", 0), ((r - w * .75) / r, "#fff", .35), ((r - w * .45) / r, "#fff", 0),
                                  ((r - 6) / r, "#000", 0), (1, "#000", .12)], cx, cy, r, True))
        body += [f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="#5b4a3c" opacity=".16" filter="url(#soft)" transform="translate(8 14)"/>',
                 f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{c}"/>',
                 f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="url(#h{i})"/>']
    body.append(f'<circle cx="{cx}" cy="{cy}" r="{r0}" fill="url(#bg)"/>')
    body.append(f'<circle cx="{cx}" cy="{cy}" r="{r0}" fill="none" stroke="#5b4a3c" stroke-opacity=".12" stroke-width="10" filter="url(#mist)"/>')
    save("m-arcs", defs, body)

# Sea 4 (new): Ripple: rings spreading over calm water from one drop, seen at a low angle
def s_ripple():
    cx, cy = 1250, 690
    defs = [lin("bg", [(0, "#bfe9f6", 1), (.35, "#5cc2e3", 1), (1, "#0b5f94", 1)]),
            rad("sky", [(0, "#ffffff", .55), (1, "#ffffff", 0)], 1250, 300, 900, True)]
    body = ['<rect width="1920" height="1080" fill="url(#bg)"/>', '<rect width="1920" height="1080" fill="url(#sky)"/>']
    for k in range(9):
        rx = 90 + k * 115 + k * k * 6
        ry = rx * .3
        o = max(.08, .75 - k * .08)
        sw = 7 + k * 1.5
        body += [f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="none" stroke="#04365f" stroke-opacity="{o * .55:.2f}" stroke-width="{sw:.0f}" filter="url(#mist)" transform="translate(0 {sw * .7:.0f})"/>',
                 f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="none" stroke="#ffffff" stroke-opacity="{o:.2f}" stroke-width="{sw * .55:.1f}" filter="url(#edge)"/>']
    body.append(f'<ellipse cx="{cx}" cy="{cy}" rx="30" ry="10" fill="#fff" opacity=".8" filter="url(#mist)"/>')
    save("s-ripple", defs, body)

# Sea 4 (new): Lagoon: seen from above, deep water fading to turquoise shallows and white sand,
# with sunlight rippling over the shallow parts
def s_lagoon():
    defs = ['<filter id="depth" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">'
            '<feTurbulence type="fractalNoise" baseFrequency=".0011 .0016" numOctaves="4" seed="21"/>'
            '<feColorMatrix type="matrix" values="3.6 0 0 0 -1.25  3.6 0 0 0 -1.25  3.6 0 0 0 -1.25  0 0 0 0 1"/>'
            '<feComponentTransfer>'
            '<feFuncR type="table" tableValues="0.02 0.03 0.06 0.20 0.55 0.93 0.97"/>'
            '<feFuncG type="table" tableValues="0.22 0.36 0.55 0.78 0.90 0.92 0.95"/>'
            '<feFuncB type="table" tableValues="0.45 0.62 0.78 0.86 0.86 0.80 0.88"/>'
            '</feComponentTransfer><feGaussianBlur stdDeviation="3"/></filter>',
            '<filter id="net2" x="0" y="0" width="100%" height="100%">'
            '<feTurbulence type="turbulence" baseFrequency=".0045 .007" numOctaves="2" seed="4"/>'
            '<feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  -2.6 0 0 0 1"/>'
            '<feComponentTransfer><feFuncA type="gamma" amplitude="1" exponent="3.5" offset="0"/></feComponentTransfer>'
            '<feGaussianBlur stdDeviation="1.2"/></filter>',
            rad("sun", [(0, "#ffffff", .35), (1, "#ffffff", 0)], 1500, 200, 900, True)]
    body = ['<rect width="1920" height="1080" filter="url(#depth)"/>',
            '<rect width="1920" height="1080" filter="url(#net2)" opacity=".16" style="mix-blend-mode:screen"/>',
            '<rect width="1920" height="1080" fill="url(#sun)"/>']
    save("s-lagoon", defs, body)

for f in (m_silk, m_bloom, m_hills, m_arcs, m_panes, s_seaglass, s_caustics, s_surface, s_midnight):
    f()
print("done")
