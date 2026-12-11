// Which browser web pages open in: Aeris (built into Aquaris) or Meridian (the professional
// browser, installed on its own). With Meridian, links, web searches, Spotlight and Aqua all
// open pages in Meridian, and a Meridian app sits on the desktop. On an iPad it's always Aeris.

const MERIDIAN_APP = { id: "meridian", name: "MeridiLite", about: "Meridian inside Aquaris: calm, simple and professional", color: "#2f3b52", image: "meridian.png", own: true, pre: true, external: true };
const useMeridian = () => inChrome && settings.aquarisBrowser === "meridian";
// Where meridian.exe is: the one you picked, or the usual places
async function meridianPath() {
  if (!inChrome) return "";
  const exe = OS === "WINNT" ? "meridian.exe" : "meridian";
  const tries = [settings.aquarisMeridianPath];
  try { const pf = Services.dirsvc.get("ProgF", Ci.nsIFile).path; tries.push(PathUtils.join(pf, "Meridian", exe)); } catch {}
  try { const la = Services.dirsvc.get("LocalAppData", Ci.nsIFile).path; tries.push(PathUtils.join(la, "Meridian", exe), PathUtils.join(la, "Programs", "Meridian", exe)); } catch {}
  if (OS === "Darwin") tries.push("/Applications/Meridian.app/Contents/MacOS/meridian");
  if (OS === "Linux") tries.push("/usr/bin/meridian", "/opt/meridian/meridian");
  for (const p of tries) if (p && (await IOUtils.exists(p).catch(() => false))) return p;
  return "";
}
async function launchMeridian(urls = []) {
  const path = await meridianPath();
  if (!path) throw new Error("Aquaris can't find Meridian. Pick meridian.exe in Settings → Web browser.");
  const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
  f.initWithPath(path);
  const proc = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
  proc.init(f);
  // Only web addresses go to it, each as its own argument (never through a shell)
  const args = [].concat(urls).filter(u => /^https?:\/\//i.test(u || ""));
  proc.runwAsync(args);
}
// Pages open in Meridian when it's the browser you chose (Aeris if Meridian can't start)
const _openInAerisBrowser = openInAeris;
openInAeris = function (urls) {
  if (!useMeridian()) return _openInAerisBrowser(urls);
  closeOverlays();
  if (meridianInside()) {
    const list = [].concat(urls).filter(Boolean);
    if (!list.length) return openApp(MERIDIAN_APP);
    for (const u of list) openInMeridianTab(u);
    return null;
  }
  launchMeridian(urls).catch(e => { toast({ title: "Meridian", body: e.message + " Opening Aeris instead." }); _openInAerisBrowser(urls); });
  return null;
};
// The Meridian app starts the browser (it isn't a window inside Aquaris)
const _openAppBrowser = openApp;
openApp = function (app, ...rest) {
  if (app?.id === "meridian" && !meridianInside()) { launchMeridian().catch(e => toast({ title: "Meridian", body: e.message })); return null; }
  return _openAppBrowser(app, ...rest);
};

// ----- Settings: the "Web browser" part -----
function browserSettingsSection() {
  return `<section class="computer-only"><h3>Web browser</h3>
    <div class="row between"><span>Default browser</span><div class="seg" id="setBrowser"><button data-v="aeris">Aerlite</button><button data-v="meridian">MeridiLite</button></div></div>
    <p class="hint">Links, web searches and Spotlight open in your default browser. Aerlite and MeridiLite are separate apps: get the other one in the Aqua Store too if you'd like both.</p>
    <div class="row between"><span>Aeris opens</span><div class="seg" id="setAerisMode"><button data-v="inside">Inside Aquaris</button><button data-v="window">In its own window</button></div></div>
    <p class="hint">Inside Aquaris, Aeris is a window with tabs like your other apps. In its own window you get all of Aeris: extensions, history, downloads and the side panel.</p>
    <div class="row between"><span>Meridian opens</span><div class="seg" id="setMeridianMode"><button data-v="inside">Inside Aquaris</button><button data-v="app">The real Meridian app</button></div></div>
    <div class="row between" id="meridianRow"><span class="hint" id="meridianWhere">…</span><button class="btn" id="meridianPick">Find Meridian…</button></div></section>`;
}
function wireBrowserSettings(page) {
  const seg = page.querySelector("#setBrowser");
  if (!seg) return;
  const show = async () => {
    seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === (settings.aquarisBrowser || "aeris")));
    page.querySelectorAll("#setMeridianMode button").forEach(b => b.classList.toggle("on", b.dataset.v === (settings.aquarisMeridianMode || "inside")));
    page.querySelectorAll("#setAerisMode button").forEach(b => b.classList.toggle("on", b.dataset.v === (settings.aquarisAerisMode || "inside")));
    const p = await meridianPath();
    page.querySelector("#meridianWhere").textContent = p ? `Meridian: ${p}` : "Meridian isn't found yet. Install it, or press Find Meridian and pick meridian.exe.";
  };
  seg.addEventListener("click", async e => {
    const v = e.target.closest("[data-v]")?.dataset.v;
    if (!v) return;
    if (v === "meridian" && settings.aquarisMeridianMode === "app" && !(await meridianPath())) toast({ title: "Meridian", body: "Pick meridian.exe first (Find Meridian…)." });
    await getBrowser(v);
    await save({ aquarisBrowser: v });
    drawIcons(); drawDock(); show();
  });
  page.querySelector("#setMeridianMode").addEventListener("click", async e => {
    const v = e.target.closest("[data-v]")?.dataset.v;
    if (v) { await save({ aquarisMeridianMode: v }); show(); }
  });
  page.querySelector("#setAerisMode").addEventListener("click", async e => {
    const v = e.target.closest("[data-v]")?.dataset.v;
    if (v) { await save({ aquarisAerisMode: v }); drawDock(); show(); }
  });
  page.querySelector("#meridianPick").addEventListener("click", async () => {
    const paths = await aquarisPick({ title: "Find meridian.exe", filters: OS === "WINNT" ? [{ title: "Programs", exts: ["exe"] }] : [] });
    if (!paths?.[0]) return;
    if (!/meridian(\.exe)?$/i.test(paths[0])) return toast({ title: "Meridian", body: "That isn't meridian.exe." });
    await getBrowser("meridian");
    await save({ aquarisMeridianPath: paths[0], aquarisBrowser: "meridian" });
    drawIcons(); drawDock(); show();
  });
  show();
}

