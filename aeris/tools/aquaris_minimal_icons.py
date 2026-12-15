"""Aquaris's Minimal icon set (aquaris/icons/apps-minimal/<id>.svg).

Minimal's own icons, next to the glossy gel ones (icons/apps): every app on the same rounded
square (continuous corners), a soft gradient of the app's colour, a thin Liquid Glass edge of
light along the top, and a flat picture in white with a few see-through layers for depth.
Run:  python -I aeris/tools/aquaris_minimal_icons.py
"""
import os

OUT = os.path.join(os.path.dirname(__file__), "..", "..", "aquaris", "icons", "apps-minimal")

SQUIRCLE = "M28 4H72C88.5 4 96 11.5 96 28V72C96 88.5 88.5 96 72 96H28C11.5 96 4 88.5 4 72V28C4 11.5 11.5 4 28 4Z"


def icon(top, bottom, art, rim=0.55):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/><stop offset="1" stop-color="{bottom}"/></linearGradient>
<linearGradient id="lift" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/></linearGradient>
<linearGradient id="edge" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset=".4" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity=".4"/></linearGradient>
<filter id="sh" x="-10%" y="-10%" width="120%" height="125%"><feDropShadow dx="0" dy="1.6" stdDeviation="1.6" flood-color="#0b1a2e" flood-opacity=".28"/></filter>
<linearGradient id="gw" x1="0" y1="0" x2=".35" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".98"/><stop offset="1" stop-color="#fff" stop-opacity=".74"/></linearGradient>
<filter id="gs" x="-20%" y="-20%" width="140%" height="150%">
<feGaussianBlur in="SourceAlpha" stdDeviation=".7" result="a"/>
<feOffset in="a" dx="1.3" dy="1.5" result="o1"/><feComposite in="SourceAlpha" in2="o1" operator="out" result="tl"/>
<feFlood flood-color="#fff" flood-opacity="1"/><feComposite in2="tl" operator="in" result="tlw"/>
<feOffset in="a" dx="-1.1" dy="-1.3" result="o2"/><feComposite in="SourceAlpha" in2="o2" operator="out" result="br"/>
<feFlood flood-color="#fff" flood-opacity=".55"/><feComposite in2="br" operator="in" result="brw"/>
<feDropShadow in="SourceGraphic" dx="0" dy="1.4" stdDeviation="1.6" flood-color="#000" flood-opacity=".22" result="g"/>
<feMerge><feMergeNode in="g"/><feMergeNode in="tlw"/><feMergeNode in="brw"/></feMerge>
</filter>
<radialGradient id="sheen" cx=".3" cy=".08" r=".9"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></radialGradient>
<clipPath id="sq"><path d="{SQUIRCLE}"/></clipPath>
</defs>
<g filter="url(#sh)"><path d="{SQUIRCLE}" fill="url(#bg)"/></g>
<path d="{SQUIRCLE}" fill="url(#lift)"/>
<path d="{SQUIRCLE}" fill="url(#sheen)"/>
<g clip-path="url(#sq)" filter="url(#gs)">
{art}
</g>
<path d="{SQUIRCLE}" fill="none" stroke="url(#edge)" stroke-width="1.6" transform="translate(50 50) scale(.985) translate(-50 -50)"/>
<path d="{SQUIRCLE}" fill="none" stroke="#000" stroke-opacity=".14" stroke-width=".6"/>
</svg>
'''


W = "url(#gw)"   # the glass picture: white, a little see-through lower down
GLASS = 'fill="#fff" fill-opacity=".38"'


def trash(full):
    lid = '<g transform="rotate(-13 30 30)">' if full else "<g>"
    paper = '''<path d="M33 41c1-6 6-9 11-7 3-5 10-6 14-2 5-3 11 0 12 5 4 0 6 3 5 6H32Z" fill="#e9eef5" stroke="#7b8ba1" stroke-width="1.4" stroke-linejoin="round"/>
<path d="M41 37l4 3M54 33l-2 5M63 36l-3 3" stroke="#7b8ba1" stroke-width="1.6" stroke-linecap="round"/>''' if full else ""
    return f'''<path d="M31 43h38l-3.4 33a6 6 0 0 1-6 5.4H40.4a6 6 0 0 1-6-5.4Z" fill="{W}"/>
<path d="M43 51v22M50 51v22M57 51v22" stroke="#7b8ba1" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>
{paper}
{lid}<rect x="26" y="{33 if not full else 27}" width="48" height="8" rx="4" fill="{W}"/>
<path d="M43 {33 if not full else 27}v-3a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3" fill="none" stroke="{W}" stroke-width="3.4"/></g>'''


ICONS = {
    "about": ("#5aa8f5", "#1e6fd0", f'''<circle cx="50" cy="50" r="27" {GLASS}/>
