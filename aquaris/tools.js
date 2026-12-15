// Desktop tools: a wallpaper menu in the top bar (with your own picture library, crossfades and a
// slideshow), Focus blur, keyboard sounds, and the Prompter app.

// ======================================================================================
// =================================== WALLPAPERS =========================================
// ======================================================================================
// The wallpaper button in the top bar opens a menu: the built-in wallpapers and your own pictures,
// one click to change (with a soft crossfade), and a slideshow. Your pictures are kept in Aquaris's
// own storage on this device (one set per account), so nothing breaks if the originals move.

const wallLib = () => settings.aquarisWallLib || [];
const wallUrls = {};   // library id → object URL
async function wallUrl(id) {
  if (wallUrls[id]) return wallUrls[id];
  const blob = await mediaDB.get(mediaKey("wall-lib:" + id)).catch(() => null);
  return blob ? (wallUrls[id] = URL.createObjectURL(blob)) : null;
}
// Crossfade: a copy of the old wallpaper on top, fading out, whenever the wallpaper changes
const wallFade = html("div", "wall-fade");
document.body.prepend(wallFade);
function wallSnapshot() {
  const cs = getComputedStyle(document.body, "::before");
  return { image: cs.backgroundImage, color: cs.backgroundColor, position: cs.backgroundPosition, size: cs.backgroundSize };
}
const _applyLookWall = applyLook;
applyLook = function (...a) {
  const before = wallSnapshot();
  const r = _applyLookWall.apply(this, a);
  // A picture from your library
  const w = settings.aquarisWall || "";
  if (w.startsWith("lib:")) {
    const id = w.slice(4), vid = wallLib().find(x => x.id === id && x.video);
    // a video from your list plays over its own still frame (which shows while it loads)
    document.body.classList.toggle("video-wall", !!vid);
    if (vid) { document.body.dataset.wall = "own"; document.body.style.setProperty("--own-wall", `url("${vid.thumb}")`); }
    else if (wallUrls[id]) { document.body.dataset.wall = "own"; document.body.style.setProperty("--own-wall", `url("${wallUrls[id]}")`); }
    else { document.body.dataset.wall = document.body.dataset.skin || "tide"; wallUrl(id).then(u => u && applyLook()); }
  }
  const after = wallSnapshot();
  if (before.image !== after.image && before.image !== "none" && !document.body.classList.contains("less-motion")) {
    Object.assign(wallFade.style, { backgroundImage: before.image, backgroundColor: before.color, backgroundPosition: before.position, backgroundSize: before.size });
    wallFade.classList.remove("going");
    wallFade.hidden = false;
    void wallFade.offsetWidth;
    wallFade.classList.add("going");
    clearTimeout(wallFade.t);
    wallFade.t = setTimeout(() => { wallFade.hidden = true; wallFade.classList.remove("going"); }, 900);
  }
  return r;
};
wallFade.hidden = true;
const setWall = id => save({ aquarisWall: id }).then(() => { wallShow.last = Date.now(); drawWallMenu(); });
// Add pictures and videos (Aquaris's file picker, several at once)
const WALL_VIDEO = /\.(mp4|webm|m4v|mov|ogv)$/i;
// A still frame from a video, for its tile (a second in, past any black opening frame)
async function videoThumb(url) {
  const v = Object.assign(document.createElement("video"), { muted: true, preload: "auto", src: url });
  await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; });
  v.currentTime = Math.min(1, (v.duration || 2) / 2);
  await new Promise(ok => { v.onseeked = ok; setTimeout(ok, 1500); });
  const c = Object.assign(document.createElement("canvas"), { width: 240, height: Math.round(240 * v.videoHeight / v.videoWidth) || 135 });
  c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.75);
}
async function addWallPictures() {
  const paths = await aquarisPick({ title: "Add wallpapers", multiple: true, filters: [{ title: "Pictures and videos", exts: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif", "mp4", "webm", "m4v", "mov", "ogv"] }] });
  if (!paths?.length) return;
  const added = [];
  for (const p of paths) {
    try {
      const bytes = await IOUtils.read(p);
      if (WALL_VIDEO.test(p)) {
        const blob = new Blob([bytes], { type: /\.webm$/i.test(p) ? "video/webm" : /\.ogv$/i.test(p) ? "video/ogg" : /\.mov$/i.test(p) ? "video/quicktime" : "video/mp4" });
        const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
        await mediaDB.put(mediaKey("wall-lib:" + id), blob);
        wallUrls[id] = URL.createObjectURL(blob);
        added.push({ id, video: true, name: PathUtils.filename(p).replace(/\.[^.]+$/, ""), thumb: await videoThumb(wallUrls[id]) });
        continue;
      }
      const blob = new Blob([bytes], { type: /\.png$/i.test(p) ? "image/png" : /\.webp$/i.test(p) ? "image/webp" : "image/jpeg" });
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
      await mediaDB.put(mediaKey("wall-lib:" + id), blob);
      // A small picture for the menu
      const img = new Image();
      img.src = URL.createObjectURL(blob);
      await img.decode();
      const c = Object.assign(document.createElement("canvas"), { width: 240, height: Math.round(240 * img.height / img.width) || 135 });
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      wallUrls[id] = img.src;
      added.push({ id, name: PathUtils.filename(p).replace(/\.[^.]+$/, ""), thumb: c.toDataURL("image/jpeg", 0.75) });
    } catch (e) { console.warn("Wallpaper:", e); }
  }
  if (!added.length) return toast({ title: "Wallpaper", body: "Those files couldn't be read (videos need to be MP4 or WebM)." });
  await save({ aquarisWallLib: [...wallLib(), ...added] });
  setWall("lib:" + added[0].id);
}
async function removeWallPicture(id) {
  await save({ aquarisWallLib: wallLib().filter(x => x.id !== id), ...(settings.aquarisWall === "lib:" + id ? { aquarisWall: "auto" } : {}) });
  mediaDB.put(mediaKey("wall-lib:" + id), null).catch(() => {});
  drawWallMenu();
}
// The order "next" goes in: your pictures, or the built-in ones if you have none
const wallCycle = () => (wallLib().length ? wallLib().map(x => "lib:" + x.id) : ["tide", "dusk", "aqua", "hills"]);
function nextWall(step = 1, random = false) {
  const list = wallCycle(), i = list.indexOf(settings.aquarisWall);
  let next = random ? list[Math.floor(Math.random() * list.length)] : list[(i + step + list.length) % list.length];
  if (random && list.length > 1) while (next === settings.aquarisWall) next = list[Math.floor(Math.random() * list.length)];
  setWall(next);
}
// Slideshow
const wallShow = { last: Date.now() };
setInterval(() => {
  const S = settings.aquarisWallShow;
  if (!S?.on || document.visibilityState !== "visible") return;
  if (Date.now() - wallShow.last >= (S.minutes || 30) * 60000) nextWall(1, !!S.shuffle);
}, 30000);
addEventListener("keydown", e => {
  if (!(e.ctrlKey && e.altKey) || e.shiftKey) return;
  if (e.code === "BracketRight") { e.preventDefault(); nextWall(1); }
  if (e.code === "BracketLeft") { e.preventDefault(); nextWall(-1); }
  if (e.code === "Backslash") { e.preventDefault(); nextWall(1, true); }
});

// ----- The button and its menu -----
const wallBtn = html("button", "tb-btn tb-wall");
wallBtn.id = "tbWall";
wallBtn.title = "Wallpaper";
wallBtn.append(html("i", "tb-wall-pic"));
$("#tbBell").before(wallBtn);
const wallMenu = html("div", "wall-menu");
wallMenu.id = "wallMenu";
wallMenu.hidden = true;
document.body.append(wallMenu);
overlays.push("#wallMenu");
const BUILT_IN_WALLS = [["auto", "The style's own"], ["m-silk", "Silk"], ["m-bloom", "Bloom"], ["m-hills", "Sunset hills"], ["m-arcs", "Arcs"], ["m-panes", "Panes"], ["s-seaglass", "Sea glass"], ["s-caustics", "Caustics"], ["s-surface", "Surface"], ["s-midnight", "Midnight"], ["tide", "Tide"], ["dusk", "Dusk"], ["aqua", "Aquaris"], ["hills", "Hills"]];
function paintWallButton() {
  const pic = wallBtn.firstChild, cs = getComputedStyle(document.body, "::before");
  pic.style.backgroundImage = cs.backgroundImage;
  pic.style.backgroundColor = cs.backgroundColor;
}
lookHooks.push(() => setTimeout(paintWallButton, 50));
function drawWallMenu() {
  if (wallMenu.hidden) return;
  wallMenu.textContent = "";
  const cur = settings.aquarisWall || "auto";
  const tile = (id, label, setBg) => {
    const b = html("button", "wm-tile" + (cur === id ? " on" : ""));
    const pic = html("i");
    setBg(pic);
    b.append(pic, html("span", "", label));
    b.title = label;
    b.addEventListener("click", () => setWall(id));
    return b;
  };
  wallMenu.append(html("b", "wm-h", "Wallpaper"));
  const grid = html("div", "wm-grid");
  for (const [id, name] of BUILT_IN_WALLS) grid.append(tile(id, name, pic => pic.classList.add("w-" + id)));
  wallMenu.append(grid);
  wallMenu.append(html("small", "wm-sub", "Your pictures and videos"));
  const mine = html("div", "wm-grid");
  for (const p of wallLib()) {
    const b = tile("lib:" + p.id, p.name, pic => { pic.style.backgroundImage = `url("${p.thumb}")`; if (p.video) pic.classList.add("wm-video"); });
    b.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); showMenu(e, [["Use this wallpaper", () => setWall("lib:" + p.id)], null, ["Remove from the list", () => removeWallPicture(p.id)]]); });
    mine.append(b);
  }
  if (inChrome) {
    const add = html("button", "wm-tile wm-add");
    add.append(html("i", "", "+"), html("span", "", "Add pictures or videos"));
    add.addEventListener("click", () => { wallMenu.hidden = true; addWallPictures(); });
    mine.append(add);
  }
  wallMenu.append(mine);
  // Slideshow
  const S = { on: false, minutes: 30, shuffle: false, ...(settings.aquarisWallShow || {}) };
  const show = html("div", "wm-show");
  const on = Object.assign(html("input"), { type: "checkbox", checked: S.on });
  const every = html("select");
  for (const [m, l] of [[5, "every 5 minutes"], [15, "every 15 minutes"], [30, "every 30 minutes"], [60, "every hour"], [180, "every 3 hours"], [1440, "every day"]]) every.append(new Option(l, m, false, m === S.minutes));
  const shuffle = Object.assign(html("input"), { type: "checkbox", checked: S.shuffle });
  const saveShow = () => save({ aquarisWallShow: { on: on.checked, minutes: +every.value, shuffle: shuffle.checked } }).then(() => (wallShow.last = Date.now()));
  on.addEventListener("change", saveShow); every.addEventListener("change", saveShow); shuffle.addEventListener("change", saveShow);
  const l1 = html("label", "wm-row"); l1.append(on, html("span", "", "Slideshow"), every);
  const l2 = html("label", "wm-row"); l2.append(shuffle, html("span", "", "In any order"));
  show.append(l1, l2);
  wallMenu.append(show);
  const foot = html("div", "wm-foot");
  foot.append(html("small", "", "Ctrl+Alt+] next · [ back · \\ random"));
  const more = html("button", "wm-more", "Settings…");
  more.addEventListener("click", () => { wallMenu.hidden = true; openSystem("settings"); });
  foot.append(more);
  wallMenu.append(foot);
}
wallBtn.addEventListener("click", e => {
  e.stopPropagation();
  const open = wallMenu.hidden;
  closeOverlays("#wallMenu");
  wallMenu.hidden = !open;
  if (!open) return;
  const r = wallBtn.getBoundingClientRect();
  wallMenu.style.top = r.bottom + 6 + "px";
  wallMenu.style.right = Math.max(8, innerWidth - r.right - 60) + "px";
  drawWallMenu();
});
document.addEventListener("pointerdown", e => { if (!wallMenu.hidden && !e.target.closest("#wallMenu, #tbWall, #menu")) wallMenu.hidden = true; });
// In Aqua Bar too (as the "Wallpaper" module)
BAR_MODULES.wallpaper = ["Wallpaper", () => wallBtn];
BAR_ORIGINAL.push(wallBtn);
if (!ADDON_DEFAULTS.bar.right.includes("wallpaper")) ADDON_DEFAULTS.bar.right.splice(ADDON_DEFAULTS.bar.right.indexOf("bell"), 0, "wallpaper");
// A bar you set up before the Wallpaper button existed gets it once, next to the bell (you can still
// take it out); after that your layout is left alone
readyHooks.push(() => {
  const B = settings.aquarisAddons?.bar;
  if (!B || B.gotWallpaper || ["left", "center", "right"].some(s => B[s]?.includes("wallpaper"))) return;
  const right = [...(B.right || ADDON_DEFAULTS.bar.right)].filter(m => m !== "wallpaper");
  const at = right.indexOf("bell");
  right.splice(at < 0 ? right.length : at, 0, "wallpaper");
  settings.aquarisAddons = { ...settings.aquarisAddons, bar: { ...B, right, gotWallpaper: true } };
  store.set({ aquarisAddons: settings.aquarisAddons });
});
readyHooks.push(() => { if (addon("bar").on) applyBar(); paintWallButton(); if ((settings.aquarisWall || "").startsWith("lib:")) applyLook(); });

// ======================================================================================
// ===================================== FOCUS ============================================
// ======================================================================================
// Blurs everything except the window you're using. Turn it on in Add-ons; then shake the pointer
// on the desktop, or press Ctrl+Alt+F, to switch it on and off. How much blur is up to you.
ADDON_DEFAULTS.focus = { on: false, blur: 10, dim: 15, shake: true, active: false };
ADDON_INFO.push(["focus", "Focus", "Blur everything except the window you're using (Ctrl+Alt+F).", "view", "#0f766e"]);
function applyFocus() {
  const F = addon("focus"), w = activeWin();
  const on = F.on && F.active && !!w;
  document.body.classList.toggle("focusing", on);
  document.body.style.setProperty("--fb", F.blur + "px");
  document.body.style.setProperty("--fd", String(F.dim / 100));
}
function toggleFocus(force) {
  const F = addon("focus");
  if (!F.on) return Promise.resolve();
  return setAddon("focus", { active: force ?? !F.active });
}
const _focusWinFocus = focusWin;
focusWin = function (...a) { const r = _focusWinFocus.apply(this, a); applyFocus(); return r; };
const _applyAddonsFocus = applyAddons;
applyAddons = function (...a) { const r = _applyAddonsFocus.apply(this, a); applyFocus(); applyKeySounds(); return r; };
new MutationObserver(() => applyFocus()).observe($("#windows"), { childList: true, attributes: true, attributeFilter: ["class"] });
addEventListener("keydown", e => { if (e.ctrlKey && e.altKey && !e.shiftKey && e.code === "KeyF") { e.preventDefault(); toggleFocus(); } });
// A shake: the pointer going back and forth quickly, several times
{
  let xs = [], lastDir = 0, turns = [];
  addEventListener("pointermove", e => {
    if (!addon("focus").on || !addon("focus").shake || e.pointerType !== "mouse") return;
    const now = performance.now();
    xs.push([now, e.clientX]);
    xs = xs.filter(([t]) => now - t < 120);
    const dx = xs[xs.length - 1][1] - xs[0][1];
    if (Math.abs(dx) < 40) return;
    const dir = Math.sign(dx);
    if (dir !== lastDir) { lastDir = dir; turns.push(now); turns = turns.filter(t => now - t < 700); if (turns.length >= 5) { turns = []; toggleFocus(); } }
  }, true);
}
ADDON_SETTINGS.focus = redraw => {
  const F = addon("focus"), box = html("div", "ao-set");
  box.append(slider("Blur", 2, 30, F.blur, "px", v => setAddon("focus", { blur: v })));
  box.append(slider("Darken", 0, 60, F.dim, "%", v => setAddon("focus", { dim: v })));
  const sh = html("label", "ao-row switch");
  const cb = Object.assign(html("input"), { type: "checkbox", checked: F.shake });
  cb.addEventListener("change", () => setAddon("focus", { shake: cb.checked }));
  sh.append(html("span", "", "Shake the pointer to switch it on and off"), cb);
  box.append(sh);
  const now = html("button", "btn", F.active ? "Switch Focus off" : "Switch Focus on now");
  now.addEventListener("click", () => toggleFocus().then(redraw));
  box.append(now);
  return box;
};

// ======================================================================================
// ================================= KEYBOARD SOUNDS ======================================
// ======================================================================================
// The sound of a real mechanical keyboard as you type. Every switch is a real recording, every key on
// its own, pressed and released, and placed left or right like it sits on the keyboard:
//  - IBM Model M (the default): buckling springs, from Bucklespring (GPL-2.0: sounds/model-m/CREDITS.txt)
//  - Cherry MX Black (linear), MX Brown (tactile), MX Blue (clicky) and Topre: from Mechvibes (MIT:
//    sounds/<name>/CREDITS.txt). Each is one recording of the whole keyboard plus keys.json, which
//    says where each key's press and release are in it (in ms).
ADDON_DEFAULTS.keys = { on: false, switch: "modelm", volume: 60, up: true };
ADDON_INFO.push(["keys", "Keyboard sounds", "Real mechanical keyboard sounds as you type.", "speaker", "#475569", true]);
const KEY_SWITCHES = {
  modelm: { name: "IBM Model M", about: "Buckling springs, loud and clicky", real: "sounds/model-m/" },
  linear: { name: "Cherry MX Black", about: "Linear: smooth and deep", pack: "sounds/mx-black/", gain: 0.85 },
  tactile: { name: "Cherry MX Brown", about: "Tactile: a soft bump", pack: "sounds/mx-brown/", gain: 0.85 },
  clicky: { name: "Cherry MX Blue", about: "Clicky: a sharp click", pack: "sounds/mx-blue/", gain: 0.85 },
  topre: { name: "Topre", about: "Soft, deep thock", pack: "sounds/topre/", gain: 2.2 }
};
let keyCtx = null;
const keyBank = {};   // switch → { down: [buffers], up: [buffers], space: [...], enter: [...] }
// ----- The real recordings -----
// Each key's Linux/PC key code (what the recordings are named by), from the key's place on the keyboard
const KEY_CODES = { Escape: 1, Minus: 12, Equal: 13, Backspace: 14, Tab: 15, BracketLeft: 26, BracketRight: 27, Enter: 28, ControlLeft: 29, Semicolon: 39, Quote: 40,
  Backquote: 41, ShiftLeft: 42, Backslash: 43, Comma: 51, Period: 52, Slash: 53, ShiftRight: 54, NumpadMultiply: 55, AltLeft: 56, Space: 57, CapsLock: 58, NumLock: 69,
  ScrollLock: 70, Numpad7: 71, Numpad8: 72, Numpad9: 73, NumpadSubtract: 74, Numpad4: 75, Numpad5: 76, Numpad6: 77, NumpadAdd: 78, Numpad1: 79, Numpad2: 80, Numpad3: 81,
  Numpad0: 82, NumpadDecimal: 83, IntlBackslash: 86, F11: 87, F12: 88, NumpadEnter: 96, ControlRight: 97, NumpadDivide: 98, PrintScreen: 99, AltRight: 100, Home: 102,
  ArrowUp: 103, PageUp: 104, ArrowLeft: 105, ArrowRight: 106, End: 107, ArrowDown: 108, PageDown: 109, Insert: 110, Delete: 111, Pause: 119, MetaLeft: 125, MetaRight: 125, ContextMenu: 125 };
"1234567890".split("").forEach((d, i) => (KEY_CODES["Digit" + d] = 2 + i));
[["QWERTYUIOP", 16], ["ASDFGHJKL", 30], ["ZXCVBNM", 44]].forEach(([row, at]) => row.split("").forEach((c, i) => (KEY_CODES["Key" + c] = at + i)));
for (let i = 1; i <= 10; i++) KEY_CODES["F" + i] = 58 + i;
// Where each key sits, left to right (-1 … 1), for the stereo (rows of the Model M, like Bucklespring)
const KEY_ROWS = [[0x01, 0x3b, 0x3c, 0x3d, 0x3e, 0x3f, 0x40, 0x41, 0x42, 0x43, 0x44, 0x57, 0x58, 0x6f, 0x6b, 0x6d, 0x47, 0x48, 0x49, 0x4e],
  [0x29, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08, 0x09, 0x0a, 0x0b, 0x0c, 0x0d, 0x0e, 0x4b, 0x4c, 0x4d],
  [0x0f, 0x10, 0x11, 0x12, 0x13, 0x14, 0x15, 0x16, 0x17, 0x18, 0x19, 0x1a, 0x1b, 0x2b, 0x4f, 0x50, 0x51, 0x60],
  [0x3a, 0x1e, 0x1f, 0x20, 0x21, 0x22, 0x23, 0x24, 0x25, 0x26, 0x27, 0x28, 0x1c, 0x52, 0x53],
  [0x2a, 0x56, 0x2c, 0x2d, 0x2e, 0x2f, 0x30, 0x31, 0x32, 0x33, 0x34, 0x35, 0x36], [0x1d, 0x7d, 0x5b, 0x38, 0x39, 0x64, 0x61, 0x67]];
const keyPan = code => { for (const r of KEY_ROWS) { const i = r.indexOf(code); if (i >= 0) return ((i + 0.5) / r.length) * 2 - 1; } return 0; };
const hex2 = n => n.toString(16).padStart(2, "0");
async function loadRealKeys(sw) {
  const base = KEY_SWITCHES[sw].real, bank = { real: true, press: {}, release: {} };
  keyCtx ??= new AudioContext();
  const codes = [...new Set([...Object.values(KEY_CODES), 0x31])];
  await Promise.all(codes.flatMap(code => [[1, "press"], [0, "release"]].map(async ([n, kind]) => {
    try { bank[kind][code] = await keyCtx.decodeAudioData(await (await fetch(`${base}${hex2(code)}-${n}.ogg`)).arrayBuffer()); } catch {}
  })));
  return bank;
}
// A Mechvibes pack: one recording, cut into each key's press and release
async function loadPackKeys(sw) {
  const base = KEY_SWITCHES[sw].pack, bank = { real: true, press: {}, release: {} };
  keyCtx ??= new AudioContext();
  const [all, keys] = await Promise.all([
    fetch(base + "sound.ogg").then(r => r.arrayBuffer()).then(b => keyCtx.decodeAudioData(b)),
    fetch(base + "keys.json").then(r => r.json())
  ]);
  const cut = (from, to) => {
    const r = all.sampleRate, a = Math.max(0, Math.round(from / 1000 * r)), n = Math.max(1, Math.min(all.length, Math.round(to / 1000 * r)) - a);
    const out = keyCtx.createBuffer(1, n, r), d = out.getChannelData(0), src = all.getChannelData(0);
    d.set(src.subarray(a, a + n));
    const fade = Math.min(n, Math.round(r * 0.004));   // a tiny fade at the end, so it never clicks
    for (let i = 0; i < fade; i++) d[n - 1 - i] *= i / fade;
    return out;
  };
  for (const [code, t] of Object.entries(keys)) {
    const n = KEY_CODES[code];
    if (n == null || bank.press[n]) continue;
    bank.press[n] = cut(t[0], t[1]);
    bank.release[n] = cut(t[2], t[3]);
  }
  return bank;
}
async function loadKeySwitch(sw) {
  if (!KEY_SWITCHES[sw]) sw = "modelm";
  if (keyBank[sw]) return keyBank[sw];
  return (keyBank[sw] = await (KEY_SWITCHES[sw].pack ? loadPackKeys(sw) : loadRealKeys(sw)));
}
function playKey(kind, code) {
  const K = addon("keys");
  const bank = keyBank[KEY_SWITCHES[K.switch] ? K.switch : "modelm"];
  if (!K.on || !bank || (kind === "up" && !K.up)) return;
  keyCtx ??= new AudioContext();
  if (keyCtx.state === "suspended") keyCtx.resume();
  // This key's own recording (a key with none borrows N's), placed where the key sits
  const n = KEY_CODES[code] ?? 0x31, list = kind === "up" ? bank.release : bank.press;
  const buf = list[n] || list[0x31];
  if (!buf) return;
  const src = keyCtx.createBufferSource(), g = keyCtx.createGain(), pan = keyCtx.createStereoPanner();
  src.buffer = buf;
  src.playbackRate.value = 0.985 + Math.random() * 0.03;
  g.gain.value = (K.volume / 100) * 1.4 * (KEY_SWITCHES[K.switch]?.gain || 1);
  pan.pan.value = keyPan(n) * 0.5;
  src.connect(g).connect(pan).connect(keyCtx.destination);
  src.start();
}
const keyKind = () => "down";
// Typing in Aquaris itself…
addEventListener("keydown", e => { if (!e.repeat && !(e.target?.localName === "browser")) playKey(keyKind(e.key), e.code); }, true);
addEventListener("keyup", e => { if (!(e.target?.localName === "browser")) playKey("up", e.code); }, true);
// …and in the websites in its windows (a tiny listener in each page tells Aquaris a key was pressed)
// App windows' pages talk to Aquaris through their group's messenger ("browsers"), not the window's own
const pageMessages = () => window.getGroupMessageManager?.("browsers") || window.messageManager;
const KEY_LISTENER = "data:application/javascript," + encodeURIComponent(`addEventListener("keydown", e => { if (!e.repeat) sendAsyncMessage("Aquaris:Key", { k: e.key, c: e.code, up: false }); }, true); addEventListener("keyup", e => sendAsyncMessage("Aquaris:Key", { k: e.key, c: e.code, up: true }), true);`);
let keyListening = false;
function applyKeySounds() {
  const K = addon("keys");
  if (K.on) loadKeySwitch(K.switch);
  if (!inChrome || !K.on || keyListening) return;
  keyListening = true;
  pageMessages().loadFrameScript(KEY_LISTENER, true);
  pageMessages().addMessageListener("Aquaris:Key", m => playKey(m.data.up ? "up" : keyKind(m.data.k), m.data.c));
}
// You found the made-up sounds didn't sound real: your keyboard moves to the Model M once
readyHooks.push(() => { const K = settings.aquarisAddons?.keys; if (K && !K.gotModelM) setAddon("keys", { switch: "modelm", gotModelM: true }); });
// The made-up Typewriter is gone (only real recordings now)
readyHooks.push(() => { if (!KEY_SWITCHES[addon("keys").switch]) setAddon("keys", { switch: "modelm" }); });
ADDON_SETTINGS.keys = redraw => {
  const K = addon("keys"), box = html("div", "ao-set");
  const sw = html("div", "seg");
  for (const [id, s] of Object.entries(KEY_SWITCHES)) {
    const b = html("button", id === K.switch ? "on" : "", s.name);
    b.title = s.about;
    b.addEventListener("click", async () => { await setAddon("keys", { switch: id }); await loadKeySwitch(id); playKey("down", "KeyJ"); redraw(); });
    sw.append(b);
  }
  box.append(row("Switches", sw));
  box.append(slider("Volume", 5, 100, K.volume, "%", v => setAddon("keys", { volume: v })));
  const up = html("label", "ao-row switch");
  const cb = Object.assign(html("input"), { type: "checkbox", checked: K.up });
  cb.addEventListener("change", () => setAddon("keys", { up: cb.checked }));
  up.append(html("span", "", "Sound when keys come back up too"), cb);
  box.append(up);
  const test = Object.assign(html("input", "ao-input"), { placeholder: "Type here to try them…" });
  box.append(row("Try it", test));
  const S = KEY_SWITCHES[K.switch] || KEY_SWITCHES.modelm;
  box.append(html("p", "hint", `${S.about}. ` + (S.pack ? "Real recordings of every key, from the Mechvibes sound packs by Hai Nguyen (MIT licence)." : "Real recordings of an IBM Model M buckling-spring keyboard, every key on its own, from Bucklespring by Ico Doornekamp (GPL-2.0).")));
  return box;
};

// ======================================================================================
// ==================================== PROMPTER ==========================================
// ======================================================================================
// A teleprompter: write or paste your script, then it scrolls smoothly at the speed you set, big
// enough to read from a distance. Mirror mode flips it for teleprompter glass.
OWN_APPS.push({ id: "prompter", name: "Prompter", about: "A teleprompter for videos and talks", color: "#0f172a", ui: "film", own: true, size: [900, 620] });   // in the Aqua Store now, not built in
const prompts = () => settings.aquarisPrompts || [];
function buildPrompter(page, win) {
  setHTML(page, `<div class="pr mx-split">
    <aside class="mx-side pr-side"><div class="mx-side-row"><small class="mx-side-h">Scripts</small><button class="mx-icon-btn pr-new" title="New script">${icon("plus")}</button></div><div class="pr-list"></div></aside>
    <main class="pr-main">
      <header class="mx-toolbar"><input class="pr-title" maxlength="60" placeholder="Untitled"><span class="mx-flex"></span><span class="pr-count"></span><button class="mx-btn primary pr-go">${icon("play")} Start</button></header>
      <textarea class="pr-text" placeholder="Start writing…"></textarea>
    </main>
    <div class="pr-stage" hidden><div class="pr-roll"><div class="pr-words"></div></div><div class="pr-line"></div>
      <div class="pr-ctrl"><button class="pr-b" data-a="play" title="Play / pause (Space)"></button>
        <label>Speed <input type="range" class="pr-speed" min="10" max="200"></label>
        <label>Size <input type="range" class="pr-size" min="24" max="96"></label>
        <label class="pr-chk"><input type="checkbox" class="pr-mirror"> Mirror</label>
        <button class="pr-b" data-a="restart" title="Back to the start">↺</button><button class="pr-b" data-a="exit" title="Stop (Esc)">✕</button></div>
      <div class="pr-count3" hidden></div></div>
  </div>`);
  const $p = s => page.querySelector(s);
  const P = () => ({ speed: 50, size: 52, mirror: false, ...(settings.aquarisPrompter || {}) });
  let current = prompts()[0]?.id || null;
  const drawList = () => {
    const list = $p(".pr-list");
    list.textContent = "";
    for (const s of prompts()) {
      const b = html("button", "mx-item" + (s.id === current ? " on" : ""), s.title || "Untitled");
      b.addEventListener("click", () => { current = s.id; show(); });
      b.addEventListener("contextmenu", e => { e.preventDefault(); showMenu(e, [["Delete script", async () => { await save({ aquarisPrompts: prompts().filter(x => x.id !== s.id) }); if (current === s.id) current = prompts()[0]?.id || null; show(); }]]); });
      list.append(b);
    }
  };
  const show = () => {
    const s = prompts().find(x => x.id === current);
    $p(".pr-title").value = s?.title || "";
    $p(".pr-text").value = s?.text || "";
    count();
    drawList();
  };
  const count = () => { const n = ($p(".pr-text").value.match(/\S+/g) || []).length; $p(".pr-count").textContent = n ? `${n} words · about ${Math.max(1, Math.round(n / 140))} min` : ""; };
  let saveT;
  const keep = () => {
    clearTimeout(saveT);
    saveT = setTimeout(async () => {
      const title = $p(".pr-title").value.trim(), text = $p(".pr-text").value;
      if (!current) { if (!text.trim() && !title) return; current = Date.now().toString(36); await save({ aquarisPrompts: [{ id: current, title, text }, ...prompts()] }); }
      else await save({ aquarisPrompts: prompts().map(x => (x.id === current ? { ...x, title, text } : x)) });
      drawList();
    }, 400);
    count();
  };
  $p(".pr-title").addEventListener("input", keep);
  $p(".pr-text").addEventListener("input", keep);
  $p(".pr-new").addEventListener("click", () => { current = null; show(); $p(".pr-text").focus(); });
  // ----- Reading: a floating glass panel near the top of the screen (by the webcam), always the
  // same size, outside the windows (so the tiler leaves it alone) -----
  const stage = $p(".pr-stage");
  stage.classList.add("pr-hud", "dock-glass");
  document.body.append(stage);
  const $s = s => stage.querySelector(s);
  const roll = $s(".pr-roll"), words = $s(".pr-words");
  let playing = false, pos = 0, last = 0, raf = 0;
  const setStyle = () => {
    const o = P();
    words.style.fontSize = o.size + "px";
    roll.classList.toggle("mirror", o.mirror);
    $s(".pr-speed").value = o.speed; $s(".pr-size").value = o.size; $s(".pr-mirror").checked = o.mirror;
    $s('[data-a="play"]').textContent = playing ? "❚❚" : "▶";
  };
  const tick = t => {
    if (!playing) return;
    const dt = last ? (t - last) / 1000 : 0;
    last = t;
    pos += dt * P().speed * 1.2;
    roll.scrollTop = pos;
    if (roll.scrollTop + roll.clientHeight >= roll.scrollHeight - 2) { playing = false; setStyle(); return; }
    raf = requestAnimationFrame(tick);
  };
  const play = on => { playing = on; last = 0; setStyle(); if (on) raf = requestAnimationFrame(tick); else cancelAnimationFrame(raf); };
  const start = async () => {
    const text = $p(".pr-text").value.trim();
    if (!text) return void $p(".pr-text").focus();
    words.textContent = text;
    stage.hidden = false;
    pos = 0; roll.scrollTop = 0;
    setStyle();
    if (!win.state.startsWith("min")) minimise(win);
    const c = $s(".pr-count3");
    c.hidden = false;
    for (const n of [3, 2, 1]) { c.textContent = n; await new Promise(r => setTimeout(r, 700)); if (stage.hidden) return; }
    c.hidden = true;
    play(true);
    stage.focus();
  };
  const stop = () => { play(false); stage.hidden = true; restore(win); };
  $p(".pr-go").addEventListener("click", start);
  stage.tabIndex = 0;
  stage.addEventListener("keydown", e => {
    if (e.key === " ") { e.preventDefault(); play(!playing); }
    if (e.key === "Escape") { e.preventDefault(); stop(); }
    if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); save({ aquarisPrompter: { ...P(), speed: Math.max(10, Math.min(200, P().speed + (e.key === "ArrowUp" ? 10 : -10))) } }).then(setStyle); }
  });
  roll.addEventListener("wheel", () => { pos = roll.scrollTop; });
  $s(".pr-ctrl").addEventListener("click", e => {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "play") play(!playing);
    if (a === "restart") { pos = 0; roll.scrollTop = 0; }
    if (a === "exit") stop();
    stage.focus();
  });
  $s(".pr-speed").addEventListener("input", e => save({ aquarisPrompter: { ...P(), speed: +e.target.value } }));
  $s(".pr-size").addEventListener("input", e => save({ aquarisPrompter: { ...P(), size: +e.target.value } }).then(setStyle));
  $s(".pr-mirror").addEventListener("change", e => save({ aquarisPrompter: { ...P(), mirror: e.target.checked } }).then(setStyle));
  win.onClose = () => { cancelAnimationFrame(raf); stage.remove(); };
  show();
}
ownBuilders.prompter = buildPrompter;
drawIcons();

