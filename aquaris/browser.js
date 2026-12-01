// Which browser web pages open in: Aeris (built into Aquaris) or Meridian (the professional
// browser, installed on its own). With Meridian, links, web searches, Spotlight, Ripple and Aqua all
// open pages in Meridian, and a Meridian app sits on the desktop. On an iPad it's always Aeris.

const MERIDIAN_APP = { id: "meridian", name: "Meridian", about: "Open the Meridian browser", color: "#2f3b52", image: "meridian.png", own: true, pre: true, external: true };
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
    <p class="hint">Where links and web searches open. Both can open inside Aquaris as a window with tabs; the real Meridian app is installed on its own (pick meridian.exe below).</p>
    <div class="seg" id="setBrowser"><button data-v="aeris">Aeris</button><button data-v="meridian">Meridian</button></div>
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
    await save({ aquarisMeridianPath: paths[0], aquarisBrowser: "meridian" });
    drawIcons(); drawDock(); show();
  });
  show();
}

// The Meridian app shows only while Meridian is the browser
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
window.browser={theme:{getCurrent:async function(){return P.dark?{colors:D,properties:{color_scheme:"dark"}}:{colors:{},properties:{color_scheme:"light"}}},onUpdated:{addListener:function(){}}},
topSites:{get:async function(){return P.sites||[]}},tabs:{getCurrent:async function(){return{id:0}},update:async function(i,o){location.href=o.url}},
search:{search:async function(o){location.href=(P.search||"https://duckduckgo.com/?q=")+encodeURIComponent(o.query)}},
storage:{local:{get:async function(){return{greet:true,backdrop:P.backdrop||"none",bdimg:""}},set:async function(o){if(o.backdrop){P.backdrop=o.backdrop;history.replaceState(null,"","#"+encodeURIComponent(JSON.stringify(P)));L.forEach(function(f){f({backdrop:{newValue:o.backdrop}},"local")})}}},onChanged:{addListener:function(f){L.push(f)}}},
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
  const P = { dark: document.body.dataset.mode === "dark", backdrop: settings.aquarisMeridianNt?.backdrop || "none", sites: meridianSites, search: webSearchUrl("QQQ").replace("QQQ", "") };
  return "data:text/html;charset=utf-8," + encodeURIComponent(meridianNtSrc || "<!-- meridian-ntp --><title>New Tab</title>") + "#" + encodeURIComponent(JSON.stringify(P));
}
loadMeridianNewTab().catch(e => console.error("Meridian New Tab:", e));
refreshMeridianSites();
setInterval(refreshMeridianSites, 10 * 60000);
// A backdrop picked on the New Tab is remembered for the next ones
setInterval(() => {
  for (const w of wins.filter(w => w.app.id === "meridian")) for (const v of w.tabs || []) {
    const url = viewUrl(v);
    if (!url.startsWith("data:") || !url.includes("meridian-ntp")) continue;
    try { const bd = JSON.parse(decodeURIComponent(url.split("#")[1] || "")).backdrop; if (bd && bd !== settings.aquarisMeridianNt?.backdrop) save({ aquarisMeridianNt: { backdrop: bd } }); } catch {}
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
    showMenu(e, win ? [["New tab", () => { restore(win); newTab(win); }], ...real, null, ["Close Meridian", () => closeWin(win)]] : [["Open Meridian", () => openApp(MERIDIAN_APP)], ...real]);
  });
  return b;
}