// Aerlite and MeridiLite are separate apps: you can have one or both. Aerlite comes with Aquaris;
// MeridiLite is in the Aqua Store. Your default browser is always installed (picking it gets it).
const hasBrowser = id => id === "aeris" ? !settings.aquarisRemoved.includes("aeris") : settings.aquarisGot.includes(id) && !settings.aquarisRemoved.includes(id);
const installedBrowsers = () => [AERIS_APP, MERIDIAN_APP].filter(a => hasBrowser(a.id));
async function getBrowser(id) {
  if (hasBrowser(id)) return;
  await save({ aquarisRemoved: settings.aquarisRemoved.filter(i => i !== id), aquarisGot: id === "aeris" ? settings.aquarisGot : [...new Set([...settings.aquarisGot, id])] });
}
readyHooks.push(async () => {
  if (!inChrome) return;
  // Before, MeridiLite only showed while it was the browser (or where outside links went)
  if (settings.aquarisLinksIn === "meridilite" && settings.aquarisBrowser !== "meridian" && !settings.aquarisLinksMoved) await getBrowser("meridian");
  if (!settings.aquarisLinksMoved) await save({ aquarisLinksMoved: true });
  await getBrowser(settings.aquarisBrowser === "meridian" ? "meridian" : "aeris");
  drawIcons(); drawDock();
});
OWN_APPS.push(MERIDIAN_APP);
drawIcons();
drawDock();

