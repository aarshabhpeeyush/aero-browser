// ======================================================================================
// ============================ THE COMPUTER'S OWN POINTER ===============================
// ======================================================================================
// Settings → Appearance → Pointer changes the REAL pointer of the computer, not just the one inside
// Aquaris:
//  * Windows: Aquaris draws every pointer (arrow, hand, text, busy, resize, move, …) into .cur files and puts them in Windows' own pointer
//    settings (the same place as Control Panel → Mouse → Pointers), then tells Windows to reload them.
//  * Linux: Aquaris makes a cursor theme (~/.local/share/icons) and switches KDE Plasma and GNOME
//    to it.
//  * Mac: Apple doesn't let apps change the Mac's pointer, so there it stays inside Aquaris.
//  * iPad (and the web version): always the Aquaris pointer.
// "Normal" puts back exactly what the computer had before Aquaris changed it.

DEFAULTS.aquarisSysCursor = null;   // what the computer had before: { os, ... } (null = Aquaris hasn't changed it)

const sysCursorHere = inChrome && !inShell && (onWindows || onLinux);
// Hidden test copies must never change the real computer's pointer: they only make the files
const sysCursorTest = () => !!(Services.env.get("MOZ_HEADLESS") || Services.env.get("MOZ_MARIONETTE") || navigator.webdriver);
const SYS_CURSOR_SIZES = [32, 48, 64, 96, 128, 192, 256];

function cursorNote(page) {
  const note = page.querySelector("#cursorNote");
  if (!note) return;
  const fixed = onWeb || inShell;
  page.querySelector("#setCursorRow").hidden = fixed;
  note.textContent = fixed ? "Aquaris uses its own pointer here."
    : onMac ? "A Mac doesn't let apps change its pointer, so this is the pointer inside Aquaris."
    : sysCursorHere ? `This changes the pointer everywhere on your computer. Normal puts back ${onWindows ? "Windows'" : "your"} own pointer.`
    : "";
  note.hidden = !note.textContent;
}

// One picture → its pixels at each size, with where the tip is. Each picture is loaded once and
// drawn straight onto one canvas at every size (quick, even for 17 pointers × 7 sizes).
async function cursorFrames(src, hot, badge) {
  const load = async s => { const i = new Image(); i.src = s; await i.decode().catch(() => {}); return i; };
  const img = await load(src), hand = badge ? await load(badge) : null;
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  const out = [];
  for (const n of SYS_CURSOR_SIZES) {
    c.width = c.height = n;
    if (hand) {
      // your own picture, a bit smaller, with a little hand in the corner: "you can click this"
      g.drawImage(img, 0, 0, n * 0.8, n * 0.8);
      g.drawImage(hand, n * 0.45, n * 0.45, n * 0.55, n * 0.55);
    } else g.drawImage(img, 0, 0, n, n);
    out.push({ n, data: g.getImageData(0, 0, n, n).data, hx: Math.round(hot[0] * n), hy: Math.round(hot[1] * n) });
  }
  return out;
}

// Windows .cur: one 32-bit picture (with see-through edges) for each size
function makeCur(frames) {
  const parts = [];
  const head = new DataView(new ArrayBuffer(6 + 16 * frames.length));
  head.setUint16(2, 2, true);                 // 2 = cursor
  head.setUint16(4, frames.length, true);
  let offset = 6 + 16 * frames.length;
  frames.forEach((f, i) => {
    const n = f.n, maskRow = Math.ceil(n / 32) * 4, bytes = 40 + n * n * 4 + maskRow * n, e = 6 + 16 * i;
    head.setUint8(e, n >= 256 ? 0 : n);
    head.setUint8(e + 1, n >= 256 ? 0 : n);
    head.setUint16(e + 4, f.hx, true);
    head.setUint16(e + 6, f.hy, true);
    head.setUint32(e + 8, bytes, true);
    head.setUint32(e + 12, offset, true);
    offset += bytes;
    const px = new Uint8Array(bytes), b = new DataView(px.buffer);
    b.setUint32(0, 40, true);
    b.setInt32(4, n, true);
    b.setInt32(8, n * 2, true);               // the picture and its mask
    b.setUint16(12, 1, true);
    b.setUint16(14, 32, true);
    b.setUint32(20, n * n * 4 + maskRow * n, true);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const s = ((n - 1 - y) * n + x) * 4, d = 40 + (y * n + x) * 4;   // rows go bottom to top
      px[d] = f.data[s + 2]; px[d + 1] = f.data[s + 1]; px[d + 2] = f.data[s]; px[d + 3] = f.data[s + 3];
      if (!f.data[s + 3]) px[40 + n * n * 4 + y * maskRow + (x >> 3)] |= 0x80 >> (x & 7);
    }
    parts.push(px);
  });
  return concatBytes([new Uint8Array(head.buffer), ...parts]);
}