<circle cx="50" cy="35" r="5.5" fill="{W}"/><rect x="45" y="44" width="10" height="27" rx="5" fill="{W}"/>'''),
    "add": ("#5cc865", "#22903a", f'''<rect x="44" y="24" width="12" height="52" rx="6" fill="{W}"/><rect x="24" y="44" width="52" height="12" rx="6" fill="{W}"/>'''),
    "addons": ("#8ad35a", "#3f9a1c", f'''<path d="M24 35H36A7 7 0 1 1 50 35H62V47A7 7 0 1 1 62 61V73H24Z" fill="{W}" stroke="{W}" stroke-width="3" stroke-linejoin="round"/>'''),
    "aquaapps": ("#52b4f7", "#1673d4", f'''<path d="M38 36v-4a12 12 0 0 1 24 0v4" fill="none" stroke="{W}" stroke-opacity=".7" stroke-width="4.5" stroke-linecap="round"/>
<path d="M26 36h48l-4 38a6 6 0 0 1-6 5.4H36a6 6 0 0 1-6-5.4Z" fill="{W}"/>
<path d="M50 48c5 6 8 10 8 14a8 8 0 0 1-16 0c0-4 3-8 8-14Z" fill="#1e86e0"/>'''),
    "aquadrop": ("#3cc6b8", "#0b7f86", f'''<path d="M50 18c11 14 23 27 23 40a23 23 0 0 1-46 0c0-13 12-26 23-40Z" fill="{W}"/>
<path d="M50 44v20M41 56l9 9 9-9" fill="none" stroke="#0f9a98" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/>'''),
    "arcade": ("#8a6cf0", "#4a2cc4", f'''<path d="M30 36h40a14 14 0 0 1 14 15l-2 10a9 9 0 0 1-15 4l-5-5H38l-5 5a9 9 0 0 1-15-4l-2-10a14 14 0 0 1 14-15Z" fill="{W}"/>
<path d="M33 45v12M27 51h12" stroke="#5f40dc" stroke-width="4.4" stroke-linecap="round"/>
<circle cx="64" cy="47" r="3.6" fill="#ff6b8a"/><circle cx="71" cy="54" r="3.6" fill="#5f40dc"/>'''),
    "calculator": ("#4e5a6e", "#252e3c", f'''<rect x="27" y="20" width="46" height="17" rx="5" fill="#d8f0e2"/>
<rect x="56" y="25" width="12" height="7" rx="2" fill="#2b3a33" fill-opacity=".45"/>
{"".join(f'<circle cx="{34 + 16 * c}" cy="{50 + 13 * r}" r="5.4" fill="{"#ff9f1a" if (r, c) == (2, 2) else W}" fill-opacity="{1 if (r, c) == (2, 2) else .9}"/>' for r in range(3) for c in range(3))}'''),
    "capture": ("#f2545c", "#c01825", f'''<circle cx="50" cy="50" r="25" fill="none" stroke="{W}" stroke-width="8"/>
<circle cx="50" cy="50" r="9" fill="{W}"/>'''),
    "clock": ("#3a4a62", "#1b2536", f'''<circle cx="50" cy="50" r="31" fill="{W}"/>
{"".join(f'<rect x="49" y="22" width="2" height="{6 if i % 3 == 0 else 3.5}" rx="1" fill="#1b2536" fill-opacity="{.8 if i % 3 == 0 else .35}" transform="rotate({i * 30} 50 50)"/>' for i in range(12))}
<path d="M50 50V34" stroke="#1b2536" stroke-width="4" stroke-linecap="round"/>
<path d="M50 50l13 7" stroke="#1b2536" stroke-width="3" stroke-linecap="round"/>
<path d="M50 50l-6 18" stroke="#ff7a1a" stroke-width="1.6" stroke-linecap="round"/>
<circle cx="50" cy="50" r="3" fill="#ff7a1a"/>'''),
    "files": ("#5aa2ef", "#1a5fc2", f'''<path d="M22 32a5 5 0 0 1 5-5h15l6 6h25a5 5 0 0 1 5 5v4H22Z" {GLASS}/>
<rect x="22" y="38" width="56" height="38" rx="6" fill="{W}"/>
<rect x="22" y="38" width="56" height="5" rx="2.5" fill="#1d66c8" fill-opacity=".12"/>'''),
    "notepad": ("#ffd24d", "#e39a00", f'''<rect x="27" y="20" width="46" height="60" rx="6" fill="{W}"/>
<rect x="27" y="20" width="46" height="12" rx="6" fill="#ffcf3a"/><rect x="27" y="27" width="46" height="5" fill="#ffcf3a"/>
<path d="M35 44h30M35 53h30M35 62h30M35 71h18" stroke="#e3a900" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>'''),
    "paint": ("#ffa84d", "#e2650a", f'''<path d="M50 20c18 0 31 12 31 26 0 10-8 13-14 12-5-1-8 2-7 7 2 6-1 13-11 13-17 0-29-13-29-29s13-29 30-29Z" fill="{W}"/>