// ======================================================================================
// The dock's glass, for the things add-ons put on screen (the wallpaper menu, Aqua Bar's
// islands, the Prompter): read from the dock itself, so it matches in every look
function copyDockGlass() {
  const cs = getComputedStyle($("#dock")), b = document.body.style;
  b.setProperty("--dock-bg", cs.backgroundColor === "rgba(0, 0, 0, 0)" && cs.backgroundImage === "none" ? "var(--glass)" : cs.backgroundColor);
  b.setProperty("--dock-bg-image", cs.backgroundImage === "none" ? "none" : cs.backgroundImage);
  b.setProperty("--dock-blur", cs.backdropFilter === "none" ? "blur(30px) saturate(1.8)" : cs.backdropFilter);
  b.setProperty("--dock-shadow", cs.boxShadow === "none" ? "var(--rim), var(--shadow-2)" : cs.boxShadow);
  b.setProperty("--dock-border", cs.border);
}
lookHooks.push(() => setTimeout(copyDockGlass, 30));
setTimeout(copyDockGlass, 0);
wallMenu.classList.add("dock-glass");

// ================= Website icons: the real one, kept for offline =================
// Web apps wear their website's own icon. Aquaris looks for the best one it can find (Google's icon
// service, the icons the site's page and web-app manifest list, its apple-touch-icon, its favicon),
// keeps a copy in its storage, and swaps it in everywhere that app's icon shows. While an app is open,
// its page also tells Aquaris about the icons it uses: some sites only add them from their own scripts,
// or after you sign in. With no icon to be found (or none reachable yet), Aquaris's drawing stays.
const SITE_ICON_KEY = "site-icons";   // one record in Aquaris's storage: host → { blob, score }
let siteIconStore = {};
const siteIconTried = new Set();
const siteIconLog = [];   // the last few problems, for testing
window.Aquaris.siteIcons = () => ({ known: [...siteIcons].map(([h, v]) => `${h} ${v.score}`), tried: [...siteIconTried], log: [...siteIconLog] });
const baseOf = h => h.split(".").slice(-2).join(".");
const sameIconSite = (a, b) => a === b || baseOf(a) === baseOf(b);

