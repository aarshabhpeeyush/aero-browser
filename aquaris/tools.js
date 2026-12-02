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
    const id = w.slice(4);
    if (wallUrls[id]) { document.body.dataset.wall = "own"; document.body.style.setProperty("--own-wall", `url("${wallUrls[id]}")`); }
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
// Add pictures (Aquaris's file picker, several at once)
async function addWallPictures() {
  const paths = await aquarisPick({ title: "Add wallpapers", multiple: true, filters: [{ title: "Pictures", exts: ["png", "jpg", "jpeg", "webp", "gif", "bmp", "avif"] }] });
  if (!paths?.length) return;
  const added = [];
  for (const p of paths) {
    try {
      const bytes = await IOUtils.read(p);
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
  if (!added.length) return toast({ title: "Wallpaper", body: "Those pictures couldn't be read." });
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
const BUILT_IN_WALLS = [["auto", "The style's own"], ["tide", "Tide"], ["dusk", "Dusk"], ["aqua", "Aqua"], ["hills", "Hills"]];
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
  wallMenu.append(html("small", "wm-sub", "Your pictures"));
  const mine = html("div", "wm-grid");
  for (const p of wallLib()) {
    const b = tile("lib:" + p.id, p.name, pic => (pic.style.backgroundImage = `url("${p.thumb}")`));
    b.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); showMenu(e, [["Use this wallpaper", () => setWall("lib:" + p.id)], null, ["Remove from the list", () => removeWallPicture(p.id)]]); });
    mine.append(b);
  }
  if (inChrome) {
    const add = html("button", "wm-tile wm-add");
    add.append(html("i", "", "+"), html("span", "", "Add pictures"));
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
setTimeout(() => { if (addon("bar").on) applyBar(); paintWallButton(); if ((settings.aquarisWall || "").startsWith("lib:")) applyLook(); }, 0);

// ======================================================================================
// ===================================== FOCUS ============================================
// ======================================================================================
// Blurs everything except the window you're using. Turn it on in Add-ons; then shake the pointer
// on the desktop, or press Ctrl+Alt+F, to switch it on and off. How much blur is up to you.
ADDON_DEFAULTS.focus = { on: false, blur: 10, dim: 15, shake: true, active: false };
ADDON_INFO.push(["focus", "Focus", "Blurs everything except the window you're using. Shake the pointer or press Ctrl+Alt+F to switch it on and off.", "view", "#0f766e"]);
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
// The sound of a real mechanical keyboard as you type: made on the spot from the physics of a key
// (the click or scrape of the switch, the keycap hitting the plate, the case's low "thock"), with a
// little variation every time so it never sounds like one recording on repeat.
ADDON_DEFAULTS.keys = { on: false, switch: "linear", volume: 60, up: true };
ADDON_INFO.push(["keys", "Keyboard sounds", "The sound of a real mechanical keyboard as you type: creamy linear, tactile, clicky or a typewriter.", "speaker", "#475569"]);
const KEY_SWITCHES = {
  // body: the case's resonance (Hz, how long), tick: the plate/keycap transient (Hz band, how long),
  // click: a clicky switch's sharp click, up: the softer sound of the key coming back up
  linear: { name: "Linear (creamy thock)", body: [190, 0.05], tick: [1800, 0.012], click: 0, up: 0.35 },
  tactile: { name: "Tactile", body: [230, 0.045], tick: [2600, 0.016], click: 0, up: 0.45, bump: true },
  clicky: { name: "Clicky", body: [260, 0.035], tick: [3200, 0.01], click: [4800, 0.008], up: 0.6 },
  typewriter: { name: "Typewriter", body: [140, 0.09], tick: [2200, 0.03], click: [3600, 0.02], up: 0.2, bell: true }
};
let keyCtx = null;
const keyBank = {};   // switch → { down: [buffers], up: [buffers], space: [...], enter: [...] }
async function makeKeySound(sw, kind) {
  const S = KEY_SWITCHES[sw], rate = 44100;
  const big = kind === "space" || kind === "enter";
  const len = Math.ceil(rate * (big ? 0.16 : 0.11));
  const oc = new OfflineAudioContext(1, len, rate);
  const out = oc.createGain();
  out.connect(oc.destination);
  const noise = () => { const b = oc.createBuffer(1, len, rate), d = b.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1; const s = oc.createBufferSource(); s.buffer = b; return s; };
  const env = (node, peak, decay, at = 0) => { const g = oc.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(peak, at + 0.0015); g.gain.exponentialRampToValueAtTime(0.0001, at + decay); node.connect(g).connect(out); return g; };
  const vary = 1 + (Math.random() - 0.5) * 0.12;
  if (kind === "up") {
    // Key coming back up: a light, higher tick
    const n = noise(), f = oc.createBiquadFilter();
    f.type = "bandpass"; f.frequency.value = S.tick[0] * 1.3 * vary; f.Q.value = 1.4;
    n.connect(f); env(f, 0.35 * S.up, 0.018); n.start(0);
  } else {
    // 1. The switch: a scrape (linear), a bump then a scrape (tactile), or a sharp click (clicky)
    if (S.bump) { const n = noise(), f = oc.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1200 * vary; f.Q.value = 2; n.connect(f); env(f, 0.25, 0.01); n.start(0); }
    if (S.click) { const n = noise(), f = oc.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = S.click[0] * vary; f.Q.value = 6; n.connect(f); env(f, 0.9, S.click[1]); n.start(0); }
    const at = S.bump ? 0.006 : 0.002;
    // 2. Keycap hitting the plate: a short bright transient
    const n2 = noise(), f2 = oc.createBiquadFilter();
    f2.type = "bandpass"; f2.frequency.value = S.tick[0] * vary * (big ? 0.7 : 1); f2.Q.value = 1.1;
    n2.connect(f2); env(f2, 0.8, S.tick[1] * (big ? 1.6 : 1), at); n2.start(0);
    // 3. The case's low resonance: the "thock"
    const o = oc.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(S.body[0] * vary * (big ? 0.75 : 1), at);
    o.frequency.exponentialRampToValueAtTime(S.body[0] * 0.6, at + S.body[1]);
    env(o, big ? 0.9 : 0.7, S.body[1] * (big ? 1.8 : 1), at); o.start(0);
    // A low-passed knock, for the plastic of the keycap
    const n3 = noise(), f3 = oc.createBiquadFilter();
    f3.type = "lowpass"; f3.frequency.value = 900 * vary;
    n3.connect(f3); env(f3, 0.5, 0.025 * (big ? 1.6 : 1), at); n3.start(0);
    // Stabilisers rattle a little on big keys
    if (big) { const n4 = noise(), f4 = oc.createBiquadFilter(); f4.type = "bandpass"; f4.frequency.value = 2800; f4.Q.value = 3; n4.connect(f4); env(f4, 0.15, 0.04, at + 0.012); n4.start(0); }
    // A typewriter's bell, on Enter
    if (S.bell && kind === "enter") { const b = oc.createOscillator(); b.frequency.value = 2093; env(b, 0.25, 0.6, 0.03); b.start(0); }
  }
  return oc.startRendering();
}
async function loadKeySwitch(sw) {
  if (keyBank[sw]) return keyBank[sw];
  const bank = { down: [], up: [], space: [], enter: [] };
  for (const kind of Object.keys(bank)) for (let i = 0; i < (kind === "down" ? 6 : 3); i++) bank[kind].push(await makeKeySound(sw, kind));
  return (keyBank[sw] = bank);
}
function playKey(kind) {
  const K = addon("keys");
  const bank = keyBank[K.switch];
  if (!K.on || !bank || (kind === "up" && !K.up)) return;
  keyCtx ??= new AudioContext();
  if (keyCtx.state === "suspended") keyCtx.resume();
  const list = bank[kind] || bank.down, src = keyCtx.createBufferSource(), g = keyCtx.createGain();
  src.buffer = list[Math.floor(Math.random() * list.length)];
  src.playbackRate.value = 0.96 + Math.random() * 0.08;
  g.gain.value = (K.volume / 100) * (0.85 + Math.random() * 0.3);
  src.connect(g).connect(keyCtx.destination);
  src.start();
}
const keyKind = k => (k === " " ? "space" : k === "Enter" || k === "Backspace" ? "enter" : "down");
// Typing in Aquaris itself…
addEventListener("keydown", e => { if (!e.repeat && !(e.target?.localName === "browser")) playKey(keyKind(e.key)); }, true);
addEventListener("keyup", e => { if (!(e.target?.localName === "browser")) playKey("up"); }, true);
// …and in the websites in its windows (a tiny listener in each page tells Aquaris a key was pressed)
const KEY_LISTENER = "data:application/javascript," + encodeURIComponent(`addEventListener("keydown", e => { if (!e.repeat) sendAsyncMessage("Aquaris:Key", { k: e.key, up: false }); }, true); addEventListener("keyup", e => sendAsyncMessage("Aquaris:Key", { k: e.key, up: true }), true);`);
let keyListening = false;
function applyKeySounds() {
  const K = addon("keys");
  if (K.on) loadKeySwitch(K.switch);
  if (!inChrome || !K.on || keyListening) return;
  keyListening = true;
  window.messageManager.loadFrameScript(KEY_LISTENER, true);
  window.messageManager.addMessageListener("Aquaris:Key", m => playKey(m.data.up ? "up" : keyKind(m.data.k)));
}
ADDON_SETTINGS.keys = redraw => {
  const K = addon("keys"), box = html("div", "ao-set");
  const sw = html("div", "seg");
  for (const [id, s] of Object.entries(KEY_SWITCHES)) {
    const b = html("button", id === K.switch ? "on" : "", s.name);
    b.addEventListener("click", async () => { await setAddon("keys", { switch: id }); await loadKeySwitch(id); playKey("down"); redraw(); });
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
  return box;
};

// ======================================================================================
// ==================================== PROMPTER ==========================================
// ======================================================================================
// A teleprompter: write or paste your script, then it scrolls smoothly at the speed you set, big
// enough to read from a distance. Mirror mode flips it for teleprompter glass.
OWN_APPS.push({ id: "prompter", name: "Prompter", about: "A teleprompter for videos and talks", color: "#0f172a", ui: "film", own: true, pre: true, size: [900, 620] });
const prompts = () => settings.aquarisPrompts || [];
function buildPrompter(page, win) {
  setHTML(page, `<div class="pr">
    <aside class="pr-side"><button class="btn primary pr-new">${icon("plus")} New script</button><div class="pr-list"></div></aside>
    <main class="pr-main">
      <input class="pr-title" maxlength="60" placeholder="Script name">
      <textarea class="pr-text" placeholder="Write or paste what you want to say…"></textarea>
      <div class="pr-bar"><button class="btn primary pr-go">${icon("play")} Start</button><span class="hint pr-count"></span></div>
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
      const b = html("button", "pr-item" + (s.id === current ? " on" : ""), s.title || "Untitled");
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
  const count = () => { const n = ($p(".pr-text").value.match(/\S+/g) || []).length; $p(".pr-count").textContent = n ? `${n} words · about ${Math.max(1, Math.round(n / 140))} min to read aloud` : ""; };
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
// The dock's glass, for the things add-ons put on screen (the wallpaper menu, Ripple, Aqua Bar's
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
