// Add-ons: things that change how Aquaris itself works. Each one is off until you turn it on in the
// Add-ons app, and each has its own settings (kept in aquarisAddons, which syncs).
//  - Aqua Bar: the top bar as a status bar made of modules, in sections or "islands"
//  - Tide Tiler: a tiling window manager (windows fill the screen side by side, keyboard driven)
//  - Spotlight: the search box (on unless you turn it off)

const ADDON_DEFAULTS = {
  bar: { on: false, style: "islands", height: 36, left: ["launcher", "workspaces", "title"], center: ["clock"], right: ["media", "weather", "cpu", "memory", "wifi", "volume", "battery", "bell", "control"], text: "Stay curious",
    colour: "glass", custom: "#1e293b", opacity: 90, radius: 12, textSize: 13, shadow: true, iconsOnly: false, clock: "24", seconds: false, showDate: true, ws: "numbers", titleWidth: 360 },
  tiler: { on: false, layout: "dwindle", gap: 8, outer: 8, ratio: 0.55, floatNew: false, pc: "new",
    border: true, borderColour: "", borderWidth: 2, dim: 0, corners: 12, animate: true }
};
const addon = id => ({ ...ADDON_DEFAULTS[id], ...(settings.aquarisAddons?.[id] || {}) });
async function setAddon(id, changes) {
  await save({ aquarisAddons: { ...(settings.aquarisAddons || {}), [id]: { ...addon(id), ...changes } } });
  applyAddons();
}
ADDON_DEFAULTS.spotlight = { on: true };
// Spotlight is Aquaris's search box. It's an add-on so you can turn it off: then the search button
// goes and Ctrl+Space does nothing.
function applySpotlight() {
  const on = addon("spotlight").on;
  $("#tbSearch").hidden = !on;
  if (!on) $("#spotlight").hidden = true;
}
const _toggleOverlaySpotlight = toggleOverlay;
toggleOverlay = function (sel, open) {
  if (sel === "#spotlight" && !addon("spotlight").on) return;
  return _toggleOverlaySpotlight.apply(this, arguments);
};
function applyAddons() { applyBar(); styleTiler(); tilerKick(true); applySpotlight(); }

// ======================================================================================
// ===================================== AQUA BAR ========================================
// ======================================================================================
// The real top bar, rearranged: every button keeps working, they just move into sections.