// ======================================================================================
// ========================= MERIDIAN INSIDE AQUARIS ======================================
// ======================================================================================
// The real Meridian is its own program (a different Firefox), so it can't run inside Aquaris's
// window. "Inside Aquaris" is a Meridian-style browser window instead: Meridian's frame (the page's
// colour, hairlines, a filled grey address bar), its New Tab (the sun's path, a greeting, search and
// six shortcuts) and tabs, on Aquaris's engine. "Open in the real Meridian" is one click away.
const meridianInside = () => !inChrome || settings.aquarisMeridianMode !== "app";
Object.assign(MERIDIAN_APP, { own: false, browser: true, size: [1180, 760] });
Object.defineProperty(MERIDIAN_APP, "url", { get: () => meridianNewTab(), enumerable: true, configurable: true });
let meridianNtSrc = "", meridianSites = [];
// A small stand-in for the browser API Meridian's New Tab uses (it lives in the page itself)
const MERIDIAN_SHIM = `(function(){var P={};try{P=JSON.parse(decodeURIComponent(location.hash.slice(1))||"{}")}catch(e){}
var L=[];var D={frame:"#1f1f1f",toolbar_bottom_separator:"#333333",toolbar_field:"#2a2a2a",button_background_hover:"#2a2a2a",tab_selected:"#333333",button_background_active:"#3a3a3a",toolbar_text:"#e8e8e8",icons:"#c7c7c7",popup:"#2a2a2a",toolbar_field_border_focus:"#a8c7fa"};
window.browser={theme:{getCurrent:async function(){return P.colors?{colors:P.colors,properties:{color_scheme:P.scheme}}:P.dark?{colors:D,properties:{color_scheme:"dark"}}:{colors:{},properties:{color_scheme:"light"}}},onUpdated:{addListener:function(){}}},
topSites:{get:async function(){return P.sites||[]}},tabs:{getCurrent:async function(){return{id:0}},update:async function(i,o){location.href=o.url}},
search:{search:async function(o){location.href=(P.search||"https://duckduckgo.com/?q=")+encodeURIComponent(o.query)}},
storage:{local:{get:async function(){return{greet:P.greet!==false,backdrop:P.backdrop||"none",bdimg:""}},set:async function(o){if(o.backdrop){P.backdrop=o.backdrop;history.replaceState(null,"","#"+encodeURIComponent(JSON.stringify(P)));L.forEach(function(f){f({backdrop:{newValue:o.backdrop}},"local")})}}},onChanged:{addListener:function(f){L.push(f)}}},
runtime:{openOptionsPage:function(){}}};
browser.theme.getCurrent().then(function(t){var c=t.colors||{},r=document.documentElement.style;function s(n,v){if(v)r.setProperty(n,v)}
s("--frame",c.frame);s("--hair",c.toolbar_bottom_separator);s("--field",c.toolbar_field);s("--hover",c.button_background_hover);s("--active",c.tab_selected);
s("--press",c.button_background_active);s("--text",c.toolbar_text);s("--icon",c.icons);s("--menu",c.popup);s("--focus",c.toolbar_field_border_focus);
document.documentElement.dataset.scheme=t.properties.color_scheme;});})();`;
// Meridian's New Tab, made into one page from its own files
async function loadMeridianNewTab() {
  const get = f => fetch("meridian-ui/" + f).then(r => r.text());
  const [base, css, backdrops, js] = await Promise.all(["base.css", "newtab.css", "backdrops.js", "newtab.js"].map(get));
  const end = "</" + "script>";
  meridianNtSrc = `<!doctype html><!-- meridian-ntp --><html lang="en"><head><meta charset="utf-8"><title>New Tab</title>
<style>${base}\n${css}\n#upload,#clear,#settings,.sep{display:none!important}</style></head><body>
<main class="ntp" id="ntp"><div class="box"><div id="greet"><div id="sun"></div><h1 id="hello"></h1><div class="sub" id="date"></div></div>
<form class="s" id="form" role="search"><svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5"/><path d="M13 13l3.5 3.5"/></svg>
<input id="q" type="text" placeholder="Search or type a URL" aria-label="Search or type a URL" autocomplete="off" spellcheck="false" autofocus></form>
<nav class="tiles" id="tiles" aria-label="Shortcuts"></nav></div>
<button class="bdbtn" id="bdbtn" title="Change backdrop" aria-label="Change backdrop"><svg class="ic" viewBox="0 0 20 20"><rect x="3.5" y="4.5" width="13" height="11" rx="2"/><path d="M3.5 13l3.5-3.5 3 3 2-2 4 4"/><circle cx="13" cy="8" r="1.2"/></svg></button>
<div class="pop" id="pop" role="dialog" aria-label="Backdrop" hidden><div class="head">Backdrop</div><div class="bdgrid" id="grid"></div><div class="sep"></div>
<button class="mi" id="upload"></button><button class="mi" id="clear" hidden></button><button class="mi" id="settings"></button></div>
<input type="file" id="file" accept="image/*" hidden></main><div class="toast" id="toast" role="status" aria-live="polite"></div>
<script>${MERIDIAN_SHIM}${end}<script>${backdrops}${end}<script>${js}${end}</body></html>`;
}
// The sites you visit most (from this profile's history), for the shortcuts
async function refreshMeridianSites() {
  const fromApps = () => allApps().filter(a => /^https?:/.test(a.url || "")).slice(0, 6).map(a => ({ url: a.url, title: a.name, favicon: webIcons(a.url)[0] }));
  if (!inChrome) { meridianSites = fromApps(); return; }
  try {
    const { NewTabUtils } = ChromeUtils.importESModule("resource://gre/modules/NewTabUtils.sys.mjs");
    const links = await NewTabUtils.activityStreamLinks.getTopSites({ numItems: 12, onePerDomain: true });
    meridianSites = links.filter(l => /^https?:/.test(l.url)).slice(0, 6).map(l => ({ url: l.url, title: l.title || "", favicon: webIcons(l.url)[0] }));
  } catch { meridianSites = []; }
  if (!meridianSites.length) meridianSites = fromApps();
}
function meridianNewTab() {
  const M = meridianPrefs();
  const P = { ...meridianNtColors(), backdrop: M.backdrop, greet: M.greet !== false, sites: M.tiles === false ? [] : meridianSites, search: webSearchUrl("QQQ").replace("QQQ", "") };
  // (a little stamp makes each one a new page, so a changed look really reloads it)
  return "data:text/html;charset=utf-8," + encodeURIComponent((meridianNtSrc || "<!-- meridian-ntp --><title>New Tab</title>") + `<!-- ${Date.now()} -->`) + "#" + encodeURIComponent(JSON.stringify(P));
}
loadMeridianNewTab().catch(e => console.error("Meridian New Tab:", e));
refreshMeridianSites();
setInterval(refreshMeridianSites, 10 * 60000);
// A backdrop picked on the New Tab is remembered for the next ones
setInterval(() => {
  for (const w of wins.filter(w => w.app.id === "meridian")) for (const v of w.tabs || []) {
    const url = viewUrl(v);
    if (!url.startsWith("data:") || !url.includes("meridian-ntp")) continue;
    try { const bd = JSON.parse(decodeURIComponent(url.split("#")[1] || "")).backdrop; if (bd && bd !== meridianPrefs().backdrop) save({ aquarisMeridianNt: { ...meridianPrefs(), backdrop: bd } }); } catch {}
  }
}, 2000);
// Pages for Meridian: tabs in the Meridian window inside Aquaris
function openInMeridianTab(url) {
  const win = wins.find(w => w.app.id === "meridian" && w.kind === "app");
  if (!win) return openApp({ ...MERIDIAN_APP, url });
  restore(win);
  newTab(win, url);
}