// Linux Xcursor file: the same pictures in X11's own format
function makeXcursor(frames) {
  const toc = 16 + 12 * frames.length;
  const size = toc + frames.reduce((t, f) => t + 36 + f.n * f.n * 4, 0);
  const b = new DataView(new ArrayBuffer(size));
  [0x58, 0x63, 0x75, 0x72].forEach((c, i) => b.setUint8(i, c));   // "Xcur"
  b.setUint32(4, 16, true);
  b.setUint32(8, 0x10000, true);
  b.setUint32(12, frames.length, true);
  let pos = toc;
  frames.forEach((f, i) => {
    b.setUint32(16 + i * 12, 0xfffd0002, true);
    b.setUint32(20 + i * 12, f.n, true);
    b.setUint32(24 + i * 12, pos, true);
    [36, 0xfffd0002, f.n, 1, f.n, f.n, f.hx, f.hy, 0].forEach((v, k) => b.setUint32(pos + k * 4, v, true));
    pos += 36;
    for (let p = 0; p < f.n * f.n; p++) {
      const r = f.data[p * 4], g = f.data[p * 4 + 1], bl = f.data[p * 4 + 2], a = f.data[p * 4 + 3];
      const pm = v => Math.round(v * a / 255);                        // premultiplied colours
      b.setUint32(pos, ((a << 24) | (pm(r) << 16) | (pm(g) << 8) | pm(bl)) >>> 0, true);
      pos += 4;
    }
  });
  return new Uint8Array(b.buffer);
}
function concatBytes(list) {
  const out = new Uint8Array(list.reduce((t, a) => t + a.length, 0));
  let i = 0;
  for (const a of list) { out.set(a, i); i += a.length; }
  return out;
}
// A short name from the settings, so a changed pointer gets new files (Windows and Linux both keep
// pointers they've already loaded)
const cursorTag = key => { let h = 5381; for (const c of key) h = ((h * 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };

// ----- Every pointer, in the Aquaris style -----
// Same recipe as the arrow and hand: Aquaris's colour, a white rim, a soft dark edge. Drawn on a
// 32×32 grid; "hot" is the spot that clicks (as a part of the picture's width and height).
function cursorSet(accent) {
  const svg = body => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><defs><linearGradient id="gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>${body}</svg>`);
  const EDGE = "rgba(0,20,50,.45)";
  const shape = (d, t = "") => `<g ${t}><path d="${d}" fill="none" stroke="${EDGE}" stroke-width="3" stroke-linejoin="round"/><path d="${d}" fill="${accent}" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/><path d="${d}" fill="url(#gl)"/></g>`;
  const line = d => `<path d="${d}" fill="none" stroke="${EDGE}" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#fff" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${accent}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`;
  const ARROW = "M3 2l15 7.5-6.2 1.8L8.5 18z";
  const arrow = (k = 1.333) => shape(ARROW, `transform="scale(${k})"`);
  const ring = (cx, cy, r, sw, part) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${EDGE}" stroke-width="${sw + 1.6}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#fff" stroke-width="${sw}"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${accent}" stroke-width="${sw - 1.8}" stroke-linecap="round" stroke-dasharray="${(2 * Math.PI * r * part).toFixed(1)} 200" transform="rotate(-90 ${cx} ${cy})"/>`;
  const bead = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${accent}" stroke="#fff" stroke-width="1.5"/><circle cx="${cx}" cy="${cy}" r="${r + 1.4}" fill="none" stroke="${EDGE}" stroke-width="1.2"/><ellipse cx="${cx}" cy="${cy - r * 0.45}" rx="${r * 0.7}" ry="${r * 0.4}" fill="#fff" opacity=".5"/>`;
  const TWO = "M3 16l6-6v4h14v-4l6 6-6 6v-4H9v4z";
  const tip = [0.125, 0.083], tipSmall = [0.1, 0.07];
  return {
    arrow:   { win: "Arrow", hot: tip, src: svg(arrow()), linux: ["default", "left_ptr", "arrow", "top_left_arrow"] },
    hand:    { win: "Hand", hot: [0.41, 0.08], linux: ["pointer", "hand1", "hand2", "pointing_hand", "openhand", "grab", "e29285e634086352946a0e7090d73106", "9d800788f1b08800ae810202380a0822"] },
    text:    { win: "IBeam", hot: [0.5, 0.5], src: svg(line("M11 5c3 0 5 1 5 3v16c0 2-2 3-5 3M21 5c-3 0-5 1-5 3v16c0 2 2 3 5 3")), linux: ["text", "xterm", "ibeam", "vertical-text"] },
    wait:    { win: "Wait", hot: [0.5, 0.5], src: svg(ring(16, 16, 10, 5.4, 0.7)), linux: ["wait", "watch"] },
    busy:    { win: "AppStarting", hot: tipSmall, src: svg(arrow(1.1) + ring(23.5, 23.5, 5, 3.8, 0.7)), linux: ["progress", "left_ptr_watch", "half-busy", "00000000000000020006000e7e9ffc3f", "08e8e1c95fe2fc01f976f1e063a24ccd", "3ecb610c1bf2410f44200f48c40d3599"] },
    help:    { win: "Help", hot: tipSmall, src: svg(arrow(1.1) + bead(23.5, 23.5, 7) + `<text x="23.5" y="27.6" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-weight="700" font-size="11" fill="#fff">?</text>`), linux: ["help", "question_arrow", "whats_this", "left_ptr_help", "5c6cd98b3f3ebcb1f9c7f1c204630408", "d9ce0ab605698f320427677b458ad60b"] },
    cross:   { win: "Crosshair", hot: [0.5, 0.5], src: svg(line("M16 3v8M16 21v8M3 16h8M21 16h8") + bead(16, 16, 1.6)), linux: ["crosshair", "cross", "tcross", "cell"] },
    pen:     { win: "NWPen", hot: [0.125, 0.875], src: svg(shape("M4 28l3-8L21.5 5.5a3 3 0 0 1 4.2 0l.8.8a3 3 0 0 1 0 4.2L12 25z")), linux: ["pencil", "draft"] },
    no:      { win: "No", hot: [0.5, 0.5], src: svg(`<circle cx="16" cy="16" r="11" fill="none" stroke="${EDGE}" stroke-width="5.4"/><circle cx="16" cy="16" r="11" fill="none" stroke="#fff" stroke-width="3.8"/><circle cx="16" cy="16" r="11" fill="none" stroke="${accent}" stroke-width="1.9"/>` + line("M8.4 8.4l15.2 15.2")), linux: ["not-allowed", "no-drop", "forbidden", "circle", "crossed_circle", "03b6e0fcb3499374a867c041f52298f0"] },
    ns:      { win: "SizeNS", hot: [0.5, 0.5], src: svg(shape(TWO, `transform="rotate(90 16 16)"`)), linux: ["ns-resize", "n-resize", "s-resize", "sb_v_double_arrow", "v_double_arrow", "size_ver", "row-resize", "top_side", "bottom_side", "00008160000006810000408080010102"] },
    we:      { win: "SizeWE", hot: [0.5, 0.5], src: svg(shape(TWO)), linux: ["ew-resize", "e-resize", "w-resize", "sb_h_double_arrow", "h_double_arrow", "size_hor", "col-resize", "left_side", "right_side", "028006030e0e7ebffc7f7070c0600140"] },
    nwse:    { win: "SizeNWSE", hot: [0.5, 0.5], src: svg(shape(TWO, `transform="rotate(45 16 16)"`)), linux: ["nwse-resize", "nw-resize", "se-resize", "size_fdiag", "bd_double_arrow", "top_left_corner", "bottom_right_corner", "c7088f0f3e6c8088236ef8e1e3e70000"] },
    nesw:    { win: "SizeNESW", hot: [0.5, 0.5], src: svg(shape(TWO, `transform="rotate(-45 16 16)"`)), linux: ["nesw-resize", "ne-resize", "sw-resize", "size_bdiag", "fd_double_arrow", "top_right_corner", "bottom_left_corner", "fcf1c3c7cd4491d801f1e1c78f100000"] },
    move:    { win: "SizeAll", hot: [0.5, 0.5], src: svg(shape("M16 2l5 5h-3v7h7v-3l5 5-5 5v-3h-7v7h3l-5 5-5-5h3v-7H7v3l-5-5 5-5v3h7V7h-3z")), linux: ["move", "all-scroll", "fleur", "size_all", "grabbing", "closedhand", "dnd-move", "4498f0e0c1937ffe01fd06f973665830", "9081237383d90e509aa00f00170e968f"] },
    up:      { win: "UpArrow", hot: [0.5, 0.06], src: svg(shape("M16 2l9 10h-5.5v17h-7V12H7z")), linux: ["up-arrow", "sb_up_arrow", "center_ptr"] },
    pin:     { win: "Pin", hot: tipSmall, src: svg(arrow(1.1) + shape("M23 13a5.5 5.5 0 0 1 5.5 5.5c0 4.2-5.5 10-5.5 10s-5.5-5.8-5.5-10A5.5 5.5 0 0 1 23 13z") + `<circle cx="23" cy="18.5" r="2" fill="#fff"/>`), linux: [] },
    person:  { win: "Person", hot: tipSmall, src: svg(arrow(1.1) + shape("M23 14a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8zM16.5 30c0-4.4 2.9-7 6.5-7s6.5 2.6 6.5 7z")), linux: [] }
  };
}

// ----- Windows -----
function winCursorKey() {
  const key = Cc["@mozilla.org/windows-registry-key;1"].createInstance(Ci.nsIWindowsRegKey);
  key.open(key.ROOT_KEY_CURRENT_USER, "Control Panel\\Cursors", key.ACCESS_ALL);
  return key;
}
const expandEnv = s => String(s || "").replace(/%([^%]+)%/g, (m, n) => Services.env.get(n) || m);
// Tell Windows: the pointer size (the same call as Settings → Accessibility → Mouse pointer → Size),
// then reload every pointer from its settings
function winReloadCursors(base) {
  const { ctypes } = ChromeUtils.importESModule("resource://gre/modules/ctypes.sys.mjs");
  const user32 = ctypes.open("user32.dll");
  try {
    if (base) {
      const setSize = user32.declare("SystemParametersInfoW", ctypes.winapi_abi, ctypes.int32_t, ctypes.uint32_t, ctypes.uint32_t, ctypes.uintptr_t, ctypes.uint32_t);
      setSize(0x2029, 0, base, 3);   // the pointer size, saved and announced
    }
    const spi = user32.declare("SystemParametersInfoW", ctypes.winapi_abi, ctypes.int32_t, ctypes.uint32_t, ctypes.uint32_t, ctypes.voidptr_t, ctypes.uint32_t);
    spi(0x57, 0, null, 3);   // SPI_SETCURSORS, saved and announced to every app
  } finally { user32.close(); }
}
const WIN_ROLES = ["Arrow", "Help", "AppStarting", "Wait", "Crosshair", "IBeam", "NWPen", "No", "SizeNS", "SizeWE", "SizeNWSE", "SizeNESW", "SizeAll", "UpArrow", "Hand", "Pin", "Person"];
async function winSetCursors(paths, base) {
  const key = winCursorKey();
  let backup = settings.aquarisSysCursor;
  try {
    if (!backup) {
      const read = n => (key.hasValue(n) ? expandEnv(key.readStringValue(n)) : "");
      backup = { os: "windows", scheme: read(""), base: key.hasValue("CursorBaseSize") ? key.readIntValue("CursorBaseSize") : null, roles: Object.fromEntries(WIN_ROLES.map(r => [r, read(r)])) };
    }
    for (const [role, path] of Object.entries(paths)) key.writeStringValue(role, path);
    key.writeStringValue("", "Aquaris");
    key.writeIntValue("CursorBaseSize", base);
  } finally { key.close(); }
  if (!settings.aquarisSysCursor) { settings.aquarisSysCursor = backup; await store.set({ aquarisSysCursor: backup }); }
  winReloadCursors(base);
}
async function winRestoreCursors(b) {
  const key = winCursorKey();
  try {
    for (const r of WIN_ROLES) key.writeStringValue(r, b.roles?.[r] || "");
    key.writeStringValue("", b.scheme || "");
    if (b.base == null) { if (key.hasValue("CursorBaseSize")) key.removeValue("CursorBaseSize"); }
    else key.writeIntValue("CursorBaseSize", b.base);
  } finally { key.close(); }
  winReloadCursors(b.base || 32);
}

// ----- Linux -----
const kde = async () => (await has("plasma-apply-cursortheme")) ? ((await has("kwriteconfig6")) ? "6" : "5") : "";
async function linuxCurrent() {
  const v = await kde();
  if (v) {
    const read = async (k, d) => (await run(`kreadconfig${v}`, ["--file", "kcminputrc", "--group", "Mouse", "--key", k, "--default", d]).catch(() => d)).trim() || d;
    return { os: "linux", theme: await read("cursorTheme", "breeze_cursors"), size: +(await read("cursorSize", "24")) || 24 };
  }
  if (await has("gsettings")) {
    const g = async k => (await run("gsettings", ["get", "org.gnome.desktop.interface", k]).catch(() => "")).trim().replace(/^'|'$/g, "");
    return { os: "linux", theme: (await g("cursor-theme")) || "Adwaita", size: +(await g("cursor-size")) || 24 };
  }
  return { os: "linux", theme: "default", size: 24 };
}
async function linuxUseTheme(theme, size) {
  const v = await kde();
  if (v) {
    await run(`kwriteconfig${v}`, ["--file", "kcminputrc", "--group", "Mouse", "--key", "cursorSize", String(size)]).catch(() => {});
    await run("plasma-apply-cursortheme", ["--size", String(size), theme]).catch(() => run("plasma-apply-cursortheme", [theme]));
  }
  if (await has("gsettings")) {
    await run("gsettings", ["set", "org.gnome.desktop.interface", "cursor-theme", theme]).catch(() => {});
    await run("gsettings", ["set", "org.gnome.desktop.interface", "cursor-size", String(size)]).catch(() => {});
  }
}
const linuxIcons = () => PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, ".local", "share", "icons");

// ----- Putting it on, taking it off -----
let sysCursorKey = "", sysCursorBusy = Promise.resolve();
window.Aquaris.sysCursorLast = null;   // for the test copy: what was made last
function sysCursorApply(L) {
  const key = [L.cursor, L.cursorSize, L.cursor === "own" ? (L.ownCursor || "").length : 0, getComputedStyle(document.body).getPropertyValue("--accent").trim()].join("|");
  if (key === sysCursorKey) return sysCursorBusy;
  sysCursorKey = key;
  return (sysCursorBusy = sysCursorBusy.then(() => sysCursorDo(L, key)).catch(e => console.warn("Aquaris pointer:", e)));
}
async function sysCursorDo(L, key) {
  const off = L.cursor === "normal" || (L.cursor === "own" && !L.ownCursor);
  const testing = sysCursorTest();
  if (off) {
    const b = settings.aquarisSysCursor;
    if (!b || testing) return;
    if (onWindows && b.os === "windows") await winRestoreCursors(b);
    if (onLinux && b.os === "linux") await linuxUseTheme(b.theme, b.size);
    settings.aquarisSysCursor = null;
    await store.set({ aquarisSysCursor: null });
    return;
  }
  const own = L.cursor === "own", art = cursorArt();
  const accent = getComputedStyle(document.body).getPropertyValue("--accent").trim() || "#2a7de1";
  const set = cursorSet(accent);
  set.hand.src = art.handSrc;
  // Your own picture: it becomes the arrow, and the hand gets a little hand on it; the rest stay Aquaris's
  if (own) { set.arrow = { ...set.arrow, src: L.ownCursor, hot: [0, 0] }; set.hand = { ...set.hand, src: L.ownCursor, hot: [0, 0], badge: art.handSrc }; }
  const frames = {};
  for (const [id, c] of Object.entries(set)) frames[id] = await cursorFrames(c.src, c.hot, c.badge);
  const tag = cursorTag(key), size = Math.min(64, L.cursorSize || 24);
  if (onWindows) {
    const dir = testing ? PathUtils.join(PathUtils.profileDir, "test-cursors") : PathUtils.join(Services.dirsvc.get("AppData", Ci.nsIFile).path, "Aquaris", "Cursors");
    await IOUtils.makeDirectory(dir, { ignoreExisting: true });
    for (const old of await IOUtils.getChildren(dir).catch(() => [])) if (/aquaris-[a-z]+-[a-z0-9]+\.cur$/.test(old) && !old.endsWith(`-${tag}.cur`)) await IOUtils.remove(old).catch(() => {});
    const paths = {};
    for (const [id, c] of Object.entries(set)) {
      paths[c.win] = PathUtils.join(dir, `aquaris-${id}-${tag}.cur`);
      await IOUtils.write(paths[c.win], makeCur(frames[id]));
    }
    // Windows' pointer size: 32 is its normal one (Aquaris's 24), up to 256 in steps of 16, so every
    // step of the slider makes a difference
    const base = size <= 24 ? 32 : Math.min(256, 32 + Math.round((size - 24) / 40 * 14) * 16);
    window.Aquaris.sysCursorLast = { paths, base };
    if (!testing) await winSetCursors(paths, base);
  } else if (onLinux) {
    const icons = testing ? PathUtils.join(PathUtils.profileDir, "test-icons") : linuxIcons();
    const name = `Aquaris-${tag}`, dir = PathUtils.join(icons, name), curs = PathUtils.join(dir, "cursors");
    const before = settings.aquarisSysCursor || (testing ? { os: "linux", theme: "Adwaita", size: 24 } : await linuxCurrent());
    await IOUtils.makeDirectory(curs, { ignoreExisting: true });
    await IOUtils.writeUTF8(PathUtils.join(dir, "index.theme"), `[Icon Theme]\nName=Aquaris\nComment=The Aquaris pointer\nInherits=${before.theme}\n`);
    for (const [id, c] of Object.entries(set)) {
      const x = makeXcursor(frames[id]);
      for (const n of c.linux) await IOUtils.write(PathUtils.join(curs, n), x);
    }
    // older Aquaris pointers (made by Aquaris, so safe to remove)
    for (const old of await IOUtils.getChildren(icons).catch(() => [])) if (/[\\/]Aquaris-[a-z0-9]+$/.test(old) && old !== dir) await IOUtils.remove(old, { recursive: true }).catch(() => {});
    window.Aquaris.sysCursorLast = { theme: name, dir, inherits: before.theme };
    if (testing) return;
    if (!settings.aquarisSysCursor) { settings.aquarisSysCursor = before; await store.set({ aquarisSysCursor: before }); }
    await linuxUseTheme(name, Math.max(16, Math.round(size)));
  }
}

// The Pointer setting now decides the computer's pointer; Aquaris itself just uses it
if (sysCursorHere) {
  const pagePointer = applyCursor;
  applyCursor = async function (L) {
    await pagePointer({ ...L, cursor: "normal" });
    sysCursorApply(L);
  };
} else if (onWeb || inShell) {
  // iPad and the web: the Aquaris pointer, always
  const pagePointer = applyCursor;
  applyCursor = L => pagePointer({ ...L, cursor: "aquaris" });
}
