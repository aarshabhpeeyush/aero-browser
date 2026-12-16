# Tiny pixel-art kit for drawing Aquaris buddies: a 32x32 frame you fill with shapes by palette
# letter. It adds the top-left light, the bottom-right shade and a 1px dark outline by itself.
# export() writes a buddy in the zip layout: <id>/<animation>/01.png… plus buddy.json.
import json, math, pathlib, zipfile
from PIL import Image

N = 32
HERE = pathlib.Path(__file__).parent

class Frame:
    def __init__(s):
        s.px = {}          # (x, y) -> palette letter
        s.body = set()     # pixels that get light and shade
        s.front = set()    # limbs drawn over the body, with their own outline
        s.top = {}         # details drawn last, never outlined (eyes, sparkles)
    def put(s, x, y, c, body=False):
        x, y = round(x), round(y)
        if 0 <= x < N and 0 <= y < N:
            s.px[(x, y)] = c
            if body: s.body.add((x, y))
            else: s.body.discard((x, y))
    def dot(s, x, y, c):
        x, y = round(x), round(y)
        if 0 <= x < N and 0 <= y < N: s.top[(x, y)] = c
    def ellipse(s, cx, cy, rx, ry, c="B", body=True):
        for y in range(N):
            for x in range(N):
                if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1: s.put(x, y, c, body)
    def rect(s, x0, y0, w, h, c="B", body=True):
        for y in range(round(y0), round(y0 + h)):
            for x in range(round(x0), round(x0 + w)): s.put(x, y, c, body)
    def poly(s, pts, c="B", body=True):
        for y in range(N):
            for x in range(N):
                px, py, inside = x + .5, y + .5, False
                for i in range(len(pts)):
                    (x1, y1), (x2, y2) = pts[i], pts[i - 1]
                    if (y1 > py) != (y2 > py) and px < (x2 - x1) * (py - y1) / (y2 - y1) + x1: inside = not inside
                if inside: s.put(x, y, c, body)
    def line(s, x0, y0, x1, y1, c="B", w=1, body=True):
        n = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) * 2))
        for i in range(n + 1):
            t = i / n; x, y = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            for dx in range(w):
                for dy in range(w): s.put(x + dx - (w - 1) / 2, y + dy - (w - 1) / 2, c, body)
    def limb(s, x0, y0, x1, y1, w=2):
        """A short limb over the body: w wide, ending in a rounded paw."""
        n = max(1, int(max(abs(x1 - x0), abs(y1 - y0)) * 2))
        for i in range(n + 1):
            t = i / n; x, y = round(x0 + (x1 - x0) * t), round(y0 + (y1 - y0) * t)
            for dx in range(w):
                for dy in range(w): s.front.add((x + dx, y + dy))
    def image(s, pal, outline="O"):
        im = Image.new("RGBA", (N, N), (0, 0, 0, 0))
        filled = set(s.px)
        col = dict(s.px)
        for (x, y) in s.body:
            if (x - 1, y - 1) not in filled or (x, y - 1) not in filled: col[(x, y)] = "L"
            elif (x + 1, y + 1) not in filled or (x, y + 1) not in filled: col[(x, y)] = "S"
        for (x, y) in filled:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if q not in filled and 0 <= q[0] < N and 0 <= q[1] < N: col.setdefault(q, outline)
        fr = {q for q in s.front if 0 <= q[0] < N and 0 <= q[1] < N}
        for q in fr:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                r = (q[0] + dx, q[1] + dy)
                if r not in fr and 0 <= r[0] < N and 0 <= r[1] < N: col[r] = outline
        for (x, y) in fr: col[(x, y)] = "L" if (x, y - 1) not in fr else "B"
        col.update(s.top)
        for (x, y), c in col.items(): im.putpixel((x, y), tuple(pal[c]) + (255,))
        return im

def cyc(n, fn):
    return [fn(i, i / n * 2 * math.pi) for i in range(n)]

def export(bid, anims, meta, zipname=None, sheet=True):
    out = HERE / bid
    for name, frames in anims.items():
        d = out / name; d.mkdir(parents=True, exist_ok=True)
        for old in d.glob("*.png"): old.unlink()
        for i, im in enumerate(frames): im.save(d / f"{i + 1:02}.png")
    meta = dict(meta, size=N, frames={k: len(v) for k, v in anims.items()})
    (out / "buddy.json").write_text(json.dumps(meta, indent=2))
    if zipname:
        with zipfile.ZipFile(HERE / zipname, "w", zipfile.ZIP_DEFLATED) as z:
            for p in sorted(out.rglob("*")):
                if p.is_file(): z.write(p, p.relative_to(out).as_posix())
    if sheet:
        S = 5; cols = max(len(v) for v in anims.values())
        sh = Image.new("RGBA", (cols * N * S, len(anims) * N * S), (214, 232, 246, 255))
        for r, frames in enumerate(anims.values()):
            for c, im in enumerate(frames): sh.alpha_composite(im.resize((N * S, N * S), Image.NEAREST), (c * N * S, r * N * S))
        sh.save(HERE / f"sheet-{bid}.png")