// Meridian in the dock, in Aeris's spot: shows and switches its window
function meridianDockItem() {
  const win = wins.find(w => w.app.id === "meridian" && w.kind === "app");
  const b = dockItem(MERIDIAN_APP, (win?.view && viewTitle(win.view)) || "Meridian");
  b.dataset.app = "meridian";
  b.classList.toggle("running", !!win);
  b.classList.toggle("front", !!win && isFront(win));
  b.addEventListener("click", () => (!win ? openApp(MERIDIAN_APP) : isFront(win) ? minimise(win) : restore(win)));
  b.addEventListener("contextmenu", e => {
    e.preventDefault();
    const real = inChrome ? [null, ["Open the real Meridian app", () => launchMeridian().catch(err => toast({ title: "Meridian", body: err.message }))]] : [];
    showMenu(e, [...(win ? [["New tab", () => { restore(win); newTab(win); }], ...real, null, ["Close Meridian", () => closeWin(win)]] : [["Open Meridian", () => openApp(MERIDIAN_APP)], ...real]), null, browserPinItem("meridian")]);
  });
  return b;
}

// ======================================================================================
// ====================== THE BROWSER WINDOWS' LOOK INSIDE AQUARIS =========================
// ======================================================================================

// ----- Aeris: the window's top bar follows the theme you picked in Aeris's Customize -----
// Aeris applies its theme through the browser's theme system; the same colours are read here
// (and every time they change) and put on the Aeris window inside Aquaris.
let aerisLwt = null;
// (When the window wears one of Aeris's own themes, its frame comes from that: see applyAerisLook)
const aquarisDressesAeris = win => [...win.el.classList].some(c => c.startsWith("th-"));
function paintAerisFrame(win) {
  if (!inChrome || !win?.el) return;
  if (aquarisDressesAeris(win)) { win.el.classList.remove("lwt"); for (const v of ["--ab-tab-on", "--ab-tab-on-text", "--ab-field", "--ab-field-text", "--ab-bar"]) win.el.style.removeProperty(v); return; }
  const d = aerisLwt;
  const t = d && (d.darkTheme && document.body.dataset.mode === "dark" ? d.darkTheme : d.theme);
  const vars = ["--ab-frame-a", "--ab-frame-b", "--ab-text", "--ab-text-shadow", "--ab-accent", "--ab-tab-on", "--ab-tab-on-text", "--ab-field", "--ab-field-text", "--ab-bar"];
  win.el.classList.toggle("lwt", !!t?.accentcolor);
  if (!t?.accentcolor) { for (const v of vars) win.el.style.removeProperty(v); return; }
  const set = (k, v) => (v ? win.el.style.setProperty(k, v) : win.el.style.removeProperty(k));
  set("--ab-frame-a", t.accentcolor);
  set("--ab-frame-b", t.accentcolor);
  set("--ab-text", t.textcolor);
  set("--ab-text-shadow", "none");
  set("--ab-accent", t.tab_line || t.toolbar_field_border_focus || t.icons_attention);
  set("--ab-tab-on", t.tab_selected || t.toolbarColor);
  set("--ab-tab-on-text", t.tab_text || t.toolbar_text || t.textcolor);
  set("--ab-bar", t.toolbarColor || t.tab_selected);
  set("--ab-field", t.toolbar_field);
  set("--ab-field-text", t.toolbar_field_text || t.toolbar_text);
}
// The colours in use in Aeris (its colour theme and the accent you picked), on top of the theme's
function paintAerisColours(win) {
  const c = window.aerisPcLook?.colors;
  if (!c || !win?.el || aquarisDressesAeris(win)) return;
  const set = (k, v) => v && win.el.style.setProperty(k, v);
  set("--ab-frame-a", c["frame-a"]);
  set("--ab-frame-b", c["frame-b"]);
  set("--ab-accent", c.accent);
  set("--ab-picked", c.accent);
  set("--ab-text", c.text);
}
const paintAerisFrames = () => aerisWins().forEach(w => { paintAerisFrame(w); paintAerisColours(w); });
if (inChrome) {
  try {
    const { LightweightThemeManager } = ChromeUtils.importESModule("resource://gre/modules/LightweightThemeManager.sys.mjs");
    aerisLwt = LightweightThemeManager.fallbackThemeData || LightweightThemeManager.themeData || null;
  } catch {}
  const onTheme = subject => {
    const data = subject?.wrappedJSObject;
    if (data && !data.window) aerisLwt = data;    // a theme for every window (not one window's own)
    paintAerisFrames();
  };
  Services.obs.addObserver(onTheme, "lightweight-theme-styling-update");
  addEventListener("unload", () => Services.obs.removeObserver(onTheme, "lightweight-theme-styling-update"));
  // Each new Aeris window gets the colours too (after Aquaris's own look for it)
  const _applyAerisLookPc = applyAerisLook;
  applyAerisLook = function (win) { _applyAerisLookPc(win); paintAerisFrame(win); paintAerisColours(win); };
  // Your Customize choices: Aeris writes them to a setting whenever you change one, and Aquaris
  // reads it (and watches it), so the Aeris window here changes the moment you pick something
  const readLook = () => { try { window.aerisPcLook = JSON.parse(Services.prefs.getStringPref("aeris.aquaris.look", "") || "null"); } catch { window.aerisPcLook = null; } };
  readLook();
  const onLook = () => { readLook(); aerisWins().forEach(w => applyAerisLook(w)); };
  Services.prefs.addObserver("aeris.aquaris.look", onLook);
  addEventListener("unload", () => Services.prefs.removeObserver("aeris.aquaris.look", onLook));
  lookHooks.push(() => aerisWins().forEach(w => applyAerisLook(w)));
}

