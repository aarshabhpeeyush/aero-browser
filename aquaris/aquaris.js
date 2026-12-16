// Aquaris: a desktop OS made of web apps, running on Aeris's engine (everything shares one engine).
// Aquaris is its own app: Aeris Core opens this page as a privileged window of its own
// (chrome://aquaris/content/index.html, see the Aquaris part of aeris/addon/api/parent.js).
// - Apps (Discord, YouTube Music…) are real browser views (<browser> elements) in windows on the desktop,
//   so they behave like normal tabs (sign-ins work, nothing is "framed").
// - Aeris is its own app; the Aeris icon opens Aeris windows linked to Aquaris (they minimise,
//   come back and close with Aquaris; see "Aeris, linked to Aquaris").
// - Minimised apps "nap" after a while (their view is unloaded until opened again) to save memory.
// Layout (DESIGN.md): top bar, centred dock, search-first launcher, quick settings.
// Opened as a plain file (no privileges), it still shows the desktop, with apps in iframes.
"use strict";

const $ = s => document.querySelector(s);
const html = (tag, cls, text) => {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
};
// Privileged pages strip buttons and inputs out of HTML set with innerHTML, so Aquaris's own bits
// of HTML are parsed separately and moved in (only Aquaris's own text goes through here).
const parser = new DOMParser();
function setHTML(el, text) {
  el.replaceChildren(...parser.parseFromString(`<body>${text}</body>`, "text/html").body.childNodes);
}
const icon = (name, cls = "i") => `<svg class="${cls}"><use href="#i-${name}"/></svg>`;
const inChrome = typeof ChromeUtils !== "undefined" && typeof Services !== "undefined";
// The web version (iPad, phones, any browser): Aquaris as a website you add to the Home Screen
const onWeb = !inChrome;
if (onWeb) document.body.classList.add("web");
// The iPad app ("shell", aquaris-ipad/): every website opens inside Aquaris windows, as a real
// app view the iPad app lays over the window (websites can't be put inside a web page there).
const shell = window.webkit?.messageHandlers?.aquarisShell || null;
const inShell = !!shell;
if (inShell) document.body.classList.add("shell");

// ================= Settings storage =================
// Inside Aeris: aquaris.json in the profile folder. As a plain file: in memory only.

// ================= Accounts =================
// Aquaris can have several accounts (a desktop each). Each has its own settings and its own website
// sign-ins: on a computer a Firefox "container" (ctx), in the iPad app its own website storage
// (store). "main" is the first account: it keeps the settings and sign-ins Aquaris already had.
// The account screens are in accounts.js.
const accounts = {
  list: [{ id: "main", name: "", email: "", photo: "", pin: "", ctx: 0, store: "" }],
  current: "main",
  file: inChrome ? PathUtils.join(PathUtils.profileDir, "aquaris-accounts.json") : null,
  async load() {
    let saved = null;
    if (this.file) saved = await IOUtils.readJSON(this.file).catch(() => null);
    else if (inShell) saved = window.aquarisSavedAll?.aquarisAccounts ? JSON.parse(window.aquarisSavedAll.aquarisAccounts) : null;
    else try { saved = JSON.parse(localStorage.getItem("aquarisAccounts") || "null"); } catch {}
    if (saved?.list?.length) { this.list = saved.list; this.current = saved.current || "main"; this.pendingDelete = saved.pendingDelete; }
    if (!this.me()) this.current = this.list[0].id;
  },
  me() { return this.list.find(a => a.id === this.current); },
  key(id = this.current) { return id === "main" ? "aquaris" : "aquaris:" + id; },
  async save() {
    const json = JSON.stringify({ list: this.list, current: this.current, pendingDelete: this.pendingDelete });
    if (this.file) return IOUtils.writeUTF8(this.file, json, { tmpPath: this.file + ".tmp" });
    if (inShell) shell.postMessage({ cmd: "save", key: "aquarisAccounts", data: json });
    try { localStorage.setItem("aquarisAccounts", json); } catch {}
  }
};
// Where this account's websites keep their sign-ins
const mySpace = () => ({ ctx: accounts.me()?.ctx || 0, store: accounts.me()?.store || "" });

// live.js (Now Playing, notifications, sync) plugs in here
let liveReady = () => {}, liveShell = () => {};
// extras.js (Arcade, snap layouts, Capture) plugs in here
const ownBuilders = {};
// Extra items for Files' menus: hook(fx, kind) returns menu items; kind is "item" (what's selected), "empty" (the folder) or "new"
const filesMenuHooks = [];
let extraShell = () => {};
// accounts.js plugs in here
let accountsReady = () => {}, accountShell = () => {};
// wallpapers.js (video wallpapers, the lock screen's own wallpaper) plugs in here
let wallpapersReady = () => {};
const lookHooks = [];
// desk.js (widgets, Spaces, Spotlight extras, clipboard history, mini player) plugs in here
let deskReady = () => {}, deskShell = () => {};
const windowHooks = [], spotlightHooks = [];
// share.js adds "Send to iPad" to right-click menus
const pageMenuHooks = [], appMenuHooks = [];
const storeHooks = [];
// Run once your saved settings have loaded (add-ons switch on here, not before, or they'd all
// look "off" for a moment and stay that way)
const readyHooks = [];

const store = {
  data: {},
  file: inChrome ? PathUtils.join(PathUtils.profileDir, "aquaris.json") : null,
  timer: 0,
  async load() {
    await accounts.load();
    const key = accounts.key();
    if (this.file) {
      if (accounts.current !== "main") this.file = PathUtils.join(PathUtils.profileDir, `aquaris-${accounts.current}.json`);
      this.data = await IOUtils.readJSON(this.file).catch(() => ({}));
    } else if (inShell && (window.aquarisSavedAll?.[key] || (key === "aquaris" && window.aquarisSaved))) {
      this.data = window.aquarisSavedAll?.[key] ? JSON.parse(window.aquarisSavedAll[key]) : window.aquarisSaved;
    } else try { this.data = JSON.parse(localStorage.getItem(key) || "{}"); } catch { this.data = {}; }
  },
  async get(defaults) {
    return Object.fromEntries(Object.entries(defaults).map(([k, v]) => [k, k in this.data ? this.data[k] : v]));
  },
  async set(changes) {
    for (const hook of storeHooks) hook(changes);
    Object.assign(this.data, changes);
    clearTimeout(this.timer);
    if (!this.file) return void (this.timer = setTimeout(() => {
      const json = JSON.stringify(this.data);
      if (inShell) shell.postMessage({ cmd: "save", key: accounts.key(), data: json });
      try { localStorage.setItem(accounts.key(), json); } catch {}
    }, 300));
    this.timer = setTimeout(() => IOUtils.writeJSON(this.file, this.data, { tmpPath: this.file + ".tmp" }).catch(e => console.error("Aquaris save:", e)), 300);
  }
};

const DEFAULTS = {
  aquarisApps: [],            // apps you added yourself
  aquarisPinned: AQUARIS_PINNED,
  aquarisLayout: [],          // the app windows that were open, to bring back next time
  aquarisTheme: "gel",        // "gel" (Aquaris Sea, default: glossy like the icons), "aq1" (Aquaris 1: the first look, flat icons) or "minimal" (flat)
  aquarisGelMoved: false,     // once: people on the old default (Minimal) move to the new one
  aquarisMode: "auto",        // light / dark / auto (follows the computer)
  aquarisGlass: 55,           // 0 = clear glass, 100 = frosted
  aquarisDockUnpinned: [],    // browsers taken off the dock (they still show there while open)
  aquarisIconStyle: "colour", // app icons: "colour" (their own colours) or "tinted" (all one colour)
  aquarisIconTint: "#3d8bfd", // the colour tinted icons take
  aquarisLessMotion: false,
  aquarisWall: "auto",        // "auto" = the style's own wallpaper
  aquarisOwnWall: "",
  aquarisDesktopIcons: true,
  aquarisNapAfter: 3,         // minutes a minimised app waits before napping (0 = never)
  aquarisAutostart: true,     // start Aquaris when the computer starts
  aquarisHidden: [],          // apps taken off the desktop (still in the launcher)
  aquarisSpots: {},           // where each desktop icon sits: { id: [column, row] }
  aquarisFolders: [],
  aquarisClock: {},           // the Clock's look (clock.js): { look, dial, size, movement, lume, date }
  aquarisCursorV2: false,     // moved to the Aquaris pointer once (1.4)         // app folders, like a phone's: [{ id, name, apps: [app ids] }] — same on the desktop and Start
  aquarisNotes: [{ id: "first", text: "" }],
  aquarisNight: { on: false, warmth: 50 },  // Aquaris's night light
  aquarisRamLimit: { on: false, gb: 4 },    // like Opera GX's RAM limiter
  aquarisCpuLimit: { on: false, pct: 50 },  // like Opera GX's CPU limiter
  aquarisRemoved: [],         // apps you uninstalled (get them back in the Aqua Store)
  aquarisGot: [],             // Aquaris apps you got from the Aqua Store
  aquarisLookMore: { radius: 10, buttons: "windows", dock: 44, clock: true, deskText: "", cursor: "aquaris", cursorSize: 24, textScale: 1, contrast: "", ownCursor: "", intro: true },
  aquarisRecent: [],          // apps you opened lately, newest first
  aquarisQuickAccess: null,
  aquarisFilesView: "details",   // Files: icons, details (list), columns or gallery
  aquarisFilesSort: "when:down",  // Files: how to sort (name, when, type or size : up or down); newest first to start
  aquarisFileTags: {},           // Files' colour tags: { path: ["red", …] }   // folders pinned in Files' Quick access (null = the usual ones)
  aquarisWeather: null,       // { name, lat, lon } for the Weather app
  aquarisAwake: [],           // apps that should never nap
  aquarisNotifs: [],          // the Notification Centre (newest first)
  aquarisDnd: false,          // Do Not Disturb: no pop-ups
  aquarisNotifSound: true,    // the notification jingle
  aquarisLock: { wall: "same", own: "" },   // the lock screen's own wallpaper
  aquarisWidgets: [],         // widgets on the desktop: { id, type, x, y }
  aquarisWidgetNote: "",      // the quick note widget's text
  aquarisTodos: [],           // the to-do widget: { id, text, done }
  aquarisSpaces: [],          // desktops: { id, name } (none = just one)
  aquarisSpace: "s1",         // the desktop you're on
  aquarisDrops: [],           // AquaDrop: what was sent and received (no file contents)
  aquarisMyThemes: [],        // Theme Studio: your own themes
  aquarisAddons: {},          // Add-ons: { bar, tiler, spotlight, island… } each { on, …its settings }
  aquarisWallLib: [],         // your own wallpapers: { id, name, thumb } (the pictures are in Aquaris's storage)
  aquarisWallShow: null,      // wallpaper slideshow: { on, minutes, shuffle }
  aquarisPrompts: [],         // Prompter scripts: { id, title, text }
  aquarisPrompter: null,      // Prompter: { speed, size, mirror }
  aquarisPcGames: [],         // PC Games: { id, name, path, args, follow, closeWith, played, last } (this computer only, not synced)
  aquarisBrowser: "aeris",    // where web pages open: "aeris" or "meridian"
  aquarisAerisMode: "inside", // Aeris on a computer: "inside" Aquaris (a window with tabs) or its own "window"
  aquarisMeridianMode: "inside", // Meridian: "inside" Aquaris (a Meridian-style window) or the real "app"
  aquarisMeridianNt: {},      // Meridian inside Aquaris: { look, backdrop, greet, tiles }
  aquarisMeridianPath: "",    // meridian.exe, if you picked it yourself
  aquarisSync: {},            // computer: { server, code }; iPad: { address, code }
  aquarisSyncStamps: {},      // when each synced setting last changed
  // Aeris in the iPad app: its Customize options (the same ones as Aeris on a computer)
  aquarisAeris: { theme: "", accent: "", gloss: 50, bars: "top", tabShape: "rounded", size: "comfy", ntZoom: 85,
    mods: { shell: true, floating: false, motion: true, hoverClose: false, centerTitles: false, tabNumbers: false, bigTabs: false } }
};
let settings = { ...DEFAULTS };

const allApps = () => [...AQUARIS_APPS.filter(a => !settings.aquarisRemoved.includes(a.id) && (!a.extra || settings.aquarisGot.includes(a.id))), ...settings.aquarisApps];
// Aeris runs inside Aquaris as an app: its New Tab page (with its themes and Google search), with
// back / forward / home and an address bar. Links stay in its window.
const NEW_TAB_URL = (() => {
  try { return ChromeUtils.importESModule("resource:///modules/AboutNewTab.sys.mjs").AboutNewTab.newTabURL; } catch { return "https://duckduckgo.com/"; }
})();
// In the iPad app, Aeris is Aeris's own New Tab page, toolbar and tabs, in an Aquaris window (on the
// iPad's engine: Apple only allows its own). The theme you picked in Aquaris goes along.
const aerisNewTab = () => {
  const s = typeof settings !== "undefined" ? settings : {};
  const pick = s.aquarisAeris?.theme || "";
  const id = pick.startsWith("t:") ? pick.slice(2) : "";
  // Widget size goes along too (the New Tab scales its widgets; zooming the whole page made the bubbles smear)
  return new URL("../aeris/newtab/index.html", location.href).href + "#size=" + (s.aquarisAeris?.ntZoom || 85) + (id ? "&theme=" + id : "");
};
const AERIS_APP = inShell ? { id: "aeris", name: "Aeris", about: "The web browser, with Aeris's New Tab and themes", get url() { return aerisNewTab(); }, browser: true, size: [1060, 720] }
  : onWeb ? { id: "aeris", name: "Browser", about: "Opens the web in a new tab", url: "https://duckduckgo.com/", color: "#2a86e8", ui: "globe", size: [1000, 700] }
  : { id: "aeris", name: "Aerlite", about: "Aeris inside Aquaris: a simple browser with three themes", color: "#1e9be8", browser: true, size: [1180, 760],
      // Aerlite's New Tab carries Aerlite's theme, so it matches the window's top bar
      get url() { const nt = aerisCoreNewTab(); return nt ? nt + "#aerlite=" + (settings.aquarisAerlite?.theme || "aqua") : NEW_TAB_URL; } };
// Aeris Core's own New Tab page (about:newtab just points at it)
function aerisCoreNewTab() {
  try { return WebExtensionPolicy.getByID("aeris-core@aeris.app")?.getURL("newtab/index.html") || ""; } catch { return ""; }
}
// On a computer Aeris opens inside Aquaris (a window with tabs, like every other app) unless you chose
// the full Aeris in its own window (Settings → Web browser)
const aerisInside = () => inShell || (inChrome && settings.aquarisAerisMode !== "window");
// Aquaris's own apps: made by Aquaris, nothing from the internet
const OWN_APPS = [
  { id: "aquaapps", name: "Aqua Store", about: "Apps, web apps and extensions", color: "#1aa3e8", ui: "store", own: true, pre: true, size: [820, 600] },
  { id: "files", name: "Files", about: "Your folders and files", color: "#f0a81c", ui: "folder", own: true, pre: true, size: [900, 600] },
  { id: "notepad", name: "Notepad", about: "Write notes (they save by themselves)", color: "#f2b01e", ui: "pencil", own: true, pre: true, size: [620, 520] },
  { id: "calculator", name: "Calculator", about: "Do sums", color: "#5b6b82", ui: "calc", own: true, pre: true, size: [340, 520] },
  { id: "clock", name: "Clock", about: "Time, stopwatch and timer", color: "#2a86e8", ui: "clock", own: true, pre: true, size: [440, 600] },
  { id: "paint", name: "Paint", about: "Draw and paint pictures", color: "#e8487b", ui: "brush", own: true, size: [960, 660] },
  { id: "weather", name: "Weather", about: "Today and the next days, anywhere", color: "#1e9be8", ui: "cloud", own: true, size: [520, 560] },
  { id: "arcade", name: "Arcade", about: "", color: "#a35cff", ui: "game", own: true, pre: true, size: [760, 640] },   // not an app any more: its games are in the Start menu's Games corner
  { id: "capture", name: "Capture", about: "Screenshots and screen recordings", color: "#e8487b", ui: "camera", own: true, pre: true, size: [620, 560] },
  { id: "aquadrop", name: "AquaDrop", about: "Send links, text and files to your iPad or computer", color: "#14b8a6", ui: "up", own: true, pre: true, size: [560, 600] },
  { id: "studio", name: "Theme Studio", about: "Design your own Aquaris look", color: "#a35cff", ui: "sliders", own: true, pre: true, size: [860, 640] },
  { id: "terminal", name: "Terminal", about: "Aquaris commands, and your computer's own shell", color: "#1f2937", ui: "code", own: true, pre: true, size: [820, 520] }
  // (Add-ons are in Settings now: settingsplus.js)
];
// Installed: the ones that come with Aquaris (unless you removed them) and the ones you got
const ownInstalled = () => OWN_APPS.filter(a => !(onWeb && a.id === "files") && !(onWeb && !inShell && (a.id === "capture" || a.id === "aquadrop")) && !(onWeb && a.id === "pcapps") && a.id !== "meridian" && a.id !== "arcade" && a.id !== "studio").filter(a => a.id === "aquaapps" || ((a.pre || settings.aquarisGot.includes(a.id)) && !settings.aquarisRemoved.includes(a.id)));
const browserName = () => browserApp().name;   // "Aeris" or "Meridian": what menus call the browser
const browserApp = () => (typeof MERIDIAN_APP !== "undefined" && inChrome && settings.aquarisBrowser === "meridian" ? MERIDIAN_APP : AERIS_APP);
// On a computer both browsers are apps of their own (get either or both in the Aqua Store);
// Settings picks which one is the default. Elsewhere there's just the one browser.
const ownBrowsers = () => (inChrome && typeof installedBrowsers === "function" ? dockBrowsers() : [browserApp()]);
// The browsers sit at the front of the dock unless you take them off (then only while they're open)
const browserPinned = id => !(settings.aquarisDockUnpinned || []).includes(id);
const browserPinItem = id => [browserPinned(id) ? "Remove from the dock" : "Keep in the dock",
  () => save({ aquarisDockUnpinned: browserPinned(id) ? [...(settings.aquarisDockUnpinned || []), id] : settings.aquarisDockUnpinned.filter(i => i !== id) })];
const dockBrowsers = () => { const d = browserApp(); return inChrome && typeof installedBrowsers === "function" ? [d, ...installedBrowsers().filter(a => a.id !== d.id)] : [d]; };
const everyApp = () => [...ownBrowsers(), ...ownInstalled(), ...allApps(), ...(typeof pcGameApps === "function" ? pcGameApps() : []), ...(typeof pcAppApps === "function" ? pcAppApps() : [])];
// Look up any app, installed or not (for the Aqua Store)
const anyApp = id => [AERIS_APP, ...OWN_APPS, ...AQUARIS_APPS, ...settings.aquarisApps].find(a => a.id === id);
const appById = id => everyApp().find(a => a.id === id);
const SYSTEM = {
  settings: { id: "settings", name: "Settings", color: "#6b7a8f", ui: "gear" },
  about: { id: "about", name: "About Aquaris", color: "#2a86e8", ui: "info" },
  add: { id: "add", name: "Add an app", color: "#8a96a8", ui: "plus" }
};

// ================= Web views =================
// A real browser view (inside Aeris) or an iframe (as a plain file).

const ALL_PRINCIPAL = () => Services.scriptSecurityManager.getSystemPrincipal();
function makeView(url, space = mySpace()) {
  let v;
  if (inShell) {
    v = html("div", "shell-view");
    v.dataset.shell = "v" + ++shellSeq;
    v.className = "view shell-view";
    v.dataset.first = url;
    if (space.store) v.dataset.store = space.store;
    return v;
  }
  if (inChrome) {
    v = document.createXULElement("browser");
    for (const [k, val] of Object.entries({ type: "content", remote: "true", maychangeremoteness: "true", messagemanagergroup: "browsers", nodefaultsrc: "true" })) v.setAttribute(k, val);
    // This account's own cookies and sign-ins
    if (space.ctx) v.setAttribute("usercontextid", String(space.ctx));
  } else {
    v = html("iframe");
    v.setAttribute("allow", "autoplay; clipboard-read; clipboard-write; microphone; camera; fullscreen; encrypted-media");
  }
  v.className = "view";
  v.dataset.first = url;
  // Camera, microphone, notifications, location…: Aquaris asks you itself (see "Permissions")
  if (inChrome) v.fxrPermissionPrompt = request => askPermission(v, request);
  return v;
}
// Call once the view is in the page
function loadView(v, url) {
  if (inShell && v.dataset.shell) { shellOpen.add(v.dataset.shell); shell.postMessage({ cmd: "open", id: v.dataset.shell, url, store: v.dataset.store || "" }); return shellSync(); }
  if (!inChrome) return void (v.src = url);
  v.fixupAndLoadURIString(url, { triggeringPrincipal: ALL_PRINCIPAL() });
}
// Back and forward, read from the page's own history (a view's canGoBack only updates in full Firefox tabs)
const viewHistory = v => { try { const h = v.browsingContext?.sessionHistory; return h ? { i: h.index, n: h.count } : null; } catch { return null; } };
const viewCanBack = v => { const h = viewHistory(v); return h ? h.i > 0 : !!v.canGoBack; };
const viewCanFwd = v => { const h = viewHistory(v); return h ? h.i < h.n - 1 : !!v.canGoForward; };
const viewBack = v => { if (!viewCanBack(v)) return; try { v.browsingContext.goBack(); } catch { v.goBack(); } };
const viewFwd = v => { if (!viewCanFwd(v)) return; try { v.browsingContext.goForward(); } catch { v.goForward(); } };
const viewUrl = v => (inChrome ? v.currentURI?.spec : v.src || v.dataset.url) || v.dataset.first || "";
const viewTitle = v => (inChrome ? v.contentTitle : v.dataset.title) || "";
const viewLoading = v => (inChrome ? !!v.webProgress?.isLoadingDocument : v.dataset.loading === "1");

// Turn what someone typed into an address (a website, or a web search)
function fixup(text) {
  text = text.trim();
  if (!inChrome) return /^\w+:\/\//.test(text) ? text : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text) ? "https://" + text : "https://duckduckgo.com/?q=" + encodeURIComponent(text);
  const info = Services.uriFixup.getFixupURIInfo(text, Ci.nsIURIFixup.FIXUP_FLAG_FIX_SCHEME_TYPOS | Ci.nsIURIFixup.FIXUP_FLAG_ALLOW_KEYWORD_LOOKUP);
  return info.preferredURI?.spec || text;
}

// ================= App icons =================

// A website's icon (what its tab shows), as a crisp 128-pixel picture
// (first the icon of the app's exact page, so Gmail and Google Docs get their own, then the site's)
const webIcons = url => {
  try {
    return [`https://t3.gstatic.com/faviconV2?client=SOCIAL&type=FAVICON&fallback_opts=TYPE,SIZE,URL&url=${encodeURIComponent(url)}&size=128`,
      `https://www.google.com/s2/favicons?domain=${new URL(url).hostname}&sz=128`];
  } catch { return []; }
};
// Aquaris's own apps have designed icons (icons/apps/<id>.svg), each its own object, not a template
const APP_ART = new Set(["trash", "files", "notepad", "calculator", "clock", "paint", "weather", "arcade", "capture", "aquadrop", "studio", "addons", "terminal", "pcapps", "prompter", "aquaapps", "settings", "about", "add"]);
// Each look has its own set: Aquaris Sea the gel objects (icons/apps), Minimal its Liquid Glass
// tiles (icons/apps-minimal). Aquaris 1 draws flat ones with CSS. A theme from Aeris keeps gel.
const MINIMAL_ART = new Set([...APP_ART, "trash-full", "pcgames", "player"]);
const artSrc = id => (settings.aquarisTheme === "minimal" && !document.body.dataset.skin && MINIMAL_ART.has(id) ? "icons/apps-minimal/" : "icons/apps/") + id + ".svg";
// When the look changes, every app picture already on screen swaps to the new set
function repaintArt() {
  for (const img of document.querySelectorAll("img[data-art]")) { const src = artSrc(img.dataset.art); if (img.getAttribute("src") !== src) img.src = src; }
}
lookHooks.push(repaintArt);
function tile(app, size = "") {
  const t = html("span", "tile" + (size ? " " + size : ""));
  if (APP_ART.has(app.id) && !app.image) {
    t.classList.add("art");
    // Aquaris 1 shows the flat colour tile with a white drawing instead (CSS picks which)
    t.style.setProperty("--c", app.color || "#2a86e8");
    if (app.ui) setHTML(t, `<svg class="glyph ui flat"><use href="#i-${app.ui}"/></svg>`);
    const img = html("img");
    img.alt = "";
    img.dataset.art = app.id;
    img.src = artSrc(app.id);
    t.append(img);
    return t;
  }
  if (app.id === "aeris" && (!onWeb || inShell)) {
    t.classList.add("img");
    const img = html("img");
    img.alt = "";
    img.src = "../icons/aeris-128.png";
    t.append(img);
    return t;
  }
  t.style.setProperty("--c", app.color || "#2a86e8");
  t.style.color = app.color || "#2a86e8";
  if (app.image) {
    // A picture someone uploaded
    t.classList.add("photo");
    const img = html("img");
    img.alt = "";
    img.src = app.image;
    t.append(img);
    return t;
  }
  // Web apps wear the website's own icon, unless someone designed one for the app themselves
  // (iconPick "own"). On the computer the icon is found and kept in Aquaris's storage (tools.js),
  // so it still shows offline; until one is found, or if the site has none, Aquaris's own drawing shows.
  const host = isWebApp(app) && app.iconPick !== "own" ? siteHost(app.url) : "";
  if (host && inChrome) {
    t.dataset.ih = host;
    const known = siteIcons.get(host);
    if (known) { wearSiteIcon(t, known.src); return t; }
    findSiteIcon(host, app.url);
  }
  const icons = host && !inChrome ? webIcons(app.url) : [];
  if (icons.length) {
    const img = html("img");
    img.alt = "";
    img.decoding = "async";
    let i = 0;
    const next = () => { if (++i < icons.length) img.src = icons[i]; };
    img.addEventListener("load", () => {
      if (img.dataset.shaped) return;
      if (img.naturalWidth < 40) return next();   // too small to look good: try the next, or keep the drawing
      t.replaceChildren(img);
      t.classList.add("site");
      t.style.setProperty("--site-src", `url("${img.src}")`);
      if (!img.dataset.shaped) { img.dataset.shaped = 1; shapeSiteTile(t, siteShapes.get(img.src) || siteShape(img, img.src)); }
    });
    img.addEventListener("error", next);
    img.src = icons[0];
  }
  if (app.symbol) setHTML(t, `<svg class="glyph ui"><use href="#i-${app.symbol}"/></svg>`);
  else if (app.letter) t.textContent = app.letter;
  else if (app.glyph) setHTML(t, `<svg viewBox="0 0 24 24" class="glyph">${app.glyph}</svg>`);
  else if (app.ui) setHTML(t, `<svg class="glyph ui"><use href="#i-${app.ui}"/></svg>`);
  else t.textContent = (app.name || "?").trim()[0].toUpperCase();
  return t;
}
// Website icons found so far: host → { src, score } (filled from storage and kept up to date by tools.js)
const siteIcons = new Map();
const isWebApp = app => !!(app?.url && !app.own && !SYSTEM[app.id] && app.id !== "aeris" && app.id !== "meridian" && /^https?:/.test(app.url));
const siteHost = url => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };
function wearSiteIcon(t, src) {
  const img = html("img");
  img.alt = "";
  img.decoding = "async";
  img.src = src;
  t.replaceChildren(img);
  t.classList.add("site");
  t.style.setProperty("--site-src", `url("${src}")`);   // Aquaris Sea's gel shine takes the icon's shape from this
  const known = siteShapes.get(src);
  if (known) return shapeSiteTile(t, known);
  img.addEventListener("load", () => shapeSiteTile(t, siteShape(img, src)), { once: true });
}
// Matching shapes (Minimal): every website icon sits on the same rounded tile as Aquaris's own.
// A look at the icon's pixels says what it is:
//  - a coloured square or circle (Discord, Zoom): it fills the tile edge to edge, the tile copies its colour
//  - a logo (Gmail, YouTube), or a logo on a white square or circle (WhatsApp): the white is taken
//    away and the logo sits on a soft tint of its own main colour (a deep shade of it in dark mode)
const siteShapes = new Map();
function siteShape(img, src) {
  let out = { kind: "logo", tint: [128, 128, 128], dark: false };
  try {
    const W0 = img.naturalWidth, H0 = img.naturalHeight, S = 128;
    const c = document.createElement("canvas");
    c.width = c.height = S;
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, S, S);
    // Trim any empty margin (some sites pad their icon)
    const box = data => {
      let x0 = S, y0 = S, x1 = -1, y1 = -1;
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) if (data[(y * S + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      if (x1 < 0) return null;
      const side = Math.max(x1 - x0, y1 - y0) + 1;
      return { x: (x0 + x1 + 1) / 2 - side / 2, y: (y0 + y1 + 1) / 2 - side / 2, s: side };
    };
    let b = box(g.getImageData(0, 0, S, S).data);
    if (!b) return out;
    g.clearRect(0, 0, S, S);
    g.drawImage(img, (b.x / S) * W0, (b.y / S) * H0, (b.s / S) * W0, (b.s / S) * H0, 0, 0, S, S);
    let d = g.getImageData(0, 0, S, S);
    const at = (x, y) => { const k = (Math.round(y * (S - 1)) * S + Math.round(x * (S - 1))) * 4; return [d.data[k], d.data[k + 1], d.data[k + 2], d.data[k + 3]]; };
    const corners = [at(0.03, 0.03), at(0.97, 0.03), at(0.03, 0.97), at(0.97, 0.97)];
    const edges = [at(0.5, 0.05), at(0.05, 0.5), at(0.95, 0.5), at(0.5, 0.95)];
    const solid = p => p[3] > 230, whitish = p => p[0] > 225 && p[1] > 225 && p[2] > 225;
    const near = (p, q) => Math.abs(p[0] - q[0]) + Math.abs(p[1] - q[1]) + Math.abs(p[2] - q[2]) < 60;
    const rgb = p => `rgb(${p[0]},${p[1]},${p[2]})`;
    let shape = "";
    if (corners.every(solid)) shape = "full";
    else if (edges.every(solid) && (edges.every(e => near(e, edges[0])) || Math.abs(edges[1][0] - edges[2][0]) + Math.abs(edges[1][1] - edges[2][1]) + Math.abs(edges[1][2] - edges[2][2]) < 120)) shape = "disc";
    const back = shape === "full" ? corners : edges;
    if (shape && !back.every(whitish)) {
      // A coloured square or circle: it fills the tile, and the tile copies its colour
      out = { kind: shape, bg: shape === "full" || near(back[0], back[3]) ? rgb(back[0]) : `linear-gradient(${rgb(back[0])}, ${rgb(back[3])})` };
    } else {
      // A logo. If it sat on white, take the white away (and trim again)
      if (shape) {
        for (let k = 0; k < d.data.length; k += 4) {
          const m = Math.min(d.data[k], d.data[k + 1], d.data[k + 2]);
          if (m > 232) d.data[k + 3] = 0;
          else if (m > 205) d.data[k + 3] = Math.round(d.data[k + 3] * (232 - m) / 27);
        }
        g.putImageData(d, 0, 0);
        b = box(d.data);
        if (b) {
          const t = document.createElement("canvas");
          t.width = t.height = S;
          t.getContext("2d").drawImage(c, b.x, b.y, b.s, b.s, 0, 0, S, S);
          g.clearRect(0, 0, S, S);
          g.drawImage(t, 0, 0);
          d = g.getImageData(0, 0, S, S);
        }
      }
      // Its main colour: the strongest hue among its coloured pixels
      const bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
      let lum = 0, n = 0;
      for (let k = 0; k < d.data.length; k += 16) {
        const r = d.data[k], gg = d.data[k + 1], bb = d.data[k + 2], a = d.data[k + 3];
        if (a < 160) continue;
        n++; lum += 0.3 * r + 0.59 * gg + 0.11 * bb;
        const mx = Math.max(r, gg, bb), mn = Math.min(r, gg, bb), sat = mx ? (mx - mn) / mx : 0;
        if (sat < 0.3 || mx < 50) continue;
        let h = mx === r ? (gg - bb) / (mx - mn) : mx === gg ? 2 + (bb - r) / (mx - mn) : 4 + (r - gg) / (mx - mn);
        const bin = bins[Math.floor(((h * 60 + 360) % 360) / 30)], w = sat * sat;
        bin.w += w; bin.r += r * w; bin.g += gg * w; bin.b += bb * w;
      }
      const top = bins.reduce((x, y) => (y.w > x.w ? y : x));
      out = { kind: "logo", tint: top.w > 0.5 ? [top.r / top.w, top.g / top.w, top.b / top.w].map(Math.round) : null, dark: n && lum / n < 90 };
    }
    // Use the trimmed (and cleaned) picture
    out.src = c.toDataURL("image/png");
  } catch {}
  siteShapes.set(src, out);
  return out;
}
const mixRGB = (p, q, k) => p.map((v, i) => Math.round(v + (q[i] - v) * k));
const pureMinimal = () => document.body.dataset.theme === "minimal" && !document.body.classList.contains("gel") && !document.body.classList.contains("aq1") && !document.body.dataset.skin;
function shapeSiteTile(t, shape) {
  const img = t.querySelector("img");
  // Only Minimal uses the trimmed, cleaned-up picture; the other looks keep the site's own
  if (!pureMinimal()) return;
  if (shape.src && img && img.src !== shape.src) img.src = shape.src;
  t.classList.remove("sq-full", "sq-disc", "sq-logo", "sq-dark");
  t.classList.add("sq-" + shape.kind);
  if (shape.kind !== "logo") return t.style.setProperty("--site-bg", shape.bg);
  // A soft tint of the logo's colour; in dark mode a deep shade of it. Grey logos get a plain grey tile.
  const c = shape.tint || [140, 146, 156];
  const L = mixRGB(c, [255, 255, 255], 0.86), L2 = mixRGB(c, [255, 255, 255], 0.74);
  const D = mixRGB(c, [16, 20, 26], 0.8), D2 = mixRGB(c, [16, 20, 26], 0.88);
  t.style.setProperty("--site-bg-l", `linear-gradient(rgb(${L}), rgb(${L2}))`);
  t.style.setProperty("--site-bg-d", `linear-gradient(rgb(${D}), rgb(${D2}))`);
  if (shape.dark && !shape.tint) t.classList.add("sq-dark");   // a black logo turns white in dark mode
}
// Replaced by tools.js (which loads last); until then, remember who asked
const siteIconAsked = new Map();
let findSiteIcon = (host, url) => siteIconAsked.set(host, url);

// ================= Windows =================
// kind: "app" (a web app) or "native" (Settings, About, Add an app)

const wins = [];
let zTop = 10, cascade = 0;
const deskRect = () => $("#desktop").getBoundingClientRect();
// Room the dock takes at the bottom (none when it sits on the left or right: the desktop is made narrower instead)
const dockSpace = () => document.body.classList.contains("dock-side") ? 0 : Math.ceil(innerHeight - $("#dock").getBoundingClientRect().top) + 8;
// An app's windows, the last used first
const appWindows = id => wins.filter(w => w.app.id === id && w.kind !== "native").sort((a, b) => (b.lastUsed || 0) - (a.lastUsed || 0));
// Where another window of an app goes: a little down and to the right of its last one
function nextWindowRect(id) {
  const last = appWindows(id)[0];
  if (!last?.rect) return null;
  const d = deskRect(), r = { ...last.rect };
  r.x += 30; r.y += 30;
  if (r.x + r.w > d.width - 8 || r.y + r.h > d.height - dockSpace() - 8) { r.x = 24; r.y = 16; }
  return r;
}

// Keep a window inside the free space (never under the dock or off the screen): move it first,
// and only make it smaller when it's bigger than the space itself
function fitRect(r) {
  const d = deskRect(), room = d.height - dockSpace();
  const w = Math.min(r.w, d.width - 12), h = Math.min(r.h, room - 14);
  return { ...r, w, h, x: Math.min(Math.max(6, r.x), d.width - w - 6), y: Math.min(Math.max(6, r.y), room - h - 8) };
}

function makeWindow({ app, title, kind, rect, state = "normal" }) {
  const el = html("section", "win opening " + kind);
  // Aquaris's own apps wear their icon's colour inside (appcolours.css)
  if (APP_ART.has(app.id) && !app.image) el.dataset.art = app.id;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", title);
  const bar = html("div", "titlebar");
  bar.append(tile(app, "tiny"));
  const name = html("span", "title", title);
  bar.append(name);
  const tools = html("span", "tools");
  const webApp = kind === "app" && !app.own && !app.browser && app.url;   // a website in a window: it can go back and forward
  setHTML(tools, (webApp ? `<button class="tool t-back" title="Back (Alt+Left)" disabled>${icon("left")}</button><button class="tool t-fwd" title="Forward (Alt+Right)" disabled>${icon("right")}</button>` : "") +
    `<button class="tool t-split" title="Split screen: this on the left, pick what goes on the right">${icon("split")}</button>` +
    (webApp ? `<button class="tool t-copy" title="Copy the link">${icon("copy")}</button>` : "") +
    (kind === "app" ? `<button class="tool t-reload" title="Reload">${icon("reload")}</button><button class="tool t-out" title="Open in the browser">${icon("out")}</button>` : ""));
  bar.append(tools);
  const caption = html("span", "caption");
  setHTML(caption, `<button class="c-min" title="Minimise">${icon("min")}</button><button class="c-max" title="Maximise">${icon("max")}</button><button class="c-close" title="Close">${icon("close")}</button>`);
  bar.append(caption);
  const body = html("div", "body");
  el.append(bar, body);
  for (const d of ["n", "s", "e", "w", "ne", "nw", "se", "sw"]) {
    const h = html("div", "rz");
    h.dataset.d = d;
    el.append(h);
  }
  const d = deskRect();
  const room = d.height - dockSpace();
  const [w0, h0] = app.size || (kind === "native" ? [560, 520] : [1040, 700]);
  const w = Math.min(w0, d.width - 40), h = Math.min(h0, room - 24);
  if (!rect) {
    let step = (cascade++ % 6) * 26;
    // a tall window has no room to step down: start the steps again instead of going under the dock
    if (Math.max(10, (room - h) / 2 - 20 + step) + h > room - 8) { step = 0; cascade = 1; }
    rect = { x: Math.max(12, (d.width - w) / 2 - 60 + step), y: Math.max(10, (room - h) / 2 - 20 + step), w, h };
  }
  rect = fitRect(rect);
  const win = { id: crypto.randomUUID(), app, kind, el, bar, body, name, view: null, state: "normal", rect, napped: false, minimisedAt: 0 };
  wins.push(win);
  $("#windows").append(el);
  place(win);
  wireWindow(win, bar, caption, tools);
  if (state === "max") maximise(win, true);
  // Calm motion: a window grows out of its dock icon (when it has one)
  if ($(`#dockApps [data-app="${app.id}"]`) && state !== "max") { el.style.transformOrigin = dockSpot(win); el.classList.add("from-dock"); }
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("opening", "from-dock")));
  for (const hook of windowHooks) hook(win);
  focusWin(win);
  return win;
}

// Animate a window's size and position for a moment (maximise, restore, snap)
function animateGeo(win) {
  win.el.classList.add("geo");
  clearTimeout(win.geoTimer);
  win.geoTimer = setTimeout(() => win.el.classList.remove("geo"), 380);
}

function place(win) {
  const r = win.state === "max" ? { x: 0, y: 0, w: deskRect().width, h: deskRect().height - dockSpace() } : win.rect;
  Object.assign(win.el.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
}

function focusWin(win) {
  if (win) {
    win.el.style.zIndex = ++zTop;
    win.lastUsed = Date.now();
    if (win.throttled) unthrottle(win);
  }
  for (const w of wins) w.el.classList.toggle("active", w === win);
  // On an iPad, redrawing the dock and menu bar while a finger is still down makes iPadOS think
  // the tap was only a "hover", and the button never gets clicked: so redraw just after the tap.
  if (onWeb) {
    clearTimeout(focusWin.later);
    focusWin.later = setTimeout(() => { drawDock(); drawTopApp(); }, 450);
  } else {
    drawDock();
    drawTopApp();
  }
}
const activeWin = () => wins.filter(w => !w.state.startsWith("min") && !w.el.classList.contains("off-space")).sort((a, b) => b.el.style.zIndex - a.el.style.zIndex)[0] || null;
const isFront = w => w === activeWin() && w.el.classList.contains("active") && !w.state.startsWith("min");

function dockSpot(win) {
  const b = $(`#dockApps [data-app="${win.app.id}"]`) || $("#dockLauncher");
  const r = b.getBoundingClientRect(), d = deskRect();
  return `${r.left + r.width / 2 - d.left - win.rect.x}px ${r.top - d.top - win.rect.y}px`;
}

function minimise(win) {
  if (typeof peekSnap === "function") peekSnap(win);   // a picture for the dock's window previews
  if (win.state !== "max") win.el.style.transformOrigin = dockSpot(win);
  win.state = win.state === "max" ? "min-max" : "min";
  win.el.classList.add("min");
  win.el.classList.remove("active");
  win.minimisedAt = Date.now();
  // Once it has shrunk into the dock, hide it for real: a web page inside could stay painted as a
  // small ghost picture on the desktop (fading alone doesn't always hide one)
  clearTimeout(win.minHide);
  win.minHide = setTimeout(() => { if (win.state.startsWith("min")) win.el.style.visibility = "hidden"; }, 450);
  focusWin(activeWin());
  saveLayout();
}

function restore(win) {
  if (win.state.startsWith("min")) {
    win.state = win.state === "min-max" ? "max" : "normal";
    clearTimeout(win.minHide);
    win.el.style.visibility = "";
    win.el.classList.remove("min");
  }
  if (win.napped) wake(win);
  focusWin(win);
  saveLayout();
}

function maximise(win, on = win.state !== "max") {
  if (on && win.state !== "max") win.before = { ...win.rect };
  win.state = on ? "max" : "normal";
  animateGeo(win);
  win.el.classList.toggle("max", on);
  setHTML(win.el.querySelector(".c-max"), icon(on ? "restore" : "max"));
  win.el.querySelector(".c-max").title = on ? "Restore" : "Maximise";
  place(win);
  saveLayout();
}

function closeWin(win) {
  win.stopGame?.();
  win.onClose?.();
  wins.splice(wins.indexOf(win), 1);
  win.el.classList.add("closing");
  setTimeout(() => win.el.remove(), 200);
  focusWin(activeWin());
  saveLayout();
}

function wireWindow(win, bar, caption, tools) {
  const { el } = win;
  el.addEventListener("pointerdown", () => focusWin(win), true);
  caption.querySelector(".c-min").addEventListener("click", () => minimise(win));
  caption.querySelector(".c-max").addEventListener("click", () => maximise(win));
  caption.querySelector(".c-close").addEventListener("click", () => closeWin(win));
  bar.addEventListener("dblclick", e => !e.target.closest("button") && maximise(win));
  tools.querySelector(".t-reload")?.addEventListener("click", () => (inChrome && win.view ? win.view.reload() : inShell && win.view ? shell.postMessage({ cmd: "reload", id: win.view.dataset.shell }) : loadApp(win)));
  tools.querySelector(".t-split").addEventListener("click", () => splitScreen(win, "left"));
  // Back / forward / copy the link, for websites in windows
  const go = dir => {
    const v = win.view;
    if (!v) return;
    if (inShell) return shell.postMessage({ cmd: dir, id: v.dataset.shell });
    if (dir === "back") viewBack(v);
    if (dir === "forward") viewFwd(v);
  };
  tools.querySelector(".t-back")?.addEventListener("click", () => go("back"));
  tools.querySelector(".t-fwd")?.addEventListener("click", () => go("forward"));
  tools.querySelector(".t-copy")?.addEventListener("click", () => copyLink(win.view ? viewUrl(win.view) : win.app.url));
  tools.querySelector(".t-out")?.addEventListener("click", () => { openInAeris([win.view ? viewUrl(win.view) : win.app.url]); closeWin(win); });

  // Moving. Drop at the top edge to maximise, a side for half the screen, a corner for a quarter.
  bar.addEventListener("pointerdown", e => {
    if (e.button !== 0 || e.target.closest("button")) return;
    e.preventDefault();
    const d = deskRect();
    let start = { x: e.clientX, y: e.clientY, rx: win.rect.x, ry: win.rect.y };
    let moved = false, snap = null;
    try { bar.setPointerCapture(e.pointerId); } catch {}
    document.body.classList.add("dragging");
    const move = ev => {
      if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 4) return;
      if (!moved && (win.state === "max" || win.snapped)) {
        const frac = (ev.clientX - d.left) / d.width;
        if (win.before) win.rect = { ...win.before };
        win.state = "normal";
        win.snapped = false;
        el.classList.remove("max");
        setHTML(el.querySelector(".c-max"), icon("max"));
        win.rect.x = ev.clientX - d.left - win.rect.w * frac;
        win.rect.y = Math.max(0, ev.clientY - d.top - 16);
        start = { x: ev.clientX, y: ev.clientY, rx: win.rect.x, ry: win.rect.y };
      }
      moved = true;
      win.rect.x = start.rx + ev.clientX - start.x;
      win.rect.y = Math.max(0, Math.min(d.height - 40, start.ry + ev.clientY - start.y));
      place(win);
      const px = ev.clientX - d.left, py = ev.clientY - d.top, edge = 3, corner = 60;
      const left = px <= edge, right = px >= d.width - edge - 1, top = py <= edge;
      snap = (left || right) && py < corner ? (left ? "tl" : "tr")
        : (left || right) && py > d.height - dockSpace() - corner ? (left ? "bl" : "br")
        : top ? "max" : left ? "left" : right ? "right" : null;
      showSnap(snap);
    };
    const up = () => {
      bar.removeEventListener("pointermove", move);
      document.body.classList.remove("dragging");
      showSnap(null);
      if (snap === "max") maximise(win, true);
      else if (snap) {
        win.before = { ...win.rect, x: start.rx, y: start.ry };
        win.rect = snapRect(snap);
        win.snapped = true;
        animateGeo(win);
        place(win);
        if (snap === "left" || snap === "right") snapAssist(win, snap === "left" ? "right" : "left");
      }
      if (moved) saveLayout();
    };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up, { once: true });
    bar.addEventListener("pointercancel", up, { once: true });
  });

  for (const h of el.querySelectorAll(".rz")) {
    h.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.stopPropagation();
      focusWin(win);
      const dir = h.dataset.d;
      const px = e.clientX, py = e.clientY, s = { ...win.rect };
      try { h.setPointerCapture(e.pointerId); } catch {}
      document.body.classList.add("dragging");
      const move = ev => {
        const dx = ev.clientX - px, dy = ev.clientY - py;
        const r = { ...s };
        if (dir.includes("e")) r.w = Math.max(320, s.w + dx);
        if (dir.includes("s")) r.h = Math.max(200, s.h + dy);
        if (dir.includes("w")) { r.w = Math.max(320, s.w - dx); r.x = s.x + s.w - r.w; }
        if (dir.includes("n")) { r.h = Math.max(200, s.h - dy); r.y = Math.max(0, s.y + s.h - r.h); }
        win.rect = r;
        win.snapped = false;
        place(win);
      };
      const up = () => {
        h.removeEventListener("pointermove", move);
        document.body.classList.remove("dragging");
        saveLayout();
      };
      h.addEventListener("pointermove", move);
      h.addEventListener("pointerup", up, { once: true });
      h.addEventListener("pointercancel", up, { once: true });
    });
  }
}

function snapRect(kind) {
  const d = deskRect(), W = d.width, H = d.height - dockSpace();
  const r = { max: [0, 0, W, H], left: [0, 0, W / 2, H], right: [W / 2, 0, W / 2, H], tl: [0, 0, W / 2, H / 2], tr: [W / 2, 0, W / 2, H / 2], bl: [0, H / 2, W / 2, H / 2], br: [W / 2, H / 2, W / 2, H / 2] }[kind];
  return { x: r[0], y: r[1], w: r[2], h: r[3] };
}
// ================= Split screen =================
// Two windows side by side, each filling half the desktop. Put one on a side (the split button, or
// drag it to the edge) and pick what goes on the other side, from your open windows (Aeris too).

function splitScreen(win, side) {
  if (win.state === "max") maximise(win, false);
  if (win.state.startsWith("min")) restore(win);
  win.before = { ...win.rect };
  win.rect = snapRect(side);
  win.snapped = true;
  animateGeo(win);
  place(win);
  focusWin(win);
  snapAssist(win, side === "left" ? "right" : "left");
}

function snapAssist(first, side) {
  $("#snapAssist")?.remove();
  const others = [
    ...wins.filter(w => w !== first).map(w => ({ app: w.app, title: w.name.textContent, go: () => {
      if (w.state.startsWith("min")) restore(w);
      if (w.state === "max") maximise(w, false);
      w.before = { ...w.rect };
      w.rect = snapRect(side);
      w.snapped = true;
      animateGeo(w);
      place(w);
      focusWin(w);
    } })),
    ...aerisWindows().map(a => ({ app: AERIS_APP, title: aerisTitle(a), go: () => {
      if (a.windowState !== a.STATE_NORMAL) a.restore();
      const r = snapRect(side), d = deskRect();
      a.resizeTo(r.w, r.h);
      a.moveTo(mozInnerScreenX + d.left + r.x, mozInnerScreenY + d.top + r.y);
      a.focus();
    } }))
  ];
  if (!others.length) return;
  const r = snapRect(side);
  const box = html("div", "snap-assist");
  box.id = "snapAssist";
  Object.assign(box.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
  box.append(html("b", "snap-title", "Pick what goes here"));
  const grid = html("div", "snap-grid");
  for (const o of others) {
    const b = html("button", "snap-pick");
    b.append(tile(o.app, "big"), html("span", "", o.title));
    b.addEventListener("click", () => { box.remove(); o.go(); });
    grid.append(b);
  }
  box.append(grid);
  box.addEventListener("pointerdown", e => { if (e.target === box) box.remove(); });
  $("#desktop").append(box);
  const gone = e => { if (e.key === "Escape") { box.remove(); removeEventListener("keydown", gone); } };
  addEventListener("keydown", gone);
}

function showSnap(kind) {
  const p = $("#snapPreview");
  p.hidden = !kind;
  if (!kind) return;
  const r = snapRect(kind);
  Object.assign(p.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
}

// ================= Web apps =================

function cover(win, kind) {
  win.body.querySelector(".cover")?.remove();
  if (!kind) return;
  const c = html("div", "cover " + kind);
  c.append(tile(win.app, "big"));
  if (kind === "nap") {
    c.append(html("b", "", `${win.app.name} is napping`));
    c.append(html("small", "", "It was put to sleep while it was hidden, so it isn't using any memory. Click to wake it up."));
    c.addEventListener("click", () => wake(win));
  } else {
    c.append(html("b", "", win.app.name), html("span", "spinner"));
  }
  win.body.append(c);
}

function loadApp(win) {
  win.view?.remove();
  // A napped app wakes up on the page it was on (the video you were watching), not its first page
  const url = win.napUrl || win.app.url;
  win.napUrl = "";
  const v = makeView(url, win.app.space || mySpace());
  win.view = v;
  win.napped = false;
  win.rested = false;
  win.loadedOnce = false;
  cover(win, "loading");
  win.body.prepend(v);
  loadView(v, url);
  if (!inChrome && !inShell) v.addEventListener("load", () => cover(win, null), { once: true });
  drawDock();
}
function nap(win) {
  if (win.kind !== "app" || win.napped) return;
  const here = win.view && viewUrl(win.view);
  if (here && /^https?:/.test(here)) win.napUrl = here;
  win.view?.remove();
  win.view = null;
  win.napped = true;
  cover(win, "nap");
  drawDock();
}
function wake(win) {
  if (win.napped) loadApp(win);
}

function noteRecent(app) {
  if (!app?.id || SYSTEM[app.id] || app.id.startsWith("photo:") || app.id.startsWith("page-") || app.id.startsWith("signin-") || app.id.startsWith("popup-")) return;
  settings.aquarisRecent = [app.id, ...settings.aquarisRecent.filter(i => i !== app.id)].slice(0, 6);
  store.set({ aquarisRecent: settings.aquarisRecent });
}

function openApp(app, opts = {}) {
  if (!opts.rect) noteRecent(app);
  if (SYSTEM[app.id]) return openSystem(app.id);
  if (app.id === "aeris" && !aerisInside()) return showOrOpenAeris();
  if (app.own) return openOwnApp(app, opts);
  if (onWeb && !app.frame && !inShell) { closeOverlays(); window.open(app.url, "_blank"); return null; }
  // An app can have several windows: "New window" (or Ctrl+click in the dock) opens another one;
  // otherwise its last-used window comes back
  const open = !opts.newWindow && appWindows(app.id)[0];
  if (open) return restore(open), open;
  if (opts.newWindow && !opts.rect) opts.rect = nextWindowRect(app.id);
  const win = makeWindow({ app, title: app.name, kind: "app", rect: opts.rect, state: opts.state === "max" ? "max" : "normal" });
  if (app.browser) addBrowserBar(win);
  if (opts.napped) nap(win);
  else loadApp(win);
  if (opts.state === "min" || opts.state === "min-max") {
    if (opts.state === "min-max") maximise(win, true);
    minimise(win);
  }
  saveLayout();
  return win;
}

function napCheck(force = false) {
  const after = settings.aquarisNapAfter;
  for (const w of wins) {
    if (w.kind !== "app" || !w.state.startsWith("min") || w.napped) continue;
    if (w.app.music || w.app.browser || settings.aquarisAwake.includes(w.app.id)) continue;
    if (force) { nap(w); continue; }
    // Balanced mode rests minimised apps instead (they keep everything); otherwise only apps
    // that can't lose anything nap by themselves
    if (!settings.aquarisBalanced && after && Date.now() - w.minimisedAt > after * 60000 && safeToNap(w)) nap(w);
  }
}
setInterval(napCheck, 10000);

// ================= Aeris, inside Aquaris =================
// The Aeris app: back, forward, reload, home and an address bar above its page. Pages "for Aeris"
// (from the launcher's search, links from other places) open here.

function addBrowserBar(win) {
  const tb = html("div", "ab-bar");
  setHTML(tb, `<button class="ab-btn" data-a="back" title="Back (Alt+Left)">${icon("left")}</button>
    <button class="ab-btn" data-a="forward" title="Forward (Alt+Right)">${icon("right")}</button>
    <button class="ab-btn" data-a="reload" title="Reload (F5)">${icon("reload")}</button>
    <button class="ab-btn" data-a="home" title="Home">${icon("home")}</button>
    <label class="ab-url"><span class="ab-lock"></span><input spellcheck="false" placeholder="Search DuckDuckGo or type a web address"></label>
    ${AERIS_PANEL || inShell || inChrome ? `<button class="ab-btn" data-a="customize" title="Customize Aeris: themes, colours and more">${icon("sliders")}</button>` : ""}
    ${inChrome ? `<button class="ab-btn" data-a="full" title="Open this page in the full Aeris (its own window, with extensions, history and downloads)">${icon("out")}</button>` : ""}`);
  win.body.before(tb);
  win.toolbar = tb;
  win.url = tb.querySelector("input");
  if (inShell || inChrome) addTabs(win);
  tb.addEventListener("click", e => {
    const a = e.target.closest("[data-a]")?.dataset.a;
    const v = win.view;
    if (!a) return;
    if (win.napped) wake(win);
    if (!v) return;
    if (a === "full") return void (win.app.id === "meridian" ? launchMeridian(isNewTab(viewUrl(v)) ? [] : [viewUrl(v)]).catch(e => toast({ title: "Meridian", body: e.message })) : openAerisWindow(isNewTab(viewUrl(v)) ? [] : [viewUrl(v)]));
    if (a === "customize" && win.app.id === "meridian") return toggleMeridianSettings(win);
    if (inShell && a === "customize") return toggleAerisCustomize(win);
    if (inShell) {
      const id = v.dataset.shell;
      if (a === "back" || a === "forward") shell.postMessage({ cmd: a, id });
      if (a === "reload") shell.postMessage({ cmd: viewLoading(v) ? "stop" : "reload", id });
      if (a === "home") shell.postMessage({ cmd: "go", id, url: aerisNewTab() });
      return;
    }
    if (a === "back") viewBack(v);
    if (a === "forward") viewFwd(v);
    if (a === "reload") viewLoading(v) ? v.stop() : v.reload();
    if (a === "home") loadView(v, win.app.url);
    if (a === "customize") toggleCustomize(win);
  });
  win.url.addEventListener("focus", () => win.url.select());
  win.url.addEventListener("keydown", e => {
    if (e.key === "Enter" && win.url.value.trim() && win.view) {
      if (inShell) shell.postMessage({ cmd: "go", id: win.view.dataset.shell, url: fixup(win.url.value) });
      else loadView(win.view, fixup(win.url.value));
      win.url.blur();
    }
    if (e.key === "Escape") win.url.blur();
  });
}

// Aeris's own Customize panel (themes, accent, layout, notes…), opened as a drawer on the right
const AERIS_PANEL = NEW_TAB_URL.startsWith("moz-extension:") ? NEW_TAB_URL.replace(/newtab\/index\.html.*$/, "panel/index.html") : null;
function toggleCustomize(win) {
  if (!AERIS_PANEL) return;
  if (win.drawer) {
    const open = !win.el.classList.contains("drawer-open");
    win.el.classList.toggle("drawer-open", open);
    win.toolbar.querySelector('[data-a="customize"]').classList.toggle("on", open);
    return;
  }
  const v = makeView(AERIS_PANEL);
  v.classList.add("ab-drawer");
  v.fxrPermissionPrompt = undefined;
  win.body.append(v);
  loadView(v, AERIS_PANEL);
  win.drawer = v;
  win.el.classList.add("drawer-open");
  win.toolbar.querySelector('[data-a="customize"]').classList.add("on");
}

const isNewTab = url => (url || "").startsWith("data:") && url.includes("meridian-ntp") || !url || url === "about:blank" || url === "about:newtab" || url === NEW_TAB_URL || /^moz-extension:\/\/[^/]+\/newtab\//.test(url) || /\/aeris\/newtab\//.test(url);
function updateBrowserBar(win) {
  const v = win.view;
  if (!win.toolbar) return;
  const url = v ? viewUrl(v) : "";
  if (document.activeElement !== win.url) {
    const shown = isNewTab(url) ? "" : url;
    if (win.url.value !== shown) win.url.value = shown;
  }
  win.toolbar.querySelector(".ab-lock").classList.toggle("secure", url.startsWith("https:"));
  win.toolbar.querySelector('[data-a="back"]').disabled = !(v && (inChrome ? viewCanBack(v) : v.dataset.back === "1"));
  win.toolbar.querySelector('[data-a="forward"]').disabled = !(v && (inChrome ? viewCanFwd(v) : v.dataset.forward === "1"));
  const t = (v && viewTitle(v)) || "Aeris";
  if (win.name.textContent !== t) win.name.textContent = t;
  if (win.tabs) drawTabs(win);
}

// ----- Tabs (Aeris in the iPad app) -----
function addTabs(win) {
  const strip = html("div", "ab-tabs");
  win.toolbar.before(strip);
  win.tabStrip = strip;
  win.tabs = [];
  if (win.app.id === "meridian") { win.el.classList.add("meridian-win"); win.url.placeholder = "Search or type a URL"; meridianWindowExtras(win); return; }
  win.el.classList.add("aeris-win");
  applyAerisLook(win);
}
function drawTabs(win) {
  if (win.view && !win.tabs.includes(win.view)) win.tabs.push(win.view);   // the first tab (loadApp made it)
  win.tabs = win.tabs.filter(v => v.isConnected);
  win.groups ??= [];
  win.groups = win.groups.filter(g => win.tabs.some(v => v.dataset.group === g.id));   // empty groups go
  const strip = win.tabStrip;
  const key = win.tabs.map(v => (v.dataset.shell || (v.dataset.tab ||= String(Math.random()).slice(2))) + (v === win.view ? "*" : "") + (v.dataset.group || "") + viewTitle(v)).join("|")
    + "#" + win.groups.map(g => g.id + g.name + g.colour + g.closed).join("|");
  if (strip.dataset.key === key) return;
  strip.dataset.key = key;
  strip.textContent = "";
  let lastGroup = "";
  win.tabs.forEach((v, i) => {
    const g = win.groups.find(x => x.id === v.dataset.group);
    // A group's label, before its first tab
    if (g && g.id !== lastGroup) strip.append(groupChip(win, g));
    lastGroup = g?.id || "";
    if (g?.closed && v !== win.view) return;   // a folded-up group hides its tabs (except the one you're on)
    const tab = html("div", "ab-tab" + (v === win.view ? " on" : "") + (g ? " in-group" : ""));
    if (g) tab.style.setProperty("--gc", GROUP_COLOURS[g.colour]);
    tab.setAttribute("role", "button");
    tab.append(html("span", "ab-tab-num", String(i + 1)));
    tab.append(html("span", "ab-tab-title", isNewTab(viewUrl(v)) ? "New Tab" : viewTitle(v) || viewUrl(v).replace(/^https?:\/\/(www\.)?/, "") || "New Tab"));
    const x = html("button", "ab-tab-x", "×");
    x.title = "Close tab";
    x.addEventListener("pointerdown", e => e.stopPropagation());
    x.addEventListener("click", e => { e.stopPropagation(); closeTab(win, v); });
    tab.append(x);
    tab.addEventListener("click", () => switchTab(win, v));
    tab.addEventListener("auxclick", e => { if (e.button === 1) { e.preventDefault(); closeTab(win, v); } });   // middle click closes, like Aeris
    tab.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); showMenu(e, tabMenu(win, v)); });
    strip.append(tab);
  });
  const plus = html("button", "ab-tab-new", "+");
  plus.title = "New tab";
  plus.addEventListener("click", () => newTab(win));
  strip.append(plus);
}

// ----- Tab groups: tabs that belong together, with a coloured label you can fold up -----
const GROUP_COLOURS = { blue: "#3b82f6", purple: "#8b5cf6", cyan: "#06b6d4", orange: "#f97316", yellow: "#eab308", pink: "#ec4899", green: "#22c55e", grey: "#6b7280", red: "#ef4444" };
function newGroup(win, tabs, name = "") {
  win.groups ??= [];
  const used = win.groups.map(g => g.colour);
  const colour = Object.keys(GROUP_COLOURS).find(c => !used.includes(c)) || "blue";
  const g = { id: "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name, colour, closed: false };
  win.groups.push(g);
  for (const v of tabs) v.dataset.group = g.id;
  keepGroupTogether(win, g);
  drawTabs(win);
  return g;
}
// A group's tabs sit next to each other
function keepGroupTogether(win, g) {
  const inG = win.tabs.filter(v => v.dataset.group === g.id);
  if (!inG.length) return;
  const at = win.tabs.indexOf(inG[0]);
  const rest = win.tabs.filter(v => v.dataset.group !== g.id);
  rest.splice(Math.min(at, rest.length), 0, ...inG);
  win.tabs = rest;
}
function groupChip(win, g) {
  const chip = html("button", "ab-group" + (g.closed ? " closed" : ""), g.name || "");
  chip.style.setProperty("--gc", GROUP_COLOURS[g.colour]);
  chip.title = g.closed ? "Show this group's tabs" : "Fold this group up";
  chip.addEventListener("click", () => { g.closed = !g.closed; drawTabs(win); });
  chip.addEventListener("contextmenu", e => {
    e.preventDefault(); e.stopPropagation();
    const tabs = () => win.tabs.filter(v => v.dataset.group === g.id);
    showMenu(e, [
      ["Name this group…", () => nameGroup(win, g, chip)],
      ["Change colour…", () => setTimeout(() => showMenu(e, Object.keys(GROUP_COLOURS).map(c => [(c === g.colour ? "✓ " : "   ") + c[0].toUpperCase() + c.slice(1), () => { g.colour = c; drawTabs(win); }])), 0)],
      [g.closed ? "Show its tabs" : "Fold it up", () => { g.closed = !g.closed; drawTabs(win); }],
      ["New tab in this group", () => { const v = newTab(win); v.dataset.group = g.id; keepGroupTogether(win, g); drawTabs(win); }],
      null,
      ["Ungroup", () => { tabs().forEach(v => delete v.dataset.group); drawTabs(win); }],
      ["Close the group", () => tabs().forEach(v => closeTab(win, v))]
    ]);
  });
  chip.addEventListener("dblclick", e => { e.preventDefault(); nameGroup(win, g, chip); });
  return chip;
}
// Name it right there on the label
function nameGroup(win, g, chip) {
  const input = Object.assign(html("input", "ab-group-name"), { value: g.name, placeholder: "Name" });
  input.style.setProperty("--gc", GROUP_COLOURS[g.colour]);
  chip.replaceWith(input);
  input.focus();
  input.select();
  let done = false;
  const finish = keep => { if (done) return; done = true; if (keep) g.name = input.value.trim(); win.tabStrip.dataset.key = ""; drawTabs(win); };
  input.addEventListener("keydown", e => { if (e.key === "Enter") finish(true); if (e.key === "Escape") finish(false); e.stopPropagation(); });
  input.addEventListener("blur", () => finish(true));
}
// Right-click a tab
function tabMenu(win, v) {
  const g = win.groups?.find(x => x.id === v.dataset.group);
  const items = [
    ["New tab to the right", () => { const n = newTab(win); win.tabs.splice(win.tabs.indexOf(n), 1); win.tabs.splice(win.tabs.indexOf(v) + 1, 0, n); if (g) n.dataset.group = g.id; drawTabs(win); }],
    ["Duplicate tab", () => { const n = newTab(win, viewUrl(v), { after: v }); if (g) { n.dataset.group = g.id; drawTabs(win); } }],
    null,
    ["Add tab to a new group", () => { const ng = newGroup(win, [v]); setTimeout(() => { const chip = [...win.tabStrip.querySelectorAll(".ab-group")].find(c => c.style.getPropertyValue("--gc") === GROUP_COLOURS[ng.colour]); if (chip) nameGroup(win, ng, chip); }, 0); }]
  ];
  for (const other of (win.groups || []).filter(x => x !== g)) items.push([`Add tab to “${other.name || "Unnamed group"}”`, () => { v.dataset.group = other.id; keepGroupTogether(win, other); drawTabs(win); }]);
  if (g) items.push(["Remove from group", () => { delete v.dataset.group; const rest = win.tabs.filter(t => t !== v); rest.push(v); win.tabs = rest; drawTabs(win); }]);
  items.push(null, ["Close tab", () => closeTab(win, v)]);
  if (win.tabs.length > 1) items.push(["Close other tabs", () => win.tabs.filter(t => t !== v).forEach(t => closeTab(win, t))]);
  return items;
}

function newTab(win, url = win.app.id === "meridian" ? win.app.url : inShell ? aerisNewTab() : AERIS_APP.url, opts = {}) {
  const v = makeView(url);
  win.body.prepend(v);
  // Links open next to the tab they came from (and in its group); other new tabs go at the end
  const from = opts.after || null;
  if (from && win.tabs.includes(from)) {
    win.tabs.splice(win.tabs.indexOf(from) + 1, 0, v);
    if (from.dataset.group && opts.sameGroup !== false) v.dataset.group = from.dataset.group;
  } else win.tabs.push(v);
  loadView(v, url);
  if (opts.background) { v.classList.add("tab-off"); drawTabs(win); return v; }
  switchTab(win, v);
  if (isNewTab(url)) setTimeout(() => win.url.focus(), 50);
  return v;
}
function switchTab(win, v) {
  if (win.view && win.view !== v) tabShot(win.view, win);   // remember how the tab looked, for Ctrl+Tab
  win.view = v;
  v.dataset.used = Date.now();
  for (const t of win.tabs) t.classList.toggle("tab-off", t !== v);
  cover(win, null);
  updateBrowserBar(win);
}
function closeTab(win, v) {
  const i = win.tabs.indexOf(v);
  win.tabs.splice(i, 1);
  v.remove();
  if (!win.tabs.length) return closeWin(win);
  if (win.view === v) switchTab(win, win.tabs[Math.max(0, i - 1)]);
  else updateBrowserBar(win);
  drawTabs(win);
}

// A second Aeris window inside Aquaris (openApp would bring back the one that's open)
function newAerisWin(url) {
  if (!aerisInside()) return openAerisWindow(url ? [url] : []);
  const app = { ...AERIS_APP };
  if (url) Object.defineProperty(app, "url", { value: url });
  const win = makeWindow({ app, title: AERIS_APP.name, kind: "app" });
  addBrowserBar(win);
  loadApp(win);
  saveLayout();
  return win;
}
// A link on a new desktop of its own
async function openLinkOnNewDesktop(url) {
  const list = spaceList(), id = "s" + Date.now().toString(36);
  await save({ aquarisSpaces: [...list, { id, name: `Desktop ${list.length + 1}` }] });
  await switchSpace(id, 1);
  newAerisWin(url);
}

// ----- Aeris's look and Customize panel (iPad app) -----
const aerisWins = () => wins.filter(w => w.el.classList.contains("aeris-win"));
function applyAerisLook(win) {
  // On a computer, the choices you made in Aeris's own Customize (shared by Aeris, see browser.js);
  // in the iPad app, the ones kept in Aquaris's settings
  const pc = window.aerisPcLook;
  // (the theme is the one picked in Aeris, unless it's a plain look: Firefox's, Minimal or your own)
  const pcTheme = pc && pc.theme && !["firefox", "minimal", "studio"].includes(pc.colorTheme) && themeById("t:" + pc.theme) ? "t:" + pc.theme : "";
  const A = pc ? { ...settings.aquarisAeris, ...pc, theme: pcTheme, accent: "", mods: { ...settings.aquarisAeris.mods, ...pc.mods } } : settings.aquarisAeris, el = win.el;
  for (const c of [...el.classList]) if (/^ab-(bars|shape|size|mod|btns)-/.test(c)) el.classList.remove(c);
  el.classList.add("ab-bars-" + A.bars, "ab-shape-" + A.tabShape, "ab-size-" + A.size, "ab-btns-" + (A.winButtons || "simple"));
  for (const [k, on] of Object.entries(A.mods)) if (on) el.classList.add("ab-mod-" + k);
  // Where the tabs go: above or below the address bar, in the same row, or down a side
  const strip = win.tabStrip, bar = win.toolbar;
  if (A.bars === "under") bar.after(strip);
  else if (A.bars === "compact") bar.insertBefore(strip, bar.querySelector(".ab-url"));
  else if (A.bars === "left" || A.bars === "right") win.body.append(strip);
  else bar.before(strip);
  // The theme: Aero's frame driven by its colours, plus a custom theme's own frame styles
  // (themes/<id>/ipad-frame.css, made from its theme.css like Aeris on a computer)
  for (const c of [...el.classList]) if (c.startsWith("th-")) el.classList.remove(c);
  // A plain look picked in Aeris (Firefox's own, or Minimal): a plain frame here too
  el.classList.toggle("ab-plain", !!pc && ["firefox", "minimal"].includes(pc.colorTheme));
  // Aeris's theme dresses only the Aeris window, never the Aquaris desktop (and the other way round)
  const themeId = A.theme || "";
  const th = themeById(themeId);
  const custom = themeId.startsWith("t:") ? themeId.slice(2) : "";
  for (const k of ["--ab-frame-a", "--ab-frame-b", "--ab-accent", "--ab-text", "--ab-text-shadow"]) el.style.removeProperty(k);
  if (th) {
    el.style.setProperty("--ab-frame-a", th.a);
    el.style.setProperty("--ab-frame-b", th.b);
    el.style.setProperty("--ab-accent", th.accent);
    if (th.light && !custom) { el.style.setProperty("--ab-text", "#123a5c"); el.style.setProperty("--ab-text-shadow", "0 1px 0 rgba(255, 255, 255, 0.6)"); }
  }
  if (custom) {
    el.classList.add("th-" + custom);
    if (!document.querySelector(`link[data-ipad-theme="${custom}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `../themes/${custom}/ipad-frame.css`;
      link.dataset.ipadTheme = custom;
      document.head.append(link);
    }
  }
  el.style.removeProperty("--ab-picked");
  if (A.accent) { el.style.setProperty("--ab-accent", A.accent); el.style.setProperty("--ab-picked", A.accent); }
  // Shine: the theme's own amount, scaled by the slider (50 = as the theme made it)
  el.style.setProperty("--shine", String(A.gloss / 50));
  shellSync();
}
async function saveAeris(changes) {
  const before = settings.aquarisAeris;
  settings.aquarisAeris = { ...before, ...changes, mods: { ...before.mods, ...changes.mods } };
  await store.set({ aquarisAeris: settings.aquarisAeris });
  for (const w of aerisWins()) {
    applyAerisLook(w);
    if (changes.theme !== undefined || changes.ntZoom !== undefined) {
      // New Tab pages that are showing pick up the new theme and widget size
      for (const v of w.tabs || []) if (isNewTab(viewUrl(v))) shell.postMessage({ cmd: "go", id: v.dataset.shell, url: aerisNewTab() });
    }
    w.custom?.sync();
  }
}
function toggleAerisCustomize(win) {
  if (!win.custom) {
    const box = html("aside", "ab-custom");
    const A = () => settings.aquarisAeris;
    const choice = (key, items) => `<div class="ab-choice" data-key="${key}">${items.map(([v, label]) => `<button data-v="${v}">${label}</button>`).join("")}</div>`;
    const MODS = [["shell", "Aeris toolbar: the glossy back and forward capsule"], ["floating", "Floating page: websites sit in a rounded card"], ["motion", "Motion: tabs bubble in, buttons squish"],
      ["hoverClose", "Close buttons only on the open tab"], ["centerTitles", "Tab titles in the middle"], ["tabNumbers", "Numbers on tabs"], ["bigTabs", "Bigger tabs"]];
    setHTML(box, `<div class="ab-custom-head"><b>Customize</b><button class="ab-btn" data-a="close" title="Close">${icon("close")}</button></div>
      <div class="ab-custom-scroll">
        <h4>Theme</h4><div class="ab-themes"></div>
        <label class="ab-row">Accent colour <input type="color" class="ab-accent"><button class="btn tiny" data-a="accentReset">Theme colour</button></label>
        <label class="ab-row">Shine <input type="range" min="0" max="100" class="ab-gloss"></label>
        <h4>Layout</h4>
        <span class="ab-label">Tabs</span>${choice("bars", [["top", "Top"], ["compact", "Compact"], ["under", "Under"], ["left", "Left"], ["right", "Right"]])}
        <span class="ab-label">Tab shape</span>${choice("tabShape", [["rounded", "Rounded"], ["pill", "Bubble"], ["square", "Square"]])}
        <span class="ab-label">Size</span>${choice("size", [["comfy", "Comfy"], ["compact", "Compact"]])}
        <h4>Aeris Mods</h4>
        ${MODS.map(([k, label]) => `<label class="ab-toggle"><input type="checkbox" data-mod="${k}"> ${label}</label>`).join("")}
        <h4>New Tab</h4>
        <label class="ab-row">Widget size <input type="range" min="50" max="100" step="5" class="ab-ntzoom"><span class="ab-ntzoom-n"></span></label>
        <p class="hint">Drag widgets with a finger to move them. The ⚙ on the New Tab has its wallpapers and which widgets show.</p>
      </div>`);
    const grid = box.querySelector(".ab-themes");
    for (const th of [{ id: "", name: "Aeris", a: "#e8f1fa", b: "#cfe0f0" }, ...aerisThemes]) {
      const b = html("button", "ab-theme");
      b.dataset.v = th.id;
      b.style.setProperty("--a", th.a);
      b.style.setProperty("--b", th.b);
      b.append(html("span", "ab-theme-swatch"), html("span", "ab-theme-name", th.name));
      grid.append(b);
    }
    box.addEventListener("click", e => {
      const btn = e.target.closest("button");
      if (!btn) return;
      if (btn.dataset.a === "close") return toggleAerisCustomize(win);
      if (btn.dataset.a === "accentReset") return saveAeris({ accent: "" });
      if (btn.classList.contains("ab-theme")) return saveAeris({ theme: btn.dataset.v });
      const group = btn.closest(".ab-choice");
      if (group) saveAeris({ [group.dataset.key]: btn.dataset.v });
    });
    box.querySelector(".ab-accent").addEventListener("input", e => saveAeris({ accent: e.target.value }));
    box.querySelector(".ab-gloss").addEventListener("input", e => saveAeris({ gloss: +e.target.value }));
    box.querySelector(".ab-ntzoom").addEventListener("change", e => saveAeris({ ntZoom: +e.target.value }));
    box.querySelector(".ab-ntzoom").addEventListener("input", e => (box.querySelector(".ab-ntzoom-n").textContent = e.target.value + "%"));
    box.addEventListener("change", e => { const k = e.target.dataset.mod; if (k) saveAeris({ mods: { [k]: e.target.checked } }); });
    win.custom = {
      box,
      sync() {
        const s = A();
        box.querySelectorAll(".ab-theme").forEach(b => b.classList.toggle("on", b.dataset.v === s.theme));
        box.querySelectorAll(".ab-choice").forEach(g => g.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === s[g.dataset.key])));
        box.querySelectorAll("[data-mod]").forEach(c => (c.checked = !!s.mods[c.dataset.mod]));
        box.querySelector(".ab-accent").value = /^#[0-9a-f]{6}$/i.test(s.accent) ? s.accent : (themeById(s.theme)?.accent || "#2a86e8");
        box.querySelector(".ab-gloss").value = s.gloss;
        box.querySelector(".ab-ntzoom").value = s.ntZoom;
        box.querySelector(".ab-ntzoom-n").textContent = s.ntZoom + "%";
      }
    };
    win.body.append(box);
    win.custom.sync();
  }
  const open = !win.el.classList.contains("ab-custom-open");
  win.el.classList.toggle("ab-custom-open", open);
  win.toolbar.querySelector('[data-a="customize"]')?.classList.toggle("on", open);
  shellSync();
}

// A web page from elsewhere in Aquaris: a new tab in Aeris (opening Aeris if it isn't open)
function openInAerisTab(url) {
  const win = wins.find(w => w.app.id === "aeris" && w.kind === "app");
  if (!win) return openApp({ ...AERIS_APP, url });
  restore(win);
  newTab(win, url);
}
setInterval(() => { for (const w of wins) if (w.toolbar) updateBrowserBar(w); }, 500);
// Copy a link, and say so
async function copyLink(url) {
  try { if (inChrome) clipboard(url); else await navigator.clipboard.writeText(url); toast({ title: "Link copied", body: url }); }
  catch { toast({ title: "Couldn't copy the link", body: url }); }
}
// Websites in windows: Back and Forward light up only when there's somewhere to go
setInterval(() => {
  for (const w of wins) {
    const back = w.el.querySelector(".titlebar .t-back");
    if (!back) continue;
    const v = w.view;
    back.disabled = !(v && (inChrome ? viewCanBack(v) : v.dataset.back === "1"));
    w.el.querySelector(".titlebar .t-fwd").disabled = !(v && (inChrome ? viewCanFwd(v) : v.dataset.forward === "1"));
  }
}, 500);

// ================= The real Aeris, linked to Aquaris =================
// The Aeris icon opens a real Aeris window: everything Aeris has (tabs, the side panel, Quick
// Commands, spaces, themes…), running on the same engine. It's linked to Aquaris: when Aquaris is
// minimised it minimises too, when Aquaris comes back so does it, and it closes with Aquaris. When
// you minimise or close Aeris, Aquaris carries on.

const aerisWindows = () => (inChrome ? [...Services.wm.getEnumerator("navigator:browser")].filter(w => !w.closed && w.aquarisLinked) : []);
const aerisFront = w => Services.focus.activeWindow === w && w.windowState !== w.STATE_MINIMIZED;
const aerisTitle = w => w.gBrowser?.selectedTab?.label || "Aeris";

function openAerisWindow(urls = []) {
  closeOverlays();
  if (!inChrome) return window.open(urls[0] || AERIS_APP.url, "_blank");
  const args = Cc["@mozilla.org/supports-string;1"].createInstance(Ci.nsISupportsString);
  // Aeris's own New Tab (looked up now: Aeris Core sets it once it has started)
  let newTab = "about:newtab";
  try { newTab = ChromeUtils.importESModule("resource:///modules/AboutNewTab.sys.mjs").AboutNewTab.newTabURL || newTab; } catch {}
  args.data = urls.length ? urls.join("|") : newTab;
  // "dependent": the window belongs to Aquaris's window (it stays on top of Aquaris and goes with it)
  const w = Services.ww.openWindow(window, "chrome://browser/content/browser.xhtml", "_blank", "chrome,all,dialog=no,dependent", args);
  w.aquarisLinked = true;
  w.aquarisUsed = Date.now();
  w.addEventListener("activate", () => (w.aquarisUsed = Date.now()));
  w.addEventListener("load", () => {
    // Part of Aquaris on the taskbar: same group and icon as Aquaris
    if (Services.appinfo.OS === "WINNT") {
      try { Cc["@mozilla.org/windows-taskbar;1"].getService(Ci.nsIWinTaskbar).setGroupIdForWindow(w, "Aeris.Aquaris"); } catch {}
    }
    placeAeris(w, false);
    // Maximising fills the Aquaris desktop (between the top bar and the dock), not the whole screen
    w.addEventListener("sizemodechange", () => {
      if (w.windowState === w.STATE_MAXIMIZED && !w.fullScreen) setTimeout(() => { w.restore(); placeAeris(w, true); }, 0);
    });
    noteRecent(AERIS_APP);
    drawDock();
  }, { once: true });
  return w;
}
// Put an Aeris window over the Aquaris desktop (fill = the whole desktop area)
function placeAeris(w, fill) {
  const d = deskRect(), room = d.height - dockSpace();
  const W = fill ? d.width : Math.min(1280, d.width - 80), H = fill ? room : Math.min(840, room - 40);
  w.resizeTo(W, H);
  w.moveTo(mozInnerScreenX + d.left + (fill ? 0 : (d.width - W) / 2), mozInnerScreenY + d.top + (fill ? 0 : Math.max(12, (room - H) / 2)));
  w.aquarisFilled = fill;
}
function showAeris(w) {
  if (w.windowState === w.STATE_MINIMIZED) w.restore();
  w.focus();
}
// The dock's Aeris icon: open Aeris, or bring it up / put it away
function showOrOpenAeris() {
  if (aerisInside()) return openApp(AERIS_APP);
  const list = aerisWindows();
  if (!list.length) return openAerisWindow();
  const w = list[list.length - 1];
  aerisFront(w) ? w.minimize() : showAeris(w);
  setTimeout(drawDock, 250);
}
// Pages for Aeris: new tabs in the Aeris window (or a new Aeris window)
function openInAeris(urls) {
  closeOverlays();
  urls = [].concat(urls).filter(Boolean);
  // Aeris inside Aquaris: each page becomes a tab in the Aeris window
  if (inChrome && aerisInside()) {
    if (!urls.length) return openApp(AERIS_APP);
    for (const u of urls) openInAerisTab(u);
    return null;
  }
  const w = aerisWindows().pop();
  if (!w) return openAerisWindow(urls);
  for (const u of urls) w.openTrustedLinkIn(u, "tab");
  showAeris(w);
  return w;
}

// The link: Aeris follows Aquaris (minimise, come back, close)
if (inChrome) {
  addEventListener("sizemodechange", () => {
    const minimised = window.windowState === window.STATE_MINIMIZED;
    for (const w of aerisWindows()) {
      if (minimised && w.windowState !== w.STATE_MINIMIZED) { w.aquarisHid = true; w.minimize(); }
      if (!minimised && w.aquarisHid) { w.aquarisHid = false; w.restore(); }
    }
  });
  addEventListener("unload", () => { for (const w of aerisWindows()) w.close(); });
  // Keep the dock up to date as Aeris windows open, close, or change page
  let seen = "";
  setInterval(() => {
    const now = aerisWindows().map(w => aerisTitle(w) + (aerisFront(w) ? "*" : "") + w.windowState).join("|");
    if (now !== seen) { seen = now; drawDock(); drawTopApp(); }
  }, 600);
}

// Keyboard shortcuts for the Aeris window in front
document.addEventListener("keydown", e => {
  const win = activeWin();
  if (!win?.toolbar || !isFront(win)) return;
  const v = win.view, ctrl = e.ctrlKey || e.metaKey;
  let done = true;
  if (e.ctrlKey && e.key === "Tab" && win.tabs?.length > 1) stepTabSwitch(win, e.shiftKey ? -1 : 1);
  else if (ctrl && e.key.toLowerCase() === "l") win.url.focus();
  else if (e.key === "F5" || (ctrl && e.key.toLowerCase() === "r")) v?.reload();
  else if (e.altKey && e.key === "ArrowLeft" && v) viewBack(v);
  else if (e.altKey && e.key === "ArrowRight" && v) viewFwd(v);
  else if (e.altKey && e.key === "Home" && v) loadView(v, win.app.url);
  else done = false;
  if (done) e.preventDefault();
});

// ================= Links that open a new window =================
// When a page in an app opens something "in a new window" (a Canva design, a Gmail attachment), it
// opens in that app's own window instead, replacing what was there. Pop-up windows (like sign-in
// windows) aren't asked here; they stay pop-ups.

function viewWindow(view) {
  return wins.find(w => w.view === view);
}
// ----- Where a link goes -----
// A link that opens a new window from an app goes:
//   1. to the same app, if it's the same website (a Canva project from Canva);
//   2. to another app, if you have its website as an app (a Zoom link from your school's app → Zoom);
//   3. to a little pop-up window, if the site opened a pop-up (sign-in windows need to stay linked);
//   4. otherwise to Aeris.
// Websites that share one address (google.com: Gmail, Docs, YouTube's sign-in…) only match an app
// with exactly the same address, so a Docs link from Gmail opens Docs.
const SHARED_SITES = new Set(["google.com", "microsoft.com", "live.com", "office.com", "apple.com", "amazon.com", "yahoo.com", "github.io", "vercel.app", "netlify.app", "web.app", "pages.dev"]);
const siteOf = host => { const p = host.split("."); const two = p.slice(-2).join("."); return p.length > 2 && /^(co|com|org|net|ac|gov|edu)\.[a-z]{2}$/.test(two) ? p.slice(-3).join(".") : two; };
const hostOf = url => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname.replace(/^www\./, "") : ""; } catch { return ""; } };
function appForUrl(url) {
  const host = hostOf(url);
  if (!host) return null;
  const apps = allApps().filter(a => hostOf(a.url));
  const exact = apps.find(a => hostOf(a.url) === host);
  if (exact) return exact;
  const site = siteOf(host);
  return SHARED_SITES.has(site) ? null : apps.find(a => siteOf(hostOf(a.url)) === site) || null;
}
function sameSite(url, appUrl) {
  const a = hostOf(url), b = hostOf(appUrl);
  return !!a && (a === b || (siteOf(a) === siteOf(b) && !SHARED_SITES.has(siteOf(a))));
}
// Which window a link from `from` should land in (null = Aeris)
function linkTarget(from, url, popup) {
  if (!url || /^about:/.test(url)) return from;                       // a blank window the site fills in itself
  if (sameSite(url, from.app.url) || hostOf(url) === hostOf(viewUrl(from.view))) return from;
  const app = appForUrl(url);
  if (app) return wins.find(w => w.app.id === app.id && w.kind === "app") || openApp(app);
  if (popup) return openApp({ id: "popup-" + Date.now(), name: hostOf(url) || "Pop-up", url: "about:blank", color: "#6b7a8f", ui: "globe", space: from.app.space, size: [520, 660] });
  return null;
}
function openFromApp(uri, params, skipLoad, where) {
  const from = viewWindow(params?.openerBrowser);
  const url = uri?.spec || "";
  if (!from || from.kind !== "app") {
    if (url) openInAeris([url]);
    return null;
  }
  const win = linkTarget(from, url, where === Ci.nsIBrowserDOMWindow.OPEN_NEWWINDOW);
  if (!win) { openInAeris([url]); return null; }
  const opener = params.openerBrowser;
  const v = makeView(url || "about:blank", win.app.space || mySpace());
  v.setAttribute("remoteType", opener.remoteType || "web");
  if (params.openWindowInfo) v.openWindowInfo = params.openWindowInfo;
  win.view.replaceWith(v);
  win.view = v;
  win.loadedOnce = true;
  cover(win, null);
  if (!skipLoad && uri) v.loadURI(uri, { triggeringPrincipal: params.triggeringPrincipal || ALL_PRINCIPAL(), referrerInfo: params.referrerInfo });
  restore(win);
  focusWin(win);
  // A pop-up that closes itself (sign-in done) takes its window with it
  if (win.app.id.startsWith("popup-")) {
    const watch = setInterval(() => { if (!wins.includes(win)) return clearInterval(watch); if (!v.browsingContext || v.browsingContext.closed) { clearInterval(watch); closeWin(win); } }, 1000);
  }
  return v;
}
if (inChrome) {
  window.browserDOMWindow = {
    QueryInterface: ChromeUtils.generateQI(["nsIBrowserDOMWindow"]),
    createContentWindowInFrame: (uri, params, where) => openFromApp(uri, params, true, where),
    openURIInFrame: (uri, params, where) => openFromApp(uri, params, false, where),
    createContentWindow: () => null,
    openURI(uri) { if (uri) openInAeris([uri.spec]); return null; },
    canClose: () => true,
    get tabCount() { return 1; }
  };
}

// ================= Right-click menus on web pages =================
// When you right-click a page in an app (or Aeris), the engine asks this window to show its menu;
// Aquaris draws its own: page, link, picture, selected text and text-box choices.

const clipboard = text => Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(text);
// The picture's bytes, fetched with the page's cookies (so pictures behind a sign-in still work)
// The picture's bytes, fetched the way the page itself would: as that page (its account's cookies,
// its referrer), so pictures behind a sign-in and blob: pictures made by the page work too.
// data: the right-click info from the page (it has the page's principal); without it (checks),
// it's fetched as Aquaris.
async function pictureBytes(url, data) {
  const { NetUtil } = ChromeUtils.importESModule("resource://gre/modules/NetUtil.sys.mjs");
  const principal = data?.principal || Services.scriptSecurityManager.getSystemPrincipal();
  const ch = NetUtil.newChannel({ uri: url, loadingPrincipal: principal, securityFlags: Ci.nsILoadInfo.SEC_ALLOW_CROSS_ORIGIN_SEC_CONTEXT_IS_NULL, contentPolicyType: Ci.nsIContentPolicy.TYPE_IMAGE });
  try { if (data?.referrerInfo && ch instanceof Ci.nsIHttpChannel) ch.referrerInfo = data.referrerInfo; } catch {}
  try { if (data?.cookieJarSettings) ch.loadInfo.cookieJarSettings = data.cookieJarSettings; } catch {}
  const buf = await new Promise((resolve, reject) => NetUtil.asyncFetch(ch, (stream, status) => {
    try {
      if (!Components.isSuccessCode(status)) throw new Error("the picture couldn't be loaded");
      if (ch instanceof Ci.nsIHttpChannel && !ch.requestSucceeded) throw new Error(`the site said ${ch.responseStatus}`);
      resolve(NetUtil.readInputStream(stream, stream.available()));
    } catch (e) { reject(e); }
  }));
  if (!buf.byteLength) throw new Error("the picture is empty");
  return { buf, type: (ch.contentType || data?.contentType || "").split(";")[0] };
}
async function copyPicture(url, data) {
  try {
    const { buf, type } = await pictureBytes(url, data);
    const img = Cc["@mozilla.org/image/tools;1"].getService(Ci.imgITools).decodeImageFromArrayBuffer(buf, type || "image/png");
    const t = Cc["@mozilla.org/widget/transferable;1"].createInstance(Ci.nsITransferable);
    t.init(null);
    t.addDataFlavor("application/x-moz-nativeimage");
    t.setTransferData("application/x-moz-nativeimage", img);
    Services.clipboard.setData(t, null, Ci.nsIClipboard.kGlobalClipboard);
    toast({ title: "Picture copied", body: "Paste it into any app." });
  } catch (e) { toast({ title: "Couldn't copy the picture", body: e.message || String(e) }); }
}
const PIC_TYPES = { "image/png": "png", "image/jpeg": "jpg", "image/gif": "gif", "image/webp": "webp", "image/avif": "avif", "image/svg+xml": "svg", "image/bmp": "bmp", "image/x-icon": "ico" };
async function savePicture(url, data) {
  try {
    const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
    const { buf, type } = await pictureBytes(url, data);
    // a tidy file name: the last part of the address, with the right ending
    let name = "picture";
    try { name = decodeURIComponent(new URL(url).pathname.split("/").pop() || "") || name; } catch {}
    name = name.replace(/[\\/:*?"<>|\x00-\x1f]/g, "_").slice(0, 80);
    const ext = PIC_TYPES[type] || (name.match(/\.(\w{2,5})$/)?.[1]) || "png";
    const base = name.replace(/\.\w{2,5}$/, "") || "picture";
    const dir = await Downloads.getPreferredDownloadsDirectory();
    let path = PathUtils.join(dir, `${base}.${ext}`);
    for (let n = 2; await IOUtils.exists(path); n++) path = PathUtils.join(dir, `${base} (${n}).${ext}`);
    await IOUtils.write(path, new Uint8Array(buf));
    toast({ title: "Picture saved", body: `Downloads → ${PathUtils.filename(path)}` });
  } catch (e) { toast({ title: "Couldn't save the picture", body: e.message || String(e) }); }
}

function webMenu() {
  const data = window.nsContextMenu.contentData;
  if (!data) return;
  const { context: c, browser: view, actor } = data;
  const win = wins.find(w => w.view === view || w.drawer === view || w.tabs?.includes(view));   // a background tab counts too
  const sel = (data.selectionInfo?.fullText || "").trim();
  const items = [];
  const short = s => (s.length > 24 ? s.slice(0, 24) + "…" : s);
  if (c.onLink && c.linkURL) {
    const u = c.linkURL, tabbed = win?.tabs && win.tabStrip && win.app.browser && win.drawer !== view;   // Aerlite and MeridiLite
    if (tabbed) {
      items.push(["Open link in new tab", () => newTab(win, u, { after: view, background: true })],
        ["Open link in new window", () => (win.app.id === "meridian" ? openApp(Object.defineProperty({ ...win.app }, "url", { value: u }), { newWindow: true }) : newAerisWin(u))],
        ["Open link on a new desktop", () => openLinkOnNewDesktop(u)],
        ["Open link in new tab group", () => { const v = newTab(win, u, { after: view, background: true, sameGroup: false }); newGroup(win, [v]); }],
        null);
    } else if (!win?.app.browser) items.push([`Open link in ${browserName()}`, () => openInAeris([u])]);
    items.push(["Open link here", () => loadView(view, u)]);
    items.push(["Copy link", () => clipboard(u)], null);
  }
  // A picture, or (on sites that paint pictures as backgrounds) the background picture
  const picUrl = c.onImage && c.mediaURL ? c.mediaURL : c.hasBGImage && c.bgImageURL ? c.bgImageURL : "";
  if (picUrl) {
    items.push(["Save picture to Downloads", () => savePicture(picUrl, data)], ["Copy picture", () => copyPicture(picUrl, data)],
      [`Open picture in ${browserName()}`, () => openInAeris([picUrl])], ["Copy picture link", () => clipboard(picUrl)], null);
  }
  if (c.onEditable) {
    items.push(["Cut", () => windowUtils.sendContentCommandEvent("cut")], ["Copy", () => windowUtils.sendContentCommandEvent("copy")],
      ["Paste", () => windowUtils.sendContentCommandEvent("paste")], null);
  } else if (sel) {
    items.push(["Copy", () => clipboard(sel)], [`Search ${browserName()} for “${short(sel)}”`, () => openInAeris([webSearchUrl(sel)])], null);
  }
  if (!c.onLink && !c.onImage && !c.onEditable && !sel) {
    items.push(["Back", () => viewBack(view)], ["Forward", () => viewFwd(view)], ["Reload", () => view.reload()], null);
    if (win && !win.app.browser && view === win.view) items.push([`Open this page in ${browserName()}`, () => openInAeris([viewUrl(view)])]);
    items.push(["Copy page address", () => clipboard(viewUrl(view))]);
    if (win?.app.browser && AERIS_PANEL) items.push(null, ["Customize Aeris…", () => toggleCustomize(win)]);
  }
  for (const hook of pageMenuHooks) hook(items, c, view);
  while (items.length && !items[items.length - 1]) items.pop();
  const x = (c.screenXDevPx / devicePixelRatio) - mozInnerScreenX, y = (c.screenYDevPx / devicePixelRatio) - mozInnerScreenY;
  showMenu({ clientX: x, clientY: y }, items);
  // Tell the page when the menu goes away
  const done = () => { try { actor.hiding(); } catch {} };
  new MutationObserver((_, obs) => { if ($("#menu").hidden) { obs.disconnect(); done(); } }).observe($("#menu"), { attributes: true, attributeFilter: ["hidden"] });
}
if (inChrome) {
  // What the engine looks for in a window to show a page's right-click menu
  window.nsContextMenu = { contentData: null };
  const hook = html("div");
  hook.id = "contentAreaContextMenu";
  hook.hidden = true;
  hook.openPopupAtScreen = () => setTimeout(webMenu, 0);
  document.body.append(hook);
}

// ================= Permissions =================
// When an app wants the camera, the microphone, notifications or your location, Aquaris asks you
// in that app's window. "Remember" keeps the answer for that website.

const PERMISSION_WORDS = {
  camera: "camera", microphone: "microphone", "desktop-notification": "send you notifications",
  geolocation: "know your location", "persistent-storage": "keep its data on this computer",
  "screen-wake-lock": "keep the screen on", midi: "use MIDI devices", "storage-access": "use its cookies here"
};
const siteName = principal => { try { return principal.host || principal.origin; } catch { return "This site"; } };

function askPermission(view, request) {
  const win = wins.find(w => w.view === view);
  const { perms } = Services;
  // Notifications, location and the rest
  if (request instanceof Ci.nsIContentPermissionRequest) {
    const types = request.types.QueryInterface(Ci.nsIArray);
    const type = types.length === 1 ? types.queryElementAt(0, Ci.nsIContentPermissionType).type : null;
    if (!type) return request.cancel();
    const stored = perms.testExactPermissionFromPrincipal(request.principal, type);
    if (stored === perms.ALLOW_ACTION) return request.allow();
    if (stored === perms.DENY_ACTION) return request.cancel();
    const want = PERMISSION_WORDS[type] || `use "${type}"`;
    return showAsk(win, `${siteName(request.principal)} wants to ${want}`, (allowed, remember) => {
      if (remember) perms.addFromPrincipal(request.principal, type, allowed ? perms.ALLOW_ACTION : perms.DENY_ACTION);
      allowed ? request.allow() : request.cancel();
    });
  }
  // Camera and microphone
  const send = (message, data = {}) => view.sendMessageToActor(message, { callID: request.callID, windowID: request.windowID, ...data }, "WebRTC");
  const types = request.requestTypes || [];
  if (types.some(t => !["Camera", "Microphone", "AudioCapture"].includes(t))) return send("webrtc:Deny"); // (sharing the screen isn't ready yet)
  const audio = request.audioInputDevices || request.audioDevices || [];
  const video = request.videoInputDevices || request.videoDevices || [];
  const principal = Services.scriptSecurityManager.createContentPrincipalFromOrigin(request.origin);
  const need = [...(video.length ? ["camera"] : []), ...(audio.length ? ["microphone"] : [])];
  const allow = () => {
    const devices = [];
    if (audio.length) devices.push(audio[0].deviceIndex);
    if (video.length) {
      perms.addFromPrincipal(principal, "MediaManagerVideo", perms.ALLOW_ACTION, perms.EXPIRE_SESSION);
      devices.push(video[0].deviceIndex);
    }
    send("webrtc:Allow", { devices });
  };
  const stored = need.map(n => perms.testExactPermissionFromPrincipal(principal, n));
  if (need.length && stored.every(s => s === perms.ALLOW_ACTION)) return allow();
  if (!need.length || stored.some(s => s === perms.DENY_ACTION)) return send("webrtc:Deny");
  showAsk(win, `${siteName(principal)} wants to use your ${need.join(" and ")}`, (allowed, remember) => {
    if (remember) for (const n of need) perms.addFromPrincipal(principal, n, allowed ? perms.ALLOW_ACTION : perms.DENY_ACTION);
    allowed ? allow() : send("webrtc:Deny");
  });
}

// A small question card inside the app's window (or in the middle of the desktop)
function showAsk(win, text, answer) {
  if (win) restore(win);
  const box = html("div", "ask");
  setHTML(box, `<div class="ask-card" role="alertdialog">
      <b class="ask-text"></b>
      <label class="ask-remember"><input type="checkbox" checked> Remember for this site</label>
      <div class="ask-buttons"><button class="btn" data-a="block">Block</button><button class="btn primary" data-a="allow">Allow</button></div>
    </div>`);
  box.querySelector(".ask-text").textContent = text;
  box.addEventListener("click", e => {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (!a) return;
    box.remove();
    answer(a === "allow", box.querySelector("input").checked);
  });
  (win ? win.body : $("#desktop")).append(box);
  box.querySelector('[data-a="allow"]').focus();
}

// Loading covers on apps disappear once the app has loaded
setInterval(() => {
  for (const w of wins) {
    if (w.kind === "app" && w.view && inChrome && !w.loadedOnce && !viewLoading(w.view) && viewUrl(w.view) !== "about:blank") {
      w.loadedOnce = true;
      cover(w, null);
    }
  }
}, 500);

// ================= Dock =================

function dockItem(app, label) {
  const b = html("button", "dock-item");
  b.append(tile(app));
  b.dataset.label = label || app.name;
  b.setAttribute("aria-label", label || app.name);
  return b;
}

function drawDock() {
  const bar = $("#dockApps");
  if (!bar) return;
  setTimeout(() => typeof paintBadges === "function" && paintBadges(), 0);
  bar.textContent = "";
  // The browsers first: your default one, then the other if you have it too
  for (const bApp of dockBrowsers()) {
  if (bApp.id === "meridian") {
    if (browserPinned("meridian") || wins.some(w => w.app.id === "meridian" && w.kind === "app")) bar.append(meridianDockItem());
    continue;
  }
  const aw = aerisWindows();
  if (!browserPinned(bApp.id) && !aw.length && !(aerisInside() && wins.some(w => w.app.id === "aeris" && w.kind === "app"))) continue;
  const ab = dockItem(AERIS_APP, aw.length ? aerisTitle(aw[aw.length - 1]) : AERIS_APP.name);
  ab.dataset.app = "aeris";
  ab.classList.toggle("running", aw.length > 0);
  ab.classList.toggle("front", aw.some(aerisFront));
  ab.addEventListener("click", showOrOpenAeris);
  ab.addEventListener("contextmenu", e => {
    e.preventDefault();
    showMenu(e, [["New Aeris window", () => openAerisWindow()], ...(aw.length ? [null] : []), ...aw.map(w => [aerisTitle(w), () => showAeris(w)]), ...(aw.length ? [null, ["Close Aeris", () => aw.forEach(w => w.close())]] : []), null, browserPinItem(bApp.id)]);
  });
  // In the iPad app, Aeris is a window inside Aquaris: its dock icon shows and switches that window
  const shellAeris = aerisInside() ? wins.find(w => w.app.id === "aeris" && w.kind === "app") : null;
  if (aerisInside()) {
    ab.classList.toggle("running", !!shellAeris);
    ab.classList.toggle("front", !!shellAeris && isFront(shellAeris));
    const fresh = ab.cloneNode(true);       // without the computer version's click and menu
    fresh.addEventListener("click", () => (!shellAeris ? openApp(AERIS_APP) : isFront(shellAeris) ? minimise(shellAeris) : restore(shellAeris)));
    fresh.addEventListener("contextmenu", e => {
      e.preventDefault();
      const full = inChrome ? [null, ["Open the full Aeris (own window)", () => openAerisWindow()]] : [];
      showMenu(e, [...(shellAeris ? [["New tab", () => { restore(shellAeris); newTab(shellAeris); }], ...full, null, ["Close Aeris", () => closeWin(shellAeris)]] : [["Open Aeris", () => openApp(AERIS_APP)], ...full]), null, browserPinItem(bApp.id)]);
    });
    bar.append(fresh);
  } else bar.append(ab);
  }
  const apps = settings.aquarisPinned.filter(id => id !== "aeris" && id !== "meridian").map(appById).filter(Boolean);
  for (const w of wins) if ((w.kind === "app" || w.kind === "own") && w.app.id !== "aeris" && w.app.id !== "meridian" && !apps.some(a => a.id === w.app.id)) apps.push(w.app);
  // PC games show while they're running (pinned ones always)
  for (const a of typeof pcRunningApps === "function" ? pcRunningApps() : []) if (!apps.some(x => x.id === a.id)) apps.push(a);
  for (const app of apps) {
    const all = appWindows(app.id), win = all[0];
    const b = dockItem(app, app.name + (win?.napped ? " (napping)" : ""));
    b.dataset.app = app.id;
    if (all.length > 1) b.dataset.count = Math.min(all.length, 3);
    if (settings.aquarisPinned.includes(app.id)) b.dataset.pinned = "1";
    b.classList.toggle("running", !!win || (!!app.pcGame && pcGameRunning(app.id)));
    b.classList.toggle("front", all.some(isFront) || (!!app.pcGame && pcGameFront(app.id)));
    b.classList.toggle("napping", !!win?.napped);
    b.addEventListener("click", e => {
      // Ctrl/Shift+click (or the middle button): a new window
      if (e.ctrlKey || e.shiftKey || e.metaKey) return openApp(app, { newWindow: true });
      if (!win) return openApp(app);
      // the app is in front: tuck it away; otherwise bring back its last window
      const front = all.find(isFront);
      front ? minimise(front) : restore(win);
    });
    b.addEventListener("auxclick", e => { if (e.button === 1) { e.preventDefault(); openApp(app, { newWindow: true }); } });
    b.addEventListener("contextmenu", e => { e.preventDefault(); appMenu(e, app, win); });
    bar.append(b);
  }
  for (const w of wins.filter(w => w.kind === "native")) {
    const b = dockItem(w.app, w.app.name);
    b.dataset.app = w.app.id;
    b.classList.add("running");
    b.classList.toggle("front", isFront(w));
    b.addEventListener("click", () => (isFront(w) ? minimise(w) : restore(w)));
    bar.append(b);
  }
}

function appMenu(e, app, win) {
  win ??= wins.find(w => w.app.id === app.id && w.kind !== "native");
  const pinned = settings.aquarisPinned.includes(app.id);
  const awake = settings.aquarisAwake.includes(app.id);
  const onDesktop = !settings.aquarisHidden.includes(app.id);
  const items = [[win ? "Show" : "Open", () => openApp(app)]];
  if (app.id !== "aeris" && !app.pcGame && (app.own || app.url)) items.push(["New window", () => openApp(app, { newWindow: true })]);
  const several = appWindows(app.id);
  if (several.length > 1) items.push(null, ...several.map((w, i) => [`${w.app.name} ${i + 1}${w.state.startsWith("min") ? " (hidden)" : ""}`, () => restore(w)]));
  if (app.url && app.id !== "aeris" && !onWeb) items.push([`Open in ${browserName()}`, () => openInAeris([app.url])]);
  items.push(null, [onDesktop ? "Remove app" : "Show on desktop", () => save({ aquarisHidden: onDesktop ? [...settings.aquarisHidden, app.id] : settings.aquarisHidden.filter(i => i !== app.id) })]);
  const inFolder = folderOf(app.id), others = appFolders().filter(f => f !== inFolder);
  if (inFolder) items.push([`Take out of "${inFolder.name}"`, () => removeFromFolder(app.id)]);
  if (others.length) items.push(["Put in a folder…", () => showMenu(e, others.map(f => [f.name, () => addToFolder(app.id, f)]))]);
  if (app.id !== "aeris") items.push([pinned ? "Remove from the dock" : "Keep in the dock", () => save({ aquarisPinned: pinned ? settings.aquarisPinned.filter(i => i !== app.id) : [...settings.aquarisPinned, app.id] })]);
  if (app.url && !app.music && (!onWeb || app.frame)) items.push([awake ? "Let it nap when hidden" : "Never nap this app", () => save({ aquarisAwake: awake ? settings.aquarisAwake.filter(i => i !== app.id) : [...settings.aquarisAwake, app.id] })]);
  if (win && !win.napped) items.push(["Nap now", () => { if (!win.state.startsWith("min")) minimise(win); nap(win); }]);
  if (settings.aquarisApps.some(a => a.id === app.id)) items.push(null, ["Change name or icon", () => openAddApp(settings.aquarisApps.find(a => a.id === app.id))], ["Delete app", () => removeApp(app)]);
  else if ((app.id !== "aeris" || inChrome) && app.id !== "aquaapps" && !app.pcGame) items.push(null, ["Delete app", () => uninstall(app)]);
  for (const hook of appMenuHooks) hook(items, app, win);
  if (win) items.push(null, ["Close", () => closeWin(win)]);
  showMenu(e, items);
}

// A symbol for a menu row, picked from its words (Aquaris Sea shows them; the other looks hide them)
const MENU_ICONS = [[/wallpaper/i, "image"], [/personalise|colour/i, "brush"], [/settings/i, "gear"], [/about/i, "info"], [/aqua store/i, "store"],
  [/shut down/i, "power"], [/restart|reload|refresh/i, "reload"], [/sleep|nap/i, "moon"], [/lock/i, "lock"], [/switch account/i, "home"], [/force quit/i, "close"],
  [/what's new/i, "star"], [/tour/i, "play"], [/keyboard/i, "keyboard"], [/recent/i, "clock"], [/task manager/i, "chip"],
  [/hide|show desktop|show the desktop|show all|bring windows/i, "view"], [/line up|sort/i, "grid"], [/delete|remove|close aeris|trash/i, "trash"], [/^close/i, "close"],
  [/rename|change name/i, "rename"], [/copy/i, "copy"], [/paste/i, "paste"], [/cut\b/i, "cut"], [/folder/i, "folder"], [/add an app|new window|new tab|add/i, "plus"],
  [/open/i, "out"], [/dock/i, "columns"], [/pin/i, "star"], [/download|save/i, "down"]];
const menuIcon = label => (MENU_ICONS.find(([re]) => re.test(label)) || [])[1];
function showMenu(e, items) {
  const m = $("#menu");
  m.textContent = "";
  for (const it of items) {
    if (!it) { m.append(html("hr")); continue; }
    const b = html("button", "", it[0]);
    const ic = menuIcon(it[0]);
    if (ic) b.insertAdjacentHTML("afterbegin", icon(ic, "i mi-ic"));
    b.addEventListener("click", () => { m.hidden = true; it[1](); });
    m.append(b);
  }
  m.hidden = false;
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(6, Math.min(e.clientX, innerWidth - r.width - 6)) + "px";
  m.style.top = Math.max(6, Math.min(e.clientY, innerHeight - r.height - 6)) + "px";
}

// Right-click the dock (not an app): dock settings, task manager, show the desktop
$("#dock").addEventListener("contextmenu", e => {
  if (e.target.closest("#dockApps .dock-item")) return;
  e.preventDefault();
  const anyOpen = wins.some(w => !w.state.startsWith("min"));
  showMenu(e, [
    ["Task manager", () => toggleOverlay("#tasks", true)],
    [anyOpen ? "Show the desktop" : "Bring windows back", () => {
      const open = wins.filter(w => !w.state.startsWith("min"));
      if (open.length) { showDesktopPeek = open; open.forEach(minimise); }
      else { showDesktopPeek.filter(w => wins.includes(w)).forEach(restore); showDesktopPeek = []; }
    }],
    null,
    ["Put the dock on the left", () => save({ aquarisDockSide: "left" })],
    ["Put the dock at the bottom", () => save({ aquarisDockSide: "bottom" })],
    ["Put the dock on the right", () => save({ aquarisDockSide: "right" })],
    null,
    ["Dock and desktop settings…", () => openSystem("settings")]
  ]);
});
let showDesktopPeek = [];

// ================= Top bar =================

// ================= Menu bar (like a Mac's) =================
// The drop is the Aquaris menu; next to it, the app in front's name and its File, Edit, View, Window
// and Help menus. Once a menu is open, pointing at another title opens that one.

function frontTarget() {
  if (aerisWindows().some(aerisFront)) return { kind: "aeris", name: "Aeris" };
  const w = activeWin();
  return w && w.el.classList.contains("active") ? { kind: "win", win: w, name: w.app.name } : { kind: "desktop", name: "Desktop" };
}
let menuKey = "";
function drawTopApp() {
  const f = frontTarget();
  const key = f.kind + ":" + f.name;
  $("#tbApp").textContent = f.name;
  if (key === menuKey) return;
  menuKey = key;
  const bar = $("#tbMenus");
  bar.textContent = "";
  for (const [title, cls] of [[f.name, "tb-appname"], ["File"], ["Edit"], ["View"], ["Window"], ["Help"]]) {
    const b = html("button", "tb-btn tb-menu" + (cls ? " " + cls : ""), title);
    b.dataset.menu = title === f.name ? "app" : title.toLowerCase();
    bar.append(b);
  }
}
const ctrl = k => (onMac ? `⌘${k}` : `Ctrl+${k}`);
// What the focused web page (or Aquaris page) should do for Edit commands
function editCommand(cmd) {
  const f = frontTarget();
  const view = f.win?.view;
  if (view && inChrome) { view.focus(); windowUtils.sendContentCommandEvent(cmd); return; }
  document.execCommand(cmd === "selectAll" ? "selectAll" : cmd);
}
function zoom(step) {
  const v = frontTarget().win?.view;
  if (!v?.browsingContext) return;
  v.browsingContext.fullZoom = step === 0 ? 1 : Math.max(0.3, Math.min(3, Math.round((v.browsingContext.fullZoom + step) * 10) / 10));
}
function menuItems(name) {
  const f = frontTarget(), w = f.win;
  const aeris = aerisWindows().pop();
  const recent = settings.aquarisRecent.map(appById).filter(Boolean).slice(0, 5);
  const close = () => (f.kind === "aeris" ? aeris?.close() : w && closeWin(w));
  const minimiseFront = () => (f.kind === "aeris" ? aeris?.minimize() : w && minimise(w));
  switch (name) {
    case "aquaris": return [
      ["About This Aquaris", () => openSystem("about")],
      null,
      ["System Settings…", () => openSystem("settings")],
      ["Aqua Store…", () => openApp(appById("aquaapps"))],
      null,
      ...(recent.length ? [["Recent Apps", null], ...recent.map(a => ["   " + a.name, () => openApp(a)])] : []),
      ...(recent.length ? [null] : []),
      ["Force Quit…", () => toggleOverlay("#tasks", true), "Ctrl+Alt+Esc"],
      null,
      ["Nap All Apps", () => { for (const x of wins.filter(x => x.kind === "app" && !x.app.music)) nap(x); updateRam(); }],
      ["Lock Screen", lockScreen, "Ctrl+Alt+L"],
      ["Switch Account…", () => lockScreen({ pick: true })],
      null,
      ["Sleep", sleepAquaris],
      ["Restart Aquaris", restartAquaris],
      ["Shut Down…", async () => { if (await askYes($("#desktop"), "Shut down Aquaris?")) shutDown(); }]
    ];
    case "app": return f.kind === "desktop" ? [
      ["About Aquaris", () => openSystem("about")],
      ["What's New", () => typeof showWhatsNew === "function" && showWhatsNew()],
      ["Take the Tour", () => typeof startWelcome === "function" && startWelcome(6)],
      ["Keyboard shortcuts", () => typeof showKeyCard === "function" && showKeyCard()],
      null,
      ["Settings…", () => openSystem("settings"), "Ctrl+,"],
      ["Show Desktop Icons", () => save({ aquarisDesktopIcons: !settings.aquarisDesktopIcons }), settings.aquarisDesktopIcons ? "✓" : ""],
      null,
      ["Hide All Windows", () => wins.filter(x => !x.state.startsWith("min")).forEach(minimise)]
    ] : [
      [`About ${f.name}`, () => alertIn($("#desktop"), `${f.name}${w?.app.about ? " — " + w.app.about : ""}${w?.app.url ? "\n" + w.app.url : ""}`)],
      null,
      [`Hide ${f.name}`, minimiseFront, ctrl("H")],
      ["Hide Others", () => wins.filter(x => x !== w && !x.state.startsWith("min")).forEach(minimise)],
      ["Show All", () => wins.filter(x => x.state.startsWith("min")).forEach(restore)],
      null,
      [`Quit ${f.name}`, close, ctrl("Q")]
    ];
    case "file": return [
      ["Spotlight…", () => toggleOverlay("#spotlight", true), "Ctrl+Space"],
      ["All Apps", () => toggleOverlay("#launcher", true)],
      ["Add an App…", () => openSystem("add")],
      null,
      ...(w?.view ? [["Reload Page", () => w.view.reload(), ctrl("R")], [`Open in ${browserName()}`, () => openInAeris([viewUrl(w.view)])], null] : []),
      ...(f.kind === "aeris" ? [["New Aeris Window", () => openAerisWindow(), ctrl("N")], null] : []),
      ["Open Files", () => openApp(appById("files"))],
      null,
      ["Close Window", close, ctrl("W")]
    ];
    case "edit": return [
      ["Undo", () => editCommand("undo"), ctrl("Z")],
      ["Redo", () => editCommand("redo"), ctrl("Y")],
      null,
      ["Cut", () => editCommand("cut"), ctrl("X")],
      ["Copy", () => editCommand("copy"), ctrl("C")],
      ["Paste", () => editCommand("paste"), ctrl("V")],
      ["Select All", () => editCommand("selectAll"), ctrl("A")]
    ];
    case "view": return [
      ["Zoom In", () => zoom(0.1), ctrl("+")],
      ["Zoom Out", () => zoom(-0.1), ctrl("-")],
      ["Actual Size", () => zoom(0), ctrl("0")],
      null,
      [isFullscreen() ? "Exit Full Screen" : "Enter Full Screen", toggleFullscreen, "F11"],
      [settings.aquarisDesktopIcons ? "Hide Desktop Icons" : "Show Desktop Icons", () => save({ aquarisDesktopIcons: !settings.aquarisDesktopIcons })]
    ];
    case "window": return [
      ["Minimise", minimiseFront, ctrl("M")],
      ["Zoom", () => (w ? maximise(w) : aeris && (aeris.windowState === aeris.STATE_MAXIMIZED ? aeris.restore() : aeris.maximize()))],
      ["Tile Window to Left of Screen", () => w && splitScreen(w, "left")],
      ["Tile Window to Right of Screen", () => w && splitScreen(w, "right")],
      null,
      ["Bring All to Front", () => wins.forEach(restore)],
      ...(wins.length || aerisWindows().length ? [null] : []),
      ...wins.map(x => [(x === w ? "✓ " : "   ") + x.name.textContent, () => restore(x)]),
      ...aerisWindows().map(x => ["   " + aerisTitle(x), () => showAeris(x)])
    ];
    case "help": return [
      ["Aquaris Tips", () => openSystem("about")],
      ["Search the Web for Help…", () => { toggleOverlay("#spotlight", true); }]
    ];
  }
  return [];
}
let mbOpen = null;
function openMenuBar(button) {
  const m = $("#mbMenu");
  const name = button.dataset.menu || "aquaris";
  m.textContent = "";
  for (const it of menuItems(name)) {
    if (!it) { m.append(html("hr")); continue; }
    const [label, fn, keys] = it;
    const b = html("button", fn ? "" : "mb-head");
    const ic = fn && menuIcon(label);
    if (ic) b.insertAdjacentHTML("afterbegin", icon(ic, "i mi-ic"));
    b.append(html("span", "", label.trim()));
    if (label.startsWith("   ")) b.classList.add("mb-sub");
    if (keys) b.append(html("kbd", "", keys));
    if (fn) b.addEventListener("click", () => { closeMenuBar(); fn(); });
    else b.disabled = true;
    m.append(b);
  }
  const r = button.getBoundingClientRect();
  m.hidden = false;
  m.style.left = Math.min(r.left, innerWidth - m.offsetWidth - 6) + "px";
  m.style.top = r.bottom + 2 + "px";
  document.querySelectorAll("#topbar .open").forEach(x => x.classList.remove("open"));
  button.classList.add("open");
  mbOpen = button;
}
function closeMenuBar() {
  $("#mbMenu").hidden = true;
  mbOpen?.classList.remove("open");
  mbOpen = null;
}
$("#topbar").addEventListener("click", e => {
  const b = e.target.closest("#tbLauncher, .tb-menu");
  if (!b) return;
  if (mbOpen === b) return closeMenuBar();
  closeOverlays();
  openMenuBar(b);
});
$("#topbar").addEventListener("mouseover", e => {
  const b = e.target.closest("#tbLauncher, .tb-menu");
  if (b && mbOpen && b !== mbOpen) openMenuBar(b);
});
document.addEventListener("pointerdown", e => { if (mbOpen && !e.target.closest("#mbMenu, #tbLauncher, .tb-menu")) closeMenuBar(); });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && mbOpen) closeMenuBar();
  if ((e.ctrlKey || e.metaKey) && e.altKey && e.key.toLowerCase() === "l") { e.preventDefault(); lockScreen(); }
  if (e.ctrlKey && e.altKey && e.key === "Escape") { e.preventDefault(); toggleOverlay("#tasks", true); }
});

// Lock screen: a curtain with the time, until you click or press a key
function lockScreen(opts) {
  if (typeof accountLock === "function") return accountLock(opts);
  const l = $("#lock");
  const draw = () => {
    const now = new Date();
    l.querySelector(".lock-time").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    l.querySelector(".lock-date").textContent = now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });
  };
  draw();
  const timer = setInterval(draw, 5000);
  l.hidden = false;
  const unlock = () => { l.hidden = true; clearInterval(timer); removeEventListener("keydown", unlock, true); };
  l.addEventListener("click", unlock, { once: true });
  setTimeout(() => addEventListener("keydown", unlock, true), 300);
}

// Status icons on the right: Wi-Fi, Bluetooth, battery, sound (from Windows, every half minute)
async function drawStatus() {
  if (!hasSystem) { for (const id of ["#tbWifi", "#tbBt", "#tbVol"]) $(id).hidden = true; return; }
  try {
    const soft = p => p.catch(() => null);
    const [r, now, vol, batt] = await Promise.all([soft(system("radios")).then(x => x || []), soft(system("wifiNow")).then(x => x || { state: "", ssid: "" }), soft(system("getVolume")), soft(system("battery"))]);
    $("#tbVol").hidden = !vol;
    const on = Object.fromEntries(r.map(x => [x.kind, x.state === "On"]));
    $("#tbWifi").hidden = !("WiFi" in on);
    $("#tbWifi").classList.toggle("off", !on.WiFi || now.state !== "connected");
    $("#tbWifi").title = on.WiFi ? (now.state === "connected" ? `Wi-Fi: ${now.ssid}` : "Wi-Fi: not connected") : "Wi-Fi is off";
    $("#tbBt").hidden = !("Bluetooth" in on);
    $("#tbBt").classList.toggle("off", !on.Bluetooth);
    if (vol) {
      setHTML($("#tbVol"), icon(vol.muted || vol.level === 0 ? "mute" : "speaker"));
      $("#tbVol").title = `Sound: ${vol.muted ? "muted" : vol.level + "%"}`;
    }
    $("#tbBattery").hidden = batt == null;
    if (batt) {
      $("#batteryText").textContent = batt.level + "%";
      $("#tbBattery").classList.toggle("charging", batt.charging);
      $("#tbBattery").style.setProperty("--batt", batt.level / 100);
    }
  } catch {}
}
$("#tbWifi").addEventListener("click", () => { toggleOverlay("#quick", true); qsPage("wifi"); });
$("#tbBt").addEventListener("click", () => { toggleOverlay("#quick", true); qsPage("bt"); });
$("#tbVol").addEventListener("click", () => toggleOverlay("#quick", true));
$("#tbBattery").addEventListener("click", () => toggleOverlay("#quick", true));
setInterval(drawStatus, 30000);

function tick() {
  const now = new Date();
  $("#clockTime").textContent = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  $("#clockDate").textContent = now.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" });
}
setInterval(tick, 5000);

let calMonth = null;
function drawCalendar() {
  const cal = $("#calendar");
  const today = new Date();
  calMonth ??= new Date(today.getFullYear(), today.getMonth(), 1);
  const y = calMonth.getFullYear(), m = calMonth.getMonth();
  setHTML(cal, `
    <div class="cal-head">
      <b></b>
      <span><button class="cal-nav" data-step="-1">${icon("left")}</button><button class="cal-nav" data-step="1">${icon("right")}</button></span>
    </div>
    <div class="cal-grid"></div>
    <p class="cal-today"></p>`);
  cal.querySelector(".cal-head b").textContent = calMonth.toLocaleDateString([], { month: "long", year: "numeric" });
  cal.querySelector(".cal-today").textContent = today.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const grid = cal.querySelector(".cal-grid");
  const first = (new Date(y, m, 1).getDay() + 6) % 7;
  for (const d of ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"]) grid.append(html("span", "cal-dow", d));
  for (let i = 0; i < first; i++) grid.append(html("span"));
  const days = new Date(y, m + 1, 0).getDate();
  for (let d = 1; d <= days; d++) {
    const s = html("span", "cal-day", String(d));
    if (d === today.getDate() && m === today.getMonth() && y === today.getFullYear()) s.classList.add("today");
    grid.append(s);
  }
  cal.querySelectorAll(".cal-nav").forEach(b => b.addEventListener("click", () => { calMonth = new Date(y, m + +b.dataset.step, 1); drawCalendar(); }));
}

// ================= Overlays: launcher, quick settings, calendar =================

const overlays = ["#launcher", "#spotlight", "#quick", "#calendar", "#menu", "#tasks", "#notifs", "#nowCard", "#mixer"];
function closeOverlays(except) {
  if (typeof closeFolder === "function") closeFolder();
  for (const s of overlays) if (s !== except) $(s).hidden = true;
  document.body.classList.toggle("launcher-open", except === "#launcher" && !$("#launcher").hidden);
}
function toggleOverlay(sel, open = $(sel).hidden) {
  closeOverlays(sel);
  $(sel).hidden = !open;
  document.body.classList.toggle("launcher-open", sel === "#launcher" && open);
  if (open && sel === "#launcher") { $("#lnSearch").value = ""; drawLauncher(); setTimeout(() => $("#lnSearch").focus(), 30); }
  if (open && sel === "#spotlight") { $("#spInput").value = ""; spotlight(""); setTimeout(() => $("#spInput").focus(), 20); }
  if (open && sel === "#quick") { qsPage("main"); drawQuick(); }
  if (open && sel === "#calendar") { calMonth = null; drawCalendar(); }
  if (open && sel === "#tasks") updateRam();
}

// (the drop opens the Aquaris menu: see "Menu bar")
$("#dockLauncher").addEventListener("click", () => toggleOverlay("#launcher"));
$("#tbQuick").addEventListener("click", () => toggleOverlay("#quick"));
$("#tbRam").addEventListener("click", () => toggleOverlay("#tasks"));
$("#tbClock").addEventListener("click", () => toggleOverlay("#calendar"));
$("#tbSearch").addEventListener("click", () => toggleOverlay("#spotlight"));
$("#launcher").addEventListener("pointerdown", e => { if (e.target === $("#launcher") || e.target === $("#lnApps") || e.target.classList.contains("lp-body")) toggleOverlay("#launcher", false); });
$("#spotlight").addEventListener("pointerdown", e => { if (e.target === $("#spotlight")) toggleOverlay("#spotlight", false); });
document.addEventListener("pointerdown", e => {
  if (!e.target.closest("#quick, #tbQuick")) $("#quick").hidden = true;
  if (!e.target.closest("#tasks, #tbRam, #menu")) $("#tasks").hidden = true;
  if (!e.target.closest("#calendar, #tbClock")) $("#calendar").hidden = true;
  if (!e.target.closest("#menu")) $("#menu").hidden = true;
});
// ================= The window switcher (Alt+Shift+T) =================
// Like Alt+Tab: hold Alt+Shift and press T. The window (or tab) you used just before is picked
// already; press T again for the next one, or use the arrow keys, or click one. Let go of Alt to
// switch to it; Esc closes the switcher.
const switcher = { open: false, items: [], index: 0, timer: 0 };
function switchItems() {
  const items = [];
  for (const w of wins) {
    if (w.kind === "native") continue;
    // Aeris in the iPad app: each tab is its own entry
    if (w.tabs?.length > 1) {
      for (const v of w.tabs) items.push({ app: w.app, title: viewTitle(v) || (isNewTab(viewUrl(v)) ? "New Tab" : viewUrl(v)), used: Math.max(+v.dataset.used || 0, w.view === v ? w.lastUsed || 0 : 0), go: () => { restore(w); switchTab(w, v); focusWin(w); } });
    } else {
      items.push({ app: w.app, title: w.name?.textContent || w.app.name, used: w.lastUsed || 0, go: () => { restore(w); focusWin(w); } });
    }
  }
  // The real Aeris windows on a computer
  for (const a of aerisWindows()) items.push({ app: AERIS_APP, title: aerisTitle(a), used: a.aquarisUsed || 0, go: () => showAeris(a) });
  if (typeof pcSwitcherItems === "function") items.push(...pcSwitcherItems());
  return items.sort((x, y) => y.used - x.used);
}
function drawSwitcher() {
  const list = $("#swList");
  list.textContent = "";
  switcher.items.forEach((it, i) => {
    const b = html("button", "sw-item" + (i === switcher.index ? " on" : ""));
    b.append(tile(it.app, "big"), html("span", "sw-name", it.app.name));
    b.title = it.title;
    b.addEventListener("click", () => { switcher.index = i; finishSwitch(true); });
    list.append(b);
  });
  $("#swTitle").textContent = switcher.items[switcher.index]?.title || "";
  list.children[switcher.index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function stepSwitch(step = 1, { gesture = false } = {}) {
  if (!switcher.open) {
    switcher.items = switchItems();
    if (!switcher.items.length) return;
    closeOverlays();
    switcher.open = true;
    switcher.index = Math.min(1, switcher.items.length - 1);   // the one used just before
    $("#switcher").hidden = false;
  } else {
    const n = switcher.items.length;
    switcher.index = (switcher.index + step + n) % n;
  }
  drawSwitcher();
  // Keyboards that don't tell us when Alt is let go (iPad websites): switch after a short pause
  clearTimeout(switcher.timer);
  if (inShell && !gesture) switcher.timer = setTimeout(() => finishSwitch(true), 1300);
}
function finishSwitch(go) {
  if (!switcher.open) return;
  clearTimeout(switcher.timer);
  switcher.open = false;
  $("#switcher").hidden = true;
  if (go) switcher.items[switcher.index]?.go();
}
const isSwitchKey = e => e.altKey && e.shiftKey && (e.code === "KeyT" || e.key.toLowerCase() === "t");
addEventListener("keydown", e => {
  if (isSwitchKey(e)) { e.preventDefault(); e.stopPropagation(); stepSwitch(1); return; }
  if (!switcher.open) return;
  if (e.key === "Escape") { e.preventDefault(); finishSwitch(false); }
  else if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); stepSwitch(1); }
  else if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); stepSwitch(-1); }
  else if (e.key === "Enter") { e.preventDefault(); finishSwitch(true); }
}, true);
addEventListener("keyup", e => { if (switcher.open && e.key === "Alt") finishSwitch(true); }, true);
addEventListener("blur", () => finishSwitch(true));
$("#switcher").addEventListener("pointerdown", e => { if (e.target.id === "switcher") finishSwitch(false); });

document.addEventListener("keydown", e => {
  if (e.key === "Escape") closeOverlays();
  if ((e.ctrlKey || e.altKey) && e.code === "Space") { e.preventDefault(); toggleOverlay("#spotlight"); }
  if (e.key === "F11") { e.preventDefault(); toggleFullscreen(); }
});

// ----- Ctrl+Tab: the tab switcher, DockDoor style -----
// Like the Mac's app switcher, but with a picture of each tab. Hold Ctrl and tap Tab to move along
// (Shift goes back), let go of Ctrl to jump to that tab. Tabs are in "last used" order, so one quick
// Ctrl+Tab flips back to the tab you were on before. Esc cancels; clicking a picture picks it.
const tabSw = { open: false, win: null, items: [], index: 0 };
async function tabShot(v, win) {
  if (!inChrome || !v?.browsingContext?.currentWindowGlobal) return v?._shot || "";
  try {
    const front = win?.view || v, w = front.clientWidth || 1200, h = front.clientHeight || 800;
    const bmp = await v.browsingContext.currentWindowGlobal.drawSnapshot(new DOMRect(0, 0, w, h), 0.3, "white");
    const cv = document.createElement("canvas");
    cv.width = bmp.width; cv.height = bmp.height;
    cv.getContext("2d").drawImage(bmp, 0, 0);
    bmp.close?.();
    return (v._shot = cv.toDataURL("image/jpeg", 0.75));
  } catch { return v._shot || ""; }
}
function tabSwitchBox() {
  let box = $("#tabSwitch");
  if (box) return box;
  box = html("div");
  box.id = "tabSwitch";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "Switch tab");
  box.append(html("div", "ts-box"));
  box.firstChild.append(html("div", "ts-list"));
  box.addEventListener("pointerdown", e => { if (e.target === box) finishTabSwitch(false); });
  document.body.append(box);
  return box;
}
function stepTabSwitch(win, step) {
  const box = tabSwitchBox();
  if (!tabSw.open || tabSw.win !== win) {
    const used = v => (v === win.view ? Infinity : +v.dataset.used || 0);
    tabSw.items = [...win.tabs].sort((a, b) => used(b) - used(a));
    tabSw.win = win;
    tabSw.open = true;
    tabSw.index = step > 0 ? 1 : tabSw.items.length - 1;
    box.hidden = false;
    drawTabSwitch(true);
  } else {
    const n = tabSw.items.length;
    tabSw.index = (tabSw.index + step + n) % n;
    drawTabSwitch(false);
  }
  // iPad keyboards don't say when Ctrl is let go: pick after a short pause
  clearTimeout(tabSw.timer);
  if (inShell) tabSw.timer = setTimeout(() => finishTabSwitch(true), 1300);
}
function drawTabSwitch(fresh) {
  const list = $("#tabSwitch .ts-list");
  if (fresh) {
    list.textContent = "";
    tabSw.items.forEach((v, i) => {
      const card = html("button", "ts-card");
      const pic = html("div", "ts-shot");
      if (v._shot) pic.style.backgroundImage = `url("${v._shot}")`;
      else pic.append(tile(tabSw.win.app, "big"));
      const head = html("div", "ts-head");
      head.append(tile(tabSw.win.app, "tiny"), html("span", "ts-title", viewTitle(v) || (isNewTab(viewUrl(v)) ? "New Tab" : viewUrl(v))));
      card.append(pic, head);
      card.addEventListener("click", () => { tabSw.index = i; finishTabSwitch(true); });
      list.append(card);
      // a fresh picture where we can get one (the page may have changed since)
      tabShot(v, tabSw.win).then(url => { if (url) { pic.textContent = ""; pic.style.backgroundImage = `url("${url}")`; } });
    });
  }
  [...list.children].forEach((c, i) => c.classList.toggle("on", i === tabSw.index));
  list.children[tabSw.index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function finishTabSwitch(go) {
  if (!tabSw.open) return;
  clearTimeout(tabSw.timer);
  tabSw.open = false;
  $("#tabSwitch").hidden = true;
  const v = tabSw.items[tabSw.index], win = tabSw.win;
  if (go && v && win.tabs.includes(v)) { switchTab(win, v); focusWin(win); }
}
addEventListener("keydown", e => {
  if (!tabSw.open) return;
  if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); finishTabSwitch(false); }
  else if (e.key === "ArrowRight") { e.preventDefault(); stepTabSwitch(tabSw.win, 1); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); stepTabSwitch(tabSw.win, -1); }
  else if (e.key === "Enter") { e.preventDefault(); finishTabSwitch(true); }
}, true);
addEventListener("keyup", e => { if (tabSw.open && e.key === "Control") finishTabSwitch(true); }, true);
addEventListener("blur", () => finishTabSwitch(true));

// ----- Launcher -----

// The Games corner: the Arcade's six games as small icons (their names show when you point at them)
const LN_GAMES = [["bubble", "Bubble Pop"], ["swap", "Drop Swap"], ["memory", "Memory Tides"], ["coral", "Coral Break"], ["mines", "Sea Mines"], ["drift", "Drift"]];
// (the game pictures load when Aquaris starts, so the Games corner is never empty when the launcher opens)
setTimeout(() => typeof drawLauncherSide === "function" && $("#lnGames") && drawLauncherSide(), 1200);
function drawLauncherSide() {
  const games = $("#lnGames"), recent = $("#lnRecent");
  if (!games.childElementCount) for (const [id, name] of LN_GAMES) {
    const b = html("button", "lp-game");
    b.dataset.tip = name;
    b.setAttribute("aria-label", name);
    const img = html("img");
    img.src = `icons/games/${id}.svg`;
    img.alt = "";
    b.append(img);
    b.addEventListener("click", () => { toggleOverlay("#launcher", false); openArcadeGame(id); });
    games.append(b);
  }
  recent.textContent = "";
  const apps = settings.aquarisRecent.map(appById).filter(a => a && a.id !== "arcade").slice(0, 4);
  $(".lp-recent-h").hidden = !apps.length;
  for (const app of apps) {
    const b = html("button", "lp-rec");
    b.append(tile(app), html("span", "", app.name));
    b.addEventListener("click", () => { toggleOverlay("#launcher", false); openApp(app); });
    recent.append(b);
  }
}
function drawLauncher(filter = "") {
  const q = filter.trim().toLowerCase();
  const grid = $("#lnApps");
  grid.textContent = "";
  drawLauncherSide();
  $("#launcher").classList.toggle("searching", !!q);
  const shown = new Set();
  for (const app of [...everyApp(), SYSTEM.add, SYSTEM.settings]) {
    if (q && !app.name.toLowerCase().includes(q)) continue;
    // Not searching: an app in a folder shows as its folder, where the folder's first app would be
    const f = !q && !SYSTEM[app.id] && folderOf(app.id);
    if (f) {
      if (shown.has(f.id)) continue;
      shown.add(f.id);
      const b = html("button", "ln-app ln-folder");
      b.append(folderTile(f), html("span", "", f.name));
      b.dataset.folder = f.id;
      b.title = folderApps(f).map(a => a.name).join(", ");
      b.addEventListener("click", () => openFolder(f, b));
      b.addEventListener("contextmenu", e => { e.preventDefault(); folderMenu(e, f, b); });
      launcherDrop(b, id => addToFolder(id, f));
      grid.append(b);
      continue;
    }
    const b = html("button", "ln-app");
    b.append(tile(app), html("span", "", app.name));
    b.title = app.about || "";
    b.addEventListener("click", () => { toggleOverlay("#launcher", false); openApp(app); });
    if (!SYSTEM[app.id]) {
      b.addEventListener("contextmenu", e => { e.preventDefault(); appMenu(e, app); });
      // Drag an app onto another to make a folder, like on a phone
      b.draggable = true;
      b.dataset.app = app.id;
      b.addEventListener("dragstart", e => { e.dataTransfer.setData("text/x-aquaris-app", app.id); e.dataTransfer.effectAllowed = "move"; });
      launcherDrop(b, id => id !== app.id && makeFolder(id, app.id));
    }
    grid.append(b);
  }
}
function launcherDrop(b, done) {
  b.addEventListener("dragover", e => { if (e.dataTransfer.types.includes("text/x-aquaris-app")) { e.preventDefault(); b.classList.add("drop-into"); } });
  b.addEventListener("dragleave", () => b.classList.remove("drop-into"));
  b.addEventListener("drop", e => { e.preventDefault(); b.classList.remove("drop-into"); const id = e.dataTransfer.getData("text/x-aquaris-app"); if (id) done(id); });
}
$("#lnSearch").addEventListener("input", e => drawLauncher(e.target.value));
$("#lnSearch").addEventListener("keydown", e => {
  if (e.key === "Enter") $("#lnApps .ln-app")?.click();
});
$(".ln-foot").addEventListener("click", e => {
  const b = e.target.closest("[data-do]");
  if (!b) return;
  toggleOverlay("#launcher", false);
  const what = b.dataset.do;
  if (what === "shutdown") shutDown();
  else if (what === "sleep") sleepAquaris();
  else if (what === "restart") restartAquaris();
  else openSystem(what);
});
// Sleep: every app naps (so they use no memory; music keeps playing) and the lock screen comes up.
// It's Aquaris's sleep, not the computer's.
function sleepAquaris() {
  for (const x of wins.filter(x => x.kind === "app" && !x.app.music)) nap(x);
  updateRam();
  lockScreen();
}
function restartAquaris() {
  if (inChrome) Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit | Ci.nsIAppStartup.eRestart);
  else location.reload();
}

// ----- Spotlight -----
// Type anything: apps, Aquaris's settings, a sum, a website, or a web search. Results are grouped
// like on a Mac; the arrow keys move, Enter opens, Esc closes.

// Sums without eval: numbers, brackets, + - * / ^ %
function quickSum(text) {
  if (!/^[\d\s.+\-*/x×÷^%()]+$/.test(text) || !/\d/.test(text) || !/[+\-*/x×÷^%]/.test(text.replace(/^\s*-/, ""))) return null;
  const tokens = text.replace(/[x×]/g, "*").replace(/÷/g, "/").match(/\d*\.?\d+|[()+\-*/^%]/g) || [];
  let i = 0;
  const peek = () => tokens[i], take = () => tokens[i++];
  const unit = () => {
    if (peek() === "-") { take(); return -unit(); }
    if (peek() === "(") { take(); const v = add(); if (take() !== ")") throw 0; return v; }
    const n = parseFloat(take());
    if (Number.isNaN(n)) throw 0;
    return peek() === "%" ? (take(), n / 100) : n;
  };
  const pow = () => { const b = unit(); return peek() === "^" ? (take(), b ** pow()) : b; };
  const mul = () => { let v = pow(); while (peek() === "*" || peek() === "/") { const o = take(), r = pow(); v = o === "*" ? v * r : v / r; } return v; };
  const add = () => { let v = mul(); while (peek() === "+" || peek() === "-") { const o = take(), r = mul(); v = o === "+" ? v + r : v - r; } return v; };
  try { const v = add(); return i === tokens.length && Number.isFinite(v) ? +v.toPrecision(12) : null; } catch { return null; }
}

const SETTING_HITS = [
  ["Wallpaper", "Change the desktop picture"], ["Dark mode", "Light, dark or automatic"], ["Themes", "Aquaris, Minimal and your own (Theme Studio)"],
  ["Dock size", "Make the dock bigger or smaller"], ["Pointer", "Change the mouse pointer"], ["Start with my computer", "Open Aquaris when the computer starts"]
];
let spItems = [], spAt = 0;
function spotlight(text) {
  const q = text.trim().toLowerCase();
  const groups = [];
  if (!q) {
    const recent = settings.aquarisRecent.map(appById).filter(Boolean);
    if (recent.length) groups.push(["Recently used", recent.map(app => ({ app, title: app.name, kind: "App", go: () => openApp(app) }))]);
  } else {
    const score = a => { const n = a.name.toLowerCase(); return n.startsWith(q) ? 0 : n.split(/\s+/).some(w => w.startsWith(q)) ? 1 : n.includes(q) ? 2 : (a.about || "").toLowerCase().includes(q) ? 3 : 9; };
    const apps = [...everyApp(), SYSTEM.add, SYSTEM.about].map(a => [score(a), a]).filter(([s]) => s < 9).sort((x, y) => x[0] - y[0]).map(([, a]) => a);
    const sum = quickSum(text.trim());
    const site = /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(text.trim()) || /^https?:\/\//.test(text.trim());
    if (apps.length && score(apps[0]) <= 1) groups.push(["Top Hit", [{ app: apps[0], title: apps[0].name, kind: apps[0].about || "App", big: true, go: () => openApp(apps[0]) }]]);
    if (sum !== null) groups.push(["Calculator", [{ app: { id: "sum", ui: "calc", color: "#5b6b82" }, title: `= ${sum.toLocaleString()}`, kind: "Copy the answer", go: () => inChrome && clipboard(String(sum)) }]]);
    const rest = apps.filter((a, i) => !(i === 0 && score(a) <= 1));
    if (rest.length) groups.push(["Applications", rest.slice(0, 6).map(app => ({ app, title: app.name, kind: "App", go: () => openApp(app) }))]);
    const sets = SETTING_HITS.filter(([n, d]) => (n + " " + d).toLowerCase().includes(q));
    if (sets.length) groups.push(["Settings", sets.map(([n, d]) => ({ app: SYSTEM.settings, title: n, kind: d, go: () => openSystem("settings") }))]);
    const web = [];
    if (site) web.push({ app: { id: "web", ui: "globe", color: "#2a86e8" }, title: text.trim(), kind: "Open website", go: () => openInAeris([fixup(text.trim())]) });
    web.push({ app: { id: "find", ui: "search", color: "#6b7a8f" }, title: text.trim(), kind: "Search the web", go: () => openInAeris([webSearchUrl(text.trim())]) });
    for (const hook of spotlightHooks) { try { groups.push(...hook(q)); } catch (e) { console.warn(e); } }
    groups.push(["Web", web]);
  }
  spItems = groups.flatMap(([, items]) => items);
  spAt = 0;
  const box = $("#spResults");
  box.textContent = "";
  box.hidden = !spItems.length;
  let n = 0;
  for (const [title, items] of groups) {
    box.append(html("div", "sp-group", title));
    for (const it of items) {
      const i = n++;
      const row = html("button", "sp-row" + (it.big ? " big" : "") + (i === 0 ? " on" : ""));
      row.append(tile(it.app, it.big ? "small" : "tiny"));
      row.append(html("span", "sp-title", it.title), html("span", "sp-kind", it.kind));
      row.addEventListener("mousemove", () => spSelect(i));
      row.addEventListener("click", () => { toggleOverlay("#spotlight", false); it.go(); });
      box.append(row);
    }
  }
}
function spSelect(i) {
  spAt = Math.max(0, Math.min(spItems.length - 1, i));
  $("#spResults").querySelectorAll(".sp-row").forEach((r, k) => r.classList.toggle("on", k === spAt));
  $("#spResults").querySelectorAll(".sp-row")[spAt]?.scrollIntoView({ block: "nearest" });
}
$("#spInput").addEventListener("input", e => spotlight(e.target.value));
$("#spInput").addEventListener("keydown", e => {
  if (e.key === "ArrowDown") { spSelect(spAt + 1); e.preventDefault(); }
  if (e.key === "ArrowUp") { spSelect(spAt - 1); e.preventDefault(); }
  if (e.key === "Enter" && spItems[spAt]) { const it = spItems[spAt]; toggleOverlay("#spotlight", false); it.go(); }
});

function webSearchUrl(text) {
  if (!inChrome) return "https://duckduckgo.com/?q=" + encodeURIComponent(text);
  // The default search engine, through the same "keyword" search the address bar uses
  return Services.uriFixup.getFixupURIInfo(text, Ci.nsIURIFixup.FIXUP_FLAG_ALLOW_KEYWORD_LOOKUP).preferredURI?.spec || "https://duckduckgo.com/?q=" + encodeURIComponent(text);
}

// ----- Quick settings -----

function drawQuick() {
  for (const b of $("#qsMode").children) b.classList.toggle("on", b.dataset.v === settings.aquarisMode);
  for (const b of $("#qsStyle").children) b.classList.toggle("on", b.dataset.v === settings.aquarisTheme || (b.dataset.v === "more" && settings.aquarisTheme.startsWith("my:")));
  $("#qsGlass").value = settings.aquarisGlass;
  $("#qsFull").classList.toggle("on", isFullscreen());
  $("#qsNight").classList.toggle("on", settings.aquarisNight.on);
  $("#nightWarmth").value = settings.aquarisNight.warmth;
  drawRamDetail();
  refreshSystem();
}
$("#qsMode").addEventListener("click", e => e.target.dataset.v && save({ aquarisMode: e.target.dataset.v }).then(drawQuick));
$("#qsStyle").addEventListener("click", e => {
  const v = e.target.dataset.v;
  if (v === "more") return closeOverlays(), openApp(anyApp("studio"));
  if (v) save({ aquarisTheme: v }).then(drawQuick);
});
$("#qsGlass").addEventListener("input", e => { settings.aquarisGlass = +e.target.value; applyLook(); });
$("#qsGlass").addEventListener("change", e => save({ aquarisGlass: +e.target.value }));
$("#qsFull .qs-on").addEventListener("click", () => { toggleFullscreen(); setTimeout(drawQuick, 400); });
$("#qsNap .qs-on").addEventListener("click", () => { napCheck(true); drawRamDetail(); setTimeout(updateRam, 2500); });
$("#qsSettings").addEventListener("click", () => { closeOverlays(); openSystem("settings"); });
// Pages inside quick settings (Wi-Fi, Bluetooth, night light)
function qsPage(name) {
  for (const pg of document.querySelectorAll("#quick .qs-page")) pg.hidden = pg.dataset.page !== name;
  if (name === "wifi") drawWifi();
  if (name === "bt") drawBluetooth();
}
$("#quick").addEventListener("click", e => {
  const go = e.target.closest("[data-go]")?.dataset.go;
  if (go) qsPage(go);
  if (e.target.closest(".qs-back")) qsPage("main");
  const s = e.target.closest("[data-settings]")?.dataset.settings;
  if (s) openWindowsSettings(s);
});

// ================= Your computer: Wi-Fi, Bluetooth, volume, brightness, night light =================
// Aquaris asks Windows through a small hidden helper (system.ps1, started once and kept running).
// Only the commands in system.ps1 exist; Wi-Fi names and passwords are passed to it as data.

const sys = { proc: null, starting: null, next: 1, waiting: new Map(), buf: "" };
const OS = inChrome ? Services.appinfo.OS : "web";       // "WINNT", "Linux" or "Darwin" (Mac)
const onWindows = OS === "WINNT", onLinux = OS === "Linux", onMac = OS === "Darwin";
const hasSystem = onWindows || onLinux || onMac;
async function startSystem() {
  const { Subprocess } = ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs");
  const file = PathUtils.join(PathUtils.profileDir, "aquaris-system.ps1");
  await IOUtils.writeUTF8(file, await (await fetch("system.ps1")).text());
  const shell = PathUtils.join(Services.dirsvc.get("WinD", Ci.nsIFile).path, "System32", "WindowsPowerShell", "v1.0", "powershell.exe");
  const proc = await Subprocess.call({ command: shell, arguments: ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", file], stderr: "pipe" });
  let ready;
  const isReady = new Promise(r => (ready = r));
  (async () => {
    for (;;) {
      const chunk = await proc.stdout.readString();
      if (!chunk) break;
      sys.buf += chunk;
      let i;
      while ((i = sys.buf.indexOf("\n")) >= 0) {
        const line = sys.buf.slice(0, i).trim();
        sys.buf = sys.buf.slice(i + 1);
        let msg;
        try { msg = JSON.parse(line); } catch { continue; }
        if (msg.id === 0) { ready(); continue; }
        const w = sys.waiting.get(msg.id);
        sys.waiting.delete(msg.id);
        if (w) msg.ok ? w.resolve(msg.data) : w.reject(new Error(msg.error));
      }
    }
    sys.proc = null;
    sys.starting = null;
    for (const w of sys.waiting.values()) w.reject(new Error("The helper stopped"));
    sys.waiting.clear();
  })();
  (async () => { while (await proc.stderr.readString()) {} })();
  sys.proc = proc;
  await isReady;
}
async function system(cmd, args = {}) {
  if (onLinux || onMac) return unixSystem(cmd, args);
  if (!onWindows) throw new Error("Not on this computer");
  sys.starting ??= startSystem();
  await sys.starting;
  const id = sys.next++;
  const answer = new Promise((resolve, reject) => sys.waiting.set(id, { resolve, reject }));
  await sys.proc.stdin.write(JSON.stringify({ id, cmd, args }) + "\n");
  return answer;
}
addEventListener("unload", () => sys.proc?.kill());

// ----- Linux and Mac: the same commands, done with each system's own tools -----
// Linux: wpctl/pactl (sound), brightnessctl (brightness), nmcli (Wi-Fi), bluetoothctl, the battery
// files, gio (Trash). Mac: osascript (sound, Trash), networksetup (Wi-Fi), pmset (battery).
// Programs are found by name and given their values as separate arguments (never through a shell).
let SubprocessModule = null;
async function run(name, args = [], { ok = [0] } = {}) {
  SubprocessModule ??= ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs").Subprocess;
  const command = await SubprocessModule.pathSearch(name).catch(() => null);
  if (!command) throw new Error(`${name} isn't installed`);
  const proc = await SubprocessModule.call({ command, arguments: args, stderr: "stdout", environment: { LC_ALL: "C" }, environmentAppend: true });
  let out = "", chunk;
  while ((chunk = await proc.stdout.readString())) out += chunk;
  const { exitCode } = await proc.wait();
  if (!ok.includes(exitCode)) throw new Error(out.trim().split("\n").pop() || `${name} failed`);
  return out;
}
const has = async name => { SubprocessModule ??= ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs").Subprocess; return !!(await SubprocessModule.pathSearch(name).catch(() => null)); };
// nmcli -t separates with ":" and escapes real colons as "\:"
const nmFields = line => line.split(/(?<!\\):/).map(s => s.replace(/\\:/g, ":"));
let macWifiDevice = null;
async function macWifi() {
  if (macWifiDevice) return macWifiDevice;
  const out = await run("networksetup", ["-listallhardwareports"]);
  const m = out.match(/Hardware Port: (?:Wi-Fi|AirPort)\s*\nDevice: (\S+)/);
  if (!m) throw new Error("No Wi-Fi on this Mac");
  return (macWifiDevice = m[1]);
}

// Linux windows for the Tide Tiler (X11, through wmctrl and xprop)
const procStart = async pid => +(await IOUtils.readUTF8(`/proc/${pid}/stat`)).split(") ").pop().split(" ")[19];
async function linuxWindows(a) {
  if (!(await has("wmctrl")) || !(await has("xprop"))) throw new Error("Tiling programs needs wmctrl and xprop");
  const mine = a.since ? await procStart(a.exclude) : 0, list = [];
  for (const line of (await run("wmctrl", ["-lpG"])).split(/\r?\n/)) {
    const m = line.match(/^(0x[0-9a-f]+)\s+(-?\d+)\s+(\d+)\s+(-?\d+)\s+(-?\d+)\s+(\d+)\s+(\d+)\s+\S+\s+(.+)$/i);
    if (!m) continue;
    const [, id, desk, pid, x, y, w, h, title] = m;
    if (desk === "-1" || +pid === a.exclude || +w < 120 || +h < 80) continue;
    const cx = +x + w / 2, cy = +y + h / 2;
    if (cx < a.x || cy < a.y || cx > a.x + a.w || cy > a.y + a.h) continue;
    const p = await run("xprop", ["-id", id, "_NET_WM_STATE", "_NET_WM_WINDOW_TYPE", "WM_NORMAL_HINTS"]).catch(() => "");
    if (/MAXIMIZED|HIDDEN|FULLSCREEN/.test(p) || (/_NET_WM_WINDOW_TYPE\(ATOM\)/.test(p) &&!/WINDOW_TYPE_NORMAL/.test(p))) continue;
    const min = p.match(/minimum size: (\d+) by (\d+)/), max = p.match(/maximum size: (\d+) by (\d+)/);
    if (min && max && min[1] === max[1] && min[2] === max[2]) continue; // one fixed size: not resizable
    if (mine && (await procStart(+pid).catch(() => 0)) < mine) continue;
    const exe = (await IOUtils.readUTF8(`/proc/${pid}/comm`).catch(() => "")).trim();
    list.push({ id: String(parseInt(id, 16)), pid: +pid, title, exe, x: +x, y: +y, w: +w, h: +h, mouse: false });
  }
  return list;
}

async function unixSystem(cmd, a) {
  if (onLinux && cmd === "pcWindows") return linuxWindows(a);
  if (onLinux && cmd === "placeWin") {
    await run("wmctrl", ["-i", "-r", "0x" + Number(a.id).toString(16), "-e", `0,${a.x | 0},${a.y | 0},${a.w | 0},${a.h | 0}`]);
    return { x: a.x, y: a.y, w: a.w, h: a.h };
  }
  if (onLinux) switch (cmd) {
    case "getVolume":
      if (await has("wpctl")) {
        const out = await run("wpctl", ["get-volume", "@DEFAULT_AUDIO_SINK@"]);
        return { level: Math.round(parseFloat(out.match(/[\d.]+/)?.[0] || "0") * 100), muted: /MUTED/.test(out) };
      } else {
        const v = await run("pactl", ["get-sink-volume", "@DEFAULT_SINK@"]);
        const m = await run("pactl", ["get-sink-mute", "@DEFAULT_SINK@"]);
        return { level: +(v.match(/(\d+)%/)?.[1] || 0), muted: /yes/.test(m) };
      }
    case "setVolume":
      return (await has("wpctl")) ? run("wpctl", ["set-volume", "@DEFAULT_AUDIO_SINK@", (Math.max(0, Math.min(100, a.level)) / 100).toFixed(2)])
        : run("pactl", ["set-sink-volume", "@DEFAULT_SINK@", Math.max(0, Math.min(100, a.level)) + "%"]);
    case "setMute":
      return (await has("wpctl")) ? run("wpctl", ["set-mute", "@DEFAULT_AUDIO_SINK@", a.muted ? "1" : "0"]) : run("pactl", ["set-sink-mute", "@DEFAULT_SINK@", a.muted ? "1" : "0"]);
    // The volume mixer: speakers/headphones ("sinks") and microphones ("sources"), with pactl
    case "soundDevices": {
      const list = async kind => {
        const def = (await run("pactl", [kind === "sinks" ? "get-default-sink" : "get-default-source"])).trim();
        const out = await run("pactl", ["list", kind]);
        return out.split(/\n(?=(?:Sink|Source) #)/).map(b => ({ id: b.match(/\n\s*Name: (.+)/)?.[1]?.trim(), name: b.match(/\n\s*Description: (.+)/)?.[1]?.trim() }))
          .filter(d => d.id && !/\.monitor$/.test(d.id)).map(d => ({ ...d, on: d.id === def }));
      };
      return { out: await list("sinks"), in: await list("sources") };
    }
    case "useSound": {
      const sinks = await run("pactl", ["list", "short", "sinks"]);
      return run("pactl", [sinks.split("\n").some(l => l.split("\t")[1] === a.id) ? "set-default-sink" : "set-default-source", a.id]);
    }
    case "getMic": {
      const v = await run("pactl", ["get-source-volume", "@DEFAULT_SOURCE@"]);
      const m = await run("pactl", ["get-source-mute", "@DEFAULT_SOURCE@"]);
      return { level: +(v.match(/(\d+)%/)?.[1] || 0), muted: /yes/.test(m) };
    }
    case "setMic":
      if (a.level != null) await run("pactl", ["set-source-volume", "@DEFAULT_SOURCE@", Math.max(0, Math.min(100, a.level)) + "%"]);
      if (a.muted != null) await run("pactl", ["set-source-mute", "@DEFAULT_SOURCE@", a.muted ? "1" : "0"]);
      return true;
    case "getBrightness":
      if (!(await has("brightnessctl"))) return null;
      try { return +((await run("brightnessctl", ["-m"])).split(",")[3] || "").replace("%", "") || null; } catch { return null; }
    case "setBrightness":
      return run("brightnessctl", ["set", Math.max(1, Math.min(100, a.level)) + "%"]);
    case "radios": {
      const list = [];
      if (await has("nmcli")) list.push({ kind: "WiFi", state: (await run("nmcli", ["radio", "wifi"])).trim() === "enabled" ? "On" : "Off" });
      if (await has("bluetoothctl")) list.push({ kind: "Bluetooth", state: /Powered: yes/.test(await run("bluetoothctl", ["show"]).catch(() => "")) ? "On" : "Off" });
      return list;
    }
    case "setRadio":
      if (a.kind === "WiFi") return run("nmcli", ["radio", "wifi", a.on ? "on" : "off"]);
      return run("bluetoothctl", ["power", a.on ? "on" : "off"]);
    case "wifiNow": {
      const line = (await run("nmcli", ["-t", "-f", "ACTIVE,SSID,SIGNAL", "device", "wifi"])).split("\n").find(l => l.startsWith("yes:"));
      if (!line) return { state: "disconnected", ssid: "", signal: 0 };
      const [, ssid, signal] = nmFields(line);
      return { state: "connected", ssid, signal: +signal };
    }
    case "wifiList": {
      const known = new Set((await run("nmcli", ["-t", "-f", "NAME", "connection", "show"])).split("\n").map(s => s.trim()).filter(Boolean));
      const seen = new Map();
      for (const line of (await run("nmcli", ["-t", "-f", "SSID,SIGNAL,SECURITY", "device", "wifi", "list", "--rescan", "auto"])).split("\n")) {
        const [ssid, signal, security] = nmFields(line);
        if (!ssid || (seen.get(ssid)?.signal || 0) >= +signal) continue;
        seen.set(ssid, { ssid, signal: +signal, auth: security || "Open", open: !security || security === "--", known: known.has(ssid) });
      }
      return [...seen.values()].sort((x, y) => y.signal - x.signal);
    }
    case "wifiConnect": {
      const known = (await run("nmcli", ["-t", "-f", "NAME", "connection", "show"])).split("\n").map(s => s.trim());
      const out = known.includes(a.ssid) ? await run("nmcli", ["connection", "up", "id", a.ssid])
        : await run("nmcli", ["device", "wifi", "connect", a.ssid, ...(a.password ? ["password", a.password] : [])]);
      return { result: out, now: await unixSystem("wifiNow") };
    }
    case "wifiDisconnect": {
      const dev = (await run("nmcli", ["-t", "-f", "DEVICE,TYPE", "device"])).split("\n").map(nmFields).find(([, type]) => type === "wifi")?.[0];
      return dev ? run("nmcli", ["device", "disconnect", dev]) : null;
    }
    case "btPaired": case "btScan": {
      const paired = (await run("bluetoothctl", ["devices", "Paired"]).catch(() => run("bluetoothctl", ["paired-devices"])))
        .split("\n").map(l => l.match(/^Device (\S+) (.+)$/)).filter(Boolean).map(([, id, name]) => ({ id, name, paired: true }));
      if (cmd === "btPaired") return paired;
      await run("bluetoothctl", ["--timeout", "10", "scan", "on"], { ok: [0, 1] });
      return (await run("bluetoothctl", ["devices"])).split("\n").map(l => l.match(/^Device (\S+) (.+)$/)).filter(Boolean)
        .map(([, id, name]) => ({ id, name, paired: false })).filter(d => !paired.some(p => p.id === d.id) && !/^([0-9A-F]{2}-){5}/i.test(d.name));
    }
    case "btPair": {
      const out = await run("bluetoothctl", ["--timeout", "20", "pair", a.id], { ok: [0, 1] });
      if (!/successful|AlreadyExists/i.test(out)) return out.trim().split("\n").pop();
      await run("bluetoothctl", ["trust", a.id], { ok: [0, 1] });
      await run("bluetoothctl", ["connect", a.id], { ok: [0, 1] });
      return "Paired";
    }
    case "btUnpair":
      return /removed/i.test(await run("bluetoothctl", ["remove", a.id], { ok: [0, 1] })) ? "Unpaired" : "Failed";
    case "battery": {
      for (const name of await IOUtils.getChildren("/sys/class/power_supply").catch(() => [])) {
        if (!/BAT/i.test(PathUtils.filename(name))) continue;
        const level = +(await IOUtils.readUTF8(PathUtils.join(name, "capacity")).catch(() => "0"));
        const status = (await IOUtils.readUTF8(PathUtils.join(name, "status")).catch(() => "")).trim();
        return { level, charging: /Charging|Full/.test(status) };
      }
      return null;
    }
    case "recycle":
      if (await has("gio")) return run("gio", ["trash", "--", a.path]);
      return run("kioclient5", ["move", a.path, "trash:/"]);
  }
  if (onMac) switch (cmd) {
    case "getVolume": {
      const out = await run("osascript", ["-e", "set s to get volume settings", "-e", "return (output volume of s as text) & \",\" & (output muted of s as text)"]);
      const [level, muted] = out.trim().split(",");
      return { level: +level || 0, muted: muted === "true" };
    }
    case "setVolume": return run("osascript", ["-e", `set volume output volume ${Math.round(Math.max(0, Math.min(100, a.level)))}`]);
    case "setMute": return run("osascript", ["-e", `set volume output muted ${a.muted ? "true" : "false"}`]);
    case "getBrightness": return null; // macOS has no built-in tool for this (System Settings has it)
    case "setBrightness": throw new Error("Use System Settings for brightness on a Mac");
    case "radios": return [{ kind: "WiFi", state: /: On/.test(await run("networksetup", ["-getairportpower", await macWifi()])) ? "On" : "Off" }];
    case "setRadio":
      if (a.kind !== "WiFi") throw new Error("Use System Settings for Bluetooth on a Mac");
      return run("networksetup", ["-setairportpower", await macWifi(), a.on ? "on" : "off"]);
    case "wifiNow": {
      const out = await run("networksetup", ["-getairportnetwork", await macWifi()], { ok: [0, 1] });
      const m = out.match(/Current Wi-Fi Network: (.+)/);
      return m ? { state: "connected", ssid: m[1].trim(), signal: 100 } : { state: "disconnected", ssid: "", signal: 0 };
    }
    case "wifiList": {
      // Newer macOS only names nearby networks for apps allowed to see your location
      const data = JSON.parse(await run("system_profiler", ["SPAirPortDataType", "-json"]));
      const iface = data.SPAirPortDataType?.[0]?.spairport_airport_interfaces?.[0] || {};
      const nets = (iface.spairport_airport_other_local_wireless_networks || []).map(n => ({ ssid: n._name, signal: 60, auth: n.spairport_security_mode || "", open: /none/i.test(n.spairport_security_mode || ""), known: false }));
      if (!nets.length || nets.every(n => /redacted/i.test(n.ssid))) throw new Error("LOCATION");
      return nets;
    }
    case "wifiConnect": {
      const out = await run("networksetup", ["-setairportnetwork", await macWifi(), a.ssid, ...(a.password ? [a.password] : [])], { ok: [0, 1] });
      return { result: out, now: await unixSystem("wifiNow") };
    }
    case "wifiDisconnect": throw new Error("Use the Wi-Fi menu or System Settings to disconnect on a Mac");
    case "btPaired": case "btScan": case "btPair": case "btUnpair": throw new Error("Bluetooth devices are in System Settings on a Mac");
    case "battery": {
      const m = (await run("pmset", ["-g", "batt"])).match(/(\d+)%;\s*([a-z ]+);/i);
      return m ? { level: +m[1], charging: /charging|charged/i.test(m[2]) && !/discharging/i.test(m[2]) } : null;
    }
    case "recycle":
      // The path goes to the script as data (argv), not inside its text
      return run("osascript", ["-e", "on run argv", "-e", 'tell application "Finder" to delete (POSIX file (item 1 of argv) as alias)', "-e", "end run", a.path]);
  }
  throw new Error("Unknown command");
}

// Windows' own settings pages (only these fixed ones)
const SETTINGS_PAGES = ["ms-settings:network-wifi", "ms-settings:bluetooth", "ms-settings:nightlight", "ms-settings:privacy-location"];
// The same pages on Linux (GNOME or KDE) and on a Mac
const OTHER_SETTINGS = {
  "ms-settings:network-wifi": { gnome: "wifi", kde: "kcm_networkmanagement", mac: "x-apple.systempreferences:com.apple.wifi-settings-extension" },
  "ms-settings:bluetooth": { gnome: "bluetooth", kde: "kcm_bluetooth", mac: "x-apple.systempreferences:com.apple.BluetoothSettings" },
  "ms-settings:nightlight": { gnome: "display", kde: "kcm_nightlight", mac: "x-apple.systempreferences:com.apple.Displays-Settings.extension" },
  "ms-settings:privacy-location": { gnome: "privacy", kde: "kcm_kded", mac: "x-apple.systempreferences:com.apple.preference.security?Privacy_LocationServices" }
};
async function openOtherSettings(page) {
  const s = OTHER_SETTINGS[page];
  if (!s) return;
  if (onMac) return run("open", [s.mac]).catch(() => {});
  if (await has("gnome-control-center")) return run("gnome-control-center", [s.gnome]).catch(() => {});
  if (await has("systemsettings")) return run("systemsettings", [s.kde]).catch(() => {});
}
function openWindowsSettings(page) {
  if (onLinux || onMac) return openOtherSettings(page);
  if (!onWindows || !SETTINGS_PAGES.includes(page)) return;
  const explorer = Services.dirsvc.get("WinD", Ci.nsIFile);
  explorer.append("explorer.exe");
  const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
  proc.init(explorer);
  proc.run(false, [page], 1);
}

let radios = {};
function sysNote(text) {
  $("#qsSysNote").hidden = !text;
  $("#qsSysNote").textContent = text || "";
}
async function refreshSystem() {
  if (!hasSystem) { sysNote("Wi-Fi, Bluetooth, volume and brightness work when Aquaris runs on a computer."); return; }
  if (onWindows && !sys.proc) sysNote("Connecting to Windows…");
  try {
    const soft = p => p.catch(() => null);
    const [r, now, vol, bright] = await Promise.all([soft(system("radios")).then(x => x || []), soft(system("wifiNow")).then(x => x || { state: "", ssid: "" }), soft(system("getVolume")).then(x => x || { level: 0, muted: false, missing: true }), soft(system("getBrightness"))]);
    $("#qsVol").hidden = !!vol.missing;
    sysNote("");
    radios = Object.fromEntries(r.map(x => [x.kind, x.state === "On"]));
    $("#qsWifi").classList.toggle("on", !!radios.WiFi);
    $("#qsWifi").hidden = !("WiFi" in radios);
    $("#qsWifi .qs-cap").textContent = radios.WiFi ? (now.state === "connected" ? now.ssid : "Not connected") : "Wi-Fi";
    $("#qsBt").classList.toggle("on", !!radios.Bluetooth);
    $("#qsBt").hidden = !("Bluetooth" in radios);
    $("#qsPlane").classList.toggle("on", !radios.WiFi && !radios.Bluetooth);
    $("#qsVol input").value = vol.level;
    $("#qsVol .qs-num").textContent = vol.level;
    $("#qsVol").classList.toggle("muted", vol.muted);
    setHTML($("#qsVol .qs-mute"), icon(vol.muted ? "mute" : "speaker"));
    $("#qsBright").hidden = bright == null;
    if (bright != null) $("#qsBright input").value = bright;
  } catch (e) {
    sysNote("Couldn't reach Windows: " + e.message);
  }
}

// Wi-Fi and Bluetooth on/off, airplane mode
async function setRadio(kind, on) {
  try { await system("setRadio", { kind, on }); } catch (e) { sysNote(e.message); }
  setTimeout(refreshSystem, 600);
}
$("#qsWifi .qs-on").addEventListener("click", () => setRadio("WiFi", !radios.WiFi));
$("#qsBt .qs-on").addEventListener("click", () => setRadio("Bluetooth", !radios.Bluetooth));
$("#qsPlane .qs-on").addEventListener("click", async () => {
  const plane = !radios.WiFi && !radios.Bluetooth;
  for (const kind of ["WiFi", "Bluetooth"]) if (kind in radios) await system("setRadio", { kind, on: plane }).catch(e => sysNote(e.message));
  setTimeout(refreshSystem, 600);
});

// Volume and brightness (sent a moment after you stop dragging)
let levelTimer = 0;
$("#qsVol input").addEventListener("input", e => {
  $("#qsVol .qs-num").textContent = e.target.value;
  clearTimeout(levelTimer);
  levelTimer = setTimeout(() => system("setVolume", { level: +e.target.value }).catch(err => sysNote(err.message)), 120);
});
$("#qsVol .qs-mute").addEventListener("click", async () => {
  await system("setMute", { muted: !$("#qsVol").classList.contains("muted") }).catch(err => sysNote(err.message));
  refreshSystem();
});
$("#qsBright input").addEventListener("input", e => {
  clearTimeout(levelTimer);
  levelTimer = setTimeout(() => system("setBrightness", { level: +e.target.value }).catch(err => sysNote(err.message)), 150);
});

// Wi-Fi networks
const bars = n => (n > 75 ? 4 : n > 50 ? 3 : n > 25 ? 2 : 1);
async function drawWifi() {
  const list = $("#wifiList");
  setHTML(list, `<p class="hint qs-wait"><span class="spinner"></span> Looking for networks…</p>`);
  let nets, now;
  try { [nets, now] = await Promise.all([system("wifiList"), system("wifiNow")]); }
  catch (e) {
    if (e.message === "LOCATION") {
      setHTML(list, `<p class="hint">${onMac ? "macOS" : "Windows"} only lists Wi-Fi networks when Location is on.</p><button class="btn" data-settings="ms-settings:privacy-location">Open Location settings</button>`);
    } else setHTML(list, `<p class="hint"></p>`), (list.querySelector("p").textContent = "Couldn't list networks: " + e.message);
    return;
  }
  list.textContent = "";
  for (const n of nets) {
    const here = now.state === "connected" && now.ssid === n.ssid;
    const row = html("div", "qs-item" + (here ? " on" : ""));
    setHTML(row, `<span class="qs-ico">${icon("wifi")}</span><span class="qs-what"><b></b><small></small></span>${n.open ? "" : `<span class="qs-lock">${icon("lock")}</span>`}`);
    row.querySelector("b").textContent = n.ssid;
    row.querySelector("small").textContent = here ? "Connected" : n.known ? "Saved" : n.open ? "Open" : "Secured";
    row.querySelector(".qs-ico").dataset.bars = bars(n.signal);
    row.addEventListener("click", () => wifiRow(row, n, here));
    list.append(row);
  }
  if (!nets.length) setHTML(list, `<p class="hint">No networks found.</p>`);
}
function wifiRow(row, n, here) {
  if (row.querySelector(".qs-act")) return;
  const act = html("div", "qs-act");
  if (here) {
    setHTML(act, `<button class="btn">Disconnect</button>`);
    act.querySelector("button").addEventListener("click", async e => { e.stopPropagation(); await system("wifiDisconnect").catch(() => {}); drawWifi(); refreshSystem(); });
  } else if (n.known || n.open) {
    setHTML(act, `<button class="btn primary">Connect</button>`);
    act.querySelector("button").addEventListener("click", e => { e.stopPropagation(); joinWifi(act, n.ssid, ""); });
  } else {
    setHTML(act, `<input type="password" placeholder="Wi-Fi password" autocomplete="off"><button class="btn primary">Connect</button>`);
    const pass = act.querySelector("input");
    const go = e => { e.stopPropagation(); if (pass.value) joinWifi(act, n.ssid, pass.value); };
    act.querySelector("button").addEventListener("click", go);
    pass.addEventListener("keydown", e => e.key === "Enter" && go(e));
    pass.addEventListener("click", e => e.stopPropagation());
    setTimeout(() => pass.focus(), 30);
  }
  row.append(act);
}
async function joinWifi(act, ssid, password) {
  setHTML(act, `<span class="hint"><span class="spinner"></span> Connecting…</span>`);
  try {
    const r = await system("wifiConnect", { ssid, password });
    act.textContent = r.now?.state === "connected" && r.now.ssid === ssid ? "Connected" : "Couldn't connect. Check the password and try again.";
  } catch (e) { act.textContent = "Couldn't connect: " + e.message; }
  setTimeout(() => { drawWifi(); refreshSystem(); }, 1500);
}
$("#quick .qs-refresh").addEventListener("click", drawWifi);

// Bluetooth devices
async function drawBluetooth(found) {
  const list = $("#btList");
  if (!found) setHTML(list, `<p class="hint qs-wait"><span class="spinner"></span> Loading devices…</p>`);
  let paired = [];
  try { paired = await system("btPaired"); } catch (e) { list.textContent = "Couldn't list devices: " + e.message; return; }
  list.textContent = "";
  const section = (title, items, action) => {
    if (!items.length) return;
    list.append(html("h4", "qs-sub", title));
    for (const d of items) {
      const row = html("div", "qs-item");
      setHTML(row, `<span class="qs-ico">${icon("bluetooth")}</span><span class="qs-what"><b></b></span><button class="btn"></button>`);
      row.querySelector("b").textContent = d.name;
      const b = row.querySelector("button");
      b.textContent = action.label;
      b.addEventListener("click", async () => {
        b.disabled = true;
        b.textContent = action.busy;
        try {
          const status = await system(action.cmd, { id: d.id });
          b.textContent = /^(Paired|AlreadyPaired|Unpaired|AlreadyUnpaired)$/.test(status) ? action.done : "Didn't work";
          if (b.textContent === "Didn't work") row.append(html("small", "qs-why", `Windows said "${status}". If the device asks for a code, finish in Windows' Bluetooth settings.`));
        } catch (e) { b.textContent = "Didn't work"; row.append(html("small", "qs-why", e.message)); }
        setTimeout(() => drawBluetooth(found), 2000);
      });
      list.append(row);
    }
  };
  section("Your devices", paired, { label: "Remove", busy: "Removing…", done: "Removed", cmd: "btUnpair" });
  section("Found nearby", (found || []).filter(d => !paired.some(p => p.id === d.id)), { label: "Pair", busy: "Pairing…", done: "Paired", cmd: "btPair" });
  if (!paired.length && !found?.length) setHTML(list, `<p class="hint">No devices yet. Put your device in pairing mode and press "Add a device".</p>`);
}
$("#btScan").addEventListener("click", async () => {
  const b = $("#btScan");
  b.disabled = true;
  b.textContent = "Looking…";
  try { await drawBluetooth(await system("btScan")); } catch (e) { sysNote(e.message); }
  b.disabled = false;
  b.textContent = "Add a device";
});

// Night light: a warm layer over all of Aquaris
function applyNight() {
  const n = settings.aquarisNight;
  $("#nightlight").hidden = !n.on;
  $("#nightlight").style.setProperty("--warmth", (n.warmth / 100).toFixed(2));
}
$("#qsNight .qs-on").addEventListener("click", () => save({ aquarisNight: { ...settings.aquarisNight, on: !settings.aquarisNight.on } }).then(drawQuick));
$("#nightWarmth").addEventListener("input", e => { settings.aquarisNight = { ...settings.aquarisNight, warmth: +e.target.value, on: true }; applyNight(); });
$("#nightWarmth").addEventListener("change", () => save({ aquarisNight: settings.aquarisNight }));

const isFullscreen = () => (inChrome ? window.fullScreen : !!document.fullscreenElement);
function toggleFullscreen() {
  if (inChrome) window.fullScreen = !window.fullScreen;
  else document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
}

// Shut down: Aquaris is its own app, so this closes it (everything in it goes with it)
function shutDown() {
  if (!inChrome) return;
  Services.startup.quit(Ci.nsIAppStartup.eAttemptQuit);
}

// ================= Desktop icons =================

// Icons sit in a grid. Drag one and let go: it snaps to the nearest free spot (or swaps places).
const CELL = { w: 92, h: 100, x: 16, y: 16 };
function gridSize() {
  const d = deskRect();
  return { cols: Math.max(1, Math.floor((d.width - CELL.x) / CELL.w)), rows: Math.max(1, Math.floor((d.height - CELL.y - 96) / CELL.h)) };
}
function drawIcons() {
  setTimeout(() => typeof paintBadges === "function" && paintBadges(), 0);
  const box = $("#icons");
  box.textContent = "";
  box.hidden = !settings.aquarisDesktopIcons;
  const { cols, rows } = gridSize();
  const spots = { ...settings.aquarisSpots };
  // Widgets cover some spots: icons never sit under them (an icon that was there moves on)
  const blocked = typeof widgetCells === "function" ? widgetCells() : new Set();
  const bumped = {};
  for (const id in spots) if (blocked.has(spots[id].join())) { bumped[id] = spots[id]; delete spots[id]; }
  const taken = new Set([...Object.values(spots).map(s => s.join()), ...blocked]);
  // Apps in a folder live inside the folder, so the folder gets the spot instead
  const items = [
    ...everyApp().filter(a => !settings.aquarisHidden.includes(a.id) && !folderOf(a.id)).map(app => ({ id: app.id, app })),
    ...appFolders().map(folder => ({ id: folder.id, folder }))
  ];
  // Icons without a spot go into the first free ones, top to bottom, then the next column
  let next = 0;
  for (const it of items) {
    if (spots[it.id] && spots[it.id][0] < cols && spots[it.id][1] < rows) continue;
    // one a widget landed on goes to the nearest free spot
    if (bumped[it.id]) {
      const [c0, r0] = bumped[it.id];
      let best = null;
      for (let cc = 0; cc < cols; cc++) for (let rr = 0; rr < rows; rr++) {
        if (taken.has(cc + "," + rr)) continue;
        const d = Math.hypot(cc - c0, rr - r0);
        if (!best || d < best[2]) best = [cc, rr, d];
      }
      if (best) { spots[it.id] = [best[0], best[1]]; taken.add(best[0] + "," + best[1]); continue; }
    }
    while (taken.has([Math.floor(next / rows), next % rows].join())) next++;
    spots[it.id] = [Math.floor(next / rows), next % rows];
    taken.add(spots[it.id].join());
  }
  items.forEach((it, i) => {
    const b = html("button", "icon" + (it.folder ? " folder" : ""));
    b.setAttribute("role", "listitem");
    if (it.folder) {
      b.append(folderTile(it.folder), html("span", "", it.folder.name));
      b.title = folderApps(it.folder).map(a => a.name).join(", ");
      b.dataset.folder = it.folder.id;
      it.open = () => openFolder(it.folder, b);
      it.menu = e => folderMenu(e, it.folder, b);
    } else {
      b.append(tile(it.app), html("span", "", it.app.name));
      b.title = it.app.about || "";
      b.dataset.app = it.app.id;
      it.open = () => openApp(it.app);
      it.menu = e => appMenu(e, it.app);
    }
    const [c, r] = spots[it.id];
    b.style.left = CELL.x + c * CELL.w + "px";
    b.style.top = CELL.y + r * CELL.h + "px";
    b.style.transitionDelay = document.body.classList.contains("opening") ? `${0.4 + i * 0.04}s` : "";
    b.addEventListener("dblclick", it.open);
    b.addEventListener("keydown", e => e.key === "Enter" && it.open());
    b.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); it.menu(e); });
    b.addEventListener("pointerdown", e => dragIcon(e, b, it, spots));
    box.append(b);
  });
}
// Drag an icon to a new spot. Drop it right ON another app and they make a folder, like on a phone;
// drop it on a folder and it goes in. Dropped next to the middle, the two just swap places.
function dragIcon(e, b, it, spots) {
  if (e.button !== 0) return;
  $("#icons").querySelectorAll(".on").forEach(x => x.classList.remove("on"));
  b.classList.add("on");
  const sx = e.clientX, sy = e.clientY, left = parseFloat(b.style.left), top = parseFloat(b.style.top);
  let moved = false, held = false, into = null;
  try { b.setPointerCapture(e.pointerId); } catch {}
  // Fingers (iPad): a tap opens the app, holding a finger on it shows its menu
  const touch = e.pointerType === "touch";
  const hold = touch ? setTimeout(() => { held = true; it.menu({ clientX: e.clientX, clientY: e.clientY, preventDefault() {}, stopPropagation() {} }); }, 550) : 0;
  const cellAt = () => {
    const { cols, rows } = gridSize();
    const x = parseFloat(b.style.left), y = parseFloat(b.style.top);
    const c = Math.max(0, Math.min(cols - 1, Math.round((x - CELL.x) / CELL.w)));
    const r = Math.max(0, Math.min(rows - 1, Math.round((y - CELL.y) / CELL.h)));
    // "on top of" = within a third of the icon's middle
    const close = Math.abs(x - (CELL.x + c * CELL.w)) < CELL.w * 0.33 && Math.abs(y - (CELL.y + r * CELL.h)) < CELL.h * 0.33;
    const other = Object.keys(spots).find(id => id !== it.id && spots[id][0] === c && spots[id][1] === r && $(`#icons [data-app="${id}"], #icons [data-folder="${id}"]`));
    return { c, r, other, close };
  };
  const move = ev => {
    if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < (touch ? 10 : 5)) return;
    clearTimeout(hold);
    moved = true;
    b.classList.add("dragging-icon");
    b.style.left = left + ev.clientX - sx + "px";
    b.style.top = top + ev.clientY - sy + "px";
    const { other, close } = cellAt();
    const target = !it.folder && other && close ? $(`#icons [data-app="${other}"], #icons [data-folder="${other}"]`) : null;
    if (target !== into) { into?.classList.remove("drop-into"); into = target; into?.classList.add("drop-into"); }
  };
  const up = () => {
    b.removeEventListener("pointermove", move);
    b.classList.remove("dragging-icon");
    into?.classList.remove("drop-into");
    clearTimeout(hold);
    if (!moved) { if (touch && !held && !twoFingersLately()) it.open(); return; }
    const { c, r, other, close } = cellAt();
    if (into && other) {
      const f = appFolders().find(f => f.id === other);
      return f ? addToFolder(it.id, f) : makeFolder(it.id, other);
    }
    // Dropped on a widget? It goes to the nearest free spot instead
    const blocked = typeof widgetCells === "function" ? widgetCells() : new Set();
    if (blocked.has(c + "," + r)) {
      const { cols, rows } = gridSize(), used = new Set(Object.entries(spots).filter(([id]) => id !== it.id).map(([, s]) => s.join()));
      let best = null;
      for (let cc = 0; cc < cols; cc++) for (let rr = 0; rr < rows; rr++) {
        const k = cc + "," + rr;
        if (blocked.has(k) || used.has(k)) continue;
        const d = Math.hypot(cc - c, rr - r);
        if (!best || d < best[2]) best = [cc, rr, d];
      }
      spots[it.id] = best ? [best[0], best[1]] : spots[it.id];
      return save({ aquarisSpots: spots });
    }
    // Someone already there? Swap places.
    if (other) spots[other] = spots[it.id];
    spots[it.id] = [c, r];
    save({ aquarisSpots: spots });
  };
  b.addEventListener("pointermove", move);
  b.addEventListener("pointerup", up, { once: true });
  b.addEventListener("pointercancel", up, { once: true });
}

// ----- App folders (desktop and Start share them) -----
const appFolders = () => settings.aquarisFolders || [];
const folderOf = id => appFolders().find(f => f.apps.includes(id));
const folderApps = f => f.apps.map(appById).filter(Boolean);
function folderTile(f, size = "") {
  const t = html("span", "tile folder-tile" + (size ? " " + size : ""));
  for (const app of folderApps(f).slice(0, 4)) t.append(tile(app));
  return t;
}
// Saves the folders. Like a phone, a folder with only one app left goes away and the app takes its place.
async function saveFolders(list) {
  const spots = { ...settings.aquarisSpots };
  const keep = [];
  for (const f of list) {
    const apps = [...new Set(f.apps)].filter(appById);
    if (apps.length >= 2) keep.push({ ...f, apps });
    else { if (apps[0] && spots[f.id]) spots[apps[0]] = spots[f.id]; delete spots[f.id]; }
  }
  await save({ aquarisFolders: keep, aquarisSpots: spots });
  if (!$("#launcher").hidden) drawLauncher($("#lnSearch").value);
  return keep;
}
const takeOut = (list, id) => list.map(f => ({ ...f, apps: f.apps.filter(a => a !== id) }));
// A guess at a name from what the apps are (a phone does this too); you can change it straight away
function folderName(apps) {
  const words = apps.map(a => (a.about || "").toLowerCase()).join(" ");
  const kinds = [["Games", /game|play|arcade/], ["Music", /music|song|listen/], ["School", /school|class|lesson|homework/], ["Chat", /chat|message|talk|mail/], ["Videos", /video|watch|stream/], ["Make", /design|draw|paint|edit|make/], ["Tools", /tool|calculat|clock|note|file/]];
  return (kinds.find(([, re]) => re.test(words)) || ["Folder"])[0];
}
async function makeFolder(dragged, onto) {
  const spots = { ...settings.aquarisSpots };
  const f = { id: "f-" + Date.now().toString(36), name: folderName([appById(onto), appById(dragged)].filter(Boolean)), apps: [onto, dragged] };
  if (spots[onto]) spots[f.id] = spots[onto];
  delete spots[onto]; delete spots[dragged];
  settings.aquarisSpots = spots;
  const list = await saveFolders([...takeOut(appFolders(), dragged).map(f2 => f2.apps.includes(onto) ? { ...f2, apps: f2.apps.filter(a => a !== onto) } : f2), f]);
  const made = list.find(x => x.id === f.id);
  if (made) openFolder(made, null, { rename: true });
  return made;
}
async function addToFolder(id, f) {
  const spots = { ...settings.aquarisSpots };
  delete spots[id];
  settings.aquarisSpots = spots;
  return saveFolders(takeOut(appFolders(), id).map(x => (x.id === f.id ? { ...x, apps: [...x.apps, id] } : x)));
}
async function removeFromFolder(id) {
  const spots = { ...settings.aquarisSpots };
  delete spots[id];
  settings.aquarisSpots = spots;
  return saveFolders(takeOut(appFolders(), id));
}
function folderMenu(e, f, from) {
  showMenu(e, [
    ["Open", () => openFolder(f, from)],
    ["Rename", () => openFolder(f, from, { rename: true })],
    null,
    ["Take all the apps out", () => saveFolders(appFolders().filter(x => x.id !== f.id).concat({ ...f, apps: [] }))]
  ]);
}
// The open folder: a glass panel with the apps, like a phone's. Click outside or press Esc to close it.
// Drag an app out of the panel to take it out of the folder.
function openFolder(f, from, { rename = false } = {}) {
  let pop = $("#folderPop");
  if (!pop) {
    pop = html("div");
    pop.id = "folderPop";
    pop.addEventListener("pointerdown", e => { if (e.target === pop) closeFolder(); });
    document.body.append(pop);
  }
  pop.textContent = "";
  pop.hidden = false;
  pop.dataset.folder = f.id;
  const panel = html("div", "fp-panel");
  const name = html("input", "fp-name");
  name.value = f.name;
  name.spellcheck = false;
  name.setAttribute("aria-label", "Folder name");
  const rn = () => { const v = name.value.trim() || "Folder"; if (v !== f.name) { f.name = v; saveFolders(appFolders().map(x => (x.id === f.id ? { ...x, name: v } : x))); } };
  name.addEventListener("change", rn);
  name.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); e.stopPropagation(); rn(); name.blur(); } });
  const grid = html("div", "fp-grid");
  for (const app of folderApps(f)) {
    const b = html("button", "ln-app fp-app");
    b.append(tile(app), html("span", "", app.name));
    b.dataset.app = app.id;
    b.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); showMenu(e, [["Open", () => { closeFolder(); closeOverlays(); openApp(app); }], ["Take out of the folder", () => folderTakeOut(app.id)]]); });
    b.addEventListener("pointerdown", e => dragFromFolder(e, b, app, panel));
    grid.append(b);
  }
  panel.append(name, grid);
  pop.append(panel);
  if (rename) setTimeout(() => { name.focus(); name.select(); }, 30);
}
function closeFolder() {
  const pop = $("#folderPop");
  if (!pop || pop.hidden) return;
  pop.querySelector(".fp-name")?.dispatchEvent(new Event("change"));
  pop.hidden = true;
}
async function folderTakeOut(id) {
  const fid = $("#folderPop")?.dataset.folder;
  const list = await removeFromFolder(id);
  const f = list.find(x => x.id === fid);
  f ? openFolder(f) : closeFolder();
}
function dragFromFolder(e, b, app, panel) {
  if (e.button !== 0) return;
  const sx = e.clientX, sy = e.clientY;
  let moved = false;
  try { b.setPointerCapture(e.pointerId); } catch {}
  const move = ev => {
    if (!moved && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
    moved = true;
    b.classList.add("fp-drag");
    b.style.transform = `translate(${ev.clientX - sx}px, ${ev.clientY - sy}px)`;
    const r = panel.getBoundingClientRect();
    panel.classList.toggle("fp-leaving", ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom);
  };
  const up = ev => {
    b.removeEventListener("pointermove", move);
    if (!moved) { closeFolder(); closeOverlays(); openApp(app); return; }
    const out = panel.classList.contains("fp-leaving");
    panel.classList.remove("fp-leaving");
    b.classList.remove("fp-drag");
    b.style.transform = "";
    if (out) folderTakeOut(app.id);
  };
  b.addEventListener("pointermove", move);
  b.addEventListener("pointerup", up, { once: true });
  b.addEventListener("pointercancel", up, { once: true });
}
addEventListener("keydown", e => { if (e.key === "Escape" && $("#folderPop") && !$("#folderPop").hidden) { e.preventDefault(); e.stopPropagation(); closeFolder(); } }, true);

$("#desktop").addEventListener("pointerdown", e => {
  if (!e.target.closest(".icon")) $("#icons").querySelectorAll(".on").forEach(x => x.classList.remove("on"));
});
addEventListener("resize", () => { clearTimeout(drawIcons.t); drawIcons.t = setTimeout(drawIcons, 200); });

// Right-click the desktop
$("#desktop").addEventListener("contextmenu", e => {
  if (e.target.closest(".win, .icon")) return;
  e.preventDefault();
  const walls = WALLS.map(w => w[0]).filter(w => w !== "own" || settings.aquarisOwnWall);
  showMenu(e, [
    ["Next wallpaper", () => save({ aquarisWall: walls[(walls.indexOf(settings.aquarisWall) + 1) % walls.length] })],
    ["Personalise…", () => openSystem("settings")],
    null,
    ["Add an app…", () => openSystem("add")],
    ["Task manager", () => toggleOverlay("#tasks", true)],
    null,
    [settings.aquarisDesktopIcons ? "Hide desktop icons" : "Show desktop icons", () => save({ aquarisDesktopIcons: !settings.aquarisDesktopIcons })],
    ["Line up icons", () => save({ aquarisSpots: {} })]
  ]);
});

// ================= Aquaris's own windows =================

function openSystem(id) {
  closeOverlays();
  ({ settings: openSettings, about: openAbout, add: () => openAddApp() })[id]?.();
}
function nativeWin(id, size) {
  const old = wins.find(w => w.kind === "native" && w.app.id === id);
  if (old) { restore(old); return null; }
  const app = { ...SYSTEM[id], size };
  const win = makeWindow({ app, title: app.name, kind: "native" });
  const page = html("div", "page");
  win.body.append(page);
  return { win, page };
}

function openOwnApp(app, opts = {}) {
  const open = !opts.newWindow && appWindows(app.id)[0];
  if (open) return restore(open), open;
  if (opts.newWindow && !opts.rect) opts.rect = nextWindowRect(app.id);
  const win = makeWindow({ app, title: app.name, kind: "own", rect: opts.rect, state: opts.state === "max" || opts.state === "min-max" ? "max" : "normal" });
  if (opts.state?.startsWith("min")) setTimeout(() => minimise(win), 0);
  const page = html("div", "page own-" + app.id);
  win.body.append(page);
  (({ notepad: buildNotepad, calculator: buildCalculator, clock: buildClock, aquaapps: buildStore, files: buildFiles, paint: buildPaint, weather: buildWeather })[app.id] || ownBuilders[app.id])?.(page, win);
  return win;
}

// ----- Aqua Store (was AquaApps): Aquaris apps, web apps, private apps and Firefox extensions -----
// Laid out like a real app store: Discover (a featured app and shelves), a search box that looks
// through everything, compact rows (icon, name, one line, a Get/Open pill), and "See all" links.
// A daily featured app, picked from these (the first one you don't have yet)
const STORE_FEATURED = ["khan", "excalidraw", "protonmail", "duolingo", "figma", "ente", "geogebra", "wokwi", "tldraw", "ddg", "musiclab", "onshape", "element"];
// The Top 10 shelf on Discover, in order
const STORE_TOP10 = ["khan", "notion", "excalidraw", "photopea", "canva", "duolingo", "protonmail", "geogebra", "ente", "ytmusic"];
const STORE_SHELVES = [
  ["aquaris", "Aquaris originals", null],
  ["web", "School & work", "School & work"],
  ["private", "Private picks", null],
  ["web", "Learn", "Learn"],
  ["web", "Create", "Create"],
  ["web", "Code & engineering", "Code & engineering"]
];
function buildStore(page, win) {
  const navBtn = (id, ic, name) => `<button data-tab="${id}">${icon(ic)}<span>${name}</span></button>`;
  setHTML(page, `<div class="store">
    <aside class="store-nav">
      <label class="store-find">${icon("search")}<input placeholder="Search the Store" spellcheck="false"></label>
      ${navBtn("discover", "star", "Discover")}${navBtn("aquaris", "store", "Aquaris apps")}${navBtn("web", "globe", "Web apps")}${navBtn("private", "lock", "Private")}${navBtn("extensions", "box", "Extensions")}${typeof drawBuddiesPage === "function" ? navBtn("buddies", "heart", "Buddies") : ""}
      <span class="store-nav-gap"></span>
      ${navBtn("library", "grid", "Your library")}
    </aside>
    <div class="store-main">
      <header class="store-head"><h2></h2><p class="hint"></p></header>
      <div class="store-grid"></div>
      <div class="store-ext" hidden></div>
    </div></div>`);
  let tab = "discover";
  const find = page.querySelector(".store-find input");
  const heads = {
    discover: ["Discover", ""],
    aquaris: ["Aquaris apps", "Made by Aquaris, for Aquaris. Nothing from the internet, nothing to sign in to."],
    web: ["Web apps", "Websites that work great as apps, including ones that do the job of programs on Windows and Mac. Get any you like, or add your own."],
    private: ["Private", "Open-source and privacy-first web apps, each next to the big-company app it can replace. They don't sell what you do, and many encrypt your stuff so only you can read it."],
    extensions: ["Extensions", "Firefox extensions work everywhere in Aquaris: in every app, window and Aeris tab. uBlock Origin blocks ads in all of them at once."],
    library: ["Your library", "Everything you have in Aquaris."],
    buddies: ["Buddies", ""],
    search: ["Results", ""]
  };
  const isIn = a => everyApp().some(x => x.id === a.id);
  const ownList = () => [...(inChrome ? [AERIS_APP] : []), ...OWN_APPS.filter(a => a.id !== "aquaapps" && a.id !== "studio" && a.id !== "arcade" && !a.termOnly && (inChrome || a.id !== "meridian"))];
  const swaps = new Map(PRIVATE_APP_SECTIONS.flatMap(x => x[1]));
  const webSection = name => (WEB_APP_SECTIONS.find(x => x[0] === name)?.[1] || []).map(id => AQUARIS_APPS.find(a => a.id === id)).filter(Boolean);
  const privateApps = () => PRIVATE_APP_SECTIONS.flatMap(x => x[1]).map(([id]) => AQUARIS_APPS.find(a => a.id === id)).filter(Boolean);

  // The Get / Open pill (and Remove, in Your library)
  const buttons = (app, full) => {
    const btns = html("div", "store-btns");
    if (isIn(app)) {
      const open = html("button", "btn store-pill", "Open");
      open.addEventListener("click", () => openApp(app));
      btns.append(open);
      if (app.browser && inChrome && app.id === browserApp().id) btns.append(html("span", "store-tag", "Your default browser"));
      else if (full && (app.id !== "aeris" || inChrome)) {
        const rm = html("button", "btn store-pill store-rm", "Remove");
        rm.addEventListener("click", async () => { await uninstall(app); draw(); });
        btns.append(rm);
      }
    } else {
      const get = html("button", "btn primary store-pill", "Get");
      get.addEventListener("click", async () => {
        get.disabled = true;
        get.textContent = "Getting…";
        await new Promise(r => setTimeout(r, 500));
        await install(app);
        draw();
      });
      btns.append(get);
    }
    return btns;
  };
  // One app: a compact row
  const row = (app, opts = {}) => {
    const card = html("div", "store-card");
    card.append(tile(app, "big"));
    const words = html("div", "store-words");
    words.append(html("b", "", app.name), html("small", "", app.about || ""));
    const instead = (opts.private && swaps.get(app.id)) || app.instead;
    if (app.own) words.append(html("span", "store-tag", "Aquaris original"));
    else if (instead) words.append(html("span", "store-tag store-instead", "Instead of " + instead));
    card.append(words, buttons(app, tab === "library"));
    if (isIn(app) && (app.id !== "aeris" || inChrome) && !(app.browser && inChrome && app.id === browserApp().id))
      card.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); showMenu(e, [["Open", () => openApp(app)], ["Remove", async () => { await uninstall(app); draw(); }]]); });
    return card;
  };
  const shelfHead = (grid, title, go) => {
    const h = html("div", "store-cat", title);
    if (go) {
      const all = html("button", "store-all", "See all");
      all.addEventListener("click", () => { tab = go; draw(); page.querySelector(".store-main").scrollTop = 0; });
      h.append(all);
    }
    grid.append(h);
  };
  // The big featured card at the top of Discover
  const hero = grid => {
    const day = Math.floor(Date.now() / 86400000);
    const pool = STORE_FEATURED.map(id => AQUARIS_APPS.find(a => a.id === id)).filter(Boolean);
    if (!pool.length) return;
    const fresh = pool.filter(a => !isIn(a));
    const list = fresh.length ? fresh : pool;
    const app = list[day % list.length];
    const box = html("div", "store-hero");
    box.style.setProperty("--c", app.color || "#1e86e0");
    const words = html("div", "store-hero-words");
    words.append(html("span", "store-hero-kicker", "Featured today"), html("div", "store-hero-name", app.name), html("div", "store-hero-about", app.about || ""));
    const instead = swaps.get(app.id) || app.instead;
    if (instead) words.append(html("span", "store-tag store-instead", "Instead of " + instead));
    words.append(buttons(app));
    box.append(words, tile(app, "big"));
    grid.append(box);
  };

  const draw = () => {
    const q = find.value.trim().toLowerCase();
    const showing = q ? "search" : tab;
    page.querySelectorAll(".store-nav button").forEach(b => b.classList.toggle("on", !q && b.dataset.tab === tab));
    page.querySelector(".store-head h2").textContent = q ? `Results for “${find.value.trim()}”` : heads[tab][0];
    page.querySelector(".store-head p").textContent = q ? "" : heads[tab][1];
    page.querySelector(".store-head p").hidden = !page.querySelector(".store-head p").textContent;
    const grid = page.querySelector(".store-grid"), ext = page.querySelector(".store-ext");
    grid.hidden = showing === "extensions";
    ext.hidden = showing !== "extensions";
    if (showing === "buddies") { drawBuddiesPage(grid); return; }
    if (showing === "extensions") { if (!ext.dataset.drawn && typeof drawExtensionsPage === "function") { ext.dataset.drawn = "1"; drawExtensionsPage(ext); } return; }
    grid.textContent = "";
    grid.classList.toggle("discover", showing === "discover");
    if (showing === "search") {
      const seen = new Set();
      const all = [...ownList(), ...AQUARIS_APPS, ...everyApp()].filter(a => a.id !== "aquaapps" && !seen.has(a.id) && seen.add(a.id));
      const hits = all.filter(a => `${a.name} ${a.about || ""} ${a.instead || ""} ${swaps.get(a.id) || ""}`.toLowerCase().includes(q));
      if (!hits.length) grid.append(html("p", "store-none", "Nothing in the Store matches that. Try another word, or add the website yourself."));
      for (const a of hits) grid.append(row(a, { private: swaps.has(a.id) }));
      return;
    }
    if (showing === "discover") {
      hero(grid);
      // Top 10: numbered, in two columns
      const top = STORE_TOP10.map(id => AQUARIS_APPS.find(a => a.id === id)).filter(Boolean);
      if (top.length) {
        shelfHead(grid, "Top 10");
        const list = html("ol", "store-top");
        top.forEach((a, i) => { const li = html("li"); li.append(html("span", "store-rank", String(i + 1)), row(a, { private: swaps.has(a.id) })); list.append(li); });
        grid.append(list);
      }
      for (const [go, title, section] of STORE_SHELVES) {
        const apps = go === "aquaris" ? ownList() : go === "private" ? privateApps() : webSection(section);
        shelfHead(grid, title, go);
        // a shelf: what you don't have yet first, six of them
        const sorted = [...apps.filter(a => !isIn(a)), ...apps.filter(isIn)].slice(0, 6);
        for (const a of sorted) grid.append(row(a, { private: go === "private" }));
      }
      return;
    }
    const sections = showing === "aquaris" ? [[null, ownList()]]
      : showing === "library" ? [[null, everyApp().filter(a => a.id !== "aquaapps")]]
      : showing === "private" ? PRIVATE_APP_SECTIONS.map(([t, pairs]) => [t, pairs.map(([id]) => AQUARIS_APPS.find(a => a.id === id)).filter(Boolean)])
      : (() => {
        const placed = new Set(WEB_APP_SECTIONS.flatMap(x => x[1]));
        const out = WEB_APP_SECTIONS.map(([t, ids]) => [t, ids.map(id => AQUARIS_APPS.find(a => a.id === id)).filter(Boolean)]);
        const rest = AQUARIS_APPS.filter(a => !placed.has(a.id) && !a.privOnly);
        if (rest.length) out.push(["More", rest]);
        return out;
      })();
    for (const [title, apps] of sections.filter(x => x[1].length)) {
      if (title) shelfHead(grid, title);
      for (const app of apps) grid.append(row(app, { private: showing === "private" }));
    }
    if (showing === "web") {
      const add = html("button", "store-card store-add");
      add.append(tile(SYSTEM.add, "big"), html("b", "", "Add a website"));
      add.addEventListener("click", () => openSystem("add"));
      grid.append(add);
    }
  };
  page.querySelector(".store-nav").addEventListener("click", e => {
    const b = e.target.closest("button[data-tab]");
    if (!b) return;
    tab = b.dataset.tab;
    find.value = "";
    draw();
    page.querySelector(".store-main").scrollTop = 0;
  });
  find.addEventListener("input", draw);
  find.addEventListener("keydown", e => { if (e.key === "Escape") { find.value = ""; draw(); } e.stopPropagation(); });
  win.redraw = draw;
  win.storeTab = t => { tab = t; find.value = ""; draw(); };
  draw();
}

// ----- Files: like Windows File Explorer -----
// Back / forward / up, an address bar and search; a command bar (New, Cut, Copy, Paste, Rename,
// Delete, Sort, View); your folders and This PC on the left; details or big icons; a status bar.
// Files open in the program Windows uses for them (pictures in Aquaris's viewer). Delete moves
// things to the Recycle Bin. "Paste" copies (or moves, after Cut) inside your own folders.
let fileClip = null; // { mode: "copy" | "cut", paths: [] }
// Files. With `pick` it's Aquaris's file picker instead (see picker.js): { multiple, filters, start, done }
function buildFiles(page, win, pick) {
  let pickExts = null;   // the file types the picker shows (null = everything)
  setHTML(page, `<div class="fx mx-split finder">
    <nav class="mx-side fx-nav" aria-label="Places"></nav>
    <div class="fx-main">
      <header class="mx-toolbar fx-top" role="toolbar" aria-label="Files">
        <span class="fx-hist"><button class="mx-icon-btn" data-a="back" title="Back (Alt+Left)">${icon("left")}</button><button class="mx-icon-btn" data-a="forward" title="Forward (Alt+Right)">${icon("right")}</button></span>
        <b class="fx-title"></b>
        <span class="mx-flex"></span>
        <span class="mx-seg fx-views" aria-label="View as"><button data-v="icons" title="Icons">${icon("grid")}</button><button data-v="details" title="List">${icon("list")}</button><button data-v="columns" title="Columns">${icon("columns")}</button><button data-v="gallery" title="Gallery">${icon("gallery")}</button></span>
        <button class="mx-icon-btn" data-a="sort" title="Sort by">${icon("sort")}</button>
        <button class="mx-icon-btn" data-a="new" title="New">${icon("plus")}</button>
        <button class="mx-icon-btn fx-tagbtn" data-a="tags" title="Tags"><span class="fx-tagdots" aria-hidden="true"><i class="t-red"></i><i class="t-yellow"></i><i class="t-blue"></i></span></button>
        <button class="mx-icon-btn" data-a="more" title="Actions">${icon("more")}</button>
        <label class="fx-search">${icon("search")}<input placeholder="Search" aria-label="Search this folder" spellcheck="false"></label>
      </header>
      <div class="fx-head" role="group" aria-label="Sort by"><button data-sort="name">Name</button><button data-sort="when">Date Modified</button><button data-sort="size">Size</button><button data-sort="type">Kind</button></div>
      <div class="fx-gal" role="region" aria-label="Preview" hidden></div>
      <div class="fx-list" role="listbox" aria-multiselectable="true" tabindex="0"></div>
      <div class="fx-cols" role="group" aria-label="Columns" tabindex="0" hidden></div>
      <footer class="fx-status">
        <div class="fx-address" title="Click to type a folder's address"><nav class="fx-crumbs" aria-label="Path"></nav><input class="fx-typed" aria-label="Folder address" spellcheck="false" hidden></div>
        <span class="fx-count"></span><span class="fx-sel" role="status"></span>
      </footer>
    </div>
  </div>`);
  if (!inChrome) { page.querySelector(".fx-list").textContent = "Files works inside Aeris."; return; }
  const PC = "::pc";
  const home = Services.dirsvc.get("Home", Ci.nsIFile).path;
  // The system's own idea of where these folders are (Windows can move them into OneDrive; Linux has XDG folders)
  const known = (key, name) => {
    for (const k of [key, ...({ Desk: ["XDGDesk"], Pers: ["XDGDocs", "Docs"], DfltDwnld: ["XDGDwnld"], Pict: ["XDGPict"], Music: ["XDGMusic"], Vids: ["XDGVids"] }[key] || [])]) {
      try { return Services.dirsvc.get(k, Ci.nsIFile).path; } catch {}
    }
    return PathUtils.join(home, name);
  };
  const places = [["Home", home, "home"], ["Desktop", known("Desk", "Desktop"), "grid"], ["Downloads", known("DfltDwnld", "Downloads"), "down"], ["Documents", known("Pers", "Documents"), "book"],
    ["Pictures", known("Pict", "Pictures"), "camera"], ["Music", known("Music", "Music"), "music"], ["Videos", known("Vids", "Videos"), "film"]];
  let here = home, back = [], fwd = [], items = [], sel = new Set(), anchor = null, sortBy = "when", sortUp = false, view = ["icons", "details", "columns", "gallery"].includes(settings.aquarisFilesView) ? settings.aquarisFilesView : "details";
  // Mac Finder ideas: folders that fold open in the list, columns, a gallery, Recents and colour tags
  const RECENT = "::recent", open = new Set(), kids = new Map(), byPath = new Map();
  let colChain = [];
  const virt = () => here === PC || here.startsWith("::");
  // the sort you picked last, remembered for next time
  const loadSort = () => { const [b, d] = String(settings.aquarisFilesSort || "when:down").split(":"); sortBy = ["name", "when", "type", "size"].includes(b) ? b : "when"; sortUp = d === "up"; };
  const saveSort = () => { settings.aquarisFilesSort = `${sortBy}:${sortUp ? "up" : "down"}`; store.set({ aquarisFilesSort: settings.aquarisFilesSort }); };
  loadSort();
  const setView = v => { view = v; settings.aquarisFilesView = v; store.set({ aquarisFilesView: v }); draw(); };
  const TAGS = [["red", "Red"], ["orange", "Orange"], ["yellow", "Yellow"], ["green", "Green"], ["blue", "Blue"], ["purple", "Purple"], ["grey", "Grey"]];
  const tagsOf = path => settings.aquarisFileTags?.[path] || [];
  const setTag = (paths, t, on) => {
    const all = { ...(settings.aquarisFileTags || {}) };
    for (const path of paths) {
      const now = (all[path] || []).filter(x => x !== t);
      if (on) now.push(t);
      if (now.length) all[path] = now; else delete all[path];
    }
    settings.aquarisFileTags = all;
    store.set({ aquarisFileTags: all });
    here.startsWith("::tag:") ? go(here, "hist") : draw();
  };
  const $p = s => page.querySelector(s);
  const list = $p(".fx-list");
  const listId = "fx" + Math.random().toString(36).slice(2, 8);   // ids for the rows (screen readers)
  const nsFile = path => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(path); return f; };
  const drives = async () => {
    const out = [];
    if (Services.appinfo.OS === "WINNT") {
      for (const letter of "CDEFGHIJKLMNOPQRSTUVWXYZ") {
        const root = letter + ":\\";
        if (!(await IOUtils.exists(root).catch(() => false))) continue;
        let free = 0, total = 0;
        try { const f = nsFile(root); free = f.diskSpaceAvailable; total = f.diskCapacity; } catch {}
        out.push({ path: root, name: `Local Disk (${letter}:)`, free, total });
      }
    } else {
      // The computer itself, plus USB sticks and other disks (Mac: /Volumes; Linux: /media, /run/media, /mnt)
      const user = PathUtils.filename(home);
      const roots = onMac ? ["/Volumes"] : [`/media/${user}`, `/run/media/${user}`, "/mnt"];
      const disk = (path, name) => { let free = 0, total = 0; try { const f = nsFile(path); free = f.diskSpaceAvailable; total = f.diskCapacity; } catch {} return { path, name, free, total }; };
      out.push(disk("/", onMac ? "Macintosh HD" : "Computer"));
      for (const r of roots) {
        for (const child of await IOUtils.getChildren(r, { ignoreAbsent: true }).catch(() => [])) {
          if (onMac && PathUtils.filename(child) === "Macintosh HD") continue;
          if ((await IOUtils.stat(child).catch(() => null))?.type === "directory") out.push(disk(child, PathUtils.filename(child)));
        }
      }
    }
    return out;
  };
  // The sidebar: Places (Home), Pinned (folders you pinned) and Locations (the computer and its disks)
  const iconFor = path => (places.find(pl => pl[1] === path) || [, , "folder"])[2];
  const pinned = () => settings.aquarisQuickAccess ?? places.slice(1).map(pl => pl[1]);
  const pin = async (path, on) => {
    const now = pinned().filter(x => x !== path);
    await save({ aquarisQuickAccess: on ? [...now, path] : now });
    drawNav();
  };
  async function drawNav() {
    const nav = $p(".fx-nav");
    nav.textContent = "";
    const place = (name, path, ic, extra = "") => {
      const b = html("button", "mx-item fx-place" + extra);
      b.dataset.path = path;
      setHTML(b, icon(ic));
      b.append(html("span", "", name));
      b.classList.toggle("on", path === here);
      b.addEventListener("click", () => go(path));
      nav.append(b);
      return b;
    };
    nav.append(html("small", "mx-side-h", "Favourites"));
    place("Recents", RECENT, "clock");
    place("Home", home, "home");
    for (const path of pinned()) {
      if (!(await IOUtils.exists(path).catch(() => false))) continue;
      const b = place(nameOf(path), path, iconFor(path));
      b.title = path;
      b.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); showMenu(e, [["Open", () => go(path)], ["Unpin", () => pin(path, false)]]); });
      // drag pinned folders to put them in a different order
      b.draggable = true;
      b.addEventListener("dragstart", e => e.dataTransfer.setData("text/aquaris-pin", path));
      b.addEventListener("dragover", e => e.preventDefault());
      b.addEventListener("drop", e => {
        const from = e.dataTransfer.getData("text/aquaris-pin");
        if (!from || from === path) return;
        const list = pinned().filter(x => x !== from);
        list.splice(list.indexOf(path), 0, from);
        save({ aquarisQuickAccess: list }).then(drawNav);
      });
    }
    nav.append(html("small", "mx-side-h", "Locations"));
    place(nameOf(PC), PC, "pc");
    for (const d of await drives()) place(d.name, d.path, "drive");
    nav.append(html("small", "mx-side-h", "Tags"));
    for (const [t, name] of TAGS) {
      const b = place(name, "::tag:" + t, "circle");
      b.querySelector("svg")?.replaceWith(html("i", "fx-tag big t-" + t));
    }
  }
  drawNav();
  const kindOf = it => it.drive ? "drive" : it.dir ? "folder" : /\.(png|jpe?g|gif|webp|bmp|svg|heic|ico)$/i.test(it.name) ? "image" : /\.(mp4|mkv|mov|avi|webm)$/i.test(it.name) ? "film" : /\.(mp3|wav|flac|ogg|m4a)$/i.test(it.name) ? "music" : /\.(txt|md|docx?|pdf|pptx?|xlsx?|odt|rtf)$/i.test(it.name) ? "book" : /\.(zip|rar|7z|gz)$/i.test(it.name) ? "box" : /\.(exe|msi|bat|lnk|cmd)$/i.test(it.name) ? "gear" : "file";
  const TYPES = { txt: "Text Document", md: "Markdown File", pdf: "PDF Document", doc: "Word Document", docx: "Word Document", xls: "Excel Worksheet", xlsx: "Excel Worksheet", ppt: "PowerPoint", pptx: "PowerPoint", png: "PNG image", jpg: "JPEG image", jpeg: "JPEG image", gif: "GIF image", webp: "WebP image", svg: "SVG image", mp3: "MP3 audio", wav: "WAV audio", mp4: "MP4 video", mkv: "MKV video", zip: "Compressed (zipped) Folder", exe: "Application", lnk: "Shortcut", html: "HTML Document", js: "JavaScript File", json: "JSON File", py: "Python File" };
  const typeOf = it => it.drive ? "Local Disk" : it.dir ? "Folder" : TYPES[(it.name.split(".").pop() || "").toLowerCase()] || ((it.name.includes(".") ? it.name.split(".").pop().toUpperCase() + " " : "") + "File");
  const size = n => n < 1024 ? n + " bytes" : n < 1048576 ? Math.ceil(n / 1024) + " KB" : n < 1073741824 ? (n / 1048576).toFixed(1) + " MB" : (n / 1073741824).toFixed(1) + " GB";
  const nameOf = p => (p === PC ? (onWindows ? "This PC" : "Computer") : p === RECENT ? "Recents" : p.startsWith("::tag:") ? (TAGS.find(t => "::tag:" + t[0] === p)?.[1] || "Tag") : PathUtils.filename(p) || p);

  async function go(path, how = "new") {
    if (how === "new" && path !== here) { back.push(here); fwd = []; }
    here = path;
    sel.clear();
    $p(".fx-search input").value = "";
    page.querySelectorAll(".fx-place").forEach(b => b.classList.toggle("on", b.dataset.path === here));
    setHTML(list, `<p class="hint qs-wait"><span class="spinner"></span> Opening…</p>`);
    kids.clear();
    if (how === "new") { open.clear(); colChain = []; }
    if (path !== RECENT) loadSort();   // Recents sorts newest first just for itself
    try {
      if (path === PC) {
        items = (await drives()).map(d => ({ ...d, drive: true, dir: true, size: 0, when: 0 }));
      } else if (path === RECENT) {
        // Recents: the newest files in your usual folders
        const lists = await Promise.all(places.slice(1).map(pl => listFolder(pl[1]).catch(() => [])));
        items = lists.flat().filter(i => !i.dir).sort((a, b) => b.when - a.when).slice(0, 80);
        sortBy = "when"; sortUp = false;
      } else if (path.startsWith("::tag:")) {
        const t = path.slice(6);
        const tagged = Object.entries(settings.aquarisFileTags || {}).filter(([, ts]) => ts.includes(t)).map(([p]) => p);
        items = (await Promise.all(tagged.map(statItem))).filter(Boolean);
      } else items = await listFolder(path);
    } catch (e) {
      items = [];
      list.textContent = "Can't open this folder: " + (e.message || e);
      return;
    }
    draw();
  }
  // One thing on the disk → an item (null if it's hidden or gone)
  async function statItem(n) {
    try {
      if (Services.appinfo.OS === "WINNT") { const at = await IOUtils.getWindowsAttributes(n); if (at.hidden || at.system) return null; }
      const s = await IOUtils.stat(n);
      const it = { path: n, name: PathUtils.filename(n), dir: s.type === "directory", size: s.size, when: s.lastModified };
      byPath.set(n, it);
      return it;
    } catch { return null; }
  }
  async function listFolder(path) {
    const names = await IOUtils.getChildren(path, { ignoreAbsent: true });
    const stats = await Promise.all(names.slice(0, 5000).map(statItem));
    return stats.filter(s => s && !s.name.startsWith(".") && !/^(desktop\.ini|thumbs\.db|ntuser|appdata$)/i.test(s.name));
  }
  // A folder's insides, for the list's fold-out folders and the columns
  async function loadKids(path) {
    if (kids.has(path)) return;
    kids.set(path, null);
    kids.set(path, await listFolder(path).catch(() => []));
    draw();
  }
  function sorted() {
    return sortItems(items);
  }
  function sortItems(arr) {
    const q = $p(".fx-search input").value.trim().toLowerCase();
    const shown = arr.filter(i => (!q || i.name.toLowerCase().includes(q)) && (!pickExts || i.dir || pickExts.includes((i.name.split(".").pop() || "").toLowerCase())));
    const by = { name: i => i.name.toLowerCase(), when: i => i.when, type: i => typeOf(i), size: i => i.size }[sortBy];
    return shown.sort((a, b) => (b.dir - a.dir) || ((by(a) > by(b) ? 1 : by(a) < by(b) ? -1 : 0) * (sortUp ? 1 : -1)) || a.name.localeCompare(b.name, undefined, { numeric: true }));
  }
  let shown = [];
  // Screen readers: each item says its name, kind and whether it's picked; focus stays on the list
  const rowId = i => `${listId}-${i}`;
  function rowA11y(row, it, i, tree) {
    row.id = rowId(i);
    row.setAttribute("role", tree ? "treeitem" : "option");
    row.setAttribute("aria-selected", String(sel.has(it.path)));
    row.setAttribute("aria-label", it.drive ? `${it.name}, ${typeOf(it)}${it.total ? ", " + size(it.free) + " free" : ""}` : `${it.name}, ${typeOf(it)}${it.dir ? "" : ", " + size(it.size)}`);
    if (tree) {
      row.setAttribute("aria-level", String((it.depth || 0) + 1));
      if (it.dir) row.setAttribute("aria-expanded", String(open.has(it.path)));
    }
    if (sel.has(it.path) && !list.hasAttribute("aria-activedescendant")) list.setAttribute("aria-activedescendant", row.id);
  }
  function draw() {
    // address bar
    const crumbs = $p(".fx-crumbs");
    crumbs.textContent = "";
    const parts = [];
    if (virt()) parts.push(here);
    else { let p = here; while (p) { parts.unshift(p); const up = PathUtils.parent(p); if (!up || up === p) break; p = up; } parts.unshift(PC); }
    for (const part of parts) {
      const c = html("button", "fx-crumb", nameOf(part));
      c.addEventListener("click", e => { e.stopPropagation(); go(part); });
      if (part === parts[parts.length - 1]) c.setAttribute("aria-current", "location");
      crumbs.append(c);
    }
    $p(".fx-title").textContent = nameOf(here);
    page.querySelectorAll(".fx-views button").forEach(b => b.classList.toggle("on", b.dataset.v === view));
    page.querySelectorAll(".fx-head button").forEach(b => {
      b.classList.toggle("on", b.dataset.sort === sortBy);
      b.dataset.dir = sortUp ? "up" : "down";
      b.setAttribute("aria-pressed", String(b.dataset.sort === sortBy));
      b.setAttribute("aria-label", b.dataset.sort === sortBy ? `${b.textContent}, ${sortUp ? "ascending" : "descending"}` : b.textContent);
    });
    // For screen readers: the list is named after the folder; folded List view is a tree
    const tree = view === "details" && here !== PC;
    list.setAttribute("role", tree ? "tree" : "listbox");
    list.setAttribute("aria-label", nameOf(here));
    list.removeAttribute("aria-activedescendant");
    const cols = view === "columns" && here !== PC;
    list.classList.toggle("icons", view === "icons" || view === "gallery");
    list.classList.toggle("strip", view === "gallery" && here !== PC);
    list.classList.toggle("tree", view === "details");
    list.classList.toggle("pc", here === PC);
    list.hidden = cols;
    $p(".fx-cols").hidden = !cols;
    $p(".fx-gal").hidden = !(view === "gallery" && here !== PC);
    $p(".fx-head").hidden = view !== "details" || here === PC;
    // The list: folders that are folded open show their insides underneath, a step in
    const flat = [];
    const add = (arr, depth) => {
      for (const it of sortItems(arr)) {
        it.depth = depth;
        flat.push(it);
        if (view === "details" && it.dir && open.has(it.path)) { const k = kids.get(it.path); if (k) add(k, depth + 1); else loadKids(it.path); }
      }
    };
    add(items, 0);
    shown = flat;
    list.textContent = "";
    if (cols) { drawColumns(); status(); return; }
    shown.forEach((it, i) => {
      const row = html("div", "fx-item" + (sel.has(it.path) ? " on" : ""));
      if (view === "details" && here !== PC) {
        row.style.setProperty("--depth", it.depth || 0);
        const tw = html("span", "fx-tw" + (open.has(it.path) ? " open" : ""));
        if (it.dir) tw.addEventListener("click", e => { e.stopPropagation(); open.has(it.path) ? open.delete(it.path) : (open.add(it.path), loadKids(it.path)); draw(); });
        row.append(tw);
      }
      row.tabIndex = -1;
      rowA11y(row, it, i, tree);
      const k = kindOf(it);
      const ic = html("span", "fx-ico k-" + k);
      if (k === "folder") {
        const img = html("img", "fx-folder");
        img.src = "icons/apps/files.svg";
        img.alt = "";
        ic.append(img);
      } else if (view === "icons" && k === "image" && it.size < 25e6) {
        const img = html("img");
        img.loading = "lazy";
        img.src = PathUtils.toFileURI(it.path);
        img.alt = "";
        ic.append(img);
      } else setHTML(ic, icon(k));
      const nm = html("span", "fx-name", it.name);
      for (const t of tagsOf(it.path)) nm.append(html("i", "fx-tag t-" + t));
      row.append(ic, nm);
      row.title = it.name;
      if (it.drive) {
        const used = it.total ? 1 - it.free / it.total : 0;
        const bar = html("span", "fx-cap");
        const fill = html("i");
        fill.style.width = Math.round(used * 100) + "%";
        if (used > 0.9) fill.classList.add("full");
        bar.append(fill);
        row.append(bar, html("span", "fx-meta", it.total ? `${size(it.free)} free of ${size(it.total)}` : ""));
      } else {
        row.append(html("span", "fx-when", it.when ? new Date(it.when).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : ""),
          html("span", "fx-size", it.dir ? "--" : size(it.size)), html("span", "fx-type", typeOf(it)));
      }
      row.addEventListener("click", e => select(it, i, e));
      row.addEventListener("dblclick", () => openItem(it));
      row.addEventListener("contextmenu", e => {
        e.preventDefault();
        e.stopPropagation();
        if (!sel.has(it.path)) select(it, i, {});
        itemMenu(e);
      });
      list.append(row);
    });
    if (!shown.length) list.append(html("p", "hint fx-empty", $p(".fx-search input").value ? "No items match your search." : here.startsWith("::tag:") ? "Nothing has this tag yet. Right-click a file → Tags." : "This folder is empty."));
    if (view === "gallery" && here !== PC) drawGallery();
    status();
  }
  // ----- Columns: each folder you open shows its insides in the next column; a file shows a preview -----
  function drawColumns() {
    const box = $p(".fx-cols");
    const keep = box.scrollLeft;
    box.textContent = "";
    const folders = [here, ...colChain];
    folders.forEach((path, k) => {
      const arr = k === 0 ? items : kids.get(path);
      const col = html("div", "fx-col");
      col.setAttribute("role", "listbox");
      col.setAttribute("aria-label", nameOf(path));
      if (!arr) { if (!kids.has(path)) loadKids(path); col.append(html("p", "hint qs-wait", "…")); box.append(col); return; }
      for (const it of sortItems(arr)) {
        const row = html("div", "fx-item" + (sel.has(it.path) || colChain[k] === it.path ? " on" : "") + (colChain[k] === it.path && !sel.has(it.path) ? " trail" : ""));
        row.setAttribute("role", "option");
        row.setAttribute("aria-selected", String(sel.has(it.path) || colChain[k] === it.path));
        row.setAttribute("aria-label", `${it.name}, ${typeOf(it)}${it.dir ? "" : ", " + size(it.size)}`);
        const ic = html("span", "fx-ico k-" + kindOf(it));
        if (it.dir) { const img = html("img", "fx-folder"); img.src = "icons/apps/files.svg"; img.alt = ""; ic.append(img); } else setHTML(ic, icon(kindOf(it)));
        const nm = html("span", "fx-name", it.name);
        for (const t of tagsOf(it.path)) nm.append(html("i", "fx-tag t-" + t));
        row.append(ic, nm);
        if (it.dir) row.append(html("span", "fx-chev", "›"));
        row.addEventListener("click", () => {
          sel = new Set([it.path]);
          colChain = colChain.slice(0, k);
          if (it.dir) { colChain.push(it.path); loadKids(it.path); }
          drawColumns();
          status();
        });
        row.addEventListener("dblclick", () => openItem(it));
        row.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); sel = new Set([it.path]); drawColumns(); itemMenu(e); });
        col.append(row);
      }
      box.append(col);
    });
    const one = chosenItems();
    if (one.length === 1 && !one[0].dir) { const pv = html("div", "fx-col fx-colprev"); pv.setAttribute("role", "region"); pv.setAttribute("aria-label", "Preview"); previewInto(pv, one[0]); box.append(pv); }
    box.scrollLeft = keep;
    requestAnimationFrame(() => { box.scrollLeft = box.scrollWidth; });
  }
  // ----- Gallery: a big preview of the chosen file, with the folder as a strip underneath -----
  function drawGallery() {
    const it = chosenItems()[0] || shown.find(i => !i.dir) || shown[0];
    previewInto($p(".fx-gal"), it);
    list.querySelector(".fx-item.on")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  // A preview of one thing: pictures, videos, music, text, or its big icon, with its details
  function previewInto(box, it) {
    box.textContent = "";
    if (!it) { box.append(html("p", "hint", "Nothing here to show.")); return; }
    const k = kindOf(it), media = html("div", "fx-pv-media");
    const url = () => PathUtils.toFileURI(it.path);
    if (k === "image" && it.size < 60e6) { const img = html("img"); img.src = url(); img.alt = ""; media.append(img); }
    else if (k === "film") { const v = html("video"); v.src = url(); v.controls = true; v.preload = "metadata"; media.append(v); }
    else if (k === "music") { setHTML(media, icon("music")); const a = html("audio"); a.src = url(); a.controls = true; media.append(a); }
    else if (!it.dir && it.size < 4e6 && /\.(txt|md|json|js|mjs|css|html?|py|csv|log|xml|ini|ya?ml|bat|ps1|sh|ts)$/i.test(it.name)) {
      const pre = html("pre", "fx-pv-text", "…");
      media.append(pre);
      IOUtils.readUTF8(it.path).then(t => { pre.textContent = t.slice(0, 30000); }).catch(() => { pre.textContent = "Can't read this file."; });
    } else if (it.dir) { const img = html("img", "fx-folder"); img.src = "icons/apps/files.svg"; img.alt = ""; media.append(img); }
    else setHTML(media, icon(k));
    media.classList.add("k-" + k);
    const info = html("div", "fx-pv-info");
    info.append(html("b", "", it.name), html("span", "", typeOf(it) + (it.dir ? "" : " · " + size(it.size))));
    if (it.when) info.append(html("span", "", "Modified " + new Date(it.when).toLocaleString([], { dateStyle: "long", timeStyle: "short" })));
    const tags = tagsOf(it.path);
    if (tags.length) { const t = html("span", "fx-pv-tags"); for (const x of tags) t.append(html("i", "fx-tag t-" + x)); info.append(t); }
    box.append(media, info);
  }
  // ----- Quick Look: Space shows the chosen file big, over the window; arrows go to the next one -----
  function quickLook() {
    let box = $p(".fx-ql");
    if (box) return box.remove();
    const it = chosenItems()[0];
    if (!it) return;
    box = html("div", "fx-ql");
    const card = html("div", "fx-ql-card");
    box.append(card);
    previewInto(card, it);
    box.addEventListener("click", e => { if (e.target === box) box.remove(); });
    page.querySelector(".fx").append(box);
  }
  function select(it, i, e) {
    if (e.shiftKey && anchor != null) {
      const [a, b] = [anchor, i].sort((x, y) => x - y);
      if (!e.ctrlKey) sel.clear();
      for (let k = a; k <= b; k++) sel.add(shown[k].path);
    } else if (e.ctrlKey) {
      sel.has(it.path) ? sel.delete(it.path) : sel.add(it.path);
      anchor = i;
    } else {
      sel = new Set([it.path]);
      anchor = i;
    }
    list.querySelectorAll(".fx-item").forEach((r, k) => { const on = sel.has(shown[k].path); r.classList.toggle("on", on); r.setAttribute("aria-selected", String(on)); });
    list.setAttribute("aria-activedescendant", rowId(i));
    if (view === "gallery") drawGallery();
    const ql = $p(".fx-ql .fx-ql-card");
    if (ql && chosenItems()[0]) previewInto(ql, chosenItems()[0]);
    status();
  }
  function status() {
    const left = sizeLeft();
    $p(".fx-count").textContent = `${shown.length} item${shown.length === 1 ? "" : "s"}${left ? ", " + left : ""}`;
    const chosen = shown.filter(i => sel.has(i.path));
    const bytes = chosen.filter(i => !i.dir).reduce((s, i) => s + i.size, 0);
    $p(".fx-sel").textContent = chosen.length ? `${chosen.length} item${chosen.length === 1 ? "" : "s"} selected${bytes ? "  " + size(bytes) : ""}` : "";
    const none = !chosen.length || here === PC;
    $p('[data-a="new"]').disabled = virt();
    $p('[data-a="tags"]').disabled = !chosen.length || here === PC;
    $p('[data-a="back"]').disabled = !back.length;
    $p('[data-a="forward"]').disabled = !fwd.length;
    if (pick) pickStatus();
  }
  const chosenItems = () => [...sel].map(p => shown.find(i => i.path === p) || byPath.get(p)).filter(Boolean);
  const fx = { page, win, PC, get here() { return here; }, chosen: chosenItems, go: p => go(p), refresh: () => go(here, "hist"), freeName: (dir, name) => freeName(dir, name), kindOf: it => kindOf(it), places: () => [...places.map(pl => [pl[0], pl[1]]), ...pinned().filter(p => !places.some(pl => pl[1] === p)).map(p => [nameOf(p), p])] };
  if (win) win.fx = fx;   // (the automatic checks drive Files through this)
  const hooked = kind => filesMenuHooks.flatMap(h => { try { return h(fx, kind) || []; } catch (err) { console.warn("Files menu:", err); return []; } });
  const sizeLeft = () => { try { return virt() ? "" : size(nsFile(here).diskSpaceAvailable) + " available"; } catch { return ""; } };
  function openItem(it) {
    if (it.dir) return go(it.path);
    if (pick) return pickChoose([it.path]);
    // Videos, music and photos open in Aqua Player. Photos and songs bring the others in this folder
    // along, so the arrows go through them; a video plays on its own.
    const mk = typeof plKind === "function" && anyApp("player") ? plKind(it.name) : "";
    if (mk) {
      const same = mk === "video" ? [it] : shown.filter(x => !x.dir && plKind(x.name) === mk);
      return openMedia(same.map(x => plFromPath(x.path)), Math.max(0, same.indexOf(it)));
    }
    if (kindOf(it) === "image") return viewPicture(it.path);
    try { nsFile(it.path).launch(); } catch (e) { alertIn(page, "Couldn't open it: " + e.message); }
  }
  // free name for pasting/new items: "name (2).ext"
  async function freeName(dir, name) {
    let n = name, k = 2;
    const dot = name.lastIndexOf(".");
    const stem = dot > 0 ? name.slice(0, dot) : name, ext = dot > 0 ? name.slice(dot) : "";
    while (await IOUtils.exists(PathUtils.join(dir, n))) n = `${stem} (${k++})${ext}`;
    return PathUtils.join(dir, n);
  }
  async function act(a, e) {
    if (a === "back" && back.length) { fwd.push(here); go(back.pop(), "hist"); }
    if (a === "forward" && fwd.length) { back.push(here); go(fwd.pop(), "hist"); }
    if (a === "up") { if (virt()) return; const up = PathUtils.parent(here); go(up && up !== here ? up : PC); }
    if (a === "refresh") go(here, "hist");
    if (a === "new") {
      showMenu(e, [
        ["New folder", async () => { const name = await askText(page, "Name of the new folder", "New folder"); if (name) { await IOUtils.makeDirectory(await freeName(here, cleanName(name))).catch(err => alertIn(page, err.message)); go(here, "hist"); } }],
        ["New text file", async () => { await IOUtils.writeUTF8(await freeName(here, "New Text Document.txt"), "").catch(err => alertIn(page, err.message)); go(here, "hist"); }],
        ...hooked("new")
      ]);
    }
    if (a === "cut" || a === "copy") { fileClip = { mode: a, paths: chosenItems().map(i => i.path) }; status(); }
    if (a === "paste" && fileClip) {
      for (const src of fileClip.paths) {
        if (here === src || here.startsWith(src + "\\") || here.startsWith(src + "/")) { alertIn(page, "Can't put a folder inside itself."); continue; }
        try {
          const dst = await freeName(here, PathUtils.filename(src));
          if (fileClip.mode === "cut") await IOUtils.move(src, dst);
          else await IOUtils.copy(src, dst, { recursive: true });
        } catch (err) { alertIn(page, err.message); }
      }
      if (fileClip.mode === "cut") fileClip = null;
      go(here, "hist");
    }
    if (a === "rename") {
      const it = chosenItems()[0];
      if (!it) return;
      const name = await askText(page, "Rename", it.name);
      if (name && name !== it.name) { await IOUtils.move(it.path, PathUtils.join(here, cleanName(name)), { noOverwrite: true }).catch(err => alertIn(page, err.message)); go(here, "hist"); }
    }
    if (a === "delete") {
      const chosen = chosenItems();
      if (!chosen.length) return;
      if (!(await askYes(page, chosen.length === 1 ? `Move "${chosen[0].name}" to the Recycle Bin?` : `Move these ${chosen.length} items to the Recycle Bin?`))) return;
      for (const it of chosen) { try { await system("recycle", { path: it.path }); } catch (err) { alertIn(page, err.message); break; } }
      go(here, "hist");
    }
    if (a === "sort") {
      const opt = (key, label) => [(sortBy === key ? "✓ " : "   ") + label, () => { sortBy = key; saveSort(); draw(); }];
      showMenu(e, [opt("name", "Name"), opt("when", "Date modified"), opt("type", "Type"), opt("size", "Size"), null,
        [(sortUp ? "✓ " : "   ") + "Ascending", () => { sortUp = true; saveSort(); draw(); }], [(!sortUp ? "✓ " : "   ") + "Descending", () => { sortUp = false; saveSort(); draw(); }]]);
    }
    if (a === "view") showMenu(e, VIEWS.map(([v, label]) => [(view === v ? "✓ " : "   ") + label, () => setView(v)]));
    if (a === "tags") tagMenu(e);
    if (a === "more") showMenu(e, [
      ...(chosenItems().length && here !== PC ? [["Cut", () => act("cut")], ["Copy", () => act("copy")]] : []),
      ...(fileClip && !virt() ? [["Paste", () => act("paste")]] : []),
      ...(chosenItems().length === 1 && here !== PC ? [["Rename", () => act("rename")]] : []),
      ...(chosenItems().length && here !== PC ? [[onWindows ? "Move to Recycle Bin" : "Move to Trash", () => act("delete")], null] : []),
      ["Select all", () => { sel = new Set(shown.map(i => i.path)); draw(); }],
      ["Go to the folder above", () => act("up")],
      ["Refresh", () => act("refresh")],
      ["Copy path", () => clipboard(chosenItems()[0]?.path || here)],
      ...(!virt() ? [[pinned().includes(here) ? "Unpin this folder" : "Pin this folder to the sidebar", () => pin(here, !pinned().includes(here))]] : []),
      [onMac ? "Show in Finder" : onLinux ? "Show in the file manager" : "Show in Windows File Explorer", () => { try { nsFile(chosenItems()[0]?.path || (virt() ? home : here)).reveal(); } catch {} }]
    ]);
  }
  const VIEWS = [["icons", "as Icons"], ["details", "as List"], ["columns", "as Columns"], ["gallery", "as Gallery"]];
  function tagMenu(e) {
    const chosen = chosenItems();
    if (!chosen.length) return;
    showMenu(e, TAGS.map(([t, name]) => {
      const on = chosen.every(i => tagsOf(i.path).includes(t));
      return [(on ? "✓ " : "   ") + name, () => setTag(chosen.map(i => i.path), t, !on)];
    }));
    $("#menu").querySelectorAll("button").forEach((b, i) => b.prepend(html("i", "fx-tag t-" + TAGS[i][0])));
  }
  function itemMenu(e) {
    const chosen = chosenItems();
    const one = chosen.length === 1 ? chosen[0] : null;
    showMenu(e, [
      ...(one ? [["Open", () => openItem(one)]] : []),
      ...(one && !one.dir ? [[onWindows ? "Open in Windows" : "Open with its app", () => { try { nsFile(one.path).launch(); } catch {} }]] : []),
      ...(one && one.dir && !one.drive ? [[pinned().includes(one.path) ? "Unpin" : "Pin to the sidebar", () => pin(one.path, !pinned().includes(one.path))]] : []),
      null,
      ["Cut", () => act("cut")], ["Copy", () => act("copy")],
      ...(one ? [["Rename", () => act("rename")]] : []),
      ["Delete", () => act("delete")],
      ...(one && !one.dir ? [["Quick Look", () => quickLook()]] : []),
      ["Tags…", () => tagMenu(e)],
      ...(here !== PC ? [null, ...hooked("item")] : []),
      null,
      ["Copy as path", () => clipboard(chosen.map(i => i.path).join("\n"))],
      [onMac ? "Show in Finder" : onLinux ? "Show in the file manager" : "Show in Windows File Explorer", () => { try { nsFile(chosen[0].path).reveal(); } catch {} }],
      ...(one ? [["Properties", () => alertIn(page, `${one.name}\n${typeOf(one)}${one.dir ? "" : " · " + size(one.size)}\nModified ${new Date(one.when).toLocaleString()}\n${one.path}`)]] : [])
    ].filter((x, i, arr) => x || (arr[i - 1] && i < arr.length - 1)));
  }
  page.addEventListener("click", e => {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a && !e.target.closest("[data-a]").disabled) act(a, e);
    const v = e.target.closest(".fx-views [data-v]")?.dataset.v;
    if (v) setView(v);
    const s = e.target.closest("[data-sort]")?.dataset.sort;
    if (s) { sortUp = s === sortBy ? !sortUp : true; sortBy = s; saveSort(); draw(); }
  });
  list.addEventListener("click", e => { if (e.target === list) { sel.clear(); draw(); } });
  list.addEventListener("contextmenu", e => {
    if (e.target.closest(".fx-item")) return;
    e.preventDefault();
    showMenu(e, [
      ["View", null], ...VIEWS.map(([v, label]) => [(view === v ? "✓ " : "   ") + label, () => setView(v)]),
      null,
      ["Refresh", () => go(here, "hist")],
      ...(!virt() ? [["Paste", () => act("paste")], null, ["New folder", async () => { const name = await askText(page, "Name of the new folder", "New folder"); if (name) { await IOUtils.makeDirectory(await freeName(here, cleanName(name))); go(here, "hist"); } }], ...hooked("new"), ...hooked("empty")] : [])
    ].map(x => (x && x[1] === null ? [x[0], () => {}] : x)));
  });
  $p(".fx-search input").addEventListener("input", draw);
  // Typing an address: click the empty part of the address bar
  $p(".fx-address").addEventListener("click", () => {
    const typed = $p(".fx-typed");
    $p(".fx-crumbs").hidden = true;
    typed.hidden = false;
    typed.value = virt() ? nameOf(here) : here;
    typed.select();
  });
  $p(".fx-typed").addEventListener("keydown", async e => {
    if (e.key === "Escape" || e.key === "Enter") {
      const v = e.target.value.trim();
      e.target.hidden = true;
      $p(".fx-crumbs").hidden = false;
      if (e.key === "Enter" && v) { if (/^this pc$/i.test(v)) go(PC); else if (await IOUtils.exists(v)) go(v); else alertIn(page, "Aquaris can't find that folder."); }
    }
  });
  $p(".fx-typed").addEventListener("blur", e => { e.target.hidden = true; $p(".fx-crumbs").hidden = false; });
  page.addEventListener("keydown", e => {
    if (e.target.closest("input")) return;
    const k = e.key, c = e.ctrlKey || e.metaKey;
    if (k === " ") { e.preventDefault(); return quickLook(); }
    if (k === "Escape" && $p(".fx-ql")) { e.preventDefault(); return $p(".fx-ql").remove(); }
    if (c && /^[1-4]$/.test(k)) { e.preventDefault(); return setView(VIEWS[+k - 1][0]); }
    if (!c && (k === "ArrowDown" || k === "ArrowUp" || k === "ArrowRight" || k === "ArrowLeft") && !e.altKey && view !== "columns") {
      e.preventDefault();
      const i = Math.max(0, shown.findIndex(x => sel.has(x.path)));
      const step = (k === "ArrowDown" || k === "ArrowRight") ? 1 : -1;
      const n = shown[Math.min(shown.length - 1, Math.max(0, i + (sel.size ? step : 0)))];
      if (n) select(n, shown.indexOf(n), {});
      list.querySelector(".fx-item.on")?.scrollIntoView({ block: "nearest" });
      return;
    }
    if (k === "Delete") act("delete");
    else if (k === "F2") act("rename");
    else if (k === "F5") act("refresh");
    else if (k === "Enter" && chosenItems().length === 1) openItem(chosenItems()[0]);
    else if (k === "Backspace" || (e.altKey && k === "ArrowUp")) act("up");
    else if (e.altKey && k === "ArrowLeft") act("back");
    else if (e.altKey && k === "ArrowRight") act("forward");
    else if (c && k.toLowerCase() === "c") act("copy");
    else if (c && k.toLowerCase() === "x") act("cut");
    else if (c && k.toLowerCase() === "v") act("paste");
    else if (c && k.toLowerCase() === "a") { sel = new Set(shown.map(i => i.path)); draw(); }
    else return;
    e.preventDefault();
  });
  // ----- Picking a file for something (a website's upload button, a wallpaper…) -----
  let picked = false;
  function pickChoose(paths) {
    if (picked) return;
    picked = true;
    if (paths?.length && !virt()) save({ aquarisPickDir: here });
    pick.done(paths);
    closeWin(win);
  }
  function pickStatus() {
    const files = chosenItems().filter(i => !i.dir);
    if (files.length && document.activeElement !== $p(".fx-pname")) $p(".fx-pname").value = files.length === 1 ? files[0].name : files.map(i => `"${i.name}"`).join(" ");
  }
  if (pick) {
    page.querySelector(".fx").classList.add("picking");
    const foot = html("div", "fx-pick");
    setHTML(foot, `<span>File name</span><input class="fx-pname" spellcheck="false"><select class="fx-pfilter"></select>
      <button class="mx-btn fx-pcancel">Cancel</button><button class="mx-btn primary fx-pok">Open</button>`);
    page.querySelector(".fx").append(foot);
    const sel = $p(".fx-pfilter");
    const filters = [...(pick.filters || []), { title: "All files", exts: null }];
    filters.forEach((f, i) => { const o = new Option(f.title, i); if (f.exts) o.title = f.exts.map(e => "*." + e).join(", "); sel.append(o); });
    pickExts = filters[0].exts;
    sel.addEventListener("change", () => { pickExts = filters[+sel.value].exts; draw(); });
    if (pick.native) {
      const nat = html("button", "fx-pnative", Services.appinfo.OS === "WINNT" ? "Use the Windows picker" : "Use the system picker");
      nat.addEventListener("click", () => { if (picked) return; picked = true; pick.native(); closeWin(win); });
      foot.prepend(nat);
    }
    const ok = async () => {
      const files = chosenItems().filter(i => !i.dir);
      if (files.length) return pickChoose(pick.multiple ? files.map(i => i.path) : [files[0].path]);
      const dirs = chosenItems().filter(i => i.dir);
      if (dirs.length === 1) return go(dirs[0].path);
      // A name or a whole path typed in the box
      const typed = $p(".fx-pname").value.trim().replace(/^"|"$/g, "");
      if (!typed) return;
      const path = /^([a-z]:[\\/]|\/)/i.test(typed) ? typed : PathUtils.join(virt() ? home : here, typed);
      const st = await IOUtils.stat(path).catch(() => null);
      if (!st) return alertIn(page, "Aquaris can't find that file.");
      st.type === "directory" ? go(path) : pickChoose([path]);
    };
    $p(".fx-pok").addEventListener("click", ok);
    $p(".fx-pname").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); ok(); } });
    $p(".fx-pcancel").addEventListener("click", () => pickChoose(null));
    win.onClose = () => { if (!picked) { picked = true; pick.done(null); } };
    if (pick.filters?.some(f => f.exts?.some(e => /^(png|jpe?g|gif|webp)$/.test(e)))) view = "icons";
  }
  go(pick?.start || home, "hist");
}
const cleanName = s => s.replace(/[\\/:*?"<>|]/g, "").trim() || "New folder";
// Small question boxes inside a window
function askText(page, label, value) {
  return new Promise(resolve => {
    const box = html("div", "ask");
    setHTML(box, `<div class="ask-card"><b class="ask-text"></b><input class="ask-input"><div class="ask-buttons"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="yes">OK</button></div></div>`);
    box.querySelector(".ask-text").textContent = label;
    const input = box.querySelector("input");
    input.value = value || "";
    const done = v => { box.remove(); resolve(v); };
    box.addEventListener("click", e => { const a = e.target.closest("[data-a]")?.dataset.a; if (a) done(a === "yes" ? input.value.trim() : null); });
    input.addEventListener("keydown", e => { if (e.key === "Enter") done(input.value.trim()); if (e.key === "Escape") done(null); });
    // Over the visible part of the window, even when the page is scrolled down
    (page.closest?.(".body") || page).append(box);
    setTimeout(() => input.select(), 30);
  });
}
function askYes(page, text) {
  return new Promise(resolve => {
    const box = html("div", "ask");
    setHTML(box, `<div class="ask-card"><b class="ask-text"></b><div class="ask-buttons"><button class="btn" data-a="no">Cancel</button><button class="btn primary" data-a="yes">Yes</button></div></div>`);
    box.querySelector(".ask-text").textContent = text;
    box.addEventListener("click", e => { const a = e.target.closest("[data-a]")?.dataset.a; if (a) { box.remove(); resolve(a === "yes"); } });
    // Over the visible part of the window, even when the page is scrolled down
    (page.closest?.(".body") || page).append(box);
  });
}
function alertIn(page, text) {
  const box = html("div", "ask");
  setHTML(box, `<div class="ask-card"><b class="ask-text"></b><div class="ask-buttons"><button class="btn primary">OK</button></div></div>`);
  box.querySelector(".ask-text").textContent = text;
  box.querySelector("button").addEventListener("click", () => box.remove());
  (page.closest?.(".body") || page).append(box);
}
// A simple picture viewer (opened from Files)
function viewPicture(path) {
  const app = { id: "photo:" + path, name: PathUtils.filename(path), color: "#3a4659", ui: "camera", size: [900, 640] };
  const win = makeWindow({ app, title: app.name, kind: "native" });
  const img = html("img", "photo-view");
  img.src = PathUtils.toFileURI(path);
  win.body.append(img);
}

// ----- Paint -----
function buildPaint(page) {
  const COLOURS = ["#111111", "#ffffff", "#e53935", "#fb8c00", "#fdd835", "#43a047", "#00acc1", "#1e88e5", "#5e35b1", "#d81b60", "#6d4c41", "#9e9e9e"];
  setHTML(page, `<div class="paint">
    <div class="paint-tools">
      <div class="seg paint-tool"><button data-t="brush" class="on" title="Brush">${icon("brush")}</button><button data-t="eraser" title="Eraser">${icon("eraser")}</button><button data-t="line" title="Line">${icon("line")}</button><button data-t="rect" title="Rectangle">${icon("square")}</button><button data-t="ellipse" title="Circle">${icon("circle")}</button><button data-t="fill" title="Fill">${icon("bucket")}</button></div>
      <div class="paint-colours"></div>
      <input type="color" class="paint-pick" value="#1e88e5" title="Any colour">
      <label class="paint-size">Size <input type="range" min="1" max="60" value="6"></label>
      <span class="tb-space"></span>
      <button class="ab-btn" data-a="undo" title="Undo (Ctrl+Z)">${icon("undo")}</button>
      <button class="ab-btn" data-a="redo" title="Redo (Ctrl+Y)">${icon("redo")}</button>
      <button class="btn" data-a="open">Open…</button>
      <button class="btn" data-a="clear">Clear</button>
      <button class="btn primary" data-a="save">Save…</button>
    </div>
    <div class="paint-stage"><canvas width="1600" height="1000"></canvas></div></div>`);
  const canvas = page.querySelector("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  let tool = "brush", colour = "#1e88e5", sizeV = 6, undo = [], redo = [];
  const pal = page.querySelector(".paint-colours");
  for (const c of COLOURS) {
    const b = html("button", "paint-colour");
    b.style.background = c;
    b.addEventListener("click", () => { colour = c; page.querySelector(".paint-pick").value = c; });
    pal.append(b);
  }
  page.querySelector(".paint-pick").addEventListener("input", e => (colour = e.target.value));
  page.querySelector(".paint-size input").addEventListener("input", e => (sizeV = +e.target.value));
  page.querySelector(".paint-tool").addEventListener("click", e => {
    const b = e.target.closest("[data-t]");
    if (!b) return;
    tool = b.dataset.t;
    page.querySelectorAll(".paint-tool button").forEach(x => x.classList.toggle("on", x === b));
  });
  const snapshot = () => { undo.push(ctx.getImageData(0, 0, canvas.width, canvas.height)); if (undo.length > 30) undo.shift(); redo = []; };
  const at = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * canvas.width / r.width, (e.clientY - r.top) * canvas.height / r.height]; };
  let drawing = false, start = null, base = null, last = null;
  canvas.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    snapshot();
    const [x, y] = at(e);
    if (tool === "fill") return fill(Math.round(x), Math.round(y));
    drawing = true;
    start = [x, y];
    last = [x, y];
    base = ctx.getImageData(0, 0, canvas.width, canvas.height);
    if (tool === "brush" || tool === "eraser") stroke(x, y, x, y);
  });
  canvas.addEventListener("pointermove", e => {
    if (!drawing) return;
    const [x, y] = at(e);
    if (tool === "brush" || tool === "eraser") { stroke(last[0], last[1], x, y); last = [x, y]; return; }
    ctx.putImageData(base, 0, 0);
    shape(start[0], start[1], x, y);
  });
  canvas.addEventListener("pointerup", () => (drawing = false));
  function stroke(x1, y1, x2, y2) {
    ctx.strokeStyle = tool === "eraser" ? "#fff" : colour;
    ctx.lineWidth = sizeV * (tool === "eraser" ? 2 : 1);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  function shape(x1, y1, x2, y2) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = sizeV;
    ctx.beginPath();
    if (tool === "line") { ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); }
    if (tool === "rect") ctx.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
    if (tool === "ellipse") ctx.ellipse((x1 + x2) / 2, (y1 + y2) / 2, Math.abs(x2 - x1) / 2, Math.abs(y2 - y1) / 2, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  function fill(x, y) {
    const img = ctx.getImageData(0, 0, canvas.width, canvas.height), d = img.data, W = canvas.width, H = canvas.height;
    const i0 = (y * W + x) * 4, target = [d[i0], d[i0 + 1], d[i0 + 2], d[i0 + 3]];
    const n = parseInt(colour.slice(1), 16), to = [n >> 16, (n >> 8) & 255, n & 255, 255];
    if (target.every((v, k) => Math.abs(v - to[k]) < 4)) return;
    const same = i => Math.abs(d[i] - target[0]) + Math.abs(d[i + 1] - target[1]) + Math.abs(d[i + 2] - target[2]) + Math.abs(d[i + 3] - target[3]) < 40;
    const stack = [[x, y]];
    while (stack.length) {
      const [px, py] = stack.pop();
      let i = (py * W + px) * 4;
      if (px < 0 || py < 0 || px >= W || py >= H || !same(i)) continue;
      d[i] = to[0]; d[i + 1] = to[1]; d[i + 2] = to[2]; d[i + 3] = 255;
      stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
    ctx.putImageData(img, 0, 0);
  }
  const doUndo = () => { if (!undo.length) return; redo.push(ctx.getImageData(0, 0, canvas.width, canvas.height)); ctx.putImageData(undo.pop(), 0, 0); };
  const doRedo = () => { if (!redo.length) return; undo.push(ctx.getImageData(0, 0, canvas.width, canvas.height)); ctx.putImageData(redo.pop(), 0, 0); };
  page.tabIndex = 0;
  page.addEventListener("keydown", e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); doUndo(); }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); doRedo(); }
  });
  page.addEventListener("click", e => {
    const a = e.target.closest("[data-a]")?.dataset.a;
    if (a === "undo") doUndo();
    if (a === "redo") doRedo();
    if (a === "clear") { snapshot(); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height); }
    if (a === "save" && inChrome) {
      const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
      fp.init(window.browsingContext, "Save picture", Ci.nsIFilePicker.modeSave);
      fp.appendFilter("PNG picture", "*.png");
      fp.defaultString = "My painting.png";
      fp.open(r => {
        if (r === Ci.nsIFilePicker.returnCancel) return;
        canvas.toBlob(async blob => IOUtils.write(fp.file.path, new Uint8Array(await blob.arrayBuffer())), "image/png");
      });
    }
    if (a === "open" && inChrome) {
      const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
      fp.init(window.browsingContext, "Open picture", Ci.nsIFilePicker.modeOpen);
      fp.appendFilters(Ci.nsIFilePicker.filterImages);
      fp.open(r => {
        if (r !== Ci.nsIFilePicker.returnOK) return;
        const img = new Image();
        img.onload = () => {
          snapshot();
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          const s = Math.min(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight, 1);
          ctx.drawImage(img, 0, 0, img.naturalWidth * s, img.naturalHeight * s);
        };
        img.src = PathUtils.toFileURI(fp.file.path);
      });
    }
  });
}

// ----- Weather (from Open-Meteo, free and with no account) -----
const WEATHER_WORDS = { 0: ["Clear", "sun"], 1: ["Mostly clear", "sun"], 2: ["Partly cloudy", "cloud"], 3: ["Cloudy", "cloud"], 45: ["Fog", "cloud"], 48: ["Fog", "cloud"], 51: ["Drizzle", "rain"], 53: ["Drizzle", "rain"], 55: ["Drizzle", "rain"], 61: ["Rain", "rain"], 63: ["Rain", "rain"], 65: ["Heavy rain", "rain"], 71: ["Snow", "snow"], 73: ["Snow", "snow"], 75: ["Heavy snow", "snow"], 80: ["Showers", "rain"], 81: ["Showers", "rain"], 82: ["Heavy showers", "rain"], 95: ["Thunderstorm", "storm"], 96: ["Thunderstorm", "storm"], 99: ["Thunderstorm", "storm"] };
function buildWeather(page) {
  setHTML(page, `<div class="wx">
    <div class="wx-find"><input placeholder="Search for a town or city" spellcheck="false"><button class="btn primary">Find</button></div>
    <div class="wx-results"></div>
    <div class="wx-now"></div>
    <div class="wx-days"></div>
    <p class="hint wx-credit">Weather from Open-Meteo.</p></div>`);
  const input = page.querySelector("input");
  const find = async () => {
    const q = input.value.trim();
    if (!q) return;
    const res = page.querySelector(".wx-results");
    setHTML(res, `<p class="hint qs-wait"><span class="spinner"></span> Looking…</p>`);
    try {
      const data = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6`)).json();
      res.textContent = "";
      for (const p of data.results || []) {
        const b = html("button", "wx-place", [p.name, p.admin1, p.country].filter(Boolean).join(", "));
        b.addEventListener("click", async () => { res.textContent = ""; await save({ aquarisWeather: { name: p.name, lat: p.latitude, lon: p.longitude } }); show(); });
        res.append(b);
      }
      if (!data.results?.length) res.textContent = "No places found.";
    } catch { res.textContent = "Couldn't search. Are you online?"; }
  };
  page.querySelector(".wx-find button").addEventListener("click", find);
  input.addEventListener("keydown", e => e.key === "Enter" && find());
  async function show() {
    const place = settings.aquarisWeather;
    const now = page.querySelector(".wx-now"), days = page.querySelector(".wx-days");
    if (!place) { now.textContent = "Search for your town to see its weather."; return; }
    setHTML(now, `<p class="hint qs-wait"><span class="spinner"></span> Getting the weather…</p>`);
    try {
      const w = await (await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`)).json();
      const [word, ic] = WEATHER_WORDS[w.current.weather_code] || ["", "cloud"];
      setHTML(now, `<span class="wx-ico">${icon(ic)}</span><div><b class="wx-temp"></b><span class="wx-word"></span><small class="wx-more"></small></div>`);
      now.querySelector(".wx-temp").textContent = Math.round(w.current.temperature_2m) + "°";
      now.querySelector(".wx-word").textContent = `${word} in ${place.name}`;
      now.querySelector(".wx-more").textContent = `Feels like ${Math.round(w.current.apparent_temperature)}° · wind ${Math.round(w.current.wind_speed_10m)} km/h · humidity ${w.current.relative_humidity_2m}%`;
      days.textContent = "";
      w.daily.time.forEach((d, i) => {
        const [dw, di] = WEATHER_WORDS[w.daily.weather_code[i]] || ["", "cloud"];
        const c = html("div", "wx-day");
        setHTML(c, `<b></b>${icon(di)}<span></span>`);
        c.querySelector("b").textContent = i === 0 ? "Today" : new Date(d).toLocaleDateString([], { weekday: "short" });
        c.querySelector("span").textContent = `${Math.round(w.daily.temperature_2m_max[i])}° / ${Math.round(w.daily.temperature_2m_min[i])}°`;
        c.title = dw;
        days.append(c);
      });
    } catch { now.textContent = "Couldn't get the weather. Are you online?"; }
  }
  show();
}

// ----- Notepad: notes that save by themselves -----
function buildNotepad(page) {
  setHTML(page, `<aside class="np-list"><button class="btn primary np-new">New note</button><div class="np-notes"></div></aside>
    <div class="np-edit"><textarea spellcheck="true" placeholder="Start writing…"></textarea>
    <footer class="np-foot"><span class="np-count"></span><span class="tb-space"></span><button class="btn np-save">Save as a file…</button><button class="btn np-del">Delete</button></footer></div>`);
  const area = page.querySelector("textarea");
  let current = settings.aquarisNotes[0]?.id;
  const notes = () => settings.aquarisNotes;
  const title = n => (n.text.trim().split("\n")[0] || "Empty note").slice(0, 40);
  const draw = () => {
    const list = page.querySelector(".np-notes");
    list.textContent = "";
    for (const n of notes()) {
      const b = html("button", "np-note" + (n.id === current ? " on" : ""), title(n));
      b.addEventListener("click", () => { current = n.id; show(); });
      list.append(b);
    }
  };
  const show = () => {
    const n = notes().find(n => n.id === current) || notes()[0];
    current = n.id;
    area.value = n.text;
    count();
    draw();
  };
  const count = () => {
    const words = area.value.trim() ? area.value.trim().split(/\s+/).length : 0;
    page.querySelector(".np-count").textContent = `${words} word${words === 1 ? "" : "s"} · saved`;
  };
  let timer = 0;
  area.addEventListener("input", () => {
    const n = notes().find(n => n.id === current);
    n.text = area.value;
    page.querySelector(".np-count").textContent = "Saving…";
    clearTimeout(timer);
    timer = setTimeout(() => { store.set({ aquarisNotes: notes() }); count(); draw(); }, 500);
  });
  page.querySelector(".np-new").addEventListener("click", () => {
    const n = { id: crypto.randomUUID(), text: "" };
    settings.aquarisNotes = [n, ...notes()];
    store.set({ aquarisNotes: settings.aquarisNotes });
    current = n.id;
    show();
    area.focus();
  });
  page.querySelector(".np-del").addEventListener("click", () => {
    settings.aquarisNotes = notes().filter(n => n.id !== current);
    if (!settings.aquarisNotes.length) settings.aquarisNotes = [{ id: crypto.randomUUID(), text: "" }];
    store.set({ aquarisNotes: settings.aquarisNotes });
    current = settings.aquarisNotes[0].id;
    show();
  });
  page.querySelector(".np-save").addEventListener("click", () => {
    if (!inChrome) return;
    // The computer's own "Save as" box
    const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    fp.init(window.browsingContext, "Save note", Ci.nsIFilePicker.modeSave);
    fp.appendFilter("Text", "*.txt");
    fp.defaultString = title(notes().find(n => n.id === current)).replace(/[\\/:*?"<>|]/g, "") + ".txt";
    fp.open(r => { if (r !== Ci.nsIFilePicker.returnCancel) IOUtils.writeUTF8(fp.file.path, area.value); });
  });
  show();
}

// ----- Calculator -----
function buildCalculator(page) {
  setHTML(page, `<div class="calc"><div class="calc-screen"><small class="calc-sum"></small><b class="calc-out">0</b></div><div class="calc-keys"></div></div>`);
  const keys = ["C", "(", ")", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "±", "0", ".", "="];
  let sum = "", shown = "0";
  const out = page.querySelector(".calc-out"), top = page.querySelector(".calc-sum");
  const draw = () => { out.textContent = shown; top.textContent = sum; };
  const work = text => {
    // Only digits, brackets, dots and + − × ÷ get here, worked out by hand (no eval)
    const tokens = text.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").match(/\d*\.?\d+|[()+\-*/]/g) || [];
    let i = 0;
    const peek = () => tokens[i], take = () => tokens[i++];
    const unit = () => {
      if (peek() === "-") { take(); return -unit(); }
      if (peek() === "(") { take(); const v = add(); take(); return v; }
      const n = parseFloat(take());
      if (Number.isNaN(n)) throw new Error("bad");
      return n;
    };
    const mul = () => { let v = unit(); while (peek() === "*" || peek() === "/") { const o = take(), r = unit(); v = o === "*" ? v * r : v / r; } return v; };
    const add = () => { let v = mul(); while (peek() === "+" || peek() === "-") { const o = take(), r = mul(); v = o === "+" ? v + r : v - r; } return v; };
    const v = add();
    if (i !== tokens.length || !Number.isFinite(v)) throw new Error("bad");
    return +v.toPrecision(12);
  };
  const press = k => {
    if (k === "C") { sum = ""; shown = "0"; }
    else if (k === "=") {
      try { const v = work(sum); top.textContent = sum + " ="; shown = String(v); sum = String(v); out.textContent = shown; return; }
      catch { shown = "Oops"; }
    } else if (k === "±") { sum = sum ? `−(${sum})` : ""; shown = sum || "0"; }
    else { sum += k; shown = sum; }
    draw();
  };
  const grid = page.querySelector(".calc-keys");
  for (const k of keys) {
    const b = html("button", "calc-key" + (/[÷×−+=]/.test(k) ? " op" : k === "C" ? " clear" : ""), k);
    b.addEventListener("click", () => press(k));
    grid.append(b);
  }
  page.tabIndex = 0;
  page.addEventListener("keydown", e => {
    const map = { "*": "×", "/": "÷", "-": "−", Enter: "=", Escape: "C", Backspace: "C" };
    const k = map[e.key] || e.key;
    if (keys.includes(k)) { e.preventDefault(); press(k); }
  });
  setTimeout(() => page.focus(), 50);
  draw();
}

// ----- Clock: the time, a stopwatch and a timer -----
// (running timers are listed here too, so the island in the top bar can show them)
const clockTimers = new Set();
// (the Clock app itself is in clock.js)

const SYMBOLS = ["star", "heart", "music", "chat", "video", "camera", "book", "game", "code", "pencil", "cart", "film", "cloud", "mail", "globe", "school"];

// Add an app, or change one you added (edit = that app)
function openAddApp(edit = null) {
  const made = nativeWin("add", [540, 640]);
  if (!made) return;
  const { win, page } = made;
  const draft = edit ? { ...edit } : { color: "#2a86e8", letter: "" };
  setHTML(page, `
    <h2>${edit ? "Change app" : "Add an app"}</h2>
    <p class="hint">Any website can be an app. It gets its own window, a place in the launcher and in the dock.</p>
    <label class="field"><span>Website address</span><input id="addUrl" type="url" placeholder="canva.com"></label>
    <label class="field"><span>Name</span><input id="addName" type="text" placeholder="Canva"></label>
    <section class="icon-maker">
      <h3>Icon</h3>
      <div class="im-top">
        <span class="im-preview"></span>
        <div class="seg im-tabs"><button data-t="site" class="on">Website's icon</button><button data-t="design">Design one</button><button data-t="picture">Use a picture</button></div>
      </div>
      <p class="hint im-site">The icon the website uses itself. Aquaris keeps a copy, so it shows even offline. If the site has none, Aquaris draws one.</p>
      <div class="im-design" hidden>
        <label class="row between"><span>Colour</span><input id="imColor" type="color"></label>
        <div class="im-symbols"></div>
        <label class="row between"><span>Or a letter or two</span><input id="imLetter" type="text" maxlength="2" placeholder="Aa"></label>
      </div>
      <div class="im-picture" hidden>
        <p class="hint">Pick a picture from your computer. It's cut into a square and shrunk to icon size.</p>
        <button class="btn" id="imPick">Choose a picture…</button>
        <input id="imFile" type="file" accept="image/*" hidden>
      </div>
    </section>
    <div class="row"><button class="btn primary" id="addGo"></button><span class="hint" id="addMsg"></span></div>`);
  const url = page.querySelector("#addUrl"), name = page.querySelector("#addName");
  const go = page.querySelector("#addGo");
  go.textContent = edit ? "Save" : "Add app";
  url.value = edit?.url || "";
  name.value = edit?.name || "";
  const preview = page.querySelector(".im-preview");
  const draw = () => {
    let u = url.value.trim();
    if (u && !/^https?:\/\//.test(u)) u = "https://" + u;
    preview.replaceChildren(tile({ ...draft, name: name.value || "?", url: draft.iconPick === "own" || draft.image ? null : u || null }, "big"));
    page.querySelectorAll(".im-symbol").forEach(b => b.classList.toggle("on", b.dataset.s === draft.symbol));
  };
  // Symbols to choose from
  const grid = page.querySelector(".im-symbols");
  for (const s of SYMBOLS) {
    const b = html("button", "im-symbol");
    b.dataset.s = s;
    b.title = s;
    setHTML(b, icon(s));
    b.addEventListener("click", () => { Object.assign(draft, { symbol: s, letter: "", image: "", iconPick: "own" }); page.querySelector("#imLetter").value = ""; draw(); });
    grid.append(b);
  }
  const color = page.querySelector("#imColor");
  color.value = draft.color || "#2a86e8";
  color.addEventListener("input", () => { Object.assign(draft, { color: color.value, iconPick: "own", image: "" }); draw(); });
  const letter = page.querySelector("#imLetter");
  letter.value = draft.letter || "";
  letter.addEventListener("input", () => { Object.assign(draft, { letter: letter.value.trim(), symbol: "", image: "", iconPick: "own" }); draw(); });
  name.addEventListener("input", draw);
  // Design / picture tabs
  const tabs = page.querySelector(".im-tabs");
  const showTab = which => {
    tabs.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.t === which));
    page.querySelector(".im-site").hidden = which !== "site";
    page.querySelector(".im-design").hidden = which !== "design";
    page.querySelector(".im-picture").hidden = which !== "picture";
  };
  tabs.addEventListener("click", e => {
    const which = e.target.dataset.t;
    if (!which) return;
    showTab(which);
    // Choosing a tab chooses that kind of icon
    if (which === "site") Object.assign(draft, { iconPick: "", image: "" });
    if (which === "design") Object.assign(draft, { iconPick: "own", image: "" });
    draw();
  });
  if (draft.image) showTab("picture");
  else if (draft.iconPick === "own") showTab("design");
  page.querySelector("#imPick").addEventListener("click", () => page.querySelector("#imFile").click());
  page.querySelector("#imFile").addEventListener("change", async e => {
    const file = e.target.files[0];
    if (!file) return;
    draft.image = await squareIcon(file);
    Object.assign(draft, { symbol: "", letter: "", iconPick: "" });
    draw();
  });
  url.addEventListener("input", () => { clearTimeout(url.wait); url.wait = setTimeout(draw, 500); });
  url.addEventListener("change", () => {
    try { if (!name.value) name.value = new URL(/^https?:/.test(url.value) ? url.value : "https://" + url.value).hostname.replace(/^www\./, "").split(".")[0].replace(/^./, c => c.toUpperCase()); } catch {}
    draw();
  });
  go.addEventListener("click", async () => {
    let u = url.value.trim();
    if (!u) return (page.querySelector("#addMsg").textContent = "Type the website's address first.");
    if (!/^https?:\/\//.test(u)) u = "https://" + u;
    try { new URL(u); } catch { return (page.querySelector("#addMsg").textContent = "That doesn't look like a website address."); }
    const app = { ...draft, id: edit?.id || "my-" + crypto.randomUUID().slice(0, 8), name: name.value.trim() || new URL(u).hostname.replace(/^www\./, ""), url: u, about: new URL(u).hostname };
    if (edit) {
      await save({ aquarisApps: settings.aquarisApps.map(a => (a.id === app.id ? app : a)) });
      for (const w of wins.filter(w => w.app.id === app.id)) { w.app = app; w.name.textContent = app.name; }
      closeWin(win);
    } else {
      await save({ aquarisApps: [...settings.aquarisApps, app], aquarisPinned: [...settings.aquarisPinned, app.id] });
      closeWin(win);
      openApp(app);
    }
  });
  draw();
  setTimeout(() => (edit ? name : url).focus(), 60);
}

// A picture → a 128×128 square icon (cut from the middle), as a data address to keep
function squareIcon(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 128;
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      c.getContext("2d").drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 128, 128);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

// Take an app out of Aquaris (the Aqua Store can bring it back)
async function uninstall(app) {
  if (app.pcApp && typeof pcPlaceApp === "function") return pcPlaceApp(app.pcApp, { desk: false, dock: false });
  if (app.browser && inChrome && app.id === browserApp().id) return toast({ title: app.name, body: "This is your default browser. Pick the other one in Settings → Web browser first." });
  for (const w of wins.filter(w => w.app.id === app.id)) closeWin(w);
  await save({ aquarisRemoved: [...new Set([...settings.aquarisRemoved, app.id])], aquarisGot: settings.aquarisGot.filter(i => i !== app.id), aquarisPinned: settings.aquarisPinned.filter(i => i !== app.id) });
}
async function install(app) {
  if (app.browser && inChrome && typeof getBrowser === "function") return getBrowser(app.id);
  await save({ aquarisRemoved: settings.aquarisRemoved.filter(i => i !== app.id), aquarisGot: (app.own && !app.pre) || app.extra ? [...new Set([...settings.aquarisGot, app.id])] : settings.aquarisGot });
}

async function removeApp(app) {
  for (const w of wins.filter(w => w.app.id === app.id)) closeWin(w);
  await save({ aquarisApps: settings.aquarisApps.filter(a => a.id !== app.id), aquarisPinned: settings.aquarisPinned.filter(i => i !== app.id) });
}

// Tinted app icons: every icon is drawn in one colour, keeping its light and shade
// (CSS colour filters: grey it, warm it to sepia, then turn that hue round to the tint's)
const ICON_TINTS = [["#3d8bfd", "Blue"], ["#8e5cf7", "Purple"], ["#ef5da8", "Pink"], ["#f0524f", "Red"], ["#f7913d", "Orange"], ["#f5c544", "Yellow"], ["#3cc46b", "Green"], ["#8e97a3", "Graphite"]];
function iconTintFilter(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex || "")) hex = "#3d8bfd";
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
  const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h = (h * 60 + 360) % 360;
  // sepia leaves things at about 38°; a little extra brightness for the light colours (yellow), less for dark ones
  return `grayscale(1) sepia(1) hue-rotate(${Math.round(h - 38)}deg) saturate(${(0.4 + sat * 3.2).toFixed(2)}) brightness(${(0.75 + l * 0.45).toFixed(2)})`;
}
function applyIconTint(s) {
  const on = s.aquarisIconStyle === "tinted";
  document.body.classList.toggle("icons-tinted", on);
  if (on) document.body.style.setProperty("--icon-tint", iconTintFilter(s.aquarisIconTint));
}

const WALLS = [["auto", "Matches the style"], ["m-silk", "Silk"], ["m-bloom", "Bloom"], ["m-hills", "Sunset hills"], ["m-arcs", "Arcs"], ["m-panes", "Panes"], ["s-seaglass", "Sea glass"], ["s-caustics", "Caustics"], ["s-surface", "Surface"], ["s-midnight", "Midnight"], ["tide", "Tide"], ["dusk", "Dusk"], ["hills", "Aeris hills"], ["aqua", "Aquaris"], ["own", "Your picture"]];

// (into: a box to build Settings in instead of a window, such as the Drop-down add-on's panel)
function openSettings(into) {
  const made = into ? { page: into } : nativeWin("settings", [820, 620]);
  if (!made) return;
  const { page } = made;
  setHTML(page, `<div class="set mx-split">
    <aside class="mx-side set-side"><label class="set-find">${icon("search")}<input placeholder="Search" spellcheck="false"></label><div class="set-list"></div></aside>
    <main class="set-main"><header class="mx-toolbar"><b class="set-title"></b></header><div class="set-pane mx-pane">
    <section data-ic="sun">
      <h3>Appearance</h3>
      <div class="cards" id="setStyle">
        <button data-v="gel" class="card c-gel"><i></i><b>Aquaris Sea</b><small>Glossy and colourful, like its icons</small></button>
        <button data-v="aq1" class="card c-aq1"><i></i><b>Aquaris 1</b><small>The first look: soft glass, flat icons</small></button>
        <button data-v="minimal" class="card c-minimal"><i></i><b>Minimal</b><small>Calm glass, flat and quiet</small></button>
        <button data-v="studio" class="card c-studio"><i></i><b>Your own</b><small>Design a look in Theme Studio</small></button>
      </div>
      <div class="row between"><span>Light or dark</span><div class="seg" id="setMode"><button data-v="auto">Auto</button><button data-v="light">Light</button><button data-v="dark">Dark</button></div></div>
      <div class="row between"><span>Glass</span><div class="qs-slider"><small>Clear</small><input id="setGlass" type="range" min="0" max="100"><small>Frosted</small></div></div>
      <div class="row between"><span>App icons</span><div class="seg" id="setIconStyle"><button data-v="colour">Colour</button><button data-v="tinted">Tinted</button></div></div>
      <div class="row between" id="tintRow" hidden><span>Tint colour</span><div class="tint-dots" id="setTint">${ICON_TINTS.map(([c, n]) => `<button data-v="${c}" title="${n}" style="--dot:${c}"></button>`).join("")}<label class="tint-own" title="Pick any colour"><input type="color" id="setTintOwn"></label></div></div>
      <label class="row between switch"><span>Less motion</span><input type="checkbox" id="setMotion"></label>
      <label class="row between switch"><span>Colour boost <small>(richer, punchier colours)</small></span><input type="checkbox" id="setVivid"></label>
      <div class="row between" id="vividMore" hidden><span>Strength</span><div class="seg" id="vividLevel"><button data-v="gentle">Gentle</button><button data-v="classic">Classic</button><button data-v="punchy">Punchy</button></div></div>
      <label class="row between switch"><span>CRT screen</span><input type="checkbox" id="setCrt"></label>
      <div id="crtMore" hidden>
        <div class="row between"><span>Strength</span><div class="seg" id="crtLevel"><button data-v="subtle">Subtle</button><button data-v="classic">Classic</button><button data-v="strong">Arcade</button></div></div>
        <label class="row between switch"><span>Flicker and rolling beam</span><input type="checkbox" id="crtFlicker"></label>
        <label class="row between switch"><span>Curved picture <small>(heavy: can lag)</small></span><input type="checkbox" id="crtBend"></label>
      </div>
      <p class="hint">Makes everything look like an old tube screen: phosphor stripes, scanlines, glowing highlights and curved glass. It's drawn by your graphics chip, so it stays smooth. "Curved picture" really bends everything, but your processor has to redraw the whole screen for it, so it can lag.</p>
    </section>
    <section data-ic="camera">
      <h3>Wallpaper</h3>
      <div class="walls"></div>
      <input id="wallFile" type="file" accept="image/*" hidden>
    </section>
    ${wallpaperExtrasSection()}
    <section data-ic="brush">
      <h3>Personalise</h3>
      <div class="row between"><span>Window corners</span><div class="qs-slider"><small>Square</small><input id="setRadius" type="range" min="0" max="22"><small>Round</small></div></div>
      <div class="row between"><span>Window buttons</span><div class="seg" id="setButtons"><button data-v="windows">Windows style</button><button data-v="mac">Mac style</button></div></div>
      <div class="row between"><span>Dock size</span><div class="qs-slider"><small>Small</small><input id="setDock" type="range" min="34" max="64"><small>Big</small></div></div>
      <div class="row between"><span>Dock position</span><div class="seg" id="setDockSide"><button data-v="left">Left</button><button data-v="bottom">Bottom</button><button data-v="right">Right</button></div></div>
      <label class="row between switch"><span>Show the clock</span><input type="checkbox" id="setClock"></label>
      <div class="row between" id="setCursorRow"><span>Pointer</span><div class="seg" id="setCursor"><button data-v="normal">Normal</button><button data-v="aquaris">Aquaris</button><button data-v="own">Your own…</button></div></div>
      <div class="row between"><span>Pointer size</span><div class="qs-slider"><small>Small</small><input id="setCursorSize" type="range" min="16" max="64" step="4"><small>Big</small></div></div>
      <input id="cursorFile" type="file" accept="image/*" hidden>
      <p class="hint" id="cursorNote"></p>
      <div class="row between"><span>Text size</span><div class="seg" id="setTextScale"><button data-v="1">100%</button><button data-v="1.15">115%</button><button data-v="1.3">130%</button><button data-v="1.5">150%</button></div></div>
      <label class="row between switch"><span>High contrast</span><input type="checkbox" id="setContrast"></label>
      <div class="row between"><span>Words on the desktop</span><input id="setDeskText" class="set-input" maxlength="40" placeholder="Nothing"></div>
      <label class="row between switch"><span>Start-up animation and sound</span><input type="checkbox" id="setIntro"></label>
    </section>
    <section data-ic="grid">
      <h3>Desktop</h3>
      <label class="row between switch"><span>Show app icons on the desktop</span><input type="checkbox" id="setIcons"></label>
      <div class="row between"><span>Memory</span><div class="seg" id="setMemory"><button data-v="balanced">Balanced</button><button data-v="saver">Save the most</button><button data-v="off">Off</button></div></div>
      <p class="hint" id="memoryHint"></p>
    </section>
    ${accountsSettingsSection()}
    ${typeof keysSettingsSection === "function" ? keysSettingsSection() : ""}
    ${typeof updatesSettingsSection === "function" ? updatesSettingsSection() : ""}
    ${browserSettingsSection()}
    ${syncSettingsSection()}
    <section class="computer-only" data-ic="pc">
      <h3>Aquaris on your computer</h3>
      <p class="hint">Aquaris is its own app with its own sign-ins, kept apart from your normal Aeris.</p>
      <label class="row between switch"><span>Start Aquaris when my computer starts</span><input type="checkbox" id="setAutostart"></label>
      <div class="row"><button class="btn" id="makeShortcut">Put an Aquaris shortcut on the desktop</button><span class="hint" id="shortcutMsg"></span></div>
    </section></div></main></div>`);
  drawSettingsSide(page);
  const sync = () => {
    page.querySelectorAll("#setStyle .card").forEach(b => b.classList.toggle("on", b.dataset.v === settings.aquarisTheme || (b.dataset.v === "studio" && settings.aquarisTheme.startsWith("my:"))));
    page.querySelectorAll("#setMode button").forEach(b => b.classList.toggle("on", b.dataset.v === settings.aquarisMode));
    page.querySelector("#setGlass").value = settings.aquarisGlass;
    page.querySelector("#setMotion").checked = settings.aquarisLessMotion;
    const tinted = settings.aquarisIconStyle === "tinted", tint = (settings.aquarisIconTint || "").toLowerCase();
    page.querySelectorAll("#setIconStyle button").forEach(b => b.classList.toggle("on", b.dataset.v === (tinted ? "tinted" : "colour")));
    page.querySelector("#tintRow").hidden = !tinted;
    page.querySelectorAll("#setTint button").forEach(b => b.classList.toggle("on", b.dataset.v === tint));
    page.querySelector("#setTintOwn").value = /^#[0-9a-f]{6}$/.test(tint) ? tint : "#3d8bfd";
    page.querySelector(".tint-own").classList.toggle("on", !ICON_TINTS.some(([c]) => c === tint));
    page.querySelector("#setIcons").checked = settings.aquarisDesktopIcons;
    page.querySelector("#setAutostart").checked = settings.aquarisAutostart;
    const L = settings.aquarisLookMore;
    page.querySelector("#setRadius").value = L.radius;
    page.querySelectorAll("#setButtons button").forEach(b => b.classList.toggle("on", b.dataset.v === L.buttons));
    page.querySelector("#setDock").value = L.dock;
    page.querySelectorAll("#setDockSide button").forEach(b => b.classList.toggle("on", b.dataset.v === (settings.aquarisDockSide || "bottom")));
    page.querySelector("#setClock").checked = L.clock;
    page.querySelectorAll("#setCursor button").forEach(b => b.classList.toggle("on", b.dataset.v === L.cursor));
    page.querySelector("#setCursorSize").value = L.cursorSize;
    page.querySelectorAll("#setTextScale button").forEach(b => b.classList.toggle("on", +b.dataset.v === +L.textScale));
    page.querySelector("#setContrast").checked = contrastOf(L) === "high";
    if (typeof cursorNote === "function") cursorNote(page);
    if (document.activeElement !== page.querySelector("#setDeskText")) page.querySelector("#setDeskText").value = L.deskText;
    page.querySelector("#setIntro").checked = L.intro;
    page.querySelectorAll(".walls button").forEach(b => b.classList.toggle("on", b.dataset.v === settings.aquarisWall));
  };
  page.querySelector("#setStyle").addEventListener("click", e => { const b = e.target.closest(".card"); if (!b) return; if (b.dataset.v === "studio") return void openApp(anyApp("studio")); save({ aquarisTheme: b.dataset.v }).then(sync); });
  page.querySelector("#setMode").addEventListener("click", e => e.target.dataset.v && save({ aquarisMode: e.target.dataset.v }).then(sync));
  page.querySelector("#setGlass").addEventListener("input", e => { settings.aquarisGlass = +e.target.value; applyLook(); });
  page.querySelector("#setGlass").addEventListener("change", e => save({ aquarisGlass: +e.target.value }));
  page.querySelector("#setMotion").addEventListener("change", e => save({ aquarisLessMotion: e.target.checked }));
  page.querySelector("#setIconStyle").addEventListener("click", e => { const v = e.target.closest("button")?.dataset.v; if (v) save({ aquarisIconStyle: v }).then(sync); });
  page.querySelector("#setTint").addEventListener("click", e => { const v = e.target.closest("button")?.dataset.v; if (v) save({ aquarisIconTint: v }).then(sync); });
  page.querySelector("#setTintOwn").addEventListener("input", e => { settings.aquarisIconTint = e.target.value; applyIconTint(settings); });
  page.querySelector("#setTintOwn").addEventListener("change", e => save({ aquarisIconTint: e.target.value }).then(sync));
  if (typeof crtSettings === "function") crtSettings(page);
  page.querySelector("#setIcons").addEventListener("change", e => save({ aquarisDesktopIcons: e.target.checked }));
  const look = changes => save({ aquarisLookMore: { ...settings.aquarisLookMore, ...changes } }).then(sync);
  page.querySelector("#setRadius").addEventListener("input", e => { settings.aquarisLookMore.radius = +e.target.value; applyLook(); });
  page.querySelector("#setRadius").addEventListener("change", e => look({ radius: +e.target.value }));
  page.querySelector("#setButtons").addEventListener("click", e => e.target.dataset.v && look({ buttons: e.target.dataset.v }));
  page.querySelector("#setDock").addEventListener("input", e => { settings.aquarisLookMore.dock = +e.target.value; applyLook(); });
  page.querySelector("#setDock").addEventListener("change", e => look({ dock: +e.target.value }));
  page.querySelector("#setDockSide").addEventListener("click", e => { const v = e.target.closest("button")?.dataset.v; if (v) save({ aquarisDockSide: v }).then(sync); });
  page.querySelector("#setClock").addEventListener("change", e => look({ clock: e.target.checked }));
  page.querySelector("#setCursor").addEventListener("click", e => {
    const v = e.target.dataset.v;
    if (v === "own") return page.querySelector("#cursorFile").click();
    if (v) look({ cursor: v });
  });
  page.querySelector("#cursorFile").addEventListener("change", async e => {
    const file = e.target.files[0];
    if (file) look({ cursor: "own", ownCursor: await squareIcon(file) });
  });
  page.querySelector("#setCursorSize").addEventListener("change", e => look({ cursorSize: +e.target.value }));
  page.querySelector("#setTextScale").addEventListener("click", e => { const v = e.target.closest("button")?.dataset.v; if (v) look({ textScale: +v }); });
  page.querySelector("#setContrast").addEventListener("change", e => look({ contrast: e.target.checked ? "high" : "normal" }));
  page.querySelector("#setDeskText").addEventListener("input", e => look({ deskText: e.target.value }));
  page.querySelector("#setIntro").addEventListener("change", e => look({ intro: e.target.checked }));
  page.querySelector("#setAutostart").addEventListener("change", async e => {
    await save({ aquarisAutostart: e.target.checked });
    setAutostart(e.target.checked).catch(err => console.error("Aquaris autostart:", err));
  });
  const walls = page.querySelector(".walls");
  for (const [id, name] of WALLS) {
    const b = html("button", "wall w-" + id);
    b.dataset.v = id;
    b.append(html("span", "", name));
    if (id === "own" && settings.aquarisOwnWall) b.style.backgroundImage = `url("${settings.aquarisOwnWall}")`;
    b.addEventListener("click", () => (id === "own" ? page.querySelector("#wallFile").click() : save({ aquarisWall: id }).then(sync)));
    walls.append(b);
  }
  page.querySelector("#wallFile").addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;
    const r = new FileReader();
    r.onload = async () => {
      await save({ aquarisOwnWall: r.result, aquarisWall: "own" });
      walls.querySelector(".w-own").style.backgroundImage = `url("${r.result}")`;
      sync();
    };
    r.readAsDataURL(file);
  });
  // Memory: one choice instead of two switches that fought each other
  //  Balanced: hidden apps rest (keep everything), memory kept under a budget
  //  Save the most: minimised apps nap after 3 minutes (unloaded, wake on the same page)
  //  Off: nothing is put to sleep
  const MEMORY_HINTS = {
    balanced: "Apps you can't see rest: they keep everything (your drawing, your video) and wake the moment you look. Memory stays under 30% of your computer's.",
    saver: "Apps you minimise nap after 3 minutes: they use no memory and wake up on the same page. Apps with unsaved work or playing sound never nap.",
    off: "Every app stays fully awake, even when you can't see it. Uses the most memory."
  };
  const memMode = () => settings.aquarisBalanced ? "balanced" : settings.aquarisNapAfter ? "saver" : "off";
  const memSeg = page.querySelector("#setMemory");
  const memDraw = () => { const m = memMode(); memSeg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === m)); page.querySelector("#memoryHint").textContent = MEMORY_HINTS[m]; };
  memDraw();
  memSeg.addEventListener("click", async e => {
    const v = e.target.closest("button")?.dataset.v;
    if (!v) return;
    await save(v === "balanced" ? { aquarisBalanced: true } : { aquarisBalanced: false, aquarisNapAfter: v === "saver" ? 3 : 0 });
    memDraw();
  });
  page.querySelector("#makeShortcut").addEventListener("click", async () => {
    const msg = page.querySelector("#shortcutMsg");
    try {
      await makeShortcut();
      msg.textContent = "Done. Look for Aquaris on your desktop.";
    } catch (e) {
      msg.textContent = "That didn't work: " + (e.message || e);
    }
  });
  wireSyncSettings(page);
  wireBrowserSettings(page);
  wireWallpaperExtras(page, sync);
  wireAccountsSettings(page);
  if (typeof wireKeysSettings === "function") wireKeysSettings(page);
  if (typeof wireUpdatesSettings === "function") wireUpdatesSettings(page);
  sync();
}

// Settings shows one section at a time, picked in the sidebar (or found with the search box)
let settingsShowing = "Appearance";
// Each section's icon sits on its own little gel tile (the Aquaris look), in a colour that fits it
const SETTING_TONES = { Accounts: "blue", Appearance: "purple", Wallpaper: "teal", "Lock screen": "gray", Personalise: "orange", Desktop: "blue", "Keyboard shortcuts": "gray", Updates: "teal", "Web browser": "sky", "Sync with your iPad": "sky", "Aquaris on your computer": "gray", Sound: "pink", Memory: "green", Accessibility: "blue", "Add-ons": "orange", Extras: "pink" };
const SETTING_ICONS = { Accounts: "home", "Lock screen": "lock", "Web browser": "globe", "Sync with your iPad": "cloud" };
function drawSettingsSide(page) {
  const pane = page.querySelector(".set-pane"), list = page.querySelector(".set-list"), find = page.querySelector(".set-find input");
  const sections = [...pane.querySelectorAll(":scope > section")].filter(s => getComputedStyle(s).display !== "none" && s.querySelector("h3"));
  const nameOf = s => s.querySelector("h3").textContent.trim();
  // Accounts first, then the look, then the rest
  const order = ["Accounts", "Appearance", "Wallpaper", "Lock screen", "Personalise", "Desktop", "Keyboard shortcuts", "Web browser", "Updates", "Sync with your iPad", "Aquaris on your computer"];
  const rank = s => { const i = order.indexOf(nameOf(s)); return i < 0 ? 99 : i; };
  sections.sort((a, b) => rank(a) - rank(b));
  const show = name => {
    settingsShowing = name;
    const q = find.value.trim().toLowerCase();
    for (const s of sections) {
      const hit = q ? s.textContent.toLowerCase().includes(q) : nameOf(s) === name;
      s.hidden = !hit;
      s.classList.toggle("set-found", !!q);
    }
    list.querySelectorAll(".mx-item").forEach(b => b.classList.toggle("on", !q && b.dataset.name === name));
    page.querySelector(".set-title").textContent = q ? `Results for "${find.value.trim()}"` : name;
    pane.scrollTop = 0;
  };
  list.textContent = "";
  for (const s of sections) {
    pane.append(s);   // the pane follows the sidebar's order
    const name = nameOf(s);
    const b = html("button", "mx-item");
    b.dataset.name = name;
    b.dataset.tone = SETTING_TONES[name] || "slate";
    setHTML(b, `<span class="set-ic">${icon(s.dataset.ic || SETTING_ICONS[name] || "gear")}</span>`);
    b.append(html("span", "", name));
    b.addEventListener("click", () => { find.value = ""; show(name); });
    list.append(b);
    if (name === "Accounts") list.append(html("span", "set-gap"));
  }
  find.addEventListener("input", () => show(settingsShowing));
  show(sections.some(s => nameOf(s) === settingsShowing) ? settingsShowing : nameOf(sections[0]));
}

function openAbout() {
  const made = nativeWin("about", [520, 470]);
  if (!made) return;
  setHTML(made.page, `
    <div class="about-head"><span class="about-logo"></span><div><h2>Aquaris</h2><p class="hint">A desktop made of web apps, running on Aeris's engine</p></div></div>
    <p>Apps like Discord and Zoom on your computer are really websites, each packed with its own copy of a whole browser. Five of them means five browsers running at once. In Aquaris they're the website versions, all sharing <b>one</b> engine, so they use much less memory.</p>
    <p>That engine is <b>Gecko</b>, Firefox's own (made by Mozilla, a non-profit). So Aquaris isn't a Google Chrome extension that dresses up a new-tab page: it's its own program, with real windows, your Wi-Fi, sound and files, and Firefox extensions that work across the whole desktop.</p>
    <h3>Tips</h3>
    <ul>
      <li>Press <kbd>Ctrl</kbd> + <kbd>Space</kbd> to search for anything.</li>
      <li>Drag a window to the top to fill the screen, to a side for half, or to a corner for a quarter.</li>
      <li>Minimised apps nap after a few minutes and wake up when you click them.</li>
      <li>Aeris opens from the dock. Links in it stay in its window.</li>
    </ul>
    <h3>Thanks to</h3>
    <p class="hint">Weather by Open-Meteo (open-meteo.com). Video editing by OpenCut, photo editing by Photopea, coding by VS Code for the Web. The web apps belong to their makers; Aquaris just gives them a home.</p>`);
  const logo = html("img");
  logo.src = "icon-256.png";
  logo.alt = "";
  made.page.querySelector(".about-logo").append(logo);
}

// How to start Aquaris again: inside a Linux AppImage the program itself lives in a temporary folder,
// so start-up entries point at the AppImage file (its "--aquaris" option picks the Aquaris profile).
function aquarisCommand() {
  const appImage = Services.env.get("APPIMAGE");
  if (onLinux && appImage) return [appImage, "--aquaris"];
  return [Services.dirsvc.get("XREExeF", Ci.nsIFile).path, "-profile", PathUtils.profileDir];
}
const desktopEntry = () => {
  const [exe, ...args] = aquarisCommand();
  return `[Desktop Entry]\nType=Application\nName=Aquaris\nComment=A desktop made of web apps\nExec="${exe}" ${args.map(x => `"${x}"`).join(" ")}\nIcon=${PathUtils.join(PathUtils.parent(PathUtils.profileDir), "aquaris.png")}\nTerminal=false\nCategories=Network;\n`;
};
async function saveIconPng() {
  const file = PathUtils.join(PathUtils.parent(PathUtils.profileDir), "aquaris.png");
  await IOUtils.write(file, new Uint8Array(await (await fetch("icon-256.png")).arrayBuffer()));
}

// A desktop shortcut that starts Aquaris straight away
async function makeShortcut() {
  if (!inChrome) throw new Error("This only works when Aquaris runs on a computer.");
  if (onLinux) {
    await saveIconPng();
    const home = Services.dirsvc.get("Home", Ci.nsIFile).path;
    let desk = PathUtils.join(home, "Desktop");
    try { desk = Services.dirsvc.get("XDGDesk", Ci.nsIFile).path; } catch {}
    for (const file of [PathUtils.join(home, ".local", "share", "applications", "aquaris.desktop"), PathUtils.join(desk, "aquaris.desktop")]) {
      await IOUtils.makeDirectory(PathUtils.parent(file), { ignoreExisting: true });
      await IOUtils.writeUTF8(file, desktopEntry());
      await IOUtils.setPermissions(file, 0o755);
    }
    return;
  }
  if (onMac) throw new Error("On a Mac, Aquaris is in your Applications folder (drag it to the Dock to keep it there).");
  const exe = Services.dirsvc.get("XREExeF", Ci.nsIFile);
  const iconPath = PathUtils.join(PathUtils.parent(PathUtils.profileDir), "Aquaris.ico");
  await IOUtils.write(iconPath, new Uint8Array(await (await fetch("icon.ico")).arrayBuffer()));
  const iconFile = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
  iconFile.initWithPath(iconPath);
  const shell = Cc["@mozilla.org/browser/shell-service;1"].getService(Ci.nsIWindowsShellService);
  await shell.createShortcut(exe, ["-profile", PathUtils.profileDir], "Aquaris", iconFile, 0, "Aeris.Aquaris", "Desktop", "Aquaris.lnk");
}

// Start Aquaris when the computer starts: Windows' "Run" list for this user, Linux's autostart folder,
// or a Mac "launch agent". Not while being tested by a program (hidden test copies must not end up there).
async function setAutostart(on) {
  if (!inChrome || Services.env.get("MOZ_HEADLESS") || Services.env.get("MOZ_MARIONETTE") || navigator.webdriver) return;
  const [exe, ...args] = aquarisCommand();
  const home = Services.dirsvc.get("Home", Ci.nsIFile).path;
  if (onWindows) {
    const key = Cc["@mozilla.org/windows-registry-key;1"].createInstance(Ci.nsIWindowsRegKey);
    key.open(key.ROOT_KEY_CURRENT_USER, "Software\\Microsoft\\Windows\\CurrentVersion\\Run", key.ACCESS_ALL);
    try {
      if (on) key.writeStringValue("Aquaris", `"${exe}" -profile "${PathUtils.profileDir}"`);
      else if (key.hasValue("Aquaris")) key.removeValue("Aquaris");
    } finally { key.close(); }
  } else if (onLinux) {
    const file = PathUtils.join(home, ".config", "autostart", "aquaris.desktop");
    if (on) {
      await saveIconPng();
      await IOUtils.makeDirectory(PathUtils.parent(file), { ignoreExisting: true });
      await IOUtils.writeUTF8(file, desktopEntry() + "X-GNOME-Autostart-enabled=true\n");
    } else await IOUtils.remove(file, { ignoreAbsent: true });
  } else if (onMac) {
    const file = PathUtils.join(home, "Library", "LaunchAgents", "app.aeris.aquaris.plist");
    const xml = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    if (on) {
      await IOUtils.makeDirectory(PathUtils.parent(file), { ignoreExisting: true });
      await IOUtils.writeUTF8(file, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>app.aeris.aquaris</string>
  <key>ProgramArguments</key><array>${[exe, ...args].map(x => `<string>${xml(x)}</string>`).join("")}</array>
  <key>RunAtLoad</key><true/>
</dict></plist>
`);
    } else await IOUtils.remove(file, { ignoreAbsent: true });
  }
}

// ================= Memory and the task manager =================
// Click the memory meter: how much memory each app uses, biggest first. Each app's memory is the
// processes its pages run in (shared ones are split between the apps sharing them).

let ramMb = 0, cpuPct = 0;
// The real Aeris windows in the task manager
const aerisEntry = { app: AERIS_APP, kind: "aeris", state: "normal", el: null, isAeris: true };
const mb = n => (n >= 1024 ? (n / 1024).toFixed(1) + " GB" : Math.round(n) + " MB");
const cores = navigator.hardwareConcurrency || 4;
let lastCpu = new Map(), lastAt = 0;

// Memory and processor use: for everything together and for each app
async function measure() {
  const info = await ChromeUtils.requestProcInfo();
  const now = performance.now();
  const procs = [info, ...info.children];
  const memByPid = new Map(procs.map(c => [c.pid, c.memory / 1048576]));
  const cpuByPid = new Map();
  for (const c of procs) {
    const before = lastCpu.get(c.pid);
    if (before != null && lastAt) cpuByPid.set(c.pid, Math.max(0, ((c.cpuTime - before) / 1e6 / (now - lastAt)) * 100 / cores));
  }
  lastCpu = new Map(procs.map(c => [c.pid, c.cpuTime]));
  lastAt = now;
  ramMb = [...memByPid.values()].reduce((a, b) => a + b, 0);
  cpuPct = [...cpuByPid.values()].reduce((a, b) => a + b, 0);
  // Which processes each app's pages use (shared ones are split)
  const users = new Map();
  const appsOpen = wins.filter(w => w.kind !== "native");
  // Real Aeris windows count as one "app": all their tabs
  const aerisTabs = aerisWindows().flatMap(win => [...win.gBrowser.browsers]);
  aerisEntry.view = null;
  aerisEntry.browsers = aerisTabs;
  if (aerisTabs.length) appsOpen.push(aerisEntry);
  for (const w of appsOpen) {
    w.pids = new Set();
    const roots = w.browsers || (w.view ? [w.view] : []);
    for (const bc of roots.flatMap(v => v.browsingContext?.getAllBrowsingContextsInSubtree?.() || [])) {
      const pid = bc.currentWindowGlobal?.osPid;
      if (pid && pid !== -1) w.pids.add(pid);
    }
    for (const pid of w.pids) users.set(pid, (users.get(pid) || 0) + 1);
  }
  for (const w of appsOpen) {
    w.mem = [...w.pids].reduce((s, pid) => s + (memByPid.get(pid) || 0) / users.get(pid), 0);
    w.cpu = [...w.pids].reduce((s, pid) => s + (cpuByPid.get(pid) || 0) / users.get(pid), 0);
  }
  return appsOpen;
}

async function updateRam() {
  if (!inChrome) return;
  try { await measure(); } catch { return; }
  $("#ramText").textContent = mb(ramMb);
  limiters();
  if (!$("#tasks").hidden) drawTasks();
  if (!$("#quick").hidden) drawRamDetail();
}
function drawRamDetail() {
  const awake = wins.filter(w => w.view && !w.napped).length;
  const napping = wins.filter(w => w.napped).length;
  const sleepy = wins.filter(w => w.kind === "app" && !w.napped && w.state.startsWith("min") && !w.app.music && !w.app.browser).length;
  $("#ramDetail").textContent = `Using ${ramMb ? mb(ramMb) : "…"} · ${awake} app${awake === 1 ? "" : "s"} awake · ${napping} napping`;
  $("#qsNap .qs-on").disabled = !sleepy;
}

// ----- Limiters (like Opera GX) -----
// RAM limiter: over the limit, the app you used longest ago (not the one in front, not music) naps.
// CPU limiter: over the limit, apps you aren't using are slowed down (their pages run on low power
// until you go back to them).
const canNap = w => w.kind === "app" && !w.napped && !w.app.music && !w.app.browser && !isFront(w) && !settings.aquarisAwake.includes(w.app.id);
// Napping reloads the app later, so never nap one that could lose something: a page that asks
// "leave without saving?" (drawings, documents), one playing sound, or one you used a moment ago
function safeToNap(w) {
  if (!canNap(w) || !w.view) return false;
  if (!inChrome) return true;
  try {
    const bc = w.view.browsingContext;
    if (bc?.mediaController?.isPlaying) return false;
    if (bc?.getAllBrowsingContextsInSubtree?.().some(c => c.currentWindowGlobal?.hasBeforeUnload)) return false;
  } catch { return false; }
  return Date.now() - (w.lastUsed || 0) > 10 * 60000;
}
let lastSqueeze = 0, lastFree = 0, cpuCalm = 0;
function limiters() {
  const ram = settings.aquarisRamLimit, cpu = settings.aquarisCpuLimit;
  const budget = ram.on ? ram.gb * 1024 : settings.aquarisBalanced ? autoRamBudget() : 0;
  if (budget && ramMb > budget) freeMemory(budget, ram.on ? "ram" : "balance");
  const background = wins.filter(w => w.view && !w.napped && !isFront(w) && !w.app.music && !w.isAeris);
  if (cpu.on && cpuPct > cpu.pct) {
    cpuCalm = 0;
    // Minimised apps first, then the ones behind, the busiest first
    const next = background.filter(w => !w.throttled).sort((a, b) => (b.state.startsWith("min") - a.state.startsWith("min")) || (b.cpu || 0) - (a.cpu || 0))[0];
    if (next) throttle(next);
  } else if (!cpu.on || (cpuPct < cpu.pct * 0.7 && ++cpuCalm >= 3)) {
    // Let them go only once it has been calm for a while, or they'd flip on and off
    for (const w of wins.filter(w => w.throttled)) unthrottle(w);
  }
}
// Over the memory budget: first ask every page to drop what it can rebuild (caches, old pictures),
// which loses nothing; then unload Aeris tabs you haven't looked at in a while (they reload when
// you click them); then nap the hidden app you used longest ago, if it's safe to
function freeMemory(budget, by) {
  const now = Date.now();
  if (now - lastSqueeze > 60000 && inChrome) {
    lastSqueeze = lastFree = now;
    try { Services.obs.notifyObservers(null, "memory-pressure", "heap-minimize"); } catch {}
    return;
  }
  // One step at a time, giving the memory meter time to catch up
  if (now - lastFree < 15000) return;
  lastFree = now;
  if (inChrome) {
    const tabs = aerisWindows().flatMap(win => [...win.gBrowser.tabs].map(tab => ({ win, tab })))
      .filter(({ tab }) => !tab.selected && !tab.pinned && !tab.soundPlaying && tab.linkedPanel && tab.linkedBrowser?.isConnected && now - (tab.lastAccessed || 0) > 5 * 60000)
      .sort((a, b) => (a.tab.lastAccessed || 0) - (b.tab.lastAccessed || 0));
    for (const { win, tab } of tabs) {
      try { if (win.gBrowser.discardBrowser(tab)) return; } catch {}
    }
  }
  const oldest = wins.filter(safeToNap).sort((a, b) => (a.lastUsed || 0) - (b.lastUsed || 0))[0];
  if (oldest) { nap(oldest); oldest.nappedBy = by; }
}
function autoRamBudget() {
  let total = 8 * 1024;
  try { total = Services.sysinfo.getProperty("memsize") / 1048576; } catch {}
  return Math.max(1536, total * 0.3);
}
// A page draws only when it should: not while it's resting (hidden) or slowed down
const setActive = w => { if (inChrome && w.view) w.view.docShellIsActive = !(w.throttled || w.rested); };
function throttle(w) {
  if (!inChrome || !w.view) return;
  w.throttled = true;
  setActive(w);
  w.el.classList.add("throttled");
}
function unthrottle(w) {
  w.throttled = false;
  setActive(w);
  w.el.classList.remove("throttled");
}

async function drawTasks() {
  const appsOpen = wins.filter(w => w.kind !== "native");
  if (aerisWindows().length) appsOpen.push(aerisEntry);
  const own = Math.max(0, ramMb - appsOpen.reduce((s, w) => s + (w.napped ? 0 : w.mem || 0), 0));
  const ownCpu = Math.max(0, cpuPct - appsOpen.reduce((s, w) => s + (w.cpu || 0), 0));
  const all = [...appsOpen.map(w => ({ w, mb: w.napped ? 0 : w.mem || 0, cpu: w.napped ? 0 : w.cpu || 0 })), { own: true, mb: own, cpu: ownCpu }].sort((a, b) => b.mb - a.mb);
  const max = Math.max(...all.map(r => r.mb), 1);
  const box = $("#taskList");
  box.textContent = "";
  for (const r of all) {
    const app = r.own ? { id: "aquaris", ui: "chip", color: "#5b6b82" } : r.w.app;
    const row = html("div", "task-row");
    row.append(tile(app, "small"));
    const words = html("span", "task-name");
    const state = r.own ? "The desktop, Aeris Core and shared parts"
      : r.w.isAeris ? `${aerisWindows().reduce((s, w) => s + w.gBrowser.tabs.length, 0)} tabs`
      : r.w.napped ? (r.w.nappedBy === "ram" ? "Napped by the RAM limiter" : "Napping")
      : r.w.throttled ? "Slowed down by the CPU limiter"
      : r.w.rested ? "Resting (hidden)"
      : r.w.state.startsWith("min") ? "Minimised" : "Open";
    words.append(html("b", "", r.own ? "Aquaris and the engine" : app.name), html("small", "", state));
    const bar = html("span", "task-bar");
    const fill = html("i");
    fill.style.width = Math.max(2, (r.mb / max) * 100) + "%";
    bar.append(fill);
    const nums = html("span", "task-mb");
    nums.append(html("b", "", r.mb ? mb(r.mb) : "–"), html("small", "", `${r.cpu.toFixed(1)}% CPU`));
    row.append(words, bar, nums);
    if (!r.own) {
      const x = html("button", "task-x");
      x.title = "Close";
      setHTML(x, icon("close"));
      x.addEventListener("click", () => { r.w.isAeris ? aerisWindows().forEach(w => w.close()) : closeWin(r.w); setTimeout(updateRam, 800); });
      row.append(x);
    } else row.append(html("span", "task-x"));
    box.append(row);
  }
  $("#taskTotal").textContent = `${mb(ramMb)} · ${cpuPct.toFixed(0)}% CPU`;
  // limiter controls
  const ram = settings.aquarisRamLimit, cpu = settings.aquarisCpuLimit;
  $("#limRam").checked = ram.on;
  $("#limRamGb").value = ram.gb;
  $("#limRamTxt").textContent = ram.gb + " GB";
  $("#limCpu").checked = cpu.on;
  $("#limCpuPct").value = cpu.pct;
  $("#limCpuTxt").textContent = cpu.pct + "%";
  $("#limBal").checked = !!settings.aquarisBalanced;
  const resting = wins.filter(w => w.rested).length;
  $("#limBalTxt").textContent = settings.aquarisBalanced ? `${resting} resting` : "";
}
$("#limBal").addEventListener("change", e => save({ aquarisBalanced: e.target.checked }).then(drawTasks));
$("#limRam").addEventListener("change", e => save({ aquarisRamLimit: { ...settings.aquarisRamLimit, on: e.target.checked } }));
$("#limRamGb").addEventListener("input", e => { $("#limRamTxt").textContent = e.target.value + " GB"; });
$("#limRamGb").addEventListener("change", e => save({ aquarisRamLimit: { ...settings.aquarisRamLimit, gb: +e.target.value } }));
$("#limCpu").addEventListener("change", e => save({ aquarisCpuLimit: { ...settings.aquarisCpuLimit, on: e.target.checked } }).then(limiters));
$("#limCpuPct").addEventListener("input", e => { $("#limCpuTxt").textContent = e.target.value + "%"; });
$("#limCpuPct").addEventListener("change", e => save({ aquarisCpuLimit: { ...settings.aquarisCpuLimit, pct: +e.target.value } }));
// Measuring every process is slow work (30–80 ms each time), so when nothing is showing the
// numbers, Balanced mode measures every 15 seconds instead of every 3
let ramTick = 0;
setInterval(() => {
  const watching = !$("#tasks").hidden || !$("#quick").hidden || settings.aquarisRamLimit.on || settings.aquarisCpuLimit.on;
  if (watching || !settings.aquarisBalanced || ++ramTick % 5 === 0) updateRam();
}, 3000);

// ================= Themes =================
// Minimal and Frutiger Aqua, plus Aeris's themes: its colour themes (the same as Aeris's) and its
// custom themes (themes/index.json in Aeris Core). An Aeris theme gives Aquaris its accent colour,
// a wallpaper in its colours, and light or dark.

const AERIS_COLOURS = {
  frost: { name: "Frost", a: "#c3d8ea", b: "#e2eef8", accent: "#3d8bd4" },
  aqua: { name: "Aqua Sky", a: "#1f7fd6", b: "#7fd0ff", accent: "#1e9be8" },
  meadow: { name: "Meadow", a: "#2f8f3f", b: "#a8e66b", accent: "#3cb83c" },
  ocean: { name: "Deep Ocean", a: "#031f45", b: "#0b6fb5", accent: "#22b8e0" },
  bubblegum: { name: "Bubblegum", a: "#d0287f", b: "#ffb3e0", accent: "#ff5fb0" },
  sunset: { name: "Sunset", a: "#e8601a", b: "#ffd27a", accent: "#ff8c1a" },
  silver: { name: "Silver", a: "#7a8b9a", b: "#e6eef4", accent: "#4c7fb0" },
  midnight: { name: "Midnight", a: "#0b0f1e", b: "#26324f", accent: "#5a7dff" }
};
let aerisThemes = [];  // { id, name, a, b, accent, light }
const lightness = hex => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
async function loadAerisThemes() {
  const list = Object.entries(AERIS_COLOURS).map(([id, c]) => ({ id: "c:" + id, name: c.name, a: c.a, b: c.b, accent: c.accent, light: lightness(c.b) > 0.55 }));
  try {
    const custom = await (await fetch("../themes/index.json")).json();
    for (const th of custom) {
      const v = th.vars || {};
      if (v["frame-a"] && v["frame-b"]) list.push({ id: "t:" + th.id, name: th.name, a: v["frame-a"], b: v["frame-b"], accent: v.accent || v["frame-a"], light: !!th.paper });
    }
  } catch {}
  aerisThemes = list;
}
const themeById = id => aerisThemes.find(t => t.id === id);

// ================= Look and saving =================

const darkQuery = matchMedia("(prefers-color-scheme: dark)");
darkQuery.addEventListener("change", () => applyLook());
// High contrast follows the computer's own setting until you choose in Settings (then yours wins)
const contrastQuery = matchMedia("(prefers-contrast: more)");
contrastQuery.addEventListener("change", () => applyLook());
const contrastOf = L => L.contrast || (contrastQuery.matches ? "high" : "normal");
const TEXT_SCALES = [1, 1.15, 1.3, 1.5];

function applyLook() {
  const s = settings;
  // Aeris's themes are for the Aeris window only: they don't dress the Aquaris desktop any more
  // (Aquaris has its own look, made to match its icons). Someone who had one gets Minimal.
  if (themeById(s.aquarisTheme)) { s.aquarisTheme = "gel"; save({ aquarisTheme: "gel" }); }
  // Aquaris's look became the gel one (matching the icons): the old default moves over, once
  if (!s.aquarisGelMoved) { s.aquarisGelMoved = true; if (s.aquarisTheme === "minimal") s.aquarisTheme = "gel"; save({ aquarisGelMoved: true, aquarisTheme: s.aquarisTheme }); }
  const aerisTheme = null;
  // Frutiger Aqua became the Aquaris style (gel.css): anyone on it moves over
  if (s.aquarisTheme === "aqua") { s.aquarisTheme = "gel"; save({ aquarisTheme: "gel" }); }
  const theme = "minimal";   // (Aquaris's gel style is built on Minimal's layout: body.gel, gel.css)
  // Frutiger Aqua is always light; an Aeris theme is light or dark unless you choose
  const mode = theme === "aqua" || ["t:woodland-hut", "t:retro-2000", "t:luna-xp"].includes(s.aquarisTheme) ? "light"
    : s.aquarisTheme === "t:neon-gamer" ? "dark"
    : s.aquarisMode !== "auto" ? s.aquarisMode
    : aerisTheme ? (aerisTheme.light ? "light" : "dark")
    : darkQuery.matches ? "dark" : "light";
  const b = document.body;
  b.dataset.theme = theme;
  b.classList.toggle("gel", s.aquarisTheme === "gel");
  // Aquaris 1: the first look (1 December 2026): Minimal's glass with flat colour icons and Tide
  b.classList.toggle("aq1", s.aquarisTheme === "aq1");
  b.dataset.mode = mode;
  // An Aeris theme dresses all of Aquaris (skins.css): Woodland Hut in wood, Frutiger Metro in
  // Metro, every other one in Frutiger Aero
  const SKINS = { "t:woodland-hut": "wood", "t:frutiger-metro": "metro", "t:neon-gamer": "gamer", "t:retro-2000": "w95", "t:luna-xp": "xp" };
  const skin = !aerisTheme ? "" : SKINS[s.aquarisTheme] || "aero";
  if (skin) b.dataset.skin = skin; else delete b.dataset.skin;
  b.style.setProperty("--accent", aerisTheme?.accent || "");
  if (!aerisTheme) b.style.removeProperty("--accent");
  b.style.setProperty("--theme-a", aerisTheme?.a || "#36597e");
  b.style.setProperty("--theme-b", aerisTheme?.b || "#a9c3d9");
  let wall = s.aquarisWall;
  // Each style's own wallpaper: Aquaris Sea's sea glass (Midnight when dark), Minimal's silk (glass
  // panes when dark), Aquaris 1's Tide
  const styleWall = () => skin || (s.aquarisTheme === "gel" ? (mode === "dark" ? "s-midnight" : "s-seaglass")
    : s.aquarisTheme === "aq1" ? "tide" : mode === "dark" ? "m-panes" : "m-silk");
  if (wall === "auto" || (wall === "own" && !s.aquarisOwnWall)) wall = styleWall();
  // A video wallpaper plays over the style's own picture (which shows while the video loads)
  b.classList.toggle("video-wall", wall === "video");
  if (wall === "video") wall = styleWall();
  b.dataset.wall = wall;
  // Pale wallpapers get dark desktop labels (white ones vanish on them)
  const PALE = ["m-silk", "m-bloom", "m-hills", "m-arcs", "s-surface"];
  if (PALE.includes(wall) || (wall === "tide" && mode !== "dark")) b.dataset.wallTone = "light"; else delete b.dataset.wallTone;
  b.style.setProperty("--own-wall", s.aquarisOwnWall ? `url("${s.aquarisOwnWall}")` : "none");
  b.style.setProperty("--frost", (s.aquarisGlass / 100).toFixed(2));
  applyIconTint(s);
  b.classList.toggle("less-motion", !!s.aquarisLessMotion);
  const L = s.aquarisLookMore;
  b.style.setProperty("--r-win", L.radius + "px");
  b.style.setProperty("--dock-icon", L.dock + "px");
  b.style.setProperty("--text-scale", String(TEXT_SCALES.includes(+L.textScale) ? +L.textScale : 1));
  b.dataset.contrast = contrastOf(L);
  b.classList.toggle("mac-buttons", L.buttons === "mac");
  b.classList.toggle("no-clock", !L.clock);
  applyCursor(L);
  $("#deskText").textContent = L.deskText;
  applyNight();
  for (const hook of lookHooks) hook();
  try { localStorage.setItem("aquarisLook", JSON.stringify({ theme, mode, intro: s.aquarisLookMore.intro })); } catch {}
}
// The pointer: Aquaris's own (a drop-coloured arrow, and a hand over things you can click) or a
// picture you chose, at the size you chose. It also goes INSIDE app windows and Aeris tabs: web
// pages pick their own pointer, so Aquaris gives them a style sheet of its own (a "user sheet",
// which beats the page's), only for web pages and Aquaris itself, not Aeris's toolbar.
let cursorKey = "", cursorSheet = null;
const CURSOR_CLICKABLE = `a[href], a[href] *, button, button *, [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], summary, select, label[for], input[type="checkbox"], input[type="radio"], input[type="submit"], input[type="button"], input[type="reset"], input[type="file"], input[type="range"], input[type="color"], [onclick], .icon, .dock-item, .ln-app, .mx-item, .sp-row, .ab-tab, .tab`;
const CURSOR_TEXT = `input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="url"], input[type="password"], input[type="number"], input[type="tel"], textarea, [contenteditable=""], [contenteditable="true"]`;
async function cursorPng(src, size, badge) {
  const img = new Image();
  img.src = src;
  await img.decode().catch(() => {});
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (badge) {
    // your own picture, a bit smaller, with a little hand in the corner: "you can click this"
    g.drawImage(img, 0, 0, size * 0.8, size * 0.8);
    const h = new Image();
    h.src = badge;
    await h.decode().catch(() => {});
    g.drawImage(h, size * 0.45, size * 0.45, size * 0.55, size * 0.55);
  } else g.drawImage(img, 0, 0, size, size);
  return c.toDataURL("image/png");
}
// The Aquaris arrow and pointing hand, as pictures (also used for the computer's own pointer, syscursor.js)
function cursorArt() {
  const accent = getComputedStyle(document.body).getPropertyValue("--accent").trim() || "#2a7de1";
  const svg = (body, box = 24) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 ${box} ${box}">${body}</svg>`);
  // The arrow and the pointing hand: Aquaris's colour, a white rim, and a soft dark edge so they
  // still show on white pages
  const ARROW = "M3 2l15 7.5-6.2 1.8L8.5 18z";
  const arrowSrc = svg(`<path d="${ARROW}" fill="none" stroke="rgba(0,20,50,.45)" stroke-width="2.8" stroke-linejoin="round"/><path d="${ARROW}" fill="${accent}" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/>`);
  const HAND = "M13 2.5c1.1 0 2 .9 2 2V12c0-1.1.9-2 2-2s2 .9 2 2v1c0-1.1.9-2 2-2s2 .9 2 2v1.5c0-1 .8-1.8 1.8-1.8s1.8.8 1.8 1.8V21c0 4.4-3.1 8-7.5 8h-2.6c-2.6 0-4.6-1.2-6-3.3L5.2 19c-.7-1-.5-2.3.5-3 .9-.7 2.2-.5 3 .4L11 19V4.5c0-1.1.9-2 2-2z";
  const handSrc = svg(`<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>
    <path d="${HAND}" fill="none" stroke="rgba(0,20,50,.45)" stroke-width="3.6" stroke-linejoin="round"/><path d="${HAND}" fill="${accent}" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/><path d="${HAND}" fill="url(#g)"/>
    <path d="M15 12v4.5M19 13v4M23 14.5v3.5" stroke="#fff" stroke-width="1.2" stroke-linecap="round" opacity=".75"/>`, 32);
  return { arrowSrc, handSrc };
}
async function applyCursor(L) {
  const key = [L.cursor, L.cursorSize, L.cursor === "own" ? (L.ownCursor || "").length : 0, getComputedStyle(document.body).getPropertyValue("--accent")].join("|");
  if (key === cursorKey) return;
  cursorKey = key;
  let style = $("#cursorStyle");
  if (!style) { style = html("style"); style.id = "cursorStyle"; document.head.append(style); }
  const sss = inChrome ? Cc["@mozilla.org/content/style-sheet-service;1"].getService(Ci.nsIStyleSheetService) : null;
  if (sss && cursorSheet && sss.sheetRegistered(cursorSheet, sss.USER_SHEET)) sss.unregisterSheet(cursorSheet, sss.USER_SHEET);
  cursorSheet = null;
  if (L.cursor === "normal" || (L.cursor === "own" && !L.ownCursor)) return void (style.textContent = "");
  const size = Math.min(64, L.cursorSize || 24);
  const { arrowSrc, handSrc } = cursorArt();
  const own = L.cursor === "own";
  const arrow = await cursorPng(own ? L.ownCursor : arrowSrc, size);
  const hand = await cursorPng(own ? L.ownCursor : handSrc, size, own ? handSrc : null);
  const hotA = own ? "0 0" : `${Math.round(size * 0.12)} ${Math.round(size * 0.08)}`;
  const hotH = own ? "0 0" : `${Math.round(size * 0.41)} ${Math.round(size * 0.08)}`;   // the fingertip
  const css = `*, *::before, *::after { cursor: url("${arrow}") ${hotA}, default !important; }
    :is(${CURSOR_CLICKABLE}) { cursor: url("${hand}") ${hotH}, pointer !important; }
    :is(${CURSOR_TEXT}) { cursor: text !important; }`;
  if (!sss) return void (style.textContent = css);
  // On a computer one sheet does it all: Aquaris (this page) and every web page in its windows
  style.textContent = "";
  const here = location.href.replace(/[^/]*$/, "");
  const sheet = `@-moz-document url-prefix("http:"), url-prefix("https:"), url-prefix("file:"), url-prefix("about:blank"), url-prefix("data:"), url-prefix("moz-extension:"), url-prefix("${here}") { ${css} }`;
  cursorSheet = Services.io.newURI("data:text/css;charset=utf-8," + encodeURIComponent(sheet));
  sss.loadAndRegisterSheet(cursorSheet, sss.USER_SHEET);
}

async function save(changes) {
  Object.assign(settings, changes);
  await store.set(changes);
  applyLook();
  drawIcons();
  drawDock();
}
let layoutTimer = 0;
function saveLayout() {
  clearTimeout(layoutTimer);
  layoutTimer = setTimeout(() => {
    const aquarisLayout = wins.filter(w => (w.kind === "app" || w.kind === "own") && appById(w.app.id)).map(w => ({ app: w.app.id, rect: w.mini?.rect || w.rect, state: w.state, space: w.space }));
    settings.aquarisLayout = aquarisLayout;
    store.set({ aquarisLayout });
  }, 400);
}
// When the screen changes size (an iPad turned on its side, a smaller window), windows stay on it
addEventListener("resize", () => {
  const d = deskRect(), room = d.height - dockSpace();
  for (const w of wins) {
    if (w.state !== "max" && w.rect) {
      const r = w.rect;
      r.w = Math.min(r.w, Math.max(240, d.width - 16));
      r.h = Math.min(r.h, Math.max(180, room - 16));
      r.x = Math.max(0, Math.min(r.x, d.width - r.w));
      r.y = Math.max(0, Math.min(r.y, room - r.h));
    }
    if (w.el) place(w);
  }
});

// ================= Aquaris as its own app =================

async function setUpAppWindow() {
  // Its own taskbar button and icon on Windows
  if (Services.appinfo.OS === "WINNT") {
    try {
      Cc["@mozilla.org/windows-taskbar;1"].getService(Ci.nsIWinTaskbar).setGroupIdForWindow(window, "Aeris.Aquaris");
      const buf = await (await fetch("icon-256.png")).arrayBuffer();
      const img = Cc["@mozilla.org/image/tools;1"].getService(Ci.imgITools).decodeImageFromArrayBuffer(buf, "image/png");
      Cc["@mozilla.org/windows-ui-utils;1"].getService(Ci.nsIWindowsUIUtils).setWindowIcon(window, img, img);
    } catch (e) { console.warn("Aquaris taskbar:", e); }
  }
  window.fullScreen = true;
}

// What Aeris Core uses to reach this window (pages to open in Aeris, coming to the front)
window.Aquaris = {
  openInAeris(urls) { window.focus(); openInAeris(urls); },
  focus() { window.focus(); },
  shellEvent(ev) { shellEvent(ev); },
  pad(action, x, y, dx, dy) { padAction(action, x, y, dx, dy); },
  // for the automatic checks (aeris/checks)
  app(id) { return appById(id) || anyApp(id); },
  apps() { return everyApp().map(a => a.id); }
};

// ================= Game controller (iPad app) =================
// The iPad app reads the controller and draws the cursor; here is what it does on Aquaris's own
// screen (websites in windows get their clicks from the iPad app directly).
let padTarget = null;
function padFire(el, type, x, y, buttons) {
  const o = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons, view: window };
  if (type.startsWith("pointer")) el.dispatchEvent(new PointerEvent(type, { ...o, pointerId: 1, pointerType: "mouse", isPrimary: true }));
  else el.dispatchEvent(new MouseEvent(type, o));
}
function scrollableAt(el) {
  for (; el && el !== document.body; el = el.parentElement) {
    const s = getComputedStyle(el);
    if ((el.scrollHeight > el.clientHeight + 2 && /auto|scroll/.test(s.overflowY)) || (el.scrollWidth > el.clientWidth + 2 && /auto|scroll/.test(s.overflowX))) return el;
  }
  return null;
}
function cycleWindows(step) {
  const list = wins.filter(w => w.kind !== "native").sort((a, b) => (+a.el.style.zIndex || 0) - (+b.el.style.zIndex || 0));
  if (!list.length) return;
  const front = activeWin();
  const i = list.indexOf(front);
  const next = list[(i + step + list.length) % list.length];
  restore(next);
  focusWin(next);
}
function padAction(action, x, y, dx, dy) {
  if (mbOpen && !["down", "move", "up", "scroll", "right", "menu", "back"].includes(action)) closeMenuBar();
  const at = () => document.elementFromPoint(x, y);
  // The window switcher from a controller: R3 opens it and moves along (it switches after a short
  // pause); R1 still just clicks, so clicking a tile picks it; Circle/B cancels
  if (action === "switch") return stepSwitch(1);
  if (switcher.open && action === "back") return finishSwitch(false);
  if (action === "down") {
    const el = at();
    if (!el) return;
    padTarget = el;
    padFire(el, "pointerdown", x, y, 1);
    padFire(el, "mousedown", x, y, 1);
  } else if (action === "move" && padTarget) {
    padFire(padTarget, "pointermove", x, y, 1);
    padFire(padTarget, "mousemove", x, y, 1);
  } else if (action === "up" && padTarget) {
    const down = padTarget;
    padTarget = null;
    padFire(down, "pointerup", x, y, 0);
    padFire(down, "mouseup", x, y, 0);
    const el = at();
    if (!el || !(el === down || down.contains(el) || el.contains(down))) return;
    if (el.matches("input, textarea, select")) el.focus();
    el.click();
    // Desktop icons and files open with a double-click
    const icon = el.closest("#icons > *, .fx-item");
    if (icon) icon.dispatchEvent(new MouseEvent("dblclick", { bubbles: true, clientX: x, clientY: y }));
  } else if (action === "right") {
    at()?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 2 }));
  } else if (action === "scroll") {
    scrollableAt(at())?.scrollBy({ left: dx, top: dy });
  } else if (action === "spotlight") toggleOverlay("#spotlight");
  else if (action === "apps") toggleOverlay("#launcher");
  else if (action === "control") toggleOverlay("#quick");
  else if (action === "menu") (mbOpen ? closeMenuBar() : openMenuBar($("#tbLauncher")));
  else if (action === "desktop") { for (const w of wins) if (!w.state.startsWith("min")) minimise(w); }
  else if (action === "nextWin") cycleWindows(1);
  else if (action === "prevWin") cycleWindows(-1);
  else if (action === "back") {
    // Close whatever is open first; otherwise go back a page in the front window
    const open = ["#spotlight", "#launcher", "#quick", "#tasks", "#calendar", "#menu", "#mbMenu"].some(s => !$(s).hidden) || document.querySelector(".ask");
    if (open || mbOpen) { document.querySelector(".ask [data-a=no]")?.click(); closeOverlays(); closeMenuBar(); $("#menu").hidden = true; return; }
    const w = activeWin();
    if (w?.view?.dataset.shell) shell.postMessage({ cmd: "back", id: w.view.dataset.shell });
  }
}

// ================= The iPad app =================
// Each website is a real app view the iPad app lays exactly over its window's body. The window's
// title bar (move, minimise, close) and the dock stay Aquaris's own. App views can't be drawn
// under Aquaris's menus, so whenever something covers one (a menu, the app page, another window)
// it's swapped for a picture of itself until it's uncovered.
let shellSeq = 0, shellQueued = false, shellUntil = 0;
const shellOpen = new Set(), shellShown = new Set();
const SHELL_OVERLAYS = ["#switcher", "#notifs", "#nowCard", "#menu", "#mbMenu", "#quick", "#tasks", "#calendar", "#launcher", "#spotlight", "#lock", "#boot", ".ask"];
const isShown = el => !!el && !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden";
function shellSync() {
  if (!inShell) return;
  shellUntil = performance.now() + 450;       // follow windows while they animate
  if (shellQueued) return;
  shellQueued = true;
  const frame = () => {
    shellLayout();
    if (performance.now() < shellUntil) requestAnimationFrame(frame);
    else shellQueued = false;
  };
  requestAnimationFrame(frame);
}
function shellLayout() {
  const views = [...document.querySelectorAll(".shell-view")];
  const live = new Set(views.map(v => v.dataset.shell));
  for (const id of [...shellOpen]) if (!live.has(id)) { shell.postMessage({ cmd: "close", id }); shellOpen.delete(id); shellShown.delete(id); }
  const overlay = SHELL_OVERLAYS.some(s => [...document.querySelectorAll(s)].some(isShown)) || document.body.classList.contains("launcher-open");
  const winsShown = [...document.querySelectorAll(".win")].filter(w => isShown(w) && !w.classList.contains("min") && !w.classList.contains("closing"));
  const z = el => +el.style.zIndex || 0;
  const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
  const list = views.filter(v => shellOpen.has(v.dataset.shell)).map(v => {
    const win = v.closest(".win"), r = v.getBoundingClientRect();
    const onScreen = !!win && winsShown.includes(win) && r.width > 0;
    const covered = overlay || (onScreen && winsShown.some(o => o !== win && z(o) > z(win) && hit(o.getBoundingClientRect(), r)));
    return { id: v.dataset.shell, x: r.left, y: r.top, w: r.width, h: r.height, z: win ? z(win) : 0, show: onScreen && !covered, snap: onScreen && covered,
      radius: settings.aquarisLookMore?.radius ?? 10 };
  }).sort((a, b) => a.z - b.z);
  for (const it of list) {
    if (it.snap && shellShown.has(it.id)) shell.postMessage({ cmd: "snapshot", id: it.id });   // a picture before it hides
    it.show ? shellShown.add(it.id) : shellShown.delete(it.id);
  }
  shell.postMessage({ cmd: "layout", views: list });
}
function shellEvent(ev) {
  const v = document.querySelector(`.shell-view[data-shell="${ev.id}"]`);
  const win = v && wins.find(w => w.view === v);
  liveShell(ev, v && wins.find(w => w.view === v || w.tabs?.includes(v)));
  extraShell(ev);
  accountShell(ev);
  deskShell(ev);
  if (ev.type === "loaded" && win) { cover(win, null); if (ev.url) v.dataset.url = ev.url; }
  if (ev.type === "snap" && v) { v.style.backgroundImage = `url(${ev.data})`; v.style.backgroundSize = "100% 100%"; }
  if (ev.type === "tap" && win) focusWin(win);
  if (ev.type === "switch") stepSwitch(ev.step || 1, { gesture: !!ev.gesture });
  if (ev.type === "switchEnd") finishSwitch(true);
  if (ev.type === "key") {
    if (ev.key === "spotlight") toggleOverlay("#spotlight");
    if (ev.key === "lock") lockScreen();
    if (ev.key === "escape") { finishSwitch(false); closeOverlays(); }
  }
  if (ev.type === "openUrl" && /^https?:/.test(ev.url || "")) openInAerisTab(ev.url);
  // A website in an app opened a new window: same app, another app, or Aeris (see linkTarget)
  if (ev.type === "newWindow" && /^https?:/.test(ev.url || "")) {
    const app = appForUrl(ev.url);
    if (!win || sameSite(ev.url, win.app.url) || win.app.id === "aeris" || (!app && ev.popup)) shell.postMessage({ cmd: "go", id: ev.id, url: ev.url });
    else if (app) {
      const there = wins.find(w => w.app.id === app.id && w.kind === "app");
      if (there?.view?.dataset.shell) { restore(there); focusWin(there); shell.postMessage({ cmd: "go", id: there.view.dataset.shell, url: ev.url }); }
      else openApp({ ...app, url: ev.url });
    } else openInAerisTab(ev.url);
  }
  if (ev.type === "state" && v) {
    v.dataset.url = ev.url || v.dataset.url || "";
    v.dataset.title = ev.title || "";
    v.dataset.back = ev.back ? "1" : "";
    v.dataset.forward = ev.forward ? "1" : "";
    v.dataset.loading = ev.loading ? "1" : "";
    const owner = wins.find(w => w.view === v || w.tabs?.includes(v));
    if (owner && !ev.loading && owner.view === v) cover(owner, null);
    if (owner?.toolbar) updateBrowserBar(owner);
  }
}
// ================= Mouse, trackpad and keyboard on an iPad =================
// With a Bluetooth mouse or trackpad connected, Aquaris works like on a computer: double-click to
// open, right-click menus, hover, computer-sized controls (the finger-only gestures below only react
// to fingers). It follows the iPad: connecting or disconnecting a mouse switches straight away.
if (onWeb) {
  const fine = matchMedia("(any-pointer: fine)");
  const setMouse = on => document.body.classList.toggle("has-mouse", on);
  setMouse(fine.matches);
  fine.addEventListener?.("change", () => setMouse(fine.matches));
  addEventListener("pointermove", e => { if (e.pointerType === "mouse" && !document.body.classList.contains("has-mouse")) setMouse(true); }, { passive: true });
}

// ================= Fingers (iPad) =================
// 1. A tap on a button always counts. (iPadOS sometimes treats a tap as "hovering" instead of a
//    click, so if no click follows a finger's tap on a button, Aquaris clicks it itself.)
// 2. A two-finger tap is a right-click: it opens the menu of whatever is under the fingers.
let lastTwoFingers = 0;
const twoFingersLately = () => performance.now() - lastTwoFingers < 700;
if (onWeb) {
  // A finger lifting off a button presses it straight away (iPadOS doesn't always turn taps into
  // clicks), and the click iPadOS may send a moment later is ignored, so nothing happens twice.
  let tap = null, pressed = null;
  const TAPPABLE = "button, .tb-btn, [role=button], label, a[href], summary, .tile-btn";
  document.addEventListener("pointerdown", e => {
    if (e.pointerType !== "touch" || !e.isPrimary) return void (tap = null);
    // Typing boxes, lists and sliders work as usual
    if (e.target.closest('input:not([type=checkbox]):not([type=radio]), textarea, select, [contenteditable=""], [contenteditable="true"]')) return void (tap = null);
    const el = e.target.closest(TAPPABLE);
    tap = el && !el.disabled && !el.closest("#icons") ? { el, x: e.clientX, y: e.clientY, at: performance.now() } : null;
  }, true);
  document.addEventListener("pointercancel", () => (tap = null), true);
  document.addEventListener("pointerup", e => {
    const t0 = tap;
    tap = null;
    if (!t0 || e.pointerType !== "touch" || twoFingersLately()) return;
    if (Math.hypot(e.clientX - t0.x, e.clientY - t0.y) > 12 || performance.now() - t0.at > 800) return;
    pressed = { el: t0.el, until: performance.now() + 700 };
    t0.el.click();
  }, true);
  document.addEventListener("click", e => {
    if (!e.isTrusted || !pressed || performance.now() > pressed.until) return;
    if (pressed.el === e.target || pressed.el.contains(e.target) || e.target.contains?.(pressed.el)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      pressed = null;
    }
  }, true);

  let two = null, three = null, swipe = null;
  document.addEventListener("touchstart", e => {
    if (e.touches.length === 3) {
      two = null;
      lastTwoFingers = performance.now();
      three = { at: performance.now(), pts: [...e.touches].map(x => [x.clientX, x.clientY]) };
      return;
    }
    if (e.touches.length > 3) three = null;
    if (e.touches.length === 2) {
      const [a, b] = e.touches;
      lastTwoFingers = performance.now();
      two = { x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2, at: performance.now(), a: [a.clientX, a.clientY], b: [b.clientX, b.clientY] };
      swipe = { x: two.x, y: two.y, steps: 0, on: false };
    } else if (e.touches.length > 2) two = null;
  }, { passive: true, capture: true });
  document.addEventListener("touchmove", e => {
    if (three && [...e.touches].some((x, i) => three.pts[i] && Math.hypot(x.clientX - three.pts[i][0], x.clientY - three.pts[i][1]) > 16)) three = null;
    // Two fingers swiping sideways: the window switcher (right = next, left = back; lift to switch)
    if (swipe && e.touches.length === 2) {
      const [p, q] = e.touches;
      const dx = (p.clientX + q.clientX) / 2 - swipe.x, dy = (p.clientY + q.clientY) / 2 - swipe.y;
      if (!swipe.on && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { swipe.on = true; two = null; stepSwitch(1, { gesture: true }); }
      if (swipe.on) {
        const want = Math.trunc(dx / 90);
        while (swipe.steps < want) { swipe.steps++; stepSwitch(1, { gesture: true }); }
        while (swipe.steps > want) { swipe.steps--; stepSwitch(-1, { gesture: true }); }
      }
    }
    if (!two || e.touches.length < 2) return;
    const [a, b] = e.touches;
    if (Math.hypot(a.clientX - two.a[0], a.clientY - two.a[1]) > 14 || Math.hypot(b.clientX - two.b[0], b.clientY - two.b[1]) > 14) two = null;
  }, { passive: true, capture: true });
  document.addEventListener("touchend", e => {
    if (swipe?.on && e.touches.length < 2) { swipe = null; lastTwoFingers = performance.now(); finishSwitch(true); return; }
    if (e.touches.length < 2) swipe = null;
    // A three-finger tap opens Spotlight search
    if (three) {
      if (e.touches.length) return;
      const t3 = three;
      three = null;
      lastTwoFingers = performance.now();
      if (performance.now() - t3.at < 600) { closeOverlays(); toggleOverlay("#spotlight", true); }
      return;
    }
    if (e.touches.length) lastTwoFingers = two ? performance.now() : lastTwoFingers;
    if (!two || e.touches.length) return;     // wait for every finger to lift
    const t2 = two;
    two = null;
    lastTwoFingers = performance.now();
    if (performance.now() - t2.at > 600) return;
    const target = document.elementFromPoint(t2.x, t2.y);
    target?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: t2.x, clientY: t2.y, button: 2 }));
  }, { capture: true });
}

if (inShell) {
  new MutationObserver(shellSync).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "class", "hidden"] });
  addEventListener("resize", shellSync);
}

// ================= Start =================

let introOn = true;
try {
  const look = JSON.parse(localStorage.getItem("aquarisLook") || "{}");
  if (look.theme) document.body.dataset.theme = look.theme;
  document.body.dataset.mode = look.mode || (darkQuery.matches ? "dark" : "light");
  if (look.intro === false) introOn = false;
} catch {}

// The start-up sound: a soft chime, a warm pad and a breath of air, made right here (no files)
function playIntro() {
  try {
    const ac = new AudioContext();
    const t0 = ac.currentTime + 0.05;
    const out = ac.createGain();
    out.gain.value = 0.22;
    out.connect(ac.destination);
    const echo = ac.createDelay();
    echo.delayTime.value = 0.28;
    const fb = ac.createGain();
    fb.gain.value = 0.3;
    echo.connect(fb).connect(echo);
    echo.connect(out);
    // warm pad: a soft chord swelling in
    for (const f of [261.63, 329.63, 392, 523.25]) {
      const o = ac.createOscillator(), g = ac.createGain(), lp = ac.createBiquadFilter();
      o.type = "triangle";
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 8;
      lp.frequency.value = 1400;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(0.09, t0 + 0.6);
      g.gain.exponentialRampToValueAtTime(0.0008, t0 + 2.8);
      o.connect(lp).connect(g).connect(out);
      o.start(t0);
      o.stop(t0 + 3);
    }
    // chime: three bell notes rising
    [[1046.5, 0.15], [1318.5, 0.35], [1568, 0.55]].forEach(([f, at]) => {
      const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o.frequency.value = f;
      o2.type = "sine"; o2.frequency.value = f * 2.01;
      g.gain.setValueAtTime(0, t0 + at);
      g.gain.linearRampToValueAtTime(0.16, t0 + at + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0005, t0 + at + 1.6);
      o.connect(g); o2.connect(g);
      g.connect(out); g.connect(echo);
      o.start(t0 + at); o2.start(t0 + at);
      o.stop(t0 + at + 1.7); o2.stop(t0 + at + 1.7);
    });
    // air: filtered noise, like a soft breath
    const len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
    const n = ac.createBufferSource(), bp = ac.createBiquadFilter(), ng = ac.createGain();
    n.buffer = buf;
    bp.type = "bandpass"; bp.frequency.setValueAtTime(800, t0); bp.frequency.exponentialRampToValueAtTime(4000, t0 + 1.6); bp.Q.value = 0.8;
    ng.gain.setValueAtTime(0, t0); ng.gain.linearRampToValueAtTime(0.05, t0 + 0.5); ng.gain.exponentialRampToValueAtTime(0.0005, t0 + 2);
    n.connect(bp).connect(ng).connect(out);
    n.start(t0); n.stop(t0 + 2);
    setTimeout(() => ac.close(), 4000);
  } catch {}
}

{
  const boot = $("#boot");
  const end = () => {
    if (boot.classList.contains("done")) return;
    boot.classList.add("done");
    document.body.classList.remove("opening");
    setTimeout(() => boot.remove(), 600);
  };
  boot.addEventListener("click", end);
  if (!introOn) { boot.remove(); document.body.classList.remove("opening"); }
  else {
    if (inChrome) playIntro();
    setTimeout(end, matchMedia("(prefers-reduced-motion: reduce)").matches ? 400 : 2200);
  }
}

(async () => {
  // wait until every Aquaris file has loaded (on the web this part could otherwise start first)
  if (document.readyState === "loading") await new Promise(r => document.addEventListener("DOMContentLoaded", r, { once: true }));
  await store.load();
  settings = await store.get(DEFAULTS);
  // Settings saved by an older Aquaris get the newer options' defaults
  settings.aquarisLookMore = { ...DEFAULTS.aquarisLookMore, ...settings.aquarisLookMore };
  // 1.4: the Aquaris pointer is the default now; move people still on the plain one over, once
  if (!settings.aquarisCursorV2) { if (settings.aquarisLookMore.cursor === "normal") settings.aquarisLookMore.cursor = "aquaris"; settings.aquarisCursorV2 = true; store.set({ aquarisLookMore: settings.aquarisLookMore, aquarisCursorV2: true }); }
  settings.aquarisNight = { ...DEFAULTS.aquarisNight, ...settings.aquarisNight };
  settings.aquarisAeris = { ...DEFAULTS.aquarisAeris, ...settings.aquarisAeris, mods: { ...DEFAULTS.aquarisAeris.mods, ...settings.aquarisAeris?.mods } };
  // Spotify was taken out (it needs Google-approved copy-protection Aeris doesn't have): YouTube Music instead
  if (settings.aquarisPinned.includes("spotify")) settings.aquarisPinned = [...new Set(settings.aquarisPinned.map(i => (i === "spotify" ? "ytmusic" : i)))];
  await loadAerisThemes();
  applyLook();
  drawIcons();
  tick();
  if (inChrome) {
    $("#powerButton").title = "Shut down Aquaris";
    drawTopApp();
    setUpAppWindow();
    setAutostart(settings.aquarisAutostart).catch(e => console.error("Aquaris autostart:", e));
    setTimeout(drawStatus, 1500);
    updateRam();
  }
  for (const l of settings.aquarisLayout) {
    const app = appById(l.app);
    if (!app) continue;
    const w = openApp(app, { rect: l.rect, state: l.state, napped: l.state.startsWith("min"), newWindow: true });
    if (w && l.space) w.space = l.space;
  }
  // Windows from last time might be bigger than this screen (an iPad turned the other way)
  dispatchEvent(new Event("resize"));
  for (const hook of readyHooks) try { hook(); } catch (e) { console.error("Aquaris start:", e); }
  window.aquarisIsReady = true;   // for files that load after this point (they run their start straight away)
  drawDock();
  drawTopApp();
  liveReady();
  accountsReady();
  wallpapersReady();
  deskReady();
  if (onWeb && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
})();