function showSiteIcon(host, blob, score) {
  const src = URL.createObjectURL(blob);
  siteIcons.set(host, { src, score });
  for (const t of document.querySelectorAll(`.tile[data-ih="${CSS.escape(host)}"]`)) wearSiteIcon(t, src);
}
function keepSiteIcon(host, found) {
  siteIconStore[host] = found;
  mediaDB.put(SITE_ICON_KEY, siteIconStore).catch(() => {});
  showSiteIcon(host, found.blob, found.score);
}
// One picture → { blob, score } (score = its size in pixels; a drawing that scales, like SVG, counts as 512),
// or null if it isn't a picture, can't be reached, or is too small to look good (under 32 pixels)
async function iconFrom(url, beat = 0) {
  try {
    const r = await fetch(url, { credentials: "include", signal: AbortSignal.timeout(8000) });
    if (!r.ok) return null;
    const blob = await r.blob();
    if (!/^image\//.test(blob.type)) return null;
    if (/svg/.test(blob.type)) return beat < 512 ? { blob, score: 512 } : null;
    const bmp = await createImageBitmap(blob);
    const s = Math.min(bmp.width, bmp.height);
    if (s < 32 || s <= beat) return bmp.close(), null;
    // Kept at most 256 pixels square, as a PNG
    const n = Math.min(256, Math.max(bmp.width, bmp.height));
    const c = new OffscreenCanvas(n, n), k = n / Math.max(bmp.width, bmp.height);
    c.getContext("2d").drawImage(bmp, (n - bmp.width * k) / 2, (n - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
    bmp.close();
    return { blob: await c.convertToBlob({ type: "image/png" }), score: s };
  } catch (e) { siteIconLog.push(`${url.slice(0, 80)}: ${e}`); siteIconLog.splice(0, siteIconLog.length - 30); return null; }
}
// Icon links (from a page, or reported by an open one) → picture addresses, the most promising first
async function rankIconLinks(links) {
  const out = [];
  const sizeOf = (sizes, rel, href, type) => {
    if (/any/i.test(sizes) || /svg/i.test(type) || /\.svg(\?|$)/i.test(href)) return 512;
    const n = Math.max(0, ...String(sizes).split(/\s+/).map(s => parseInt(s, 10) || 0));
    return n || (/apple-touch/.test(rel) ? 180 : 32);
  };
  for (const l of links) {
    if (/manifest/.test(l.rel)) {
      try {
        const m = await (await fetch(l.href, { credentials: "include", signal: AbortSignal.timeout(8000) })).json();
        for (const i of m.icons || []) if (!/monochrome/.test(i.purpose || "")) out.push({ href: new URL(i.src, l.href).href, size: sizeOf(i.sizes || "", "", i.src, i.type || "") - (/maskable/.test(i.purpose || "") ? 1 : 0) });
      } catch {}
    } else if (/icon/.test(l.rel) && !/mask-icon/.test(l.rel)) out.push({ href: l.href, size: sizeOf(l.sizes, l.rel, l.href, l.type || "") });
  }
  return [...new Set(out.sort((a, b) => b.size - a.size).map(i => i.href))];
}
// The icon links a website's page lists (read without opening it)
async function pageIconLinks(url) {
  try {
    const r = await fetch(url, { credentials: "include", signal: AbortSignal.timeout(8000) });
    const doc = new DOMParser().parseFromString(await r.text(), "text/html");
    return [...doc.querySelectorAll("link[rel][href]")].map(l => ({ href: new URL(l.getAttribute("href"), r.url).href, rel: l.rel.toLowerCase(), sizes: l.getAttribute("sizes") || "", type: l.type || "" }));
  } catch { return []; }
}
async function lookUpSiteIcon(host, url) {
  await siteIconsLoaded;
  if (siteIcons.has(host)) return;
  let best = null;
  const good = () => best && best.score >= 128;
  const tryOne = async u => { const got = await iconFrom(u, best?.score || 0); if (got) best = got; return good(); };
  const google = `https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(url)}&size=128`;
  if (!(await tryOne(google))) {
    for (const u of await rankIconLinks(await pageIconLinks(url))) if (await tryOne(u)) break;
    const origin = new URL(url).origin;
    if (!good()) await tryOne(origin + "/apple-touch-icon.png");
    if (!best) await tryOne(origin + "/favicon.ico");
  }
  if (best) keepSiteIcon(host, best);
  else setTimeout(() => siteIconTried.delete(host), 10 * 60000);   // nothing found (offline?): look again in 10 minutes
}
// A page open in an app's window says which icons it uses: keep a better one than Aquaris has
const ICON_REPORTER = "data:application/javascript," + encodeURIComponent(`(() => {
  let wait = 0;
  const report = () => { if (!content) return; content.clearTimeout(wait); wait = content.setTimeout(() => {
    const d = content.document;
    if (!d || !/^https?:/.test(d.URL)) return;
    const links = [...d.querySelectorAll("link[rel][href]")].filter(l => /icon|manifest/i.test(l.rel)).map(l => ({ href: l.href, rel: l.rel.toLowerCase(), sizes: l.getAttribute("sizes") || "", type: l.type || "" }));
    sendAsyncMessage("Aquaris:Icons", { page: d.URL, links });
  }, 1500); };
  addEventListener("DOMLinkAdded", report, true);
  addEventListener("DOMContentLoaded", report, true);
  addEventListener("pageshow", report, true);
})()`);
const iconReports = new Set();
async function improveSiteIcon(host, links) {
  await siteIconsLoaded;
  const have = siteIconStore[host]?.score || 0;
  if (have >= 180) return;
  let best = null;
  for (const u of await rankIconLinks(links)) {
    const got = await iconFrom(u, Math.max(have, best?.score || 0));
    if (got) best = got;
    if (best?.score >= 180) break;
  }
  if (best) keepSiteIcon(host, best);
}
const siteIconsLoaded = inChrome ? mediaDB.get(SITE_ICON_KEY).then(all => {
  siteIconStore = all || {};
  for (const [h, v] of Object.entries(siteIconStore)) if (v?.blob) showSiteIcon(h, v.blob, v.score);
}).catch(() => {}) : Promise.resolve();
if (inChrome) {
  findSiteIcon = (host, url) => { if (siteIconTried.has(host)) return; siteIconTried.add(host); lookUpSiteIcon(host, url); };
  for (const [h, u] of siteIconAsked) findSiteIcon(h, u);
  pageMessages().loadFrameScript(ICON_REPORTER, true);
  pageMessages().addMessageListener("Aquaris:Icons", m => {
    const w = wins.find(w => w.view === m.target);
    siteIconLog.push(`report ${m.data.page?.slice(0, 60)} ${m.data.links?.length} links ${w ? w.app.id : "no window"}`);
    if (!w || !isWebApp(w.app) || w.app.iconPick === "own" || w.app.image) return;
    const host = siteHost(w.app.url);
    if (!host || !sameIconSite(host, siteHost(m.data.page)) || !m.data.links?.length) return;
    const key = host + " " + m.data.links.map(l => l.href).join(" ");
    if (iconReports.has(key)) return;
    iconReports.add(key);
    improveSiteIcon(host, m.data.links);
  });
}