// ----- Meridian: its settings, as a sidebar in its window -----
const MERIDIAN_LOOKS = {
  // frame, hairline, field, hover, active, press, text, icon, menu, focus, scheme (Meridian's own five looks)
  light: ["Light", "#ffffff", "#e3e3e3", "#f1f1f1", "#f2f2f2", "#ebebeb", "#e2e2e2", "#1f1f1f", "#474747", "#ffffff", "#0b57d0", "light"],
  dim: ["Dim", "#35363a", "#47484d", "#404145", "#3f4044", "#4a4b50", "#525358", "#e3e3e6", "#c9cacf", "#3d3e42", "#8ab4f8", "dark"],
  dark: ["Dark", "#1f1f1f", "#333333", "#2a2a2a", "#2a2a2a", "#333333", "#3a3a3a", "#e8e8e8", "#c7c7c7", "#2a2a2a", "#a8c7fa", "dark"],
  eye: ["Eye comfort", "#1c1b2e", "#2e2c47", "#26243d", "#25233b", "#302e4c", "#383657", "#ddd9ec", "#bdb8d8", "#24223a", "#a99cff", "dark"]
};
const MERIDIAN_BDS = [["none", "None", "var(--mf)"], ["lines", "Meridians", "radial-gradient(circle at 50% 150%, transparent 44%, #9998 45%, transparent 46%), var(--mf)"],
  ["sun", "Follow the sun", "linear-gradient(90deg,#f6c9b8,#cfe6fb 35%,#7a4a7e 70%,#0d1022)"], ["dawn", "Dawn", "linear-gradient(165deg,#fbe6d6,#f5cbbb 45%,#cdb9e6)"],
  ["noon", "Noon", "linear-gradient(180deg,#cde5fb,#eaf4fd 60%,#f7fafc)"], ["dusk", "Dusk", "linear-gradient(175deg,#272c58,#6d467a 55%,#d9826a)"],
  ["night", "Night", "radial-gradient(ellipse at 50% 125%,#2a3768,#121633 55%,#0a0c1c)"], ["sand", "Sand", "#ebe4d6"], ["slate", "Slate", "#2e3338"]];