<circle cx="35" cy="45" r="5" fill="#ff4d5e"/><circle cx="45" cy="32" r="5" fill="#ffc21a"/><circle cx="60" cy="32" r="5" fill="#35c46a"/><circle cx="70" cy="44" r="5" fill="#2f8bf0"/>
<circle cx="39" cy="62" r="5.4" fill="#e57a12" fill-opacity=".35"/>'''),
    "pcapps": ("#9277f5", "#5530d6", f'''<rect x="40" y="70" width="20" height="8" rx="2" {GLASS}/><rect x="32" y="76" width="36" height="5" rx="2.5" {GLASS}/>
<rect x="20" y="22" width="60" height="44" rx="7" fill="{W}"/>
<path d="M45 35v18l15-9Z" fill="#6c42e0" stroke="#6c42e0" stroke-width="3" stroke-linejoin="round"/>'''),
    "pcgames": ("#8466f0", "#4a28c8", f'''<rect x="40" y="70" width="20" height="8" rx="2" {GLASS}/><rect x="32" y="76" width="36" height="5" rx="2.5" {GLASS}/>
<rect x="20" y="22" width="60" height="44" rx="7" fill="{W}"/>
<path d="M38 36h24a8 8 0 0 1 8 9l-1 5a5 5 0 0 1-8.5 2.5L58 50H42l-2.5 2.5A5 5 0 0 1 31 50l-1-5a8 8 0 0 1 8-9Z" fill="#6c42e0"/>
<path d="M39 41v7M35.5 44.5h7" stroke="{W}" stroke-width="2.4" stroke-linecap="round"/><circle cx="61" cy="43" r="2.2" fill="{W}"/>'''),
    "player": ("#ff8a3d", "#d24e06", f'''<rect x="20" y="24" width="60" height="40" rx="8" fill="{W}"/>
<path d="M45 35v18l15-9Z" fill="#e8620c" stroke="#e8620c" stroke-width="3" stroke-linejoin="round"/>
<path d="M24 74c5-5 9-5 13 0s8 5 13 0 8-5 13 0 8 5 13 0" fill="none" stroke="{W}" stroke-opacity=".8" stroke-width="4" stroke-linecap="round"/>'''),
    "prompter": ("#56637a", "#2a3344", f'''<path d="M26 22h48a6 6 0 0 1 6 6v32a6 6 0 0 1-6 6H44l-12 11v-11h-6a6 6 0 0 1-6-6V28a6 6 0 0 1 6-6Z" fill="{W}"/>
<path d="M32 33h30" stroke="#ffc21a" stroke-width="4.5" stroke-linecap="round"/>
<path d="M32 44h36M32 54h24" stroke="#2a3344" stroke-opacity=".35" stroke-width="4" stroke-linecap="round"/>'''),
    "settings": ("#7c889c", "#454f62", f'''<rect x="22" y="25" width="56" height="20" rx="10" {GLASS}/><circle cx="68" cy="35" r="7.5" fill="{W}"/>
<rect x="22" y="55" width="56" height="20" rx="10" fill="{W}"/><circle cx="32" cy="65" r="7.5" fill="#454f62" fill-opacity=".55"/>'''),
    "studio": ("#ff6f9d", "#c4245d", f'''<circle cx="50" cy="50" r="28" fill="{W}"/>
<path d="M50 50V26a24 24 0 0 1 20.8 12Z" fill="#ffc21a"/><path d="M50 50l20.8-12A24 24 0 0 1 70.8 62Z" fill="#35c46a"/>
<path d="M50 50l20.8 12A24 24 0 0 1 50 74Z" fill="#2f8bf0"/><path d="M50 50v24a24 24 0 0 1 0-48Z" fill="#ff5a8a"/>
<circle cx="50" cy="50" r="7" fill="{W}"/>'''),
    "terminal": ("#3a4456", "#151a23", f'''<path d="M30 36l13 12-13 12" fill="none" stroke="#5be3a0" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
<rect x="47" y="61" width="26" height="6" rx="3" fill="{W}"/>'''),
    "weather": ("#6cc0f5", "#2c86d6", f'''<circle cx="61" cy="38" r="13" fill="#ffd23a"/>
<path d="M33 72a13 13 0 0 1-1-26 17 17 0 0 1 32-4 13 13 0 0 1 4 30Z" fill="{W}"/>'''),
    "trash": ("#8d99ad", "#56627a", trash(False)),
    "trash-full": ("#8d99ad", "#56627a", trash(True)),
}

if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name, (top, bottom, art) in ICONS.items():
        with open(os.path.join(OUT, name + ".svg"), "w", newline="\n") as f:
            f.write(icon(top, bottom, art))
    print(len(ICONS), "icons in", os.path.normpath(OUT))