const topbar = $("#topbar");
const BAR_ORIGINAL = [...topbar.children];   // to put everything back when it's turned off
const BAR_NEW = {};                          // the modules only Aqua Bar has
function barModule(id, cls) { return (BAR_NEW[id] ??= Object.assign(html("div", "tb-btn ab-mod " + cls), { id: "ab-" + id })); }
const BAR_MODULES = {
  launcher: ["Aquaris menu", () => $("#tbLauncher")],
  menus: ["App menus", () => $("#tbMenus")],
  workspaces: ["Desktops", () => barModule("workspaces", "ab-ws")],
  title: ["Window title", () => barModule("title", "ab-title")],
  clock: ["Clock", () => barModule("clock", "ab-clock")],
  media: ["Now Playing", () => $("#tbNow")],
  weather: ["Weather", () => barModule("weather", "ab-weather")],
  cpu: ["Processor", () => barModule("cpu", "ab-cpu")],
  memory: ["Memory", () => $("#tbRam")],
  wifi: ["Wi-Fi", () => $("#tbWifi")],
  bluetooth: ["Bluetooth", () => $("#tbBt")],
  volume: ["Sound", () => $("#tbVol")],
  battery: ["Battery", () => $("#tbBattery")],
  search: ["Search", () => $("#tbSearch")],
  bell: ["Notifications", () => $("#tbBell")],
  control: ["Control Centre", () => $("#tbQuick")],
  text: ["Your text", () => barModule("text", "ab-text")],
  power: ["Lock", () => barModule("power", "ab-power")]
};
function applyBar() {
  const B = addon("bar"), b = document.body;
  b.classList.toggle("aquabar", B.on);
  for (const s of ["full", "floating", "islands"]) b.classList.toggle("ab-" + s, B.on && B.style === s);
  if (!B.on) {
    if (!topbar.querySelector(".ab-sec")) return;
    for (const el of BAR_ORIGINAL) topbar.append(el);
    for (const el of Object.values(BAR_NEW)) el.remove();
    styleBar(null);
    topbar.querySelectorAll(".ab-sec, .ab-unused").forEach(x => x.remove());
    b.style.removeProperty("--top-h");
    return;
  }
  b.style.setProperty("--top-h", B.height + (B.style === "floating" ? 8 : 0) + "px");
  styleBar(B);
  // Take everything out of the old sections first (so nothing is lost when it's redrawn)
  for (const el of [...BAR_ORIGINAL, ...Object.values(BAR_NEW)]) topbar.append(el);
  topbar.querySelectorAll(".ab-sec, .ab-unused").forEach(x => x.remove());
  const used = new Set();
  for (const side of ["left", "center", "right"]) {
    const sec = html("div", "ab-sec ab-" + side);
    for (const id of B[side]) {
      const el = BAR_MODULES[id]?.[1]();
      if (!el || used.has(id)) continue;
      used.add(id);
      sec.append(el);
    }
    topbar.append(sec);
  }
  const unused = html("div", "ab-unused");
  for (const el of BAR_ORIGINAL) if (!el.closest(".ab-sec")) unused.append(el);
  topbar.append(unused);
  drawBarModules();
  drawBarClock();
  drawBarWeather();
}
// Light or dark text, whichever reads on a colour
const inkOn = hex => { const n = parseInt((hex || "#000000").slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 160 ? "#111827" : "#ffffff"; };
function styleBar(B) {
  const b = document.body;
  const vars = ["--ab-bg", "--ab-ink", "--ab-radius", "--ab-font", "--ab-title-w"];
  for (const c of ["ab-flat", "ab-icons-only", "ab-coloured", "ab-glassy"]) b.classList.toggle(c, false);
  if (!B) { for (const v of vars) b.style.removeProperty(v); return; }
  const bg = B.colour === "solid" ? B.custom : B.colour === "accent" ? "var(--accent)" : B.colour === "clear" ? "transparent" : "var(--glass-strong)";
  b.style.setProperty("--ab-bg", B.colour === "clear" ? "transparent" : `color-mix(in srgb, ${bg} ${B.opacity}%, transparent)`);
  if (B.colour === "solid") b.style.setProperty("--ab-ink", inkOn(B.custom));
  else if (B.colour === "accent") b.style.setProperty("--ab-ink", "var(--accent-ink, #fff)");
  else b.style.removeProperty("--ab-ink");
  b.style.setProperty("--ab-radius", B.radius + "px");
  b.style.setProperty("--ab-font", B.textSize + "px");
  b.style.setProperty("--ab-title-w", B.titleWidth + "px");
  b.classList.toggle("ab-flat", !B.shadow);
  b.classList.toggle("ab-icons-only", B.iconsOnly);
  b.classList.toggle("ab-coloured", B.colour === "solid" || B.colour === "accent");
  b.classList.toggle("ab-glassy", B.colour === "glass");
}
function drawBarClock() {
  const el = BAR_NEW.clock, B = addon("bar");
  if (!el?.isConnected || !B.on) return;
  const now = new Date();
  const time = now.toLocaleTimeString([], { hour: B.clock === "12" ? "numeric" : "2-digit", minute: "2-digit", second: B.seconds ? "2-digit" : undefined, hour12: B.clock === "12" });
  el.textContent = "";
  if (B.showDate) el.append(html("span", "ab-dim", now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" })));
  el.append(html("b", "", time));
}
setInterval(drawBarClock, 1000);
barModule("clock", "ab-clock").addEventListener("click", () => toggleOverlay("#calendar"));
barModule("clock", "ab-clock").title = "Calendar";
function drawBarModules() {
  if (!addon("bar").on) return;
  // Desktops: one pill each, the one you're on lit, with a dot when it has windows
  const ws = BAR_NEW.workspaces;
  if (ws?.isConnected) {
    ws.textContent = "";
    const style = addon("bar").ws;
    ws.classList.toggle("dots", style === "dots");
    spaceList().forEach((s, i) => {
      const p = html("button", "ab-pill" + (s.id === curSpace() ? " on" : "") + (wins.some(w => (w.space || "s1") === s.id) ? " busy" : ""), style === "names" ? s.name : style === "dots" ? "" : String(i + 1));
      p.title = s.name;
      p.addEventListener("click", e => { e.stopPropagation(); switchSpace(s.id); });
      ws.append(p);
    });
    const add = html("button", "ab-pill ab-add", "+");
    add.title = "New desktop";
    add.addEventListener("click", e => { e.stopPropagation(); spacesMenu({ clientX: add.getBoundingClientRect().left, clientY: add.getBoundingClientRect().bottom + 4 }); });
    ws.append(add);
  }
  const t = BAR_NEW.title;
  if (t?.isConnected) {
    const w = activeWin();
    t.textContent = "";
    if (w) t.append(tile(w.app, "tiny"), html("span", "", (w.view && viewTitle(w.view)) || w.app.name));
    else t.append(html("span", "ab-dim", "Desktop"));
  }
  if (BAR_NEW.cpu?.isConnected) { setHTML(BAR_NEW.cpu, icon("chip")); BAR_NEW.cpu.append(html("span", "", inChrome ? `${Math.round(cpuPct)}%` : "–")); BAR_NEW.cpu.title = "Processor use: open the task manager"; }
  if (BAR_NEW.text?.isConnected) BAR_NEW.text.textContent = addon("bar").text;
  if (BAR_NEW.power?.isConnected && !BAR_NEW.power.firstChild) { setHTML(BAR_NEW.power, icon("lock")); BAR_NEW.power.title = "Lock (Ctrl+Alt+L)"; }
}
barModule("cpu", "ab-cpu").addEventListener("click", () => toggleOverlay("#tasks", true));
barModule("power", "ab-power").addEventListener("click", () => lockScreen());
barModule("weather", "ab-weather").addEventListener("click", () => openApp(appById("weather") || anyApp("weather")));
barModule("weather", "ab-weather").title = "Weather";
async function drawBarWeather() {
  const el = BAR_NEW.weather, place = settings.aquarisWeather;
  if (!el?.isConnected) return;
  if (!place) { setHTML(el, icon("cloud")); el.append(html("span", "ab-dim", "Set town")); return; }
  try {
    const d = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,weather_code&timezone=auto`)).json();
    const c = d.current.weather_code;
    setHTML(el, icon(c >= 95 ? "storm" : c >= 71 && c < 80 ? "snow" : c >= 51 ? "rain" : c >= 2 ? "cloud" : "sun"));
    el.append(html("span", "", Math.round(d.current.temperature_2m) + "°"));
    el.title = `${place.name}: ${Math.round(d.current.temperature_2m)}°`;
  } catch { setHTML(el, icon("cloud")); el.append(html("span", "ab-dim", "–")); }
}
setInterval(drawBarModules, 3000);
setInterval(drawBarWeather, 20 * 60000);
// Redraw when windows or desktops change
const _applySpaceBar = applySpace;
applySpace = function (...a) { const r = _applySpaceBar(...a); drawBarModules(); tilerKick(true); return r; };
const _drawTopAppBar = drawTopApp;
drawTopApp = function (...a) { const r = _drawTopAppBar(...a); drawBarModules(); return r; };

// ======================================================================================
// ==================================== TIDE TILER =======================================
// ======================================================================================
// Windows on the desktop you're on share the screen without overlapping. Float one (Alt+Shift+Space)
// to move it freely. Drag a tiled window onto another to swap them.

let tileOrder = [], tileSig = "";
const tileable = () => wins.filter(w => !w.el.classList.contains("off-space") && !w.state.startsWith("min") && w.state !== "max" && !w.floating && !w.el.classList.contains("mini") && w.el.isConnected);
function tileArea() {
  const T = addon("tiler"), d = deskRect(), o = T.outer;
  return { x: o, y: o, w: d.width - 2 * o, h: d.height - dockSpace() - 2 * o };
}
// Split a rect in two (along its longer side unless told), with the gap between
function split(r, ratio, gap, across = r.w >= r.h) {
  if (across) { const a = Math.round((r.w - gap) * ratio); return [{ ...r, w: a }, { ...r, x: r.x + a + gap, w: r.w - gap - a }]; }
  const a = Math.round((r.h - gap) * ratio);
  return [{ ...r, h: a }, { ...r, y: r.y + a + gap, h: r.h - gap - a }];
}
const TILE_LAYOUTS = {
  dwindle: ["Dwindle", (n, R, T) => {
    const out = [];
    let r = R;
    for (let i = 0; i < n; i++) {
      if (i === n - 1) { out.push(r); break; }
      const [a, b] = split(r, i === 0 ? T.ratio : 0.5, T.gap, i % 2 === 0);
      out.push(a);
      r = b;
    }
    return out;
  }],
  master: ["Main + stack", (n, R, T) => {
    if (n === 1) return [R];
    const [main, rest] = split(R, T.ratio, T.gap, true);
    const h = (rest.h - T.gap * (n - 2)) / (n - 1);
    return [main, ...Array.from({ length: n - 1 }, (_, i) => ({ x: rest.x, w: rest.w, y: Math.round(rest.y + i * (h + T.gap)), h: Math.round(h) }))];
  }],
  columns: ["Columns", (n, R, T) => {
    const w = (R.w - T.gap * (n - 1)) / n;
    return Array.from({ length: n }, (_, i) => ({ y: R.y, h: R.h, x: Math.round(R.x + i * (w + T.gap)), w: Math.round(w) }));
  }],
  grid: ["Grid", (n, R, T) => {
    const cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
    const h = (R.h - T.gap * (rows - 1)) / rows;
    return Array.from({ length: n }, (_, i) => {
      const row = Math.floor(i / cols), inRow = row === rows - 1 ? n - row * cols : cols, col = i - row * cols;
      const w = (R.w - T.gap * (inRow - 1)) / inRow;
      return { x: Math.round(R.x + col * (w + T.gap)), y: Math.round(R.y + row * (h + T.gap)), w: Math.round(w), h: Math.round(h) };
    });
  }],
  monocle: ["One at a time", (n, R) => Array.from({ length: n }, () => ({ ...R }))]
};
function retile(force) {
  const T = addon("tiler");
  if (!T.on) {
    if (tileSig) { for (const w of wins) delete w.tileRect; tileSig = ""; }
    return;
  }
  const list = tileable(), pcs = pcTileable();
  for (const w of list) if (!tileOrder.includes(w.id)) {
    // A new window: float it if you chose that, otherwise it joins after the one you were using
    if (T.floatNew && !w.tileRect && w.seenByTiler !== true) { w.seenByTiler = true; w.floating = true; continue; }
    w.seenByTiler = true;
    tileOrder.push(w.id);
  }
  for (const p of pcs) if (!tileOrder.includes(p.id)) tileOrder.push(p.id);
  tileOrder = tileOrder.filter(id => wins.some(w => w.id === id) || pcTiles.has(id));
  const order = tileOrder.map(id => list.find(w => w.id === id) || pcs.find(p => p.id === id)).filter(Boolean);
  const d = deskRect();
  const sig = [order.map(w => w.id).join(","), T.layout, T.gap, T.outer, T.ratio, d.width, d.height, dockSpace()].join("|");
  if (!force && sig === tileSig) return;
  tileSig = sig;
  if (!order.length) return;
  const rects = TILE_LAYOUTS[T.layout]?.[1](order.length, tileArea(), T) || [];
  order.forEach((w, i) => {
    const r = rects[i];
    if (!r) return;
    if (w.pc) { pcPlace(w, r); return; }
    w.rect = r;
    w.tileRect = { ...r };
    w.snapped = false;
    animateGeo(w);
    place(w);
  });
  if (T.layout === "monocle") { const f = activeWin(); if (f) focusWin(f); }
}

// ----- Real PC windows (Windows and Linux) -----
// Program windows on Aquaris's screen get tiles too, but only ones you can resize: a game that keeps
// one fixed size is never touched. If a window ends up away from its tile (you dragged it, or the
// program moved it by itself, like some games do), the tiler lets it go and leaves it alone.
const pcTiles = new Map(), pcFreed = new Set(), pcSelfMovers = new Set();
const pcCan = () => (onWindows || onLinux) && addon("tiler").on && addon("tiler").pc !== "off";
const pcTileable = () => pcCan() ? [...pcTiles.values()].filter(p => !pcFreed.has(p.id)) : [];
const pcScale = () => devicePixelRatio || 1;
function pcPlace(p, r) {
  const d = deskRect(), k = pcScale();
  const want = { x: Math.round((mozInnerScreenX + d.left + r.x) * k), y: Math.round((mozInnerScreenY + d.top + r.y) * k), w: Math.round(r.w * k), h: Math.round(r.h * k) };
  p.tileRect = { ...r };
  p.placedAt = Date.now(); p.settled = false;
  system("placeWin", { id: p.id.slice(3), ...want }).then(got => { if (got) p.want = got; else pcTiles.delete(p.id); }).catch(() => {});
}
const pcFar = (a, b) => !a || !b || Math.abs(a.x - b.x) > 10 || Math.abs(a.y - b.y) > 10 || Math.abs(a.w - b.w) > 10 || Math.abs(a.h - b.h) > 10;
let pcBusy = false, pcStarted = Date.now() - performance.now();
async function pcPoll() {
  if (pcBusy || !pcCan() || document.hidden) { if (!pcCan() && pcTiles.size) { pcTiles.clear(); tilerKick(true); } return; }
  pcBusy = true;
  try {
    const T = addon("tiler"), k = pcScale();
    let found = await system("pcWindows", { exclude: Services.appinfo.processID, since: T.pc === "new" ? Math.round(pcStarted) : 0,
      x: Math.round(mozInnerScreenX * k), y: Math.round(mozInnerScreenY * k), w: Math.round(innerWidth * k), h: Math.round(innerHeight * k) });
    found = (Array.isArray(found) ? found : found ? [found] : []).filter(f => f && f.id);
    let changed = false;
    const seen = new Set();
    for (const f of found) {
      if (pcSelfMovers.has(f.exe)) continue;
      const id = "pc:" + f.id;
      seen.add(id);
      const now = { x: f.x, y: f.y, w: f.w, h: f.h };
      let p = pcTiles.get(id);
      if (!p) { pcTiles.set(id, p = { id, pc: true, title: f.title, exe: f.exe }); if (!pcFreed.has(id)) changed = true; continue; }
      p.title = f.title;
      if (pcFreed.has(id) || !p.placedAt) continue;
      // Just placed: wait for it to settle, then remember where it really is
      if (!p.settled) { if (Date.now() - p.placedAt > 700) { p.want = now; p.settled = true; } continue; }
      if (f.mouse) { if (pcFar(now, p.want)) p.dragged = true; continue; }
      if (!pcFar(now, p.want)) { p.dragged = false; continue; }
      // It's somewhere else now: let it go
      pcFreed.add(id); changed = true;
      if (!p.dragged && onWindows) {
        pcSelfMovers.add(f.exe);
        toast({ title: "Tide Tiler", body: `${f.exe} moves its own window, so Tide Tiler will leave it alone.` });
      }
    }
    for (const id of [...pcTiles.keys()]) if (!seen.has(id)) { pcTiles.delete(id); changed = true; }
    if (changed) tilerKick(true);
  } catch (e) {
    if (!pcPoll.warned) { pcPoll.warned = true; console.warn("Tide Tiler (PC windows):", e); }
  } finally { pcBusy = false; }
}
setInterval(pcPoll, onLinux ? 2000 : 1500);

// ----- Aquaris owning its screen (Windows) -----
// While Aquaris fills the screen, the Windows taskbar on that screen stays hidden: otherwise it pops
// up over Aquaris's dock whenever a real program is in front. It comes back the moment Aquaris
// leaves full screen, is minimised or closes (the helper also puts it back when Aquaris stops).
// The automatic checks never touch the real taskbar (they pretend, with aqTakeoverTest).
const aqInChecks = inChrome && Services.prefs.getBoolPref("aeris.aquaris.checks", false);
const aqScreenRect = () => { const k = devicePixelRatio || 1; return { x: Math.round(mozInnerScreenX * k), y: Math.round(mozInnerScreenY * k), w: Math.round(innerWidth * k), h: Math.round(innerHeight * k) }; };
const aqOwnsScreen = () => onWindows && (!aqInChecks || window.aqTakeoverTest) && !document.hidden &&
  (window.fullScreen || (innerWidth >= screen.width - 2 && innerHeight >= screen.height - 2));
let aqBarHidden = false;
function aqTaskbar() {
  const own = aqOwnsScreen();
  if (own) { system("barHide", aqScreenRect()).then(() => { aqBarHidden = true; }).catch(() => {}); }
  else if (aqBarHidden) { aqBarHidden = false; system("barShow").catch(() => {}); }
}
if (onWindows) {
  setInterval(aqTaskbar, 2000);
  addEventListener("resize", () => setTimeout(aqTaskbar, 300));
  document.addEventListener("visibilitychange", aqTaskbar);
  addEventListener("unload", () => { if (aqBarHidden) system("barShow").catch(() => {}); });
}

function styleTiler() {
  const T = addon("tiler"), b = document.body;
  b.classList.toggle("tiling", T.on);
  b.classList.toggle("tt-border", T.on && T.border);
  b.classList.toggle("tt-still", T.on && !T.animate);
  b.style.setProperty("--tt-border", T.borderColour || "var(--accent)");
  b.style.setProperty("--tt-border-w", T.borderWidth + "px");
  b.style.setProperty("--tt-dim", String(1 - T.dim / 100));
  b.style.setProperty("--tt-r", T.corners + "px");
}
// One tidy-up shortly after things change. A waiting one isn't pushed back by later changes, or an
// app that updates itself all the time (the Clock ticks every 40 ms) would keep the tiles from ever moving.
function tilerKick(force) {
  tilerKick.force = tilerKick.force || force;
  if (tilerKick.t) return;
  tilerKick.t = setTimeout(() => { const f = tilerKick.force; tilerKick.t = 0; tilerKick.force = false; retile(f); }, 40);
}
// Watches the windows themselves only (opened, closed, class changes on the window). What happens
// inside a window (the Clock ticking, a page changing) never reaches the tiler.
new MutationObserver(list => {
  if (list.some(m => m.target.id === "windows" || m.target.classList?.contains("win"))) tilerKick(false);
}).observe($("#windows"), { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
addEventListener("resize", () => tilerKick(true));
// Dragging: drop a tiled window onto another to swap them; widen the main window by resizing it
addEventListener("pointerup", () => setTimeout(() => {
  const T = addon("tiler");
  if (!T.on) return;
  for (const w of tileable()) {
    const t = w.tileRect;
    if (!t || (Math.abs(w.rect.x - t.x) < 4 && Math.abs(w.rect.y - t.y) < 4 && Math.abs(w.rect.w - t.w) < 4 && Math.abs(w.rect.h - t.h) < 4)) continue;
    const moved = Math.abs(w.rect.w - t.w) < 4 && Math.abs(w.rect.h - t.h) < 4;
    if (moved) {
      const cx = w.rect.x + w.rect.w / 2, cy = w.rect.y + w.rect.h / 2;
      const target = tileable().find(o => o !== w && o.tileRect && cx > o.tileRect.x && cx < o.tileRect.x + o.tileRect.w && cy > o.tileRect.y && cy < o.tileRect.y + o.tileRect.h);
      if (target) swapTiles(w, target);
    } else if (tileOrder[0] === w.id && ["dwindle", "master"].includes(T.layout)) {
      setAddon("tiler", { ratio: Math.min(0.8, Math.max(0.2, (w.rect.w + T.gap / 2) / tileArea().w)) });
    }
    tilerKick(true);
    return;
  }
}, 60), true);
function swapTiles(a, b) {
  const i = tileOrder.indexOf(a.id), j = tileOrder.indexOf(b.id);
  if (i < 0 || j < 0) return;
  [tileOrder[i], tileOrder[j]] = [tileOrder[j], tileOrder[i]];
  tilerKick(true);
}
// The nearest window in a direction from the one you're using
function neighbour(from, dir) {
  const c = r => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
  const a = c(from.rect);
  let best = null, bestD = Infinity;
  for (const w of wins) {
    if (w === from || w.el.classList.contains("off-space") || w.state.startsWith("min")) continue;
    const b = c(w.rect), dx = b.x - a.x, dy = b.y - a.y;
    const ok = dir === "left" ? dx < -10 : dir === "right" ? dx > 10 : dir === "up" ? dy < -10 : dy > 10;
    if (!ok) continue;
    const dist = dir === "left" || dir === "right" ? Math.abs(dx) + Math.abs(dy) * 2 : Math.abs(dy) + Math.abs(dx) * 2;
    if (dist < bestD) { bestD = dist; best = w; }
  }
  return best;
}
async function goToSpace(n, take) {
  let list = spaceList();
  while (list.length < n) {
    list = [...list, { id: "s" + Date.now().toString(36) + list.length, name: `Desktop ${list.length + 1}` }];
  }
  if (list !== spaceList()) await save({ aquarisSpaces: list });
  const target = list[n - 1].id;
  if (take) { take.space = target; applySpace(false); saveLayout(); }
  else switchSpace(target);
}
const DIRS = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", KeyH: "left", KeyL: "right", KeyK: "up", KeyJ: "down" };
addEventListener("keydown", e => {
  if (!addon("tiler").on || !e.altKey || e.ctrlKey || e.metaKey) return;
  const w = activeWin(), T = addon("tiler");
  const done = () => { e.preventDefault(); e.stopPropagation(); };
  if (DIRS[e.code]) {
    if (!w) return;
    const n = neighbour(w, DIRS[e.code]);
    done();
    if (!n) return;
    if (e.shiftKey && !w.floating && !n.floating) swapTiles(w, n);
    else focusWin(n);
    return;
  }
  if (e.code === "Space" && e.shiftKey && w) { done(); w.floating = !w.floating; if (w.floating) { w.rect = { x: w.rect.x + 30, y: w.rect.y + 30, w: Math.min(900, w.rect.w), h: Math.min(640, w.rect.h) }; place(w); } else delete w.tileRect; tilerKick(true); return; }
  if (e.code === "KeyF" && !e.shiftKey && w) { done(); maximise(w); return; }
  if (e.code === "KeyQ" && !e.shiftKey && w) { done(); closeWin(w); return; }
  if (e.code === "KeyR" && !e.shiftKey) { done(); const ids = Object.keys(TILE_LAYOUTS); const next = ids[(ids.indexOf(T.layout) + 1) % ids.length]; setAddon("tiler", { layout: next }); toast({ title: "Tide Tiler", body: `Layout: ${TILE_LAYOUTS[next][0]}` }); return; }
  if (e.code === "Equal" || e.code === "Minus") { done(); setAddon("tiler", { ratio: Math.min(0.8, Math.max(0.2, T.ratio + (e.code === "Equal" ? 0.05 : -0.05))) }); return; }
  const digit = e.code.match(/^Digit([1-9])$/)?.[1];
  if (digit) { done(); goToSpace(+digit, e.shiftKey ? w : null); }
}, true);
// Windows opened, closed, minimised or brought back: the tiles follow
windowHooks.push(() => tilerKick(false));

// ======================================================================================
// =================================== THE ADD-ONS APP ===================================
// ======================================================================================

const ADDON_INFO = [
  ["bar", "Aqua Bar", "A status bar for the top of the screen, made of modules.", "sliders", "#0ea5e9"],
  ["tiler", "Tide Tiler", "Windows tile side by side, driven by the keyboard.", "grid", "#22c55e"],
  ["spotlight", "Spotlight", "One search box for apps, windows, files, sums and the web (Ctrl+Space).", "search", "#a35cff"]
];
// Pages in the Add-ons app that aren't add-ons: { id, name, ui, heading, draw(pane, redraw) }
const ADDON_PAGES = [];
const seg = (opts, value, pick) => {
  const s = html("div", "seg");
  for (const [v, label] of opts) {
    const b = html("button", v === value ? "on" : "", label);
    b.addEventListener("click", () => pick(v));
    s.append(b);
  }
  return s;
};
const slider = (label, min, max, value, unit, pick) => {
  const row = html("label", "ao-row");
  const out = html("small", "", value + unit);
  const r = Object.assign(html("input"), { type: "range", min, max, value });
  r.addEventListener("input", () => (out.textContent = r.value + unit));
  r.addEventListener("change", () => pick(+r.value));
  row.append(html("span", "", label), r, out);
  return row;
};
const row = (label, el) => { const r = html("div", "ao-row"); r.append(html("span", "", label), el); return r; };
const toggle = (label, value, pick) => {
  const l = html("label", "ao-row switch");
  const cb = Object.assign(html("input"), { type: "checkbox", checked: value });
  cb.addEventListener("change", () => pick(cb.checked));
  l.append(html("span", "", label), cb);
  return l;
};
const colour = (label, value, pick) => {
  const c = Object.assign(html("input"), { type: "color", value: value || "#2a7de1" });
  c.addEventListener("change", () => pick(c.value));
  return row(label, c);
};
const textIn = (label, value, pick, max = 60) => {
  const i = Object.assign(html("input", "ao-input"), { value, maxLength: max });
  i.addEventListener("change", () => pick(i.value));
  return row(label, i);
};
// A folding "Look" part under each add-on (it stays open while you change things)
const lookOpen = new Set();
function lookBox(id, build) {
  const d = html("details", "ao-look");
  d.open = lookOpen.has(id);
  d.addEventListener("toggle", () => (d.open ? lookOpen.add(id) : lookOpen.delete(id)));
  d.append(html("summary", "", "Look"));
  const inner = html("div", "ao-set ao-look-set");
  build(inner);
  d.append(inner);
  return d;
}
const ADDON_SETTINGS = {
  bar(redraw) {
    const B = addon("bar"), box = html("div", "ao-set");
    box.append(row("Look", seg([["islands", "Islands"], ["floating", "Floating"], ["full", "Full width"]], B.style, v => setAddon("bar", { style: v }).then(redraw))));
    box.append(slider("Height", 26, 48, B.height, "px", v => setAddon("bar", { height: v }).then(redraw)));
    // Left / middle / right: drag modules between them, × to take one off, + to add one
    const cols = html("div", "ao-cols");
    const all = new Set([...B.left, ...B.center, ...B.right]);
    for (const [side, label] of [["left", "Left"], ["center", "Middle"], ["right", "Right"]]) {
      const col = html("div", "ao-col");
      col.dataset.side = side;
      col.append(html("small", "", label));
      for (const id of B[side]) {
        if (!BAR_MODULES[id]) continue;
        const chip = html("span", "ao-chip");
        chip.draggable = true;
        chip.append(html("span", "", BAR_MODULES[id][0]));
        const x = html("button", "", "×");
        x.title = "Take off the bar";
        x.addEventListener("click", () => setAddon("bar", { [side]: B[side].filter(m => m !== id) }).then(redraw));
        chip.append(x);
        chip.addEventListener("dragstart", e => e.dataTransfer.setData("text/aquabar", JSON.stringify({ id, from: side })));
        col.append(chip);
      }
      const add = html("select", "ao-add");
      add.append(new Option("+ Add", ""));
      for (const [id, [name]] of Object.entries(BAR_MODULES)) if (!all.has(id)) add.append(new Option(name, id));
      add.addEventListener("change", () => add.value && setAddon("bar", { [side]: [...B[side], add.value] }).then(redraw));
      col.append(add);
      col.addEventListener("dragover", e => e.preventDefault());
      col.addEventListener("drop", e => {
        e.preventDefault();
        const d = JSON.parse(e.dataTransfer.getData("text/aquabar") || "null");
        if (!d) return;
        // Dropped on a chip: goes before it; otherwise at the end
        const before = [...col.querySelectorAll(".ao-chip")].find(c => e.clientY < c.getBoundingClientRect().top + c.offsetHeight / 2 && e.clientX < c.getBoundingClientRect().right);
        const changes = { [d.from]: B[d.from].filter(m => m !== d.id) };
        const target = (side === d.from ? changes[d.from] : B[side]).slice();
        const at = before ? target.indexOf(B[side][[...col.querySelectorAll(".ao-chip")].indexOf(before)]) : -1;
        at >= 0 ? target.splice(at, 0, d.id) : target.push(d.id);
        changes[side] = target;
        setAddon("bar", changes).then(redraw);
      });
      cols.append(col);
    }
    box.append(cols);
    const t = Object.assign(html("input", "ao-input"), { value: B.text, maxLength: 40 });
    t.addEventListener("change", () => setAddon("bar", { text: t.value }));
    box.append(row("Your text", t));
    const set = (c, again) => setAddon("bar", c).then(again ? redraw : undefined);
    box.append(lookBox("bar", L => {
      L.append(row("Colour", seg([["glass", "Glass"], ["solid", "Your colour"], ["accent", "Accent"], ["clear", "See-through"]], B.colour, v => set({ colour: v }, true))));
      if (B.colour === "solid") L.append(colour("Your colour", B.custom, v => set({ custom: v })));
      if (B.colour !== "clear") L.append(slider("How solid", 20, 100, B.opacity, "%", v => set({ opacity: v })));
      L.append(slider("Corner roundness", 0, 24, B.radius, "px", v => set({ radius: v })));
      L.append(slider("Text size", 11, 17, B.textSize, "px", v => set({ textSize: v })));
      L.append(toggle("Shadow under the bar", B.shadow, v => set({ shadow: v })));
      L.append(toggle("Icons only (hide numbers like memory and processor)", B.iconsOnly, v => set({ iconsOnly: v })));
      L.append(row("Clock", seg([["24", "24-hour"], ["12", "12-hour"]], B.clock, v => set({ clock: v }, true))));
      L.append(toggle("Show seconds", B.seconds, v => set({ seconds: v })));
      L.append(toggle("Show the date", B.showDate, v => set({ showDate: v })));
      L.append(row("Desktops show", seg([["numbers", "Numbers"], ["names", "Names"], ["dots", "Dots"]], B.ws, v => set({ ws: v }, true))));
      L.append(slider("Window title width", 120, 600, B.titleWidth, "px", v => set({ titleWidth: v })));
    }));
    return box;
  },
  tiler(redraw) {
    const T = addon("tiler"), box = html("div", "ao-set");
    box.append(row("Layout", seg(Object.entries(TILE_LAYOUTS).map(([id, [name]]) => [id, name]), T.layout, v => setAddon("tiler", { layout: v }).then(redraw))));
    box.append(slider("Gap between windows", 0, 30, T.gap, "px", v => setAddon("tiler", { gap: v })));
    box.append(slider("Gap at the edges", 0, 40, T.outer, "px", v => setAddon("tiler", { outer: v })));
    box.append(slider("Main window size", 20, 80, Math.round(T.ratio * 100), "%", v => setAddon("tiler", { ratio: v / 100 })));
    const fl = html("label", "ao-row switch");
    const cb = Object.assign(html("input"), { type: "checkbox", checked: T.floatNew });
    cb.addEventListener("change", () => setAddon("tiler", { floatNew: cb.checked }));
    fl.append(html("span", "", "New windows float (tile them with Alt+Shift+Space)"), cb);
    box.append(fl);
    if (onWindows || onLinux) {
      box.append(row("PC windows", seg([["new", "Opened while Aquaris runs"], ["all", "All programs"], ["off", "Off"]], T.pc, v => setAddon("tiler", { pc: v }).then(redraw))));
      box.append(html("p", "hint", "Real programs get tiles too, but only ones you can resize. Games that keep one size are never touched, and a program that moves its own window is let go." + (onLinux ? " On Linux this needs wmctrl, and works with X11 windows." : "")));
    } else box.append(html("p", "hint", "Tiling real programs isn't possible on a Mac: macOS doesn't let apps move other apps' windows without special permission."));
    const set = (c, again) => setAddon("tiler", c).then(again ? redraw : undefined);
    box.append(lookBox("tiler", L => {
      L.append(toggle("A border around the window you're using", T.border, v => set({ border: v }, true)));
      if (T.border) {
        L.append(row("Border colour", seg([["", "Accent"], ["custom", "Your colour"]], T.borderColour ? "custom" : "", v => set({ borderColour: v ? T.borderColour || "#22c55e" : "" }, true))));
        if (T.borderColour) L.append(colour("Your colour", T.borderColour, v => set({ borderColour: v })));
        L.append(slider("Border thickness", 1, 6, T.borderWidth, "px", v => set({ borderWidth: v })));
      }
      L.append(slider("Darken the other windows", 0, 50, T.dim, "%", v => set({ dim: v })));
      L.append(slider("Window corners", 0, 20, T.corners, "px", v => set({ corners: v })));
      L.append(toggle("Animate windows into place", T.animate, v => set({ animate: v })));
    }));
    const keys = html("div", "ao-keys");
    for (const [k, what] of [["Alt + ← → ↑ ↓  (or H J K L)", "Go to the window that way"], ["Alt + Shift + arrows", "Swap with the window that way"], ["Alt + Shift + Space", "Float / tile this window"], ["Alt + F", "Fill the screen"], ["Alt + Q", "Close the window"], ["Alt + R", "Next layout"], ["Alt + =  /  Alt + −", "Bigger / smaller main window"], ["Alt + 1…9", "Go to desktop 1…9"], ["Alt + Shift + 1…9", "Send the window to desktop 1…9"], ["Drag onto another window", "Swap them"]])
      keys.append(html("kbd", "", k), html("span", "", what));
    box.append(keys);
    return box;
  },
  spotlight(redraw) {
    const box = html("div", "ao-set");
    box.append(html("p", "hint", "Ctrl+Space or Alt+Space, the search button in the top bar, or a three-finger tap on the iPad opens it. Type to find apps, open windows and tabs, settings, notes, captures and files, do sums, or search the web."));
    const open = html("button", "btn", "Try Spotlight");
    open.addEventListener("click", () => toggleOverlay("#spotlight", true));
    box.append(open);
    return box;
  }
};

// Start: once your settings have loaded, every add-on is put the way you left it (and again when
// settings sync in from the other device)
applyAddons();
readyHooks.push(() => { applyAddons(); drawBarModules(); drawBarWeather(); });
storeHooks.push(changes => { if ("aquarisAddons" in changes) setTimeout(() => { applyBar(); tilerKick(true); }, 0); });

// For Aquaris's own tests
const _stateAddons = window.Aquaris.state;
window.Aquaris.state = () => ({ ..._stateAddons(), addon, setAddon, tileOrder: () => tileOrder });