const meridianPrefs = () => ({ look: "auto", backdrop: "none", greet: true, tiles: true, ...(settings.aquarisMeridianNt || {}) });
function meridianLookNow() {
  const L = meridianPrefs().look;
  return MERIDIAN_LOOKS[L] ? L : document.body.dataset.mode === "dark" ? "dark" : "light";
}
// The colours as Meridian's New Tab wants them
function meridianNtColors() {
  const [, frame, hair, field, hover, active, press, text, icon, menu, focus, scheme] = MERIDIAN_LOOKS[meridianLookNow()];
  return { scheme, colors: { frame, toolbar_bottom_separator: hair, toolbar_field: field, button_background_hover: hover, tab_selected: active, button_background_active: press, toolbar_text: text, icons: icon, popup: menu, toolbar_field_border_focus: focus } };
}
function paintMeridianFrame(win) {
  const [, frame, hair, field, hover, active, , text, icon, , focus] = MERIDIAN_LOOKS[meridianLookNow()];
  for (const [k, v] of Object.entries({ "--mf": frame, "--mh": hair, "--mfield": field, "--mhover": hover, "--mactive": active, "--mtext": text, "--micon": icon, "--mfocus": focus })) win.el.style.setProperty(k, v);
}
const meridianWins = () => wins.filter(w => w.app.id === "meridian" && w.kind === "app");
// After a change: the frames, and New Tabs that are open, show it straight away
function refreshMeridian() {
  for (const w of meridianWins()) {
    paintMeridianFrame(w);
    for (const v of w.tabs || []) if (isNewTab(viewUrl(v)) && viewUrl(v).startsWith("data:")) loadView(v, meridianNewTab());
    if (w.merDrawer) drawMeridianSettings(w);
  }
}
lookHooks.push(() => { if (meridianPrefs().look === "auto") refreshMeridian(); });
// Called when a Meridian window is made
function meridianWindowExtras(win) {
  paintMeridianFrame(win);
  const btn = win.toolbar.querySelector('[data-a="customize"]');
  if (btn) btn.title = "Meridian settings";
}
function toggleMeridianSettings(win) {
  if (!win.merDrawer) {
    win.merDrawer = html("aside", "mer-drawer");
    win.body.append(win.merDrawer);
  }
  const open = !win.el.classList.contains("mer-open");
  win.el.classList.toggle("mer-open", open);
  win.toolbar.querySelector('[data-a="customize"]')?.classList.toggle("on", open);
  if (open) drawMeridianSettings(win);
}
function drawMeridianSettings(win) {
  const d = win.merDrawer, M = meridianPrefs();
  d.textContent = "";
  const head = html("div", "mer-head");
  head.append(html("b", "", "Meridian settings"));
  const x = html("button", "mer-x", "×");
  x.title = "Close";
  x.addEventListener("click", () => toggleMeridianSettings(win));
  head.append(x);
  d.append(head);
  const setPref = async changes => { await save({ aquarisMeridianNt: { ...meridianPrefs(), ...changes } }); refreshMeridian(); };
  // Looks
  d.append(html("h4", "", "Look"));
  const looks = html("div", "mer-looks");
  for (const [id, name] of [["auto", "Auto"], ...Object.entries(MERIDIAN_LOOKS).map(([k, v]) => [k, v[0]])]) {
    const c = MERIDIAN_LOOKS[id] || (document.body.dataset.mode === "dark" ? MERIDIAN_LOOKS.dark : MERIDIAN_LOOKS.light);
    const b = html("button", "mer-look" + (M.look === id ? " on" : ""));
    const sw = html("i");
    sw.style.background = `linear-gradient(180deg, ${c[1]} 0 45%, ${c[3]} 45% 70%, ${c[1]} 70%)`;
    sw.style.boxShadow = `inset 0 0 0 1px ${c[2]}`;
    b.append(sw, html("span", "", name));
    b.title = id === "auto" ? "Light or dark, like Aquaris" : name;
    b.addEventListener("click", () => setPref({ look: id }));
    looks.append(b);
  }
  d.append(looks);
  // New Tab
  d.append(html("h4", "", "New Tab backdrop"));
  const bds = html("div", "mer-bds");
  for (const [id, name, bg] of MERIDIAN_BDS) {
    const b = html("button", "mer-bd" + (M.backdrop === id ? " on" : ""));
    const sw = html("i");
    sw.style.background = bg;
    b.append(sw, html("span", "", name));
    b.addEventListener("click", () => setPref({ backdrop: id }));
    bds.append(b);
  }
  d.append(bds);
  for (const [key, label] of [["greet", "Show the sun's path and greeting"], ["tiles", "Show shortcuts to your most-visited sites"]]) {
    const l = html("label", "mer-row");
    const cb = Object.assign(html("input"), { type: "checkbox", checked: M[key] !== false });
    cb.addEventListener("change", () => setPref({ [key]: cb.checked }));
    l.append(html("span", "", label), cb);
    d.append(l);
  }
  // The real one
  d.append(html("h4", "", "The real Meridian"));
  d.append(html("p", "mer-hint", "This window is Meridian's look inside Aquaris. The real Meridian app has everything: its own settings, extensions, history and downloads."));
  const real = html("button", "btn", "Open the real Meridian");
  real.addEventListener("click", () => launchMeridian(isNewTab(viewUrl(win.view)) ? [] : [viewUrl(win.view)]).catch(e => toast({ title: "Meridian", body: e.message + " (Settings → Web browser → Find Meridian…)" })));
  d.append(real);
}
