// Add-ons: things that change how Aquaris itself works. Each one is off until you turn it on in the
// Add-ons app, and each has its own settings (kept in aquarisAddons, which syncs).
//  - Aqua Bar: the top bar as a status bar made of modules, in sections or "islands"
//  - Tide Tiler: a tiling window manager (windows fill the screen side by side, keyboard driven)
//  - Ripple: a keyboard launcher with action keywords (g, yt, >, =, em, t…) that learns what you pick

const ADDON_DEFAULTS = {
  bar: { on: false, style: "islands", height: 36, left: ["launcher", "workspaces", "title"], center: ["clock"], right: ["media", "weather", "cpu", "memory", "wifi", "volume", "battery", "bell", "control"], text: "Stay curious",
    colour: "glass", custom: "#1e293b", opacity: 90, radius: 12, textSize: 13, shadow: true, iconsOnly: false, clock: "24", seconds: false, showDate: true, ws: "numbers", titleWidth: 360 },
  tiler: { on: false, layout: "dwindle", gap: 8, outer: 8, ratio: 0.55, floatNew: false,
    border: true, borderColour: "", borderWidth: 2, dim: 0, corners: 12, animate: true },
  ripple: { on: false, engine: "duck", max: 8, off: [],
    place: "top", width: 680, look: "glass", custom: "#0f172a", opacity: 92, radius: 18, textSize: 22, subs: true, icons: true, foot: true, hint: "Search apps, windows, files… or type ? for keywords" }
};
const addon = id => ({ ...ADDON_DEFAULTS[id], ...(settings.aquarisAddons?.[id] || {}) });
async function setAddon(id, changes) {
  await save({ aquarisAddons: { ...(settings.aquarisAddons || {}), [id]: { ...addon(id), ...changes } } });
  applyAddons();
}
function applyAddons() { applyBar(); styleTiler(); tilerKick(true); styleRipple(); }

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
  const list = tileable();
  for (const w of list) if (!tileOrder.includes(w.id)) {
    // A new window: float it if you chose that, otherwise it joins after the one you were using
    if (T.floatNew && !w.tileRect && w.seenByTiler !== true) { w.seenByTiler = true; w.floating = true; continue; }
    w.seenByTiler = true;
    tileOrder.push(w.id);
  }
  tileOrder = tileOrder.filter(id => wins.some(w => w.id === id));
  const order = tileOrder.map(id => list.find(w => w.id === id)).filter(Boolean);
  const d = deskRect();
  const sig = [order.map(w => w.id).join(","), T.layout, T.gap, T.outer, T.ratio, d.width, d.height, dockSpace()].join("|");
  if (!force && sig === tileSig) return;
  tileSig = sig;
  if (!order.length) return;
  const rects = TILE_LAYOUTS[T.layout]?.[1](order.length, tileArea(), T) || [];
  order.forEach((w, i) => {
    const r = rects[i];
    if (!r) return;
    w.rect = r;
    w.tileRect = { ...r };
    w.snapped = false;
    animateGeo(w);
    place(w);
  });
  if (T.layout === "monocle") { const f = activeWin(); if (f) focusWin(f); }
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
function tilerKick(force) { clearTimeout(tilerKick.t); tilerKick.t = setTimeout(() => retile(force), 40); }
new MutationObserver(() => tilerKick(false)).observe($("#windows"), { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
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
// ====================================== RIPPLE =========================================
// ======================================================================================
// A launcher you drive with the keyboard: type to find apps, windows, files and settings, or start
// with a keyword to do one thing (g cats = search the web for cats). Alt+Space opens it (it takes
// over from Spotlight while it's on). What you pick often comes first next time.

const ENGINES = {
  duck: ["DuckDuckGo", "https://duckduckgo.com/?q="], google: ["Google", "https://www.google.com/search?q="], bing: ["Bing", "https://www.bing.com/search?q="],
  brave: ["Brave", "https://search.brave.com/search?q="], ecosia: ["Ecosia", "https://www.ecosia.org/search?q="]
};
const EMOJI = { smile: "😄", laugh: "😂", cry: "😭", heart: "❤️", fire: "🔥", thumbs: "👍", clap: "👏", party: "🎉", cool: "😎", think: "🤔", eyes: "👀", wave: "👋", star: "⭐", sparkle: "✨", rocket: "🚀", skull: "💀", ok: "👌", pray: "🙏", hundred: "💯", check: "✅", cross: "❌", warning: "⚠️", sun: "☀️", moon: "🌙", rain: "🌧️", snow: "❄️", cat: "🐱", dog: "🐶", fish: "🐟", game: "🎮", music: "🎵", book: "📚", pencil: "✏️", computer: "💻", phone: "📱", robot: "🤖", alien: "👽", ghost: "👻", pizza: "🍕", cake: "🎂", coffee: "☕", trophy: "🏆", medal: "🥇", money: "💰", bulb: "💡", lock: "🔒", key: "🔑", bell: "🔔", wrench: "🔧", gear: "⚙️", globe: "🌍", water: "💧", wave2: "🌊", shrug: "🤷", facepalm: "🤦", salute: "🫡", sweat: "😅", angry: "😠", wink: "😉", hug: "🤗", sleep: "😴", nerd: "🤓", brain: "🧠", muscle: "💪", flag: "🏁", calendar: "📅", clock: "⏰", mail: "📧" };
const RIPPLE_ICON = (ui, color) => ({ id: "rp-" + ui, ui, color });
const rpWeb = (name, url) => q => [{ icon: RIPPLE_ICON("search", "#2a86e8"), title: q ? `${name}: ${q}` : `Search ${name}`, sub: `Opens in ${browserName()}`, key: "", run: () => q && openInAeris([url + encodeURIComponent(q)]) }];
const RIPPLE_PLUGINS = [
  { kw: "g", name: "Web search", about: "Search the web with your search engine", find: q => rpWeb(ENGINES[addon("ripple").engine]?.[0] || "the web", ENGINES[addon("ripple").engine]?.[1] || ENGINES.duck[1])(q) },
  { kw: "yt", name: "YouTube", about: "Search YouTube", find: q => [{ icon: anyApp("youtube") || RIPPLE_ICON("video", "#e5484d"), title: q ? `YouTube: ${q}` : "Search YouTube", sub: "Opens in the YouTube app", run: () => q && continueAt({ url: "https://www.youtube.com/results?search_query=" + encodeURIComponent(q), app: "youtube" }) }] },
  { kw: "wiki", name: "Wikipedia", about: "Look something up on Wikipedia", find: rpWeb("Wikipedia", "https://en.wikipedia.org/w/index.php?search=") },
  { kw: "gh", name: "GitHub", about: "Search GitHub", find: rpWeb("GitHub", "https://github.com/search?q=") },
  { kw: "=", name: "Calculator", about: "Do sums: = 12*(4+3)", find: q => {
    const n = q ? quickSum(q.includes("+") || q.includes("-") || q.includes("*") || q.includes("/") || q.includes("^") || q.includes("%") ? q : q + "+0") : null;
    return [{ icon: RIPPLE_ICON("calc", "#5b6b82"), title: n === null ? "Type a sum" : `= ${n.toLocaleString()}`, sub: n === null ? "Like 12*(4+3) or 2^10" : "Enter copies the answer", run: () => n !== null && copyText(String(n)) }];
  } },
  { kw: ">", name: "Run a command", about: "Run a command in a terminal (computer only)", pc: true, find: q => [{ icon: RIPPLE_ICON("code", "#1f2937"), title: q ? `Run: ${q}` : "Type a command", sub: "Opens a terminal window and runs it there", run: () => q && runInTerminal(q) }] },
  { kw: "w", name: "Windows", about: "Jump to an open window", find: q => wins.filter(w => match(w.app.name + " " + ((w.view && viewTitle(w.view)) || ""), q) > 0).map(w => ({ icon: w.app, title: (w.view && viewTitle(w.view)) || w.app.name, sub: `${w.app.name} · ${spaceList().find(s => s.id === (w.space || "s1"))?.name || ""}`, run: () => restore(w) })) },
  { kw: "x", name: "Close", about: "Close an open window", find: q => wins.filter(w => match(w.app.name, q) > 0).map(w => ({ icon: w.app, title: `Close ${w.app.name}`, sub: (w.view && viewTitle(w.view)) || "", run: () => closeWin(w) })) },
  { kw: "c", name: "Clipboard", about: "Paste something you copied earlier", find: q => clipHistory.filter(t => match(t, q) > 0).slice(0, 20).map(t => ({ icon: RIPPLE_ICON("paste", "#64748b"), title: t.replace(/\s+/g, " ").slice(0, 90), sub: "Enter pastes it", run: () => pasteText(t) })) },
  { kw: "em", name: "Emoji", about: "Find an emoji and copy it", find: q => Object.entries(EMOJI).filter(([n]) => !q || n.includes(q.toLowerCase())).slice(0, 24).map(([n, e]) => ({ emoji: e, title: `${e}  ${n}`, sub: "Enter copies it", run: () => copyText(e) })) },
  { kw: "t", name: "Timer", about: "t 5m tea: a reminder in 5 minutes", find: q => {
    const m = q.match(/^(\d+(?:\.\d+)?)\s*(s|sec|m|min|h|hr)?\s*(.*)$/i);
    if (!m) return [{ icon: RIPPLE_ICON("clock", "#2a86e8"), title: "Type a time", sub: "Like 5m, 30s or 1h, then what it's for", run: () => {} }];
    const unit = (m[2] || "m")[0].toLowerCase(), ms = +m[1] * (unit === "s" ? 1000 : unit === "h" ? 3600000 : 60000);
    const what = m[3] || "Time's up";
    return [{ icon: RIPPLE_ICON("clock", "#2a86e8"), title: `Remind me in ${m[1]}${unit}: ${what}`, sub: "You get a notification", run: () => { setTimeout(() => notify({ app: "clock", title: "Timer", body: what }), ms); toast({ title: "Timer set", body: `${what}, in ${m[1]}${unit}` }); } }];
  } },
  { kw: "s", name: "Settings", about: "Change a setting quickly", find: q => [
    ["Dark mode", "Switch light and dark", () => save({ aquarisMode: document.body.dataset.mode === "dark" ? "light" : "dark" })],
    ["Do Not Disturb", settings.aquarisDnd ? "On: turn it off" : "Off: turn it on", () => save({ aquarisDnd: !settings.aquarisDnd })],
    ["Night light", settings.aquarisNight.on ? "On: turn it off" : "Off: turn it on", () => save({ aquarisNight: { ...settings.aquarisNight, on: !settings.aquarisNight.on } }).then(() => applyNight())],
    ["Settings", "Open Aquaris Settings", () => openSystem("settings")],
    ["Add-ons", "Aqua Bar, Tide Tiler, Ripple", () => openApp(anyApp("addons"))],
    ["Theme Studio", "Design your own look", () => openApp(anyApp("studio"))]
  ].filter(([n]) => match(n, q) > 0).map(([title, sub, run]) => ({ icon: SYSTEM.settings, title, sub, run })) },
  { kw: "sys", name: "System", about: "Lock, task manager, screenshot, reload…", find: q => [
    ["Lock", "Lock the screen", () => lockScreen()],
    ["Switch account", "Pick who's using Aquaris", () => lockScreen()],
    ["Task manager", "What's using memory and the processor", () => toggleOverlay("#tasks", true)],
    ["Control Centre", "Wi-Fi, sound, brightness", () => toggleOverlay("#quick", true)],
    ["Screenshot", "Capture the whole screen", () => typeof takeShot === "function" && takeShot()],
    ["New desktop", "Add a desktop (Space)", () => goToSpace(spaceList().length + 1)],
    ["Reload Aquaris", "Start Aquaris again", () => location.reload()]
  ].filter(([n]) => match(n, q) > 0).map(([title, sub, run]) => ({ icon: RIPPLE_ICON("power", "#6b7a8f"), title, sub, run })) },
  { kw: "?", name: "Help", about: "What Ripple can do", find: () => ripplePlugins().filter(p => p.kw !== "?").map(p => ({ icon: RIPPLE_ICON("info", "#2a86e8"), title: `${p.kw}  ${p.name}`, sub: p.about, keep: true, run: () => setRipple(p.kw + " ") })) }
];
const ripplePlugins = () => RIPPLE_PLUGINS.filter(p => !(p.pc && !inChrome) && !addon("ripple").off.includes(p.kw));
function copyText(t) { inChrome ? clipboard(t) : navigator.clipboard?.writeText(t).catch(() => {}); toast({ title: "Copied", body: t.slice(0, 60) }); }
// How well text matches: start of the text > start of a word > anywhere > letters in order
function match(text, q) {
  if (!q) return 1;
  const t = String(text).toLowerCase(), s = q.toLowerCase().trim();
  if (!s) return 1;
  if (t.startsWith(s)) return 4;
  if (t.split(/[\s\-_.·:]+/).some(w => w.startsWith(s))) return 3;
  if (t.includes(s)) return 2;
  let i = 0;
  for (const ch of t) if (ch === s[i]) i++;
  return i === s.length ? 1 : 0;
}
async function runInTerminal(cmd) {
  try {
    if (OS === "WINNT") await run("cmd.exe", ["/c", "start", "Ripple", "cmd.exe", "/k", cmd]);
    else if (OS === "Darwin") await run("osascript", ["-e", `tell application "Terminal" to do script ${JSON.stringify(cmd)}`, "-e", 'tell application "Terminal" to activate']);
    else {
      for (const term of ["x-terminal-emulator", "konsole", "gnome-terminal", "xterm"]) {
        if (!(await has(term))) continue;
        const args = term === "gnome-terminal" ? ["--", "sh", "-c", cmd + "; exec sh"] : ["-e", "sh", "-c", cmd + "; exec sh"];
        run(term, args).catch(() => {});
        return;
      }
      throw new Error("No terminal found");
    }
  } catch (e) { toast({ title: "Ripple", body: `Couldn't run that: ${e.message}` }); }
}
// Everything without a keyword: apps, windows, Spotlight's finds, a sum, the web
function rippleAll(q) {
  const out = [];
  for (const app of everyApp()) { const m = Math.max(match(app.name, q), match(app.about || "", q) > 1 ? 1 : 0); if (m) out.push({ icon: app, title: app.name, sub: app.about || "App", key: "app:" + app.id, m: m + 1, run: () => openApp(app) }); }
  if (!q) return out;
  for (const w of wins) { const t = (w.view && viewTitle(w.view)) || ""; const m = match(w.app.name + " " + t, q); if (m) out.push({ icon: w.app, title: t || w.app.name, sub: `Open window · ${w.app.name}`, key: "win:" + w.app.id, m, run: () => restore(w) }); }
  for (const hook of spotlightHooks) {
    try { for (const [group, items] of hook(q)) for (const it of items) out.push({ icon: it.app, title: it.title, sub: `${group}${it.kind ? " · " + it.kind : ""}`, m: 1.5, run: it.go }); } catch {}
  }
  const sum = quickSum(q.trim());
  if (sum !== null) out.unshift({ icon: RIPPLE_ICON("calc", "#5b6b82"), title: `= ${sum.toLocaleString()}`, sub: "Enter copies the answer", m: 9, run: () => copyText(String(sum)) });
  const R = addon("ripple");
  out.push({ icon: RIPPLE_ICON("search", "#2a86e8"), title: `Search ${ENGINES[R.engine]?.[0] || "the web"} for “${q}”`, sub: `Opens in ${browserName()}`, m: 0.5, last: true, run: () => openInAeris([(ENGINES[R.engine]?.[1] || ENGINES.duck[1]) + encodeURIComponent(q)]) });
  return out;
}
const hits = () => settings.aquarisRippleHits || {};
function rippleResults(text) {
  const sp = text.indexOf(" ");
  const kw = sp > 0 ? text.slice(0, sp) : text.length <= 1 && ["=", ">", "?"].includes(text) ? text : null;
  const plugin = kw && ripplePlugins().find(p => p.kw === kw.toLowerCase());
  if (plugin) return { plugin, items: plugin.find(text.slice(kw.length).trim()) || [] };
  const q = text.trim();
  let items = rippleAll(q);
  // Keywords that start with what you typed show as suggestions
  if (q && q.length <= 4) for (const p of ripplePlugins()) if (p.kw.startsWith(q.toLowerCase()) && p.kw !== "?") items.push({ icon: RIPPLE_ICON("info", "#2a86e8"), title: `${p.kw}  ${p.name}`, sub: p.about, m: 1.2, keep: true, run: () => setRipple(p.kw + " ") });
  const H = hits();
  items = items.map((it, i) => ({ ...it, score: it.last ? -1 : (it.m || 1) * 10 + Math.log2(1 + (H[it.key] || 0)) * 4 - i * 0.001 })).sort((a, b) => b.score - a.score);
  // The same thing found twice (an app and its open window): keep the better one
  const seen = new Set();
  items = items.filter(it => { const k = it.title.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  return { plugin: null, items };
}

// ----- Ripple's window -----
const ripple = html("div", "ripple");
ripple.id = "ripple";
ripple.hidden = true;
setHTML(ripple, `<div class="rp-box"><div class="rp-bar">${icon("search")}<input class="rp-in" spellcheck="false" autocomplete="off" placeholder="Search apps, windows, files… or type ? for keywords"><span class="rp-kw" hidden></span></div><div class="rp-list" role="listbox"></div><div class="rp-foot"><span>↑↓ choose</span><span>↵ open</span><span>Tab fills in</span><span>? keywords</span></div></div>`);
document.body.append(ripple);
overlays.push("#ripple");
const rpIn = ripple.querySelector(".rp-in"), rpList = ripple.querySelector(".rp-list"), rpKw = ripple.querySelector(".rp-kw");
let rpItems = [], rpSel = 0;
function drawRipple() {
  const { plugin, items } = rippleResults(rpIn.value);
  rpKw.hidden = !plugin;
  rpKw.textContent = plugin ? plugin.name : "";
  rpItems = items.slice(0, addon("ripple").max);
  rpSel = Math.min(rpSel, Math.max(0, rpItems.length - 1));
  rpList.textContent = "";
  rpItems.forEach((it, i) => {
    const row = html("button", "rp-item" + (i === rpSel ? " on" : ""));
    row.setAttribute("role", "option");
    const pic = it.emoji ? html("span", "rp-emoji", it.emoji) : tile(it.icon || RIPPLE_ICON("globe", "#6b7a8f"), "small");
    const text = html("div", "rp-text");
    text.append(html("b", "", it.emoji ? it.title.replace(it.emoji, "").trim() : it.title), html("small", "", it.sub || ""));
    row.append(pic, text, html("kbd", "", i === rpSel ? "↵" : i < 9 ? `Alt+${i + 1}` : ""));
    row.addEventListener("pointermove", () => { if (rpSel !== i) { rpSel = i; markRipple(); } });
    row.addEventListener("click", () => pickRipple(i));
    rpList.append(row);
  });
  if (!rpItems.length) rpList.append(html("p", "rp-none", "Nothing found"));
}
function markRipple() { [...rpList.children].forEach((r, i) => { r.classList.toggle("on", i === rpSel); const k = r.querySelector("kbd"); if (k) k.textContent = i === rpSel ? "↵" : i < 9 ? `Alt+${i + 1}` : ""; }); rpList.children[rpSel]?.scrollIntoView({ block: "nearest" }); }
function pickRipple(i) {
  const it = rpItems[i];
  if (!it) return;
  if (it.key) {
    const H = { ...hits(), [it.key]: (hits()[it.key] || 0) + 1 };
    const keys = Object.keys(H);
    if (keys.length > 200) for (const k of keys.sort((a, b) => H[a] - H[b]).slice(0, keys.length - 200)) delete H[k];
    save({ aquarisRippleHits: H });
  }
  if (!it.keep) toggleRipple(false);
  it.run?.();
}
function setRipple(text) { rpIn.value = text; rpSel = 0; drawRipple(); rpIn.focus(); }
function styleRipple() {
  const R = addon("ripple"), s = ripple.style;
  const bg = R.look === "solid" ? R.custom : R.look === "accent" ? "color-mix(in srgb, var(--accent) 35%, var(--glass-strong))" : "var(--glass-strong)";
  s.setProperty("--rp-bg", `color-mix(in srgb, ${bg} ${R.opacity}%, transparent)`);
  if (R.look === "solid") s.setProperty("--rp-ink", inkOn(R.custom)); else s.removeProperty("--rp-ink");
  s.setProperty("--rp-w", R.width + "px");
  s.setProperty("--rp-r", R.radius + "px");
  s.setProperty("--rp-fs", R.textSize + "px");
  ripple.classList.toggle("middle", R.place === "middle");
  ripple.classList.toggle("solid-look", R.look !== "glass");
  ripple.classList.toggle("no-subs", !R.subs);
  ripple.classList.toggle("no-icons", !R.icons);
  ripple.classList.toggle("no-foot", !R.foot);
  rpIn.placeholder = R.hint || ADDON_DEFAULTS.ripple.hint;
}
function toggleRipple(open = ripple.hidden) {
  closeOverlays("#ripple");
  ripple.hidden = !open;
  if (open) { rpIn.value = ""; rpSel = 0; drawRipple(); setTimeout(() => rpIn.focus(), 20); }
}
rpIn.addEventListener("input", () => { rpSel = 0; drawRipple(); });
rpIn.addEventListener("keydown", e => {
  if (e.key === "ArrowDown") { e.preventDefault(); rpSel = Math.min(rpItems.length - 1, rpSel + 1); markRipple(); }
  else if (e.key === "ArrowUp") { e.preventDefault(); rpSel = Math.max(0, rpSel - 1); markRipple(); }
  else if (e.key === "Enter") { e.preventDefault(); pickRipple(rpSel); }
  else if (e.key === "Escape") { e.preventDefault(); toggleRipple(false); }
  else if (e.key === "Tab") {
    e.preventDefault();
    const it = rpItems[rpSel];
    const kw = it?.keep && it.title.split(/\s+/)[0];
    if (kw) setRipple(kw + " ");
    else if (it) setRipple(it.title.replace(/^[^\w]*\s+/, ""));
  } else if (e.altKey && /^Digit[1-9]$/.test(e.code)) { e.preventDefault(); pickRipple(+e.code.slice(5) - 1); }
});
ripple.addEventListener("pointerdown", e => { if (e.target === ripple) toggleRipple(false); });
// While Ripple is on, it opens wherever Spotlight would
const _toggleOverlayRipple = toggleOverlay;
toggleOverlay = function (sel, open) {
  if (sel === "#spotlight" && addon("ripple").on) return toggleRipple(open ?? ripple.hidden);
  return _toggleOverlayRipple.apply(this, arguments);
};

// ======================================================================================
// =================================== THE ADD-ONS APP ===================================
// ======================================================================================

const ADDON_INFO = [
  ["bar", "Aqua Bar", "A status bar made of modules. Put desktops, the window title, weather, processor, memory and more on the left, middle or right, as one bar, a floating bar or separate islands.", "sliders", "#0ea5e9"],
  ["tiler", "Tide Tiler", "Windows tile themselves side by side, with no overlapping, and you drive them with the keyboard. Float any window to move it freely.", "grid", "#22c55e"],
  ["ripple", "Ripple", "A launcher for the keyboard: Alt+Space, then type. Keywords do one thing fast (g search, yt YouTube, = sums, em emoji, t timer, > run a command), and what you pick often comes first.", "search", "#a35cff"]
];
function buildAddons(page, win) {
  setHTML(page, `<div class="addons"><div class="ao-head"><b>Add-ons</b><p class="hint">Change how Aquaris itself works. Turn one on and it starts straight away.</p></div><div class="ao-list"></div></div>`);
  const list = page.querySelector(".ao-list");
  const draw = () => {
    list.textContent = "";
    for (const [id, name, about, ui, color] of ADDON_INFO) {
      const A = addon(id);
      const card = html("section", "ao-card" + (A.on ? " on" : ""));
      const top = html("div", "ao-top");
      const text = html("div", "ao-text");
      text.append(html("b", "", name), html("p", "hint", about));
      const sw = html("label", "switch ao-switch");
      const box = Object.assign(html("input"), { type: "checkbox", checked: A.on });
      box.addEventListener("change", async () => { await setAddon(id, { on: box.checked }); draw(); });
      sw.append(box);
      top.append(tile({ id: "ao-" + id, ui, color }), text, sw);
      card.append(top);
      if (A.on) card.append(ADDON_SETTINGS[id](draw));
      list.append(card);
    }
  };
  draw();
  win.drawAddons = draw;
}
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
  ripple(redraw) {
    const R = addon("ripple"), box = html("div", "ao-set");
    const eng = html("select", "ao-input");
    for (const [id, [name]] of Object.entries(ENGINES)) eng.append(new Option(name, id, false, id === R.engine));
    eng.addEventListener("change", () => setAddon("ripple", { engine: eng.value }));
    box.append(row("Web search with", eng));
    box.append(slider("Results shown", 4, 14, R.max, "", v => setAddon("ripple", { max: v })));
    box.append(html("p", "hint", "Alt+Space (or the search button) opens Ripple while it's on. Keywords:"));
    const kws = html("div", "ao-kws");
    for (const p of RIPPLE_PLUGINS) {
      if (p.pc && !inChrome) continue;
      const l = html("label", "ao-kw");
      const cb = Object.assign(html("input"), { type: "checkbox", checked: !R.off.includes(p.kw) });
      cb.addEventListener("change", () => setAddon("ripple", { off: cb.checked ? R.off.filter(k => k !== p.kw) : [...R.off, p.kw] }));
      l.append(cb, html("kbd", "", p.kw), html("b", "", p.name), html("small", "", p.about));
      kws.append(l);
    }
    box.append(kws);
    const set = (c, again) => setAddon("ripple", c).then(again ? redraw : undefined);
    box.append(lookBox("ripple", L => {
      L.append(row("Where", seg([["top", "Near the top"], ["middle", "Middle"]], R.place, v => set({ place: v }, true))));
      L.append(row("Colour", seg([["glass", "Glass"], ["accent", "Accent tint"], ["solid", "Your colour"]], R.look, v => set({ look: v }, true))));
      if (R.look === "solid") L.append(colour("Your colour", R.custom, v => set({ custom: v })));
      L.append(slider("How solid", 40, 100, R.opacity, "%", v => set({ opacity: v })));
      L.append(slider("Width", 480, 960, R.width, "px", v => set({ width: v })));
      L.append(slider("Corner roundness", 4, 30, R.radius, "px", v => set({ radius: v })));
      L.append(slider("Typing size", 15, 32, R.textSize, "px", v => set({ textSize: v })));
      L.append(toggle("Show icons", R.icons, v => set({ icons: v })));
      L.append(toggle("Show the second line under results", R.subs, v => set({ subs: v })));
      L.append(toggle("Show the key hints at the bottom", R.foot, v => set({ foot: v })));
      L.append(textIn("Hint in the box", R.hint, v => set({ hint: v }), 80));
    }));
    const open = html("button", "btn", "Try Ripple");
    open.addEventListener("click", () => toggleRipple(true));
    box.append(open);
    return box;
  }
};
ownBuilders.addons = buildAddons;

// Start (and again when settings sync in from the other device)
applyAddons();
drawBarWeather();
storeHooks.push(changes => { if ("aquarisAddons" in changes) setTimeout(() => { applyBar(); tilerKick(true); }, 0); });

// For Aquaris's own tests
const _stateAddons = window.Aquaris.state;
window.Aquaris.state = () => ({ ..._stateAddons(), addon, setAddon, rippleResults, tileOrder: () => tileOrder });
