// ======================================================================================
// ====================================== PC APPS ========================================
// ======================================================================================
// Every app on the computer, for the ones with no web version (Spotify's desktop app, Steam, Paint…).
//  - Windows: everything in the Start menu, normal programs and Store apps alike, opened the way the
//    Start menu opens them (explorer shell:AppsFolder\<app id>)
//  - Linux: the .desktop apps (opened with gio launch); Mac: the apps in Applications (open -a)
// Star an app to keep it at the top; "Add to desktop" puts it on the desktop and in Spotlight
// like any Aquaris app. Apps open as real programs (with Tide Tiler on, they get a tile).
// The list is slow to make on Windows (~10 s), so the last one is kept in the profile and shown
// straight away while a fresh one is made.

OWN_APPS.push({ id: "pcapps", name: "PC Apps", about: "The programs and games on your computer, like Spotify or Steam", color: "#0ea5e9", ui: "grid", own: true, pre: true, size: [820, 600] });
DEFAULTS.aquarisPcFavs = [];
DEFAULTS.aquarisPcPins = [];

const PCAPPS_FILE = () => PathUtils.join(PathUtils.profileDir, "aquaris-pcapps.json");
let pcAppList = null, pcAppLoading = null;
// Program files and shortcuts: their own icon (moz-icon). Store apps: a PNG in a protected folder,
// which the page can't show straight from the disk, so it's read here and shown from memory.
const pcAppIcon = a => !a.icon ? "" : /^(moz-icon|file|data|blob):/.test(a.icon) ? a.icon : /\.png$/i.test(a.icon) ? "" : "moz-icon://" + PathUtils.toFileURI(a.icon) + "?size=48";
const pcPngCache = new Map();
function pcPngIcon(path) {
  if (!pcPngCache.has(path)) pcPngCache.set(path, IOUtils.read(path, { maxBytes: 262144 }).then(bytes => {
    let bin = "";
    for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return "data:image/png;base64," + btoa(bin);
  }).catch(() => ""));
  return pcPngCache.get(path);
}
const pcAppKey = id => "pcapp:" + id;

async function pcAppsCached() {
  if (pcAppList) return pcAppList;
  try { pcAppList = JSON.parse(await IOUtils.readUTF8(PCAPPS_FILE())); } catch { pcAppList = null; }
  return pcAppList;
}
// A fresh list (one at a time)
function pcAppsRefresh() {
  pcAppLoading ??= (async () => {
    try {
      let list;
      if (onWindows) {
        list = await system("pcApps");
        list = Array.isArray(list) ? list : list ? [list] : [];
      } else if (onLinux) list = await linuxApps();
      else if (onMac) list = await macApps();
      else list = [];
      list = list.filter(a => a?.name && a?.id).sort((a, b) => a.name.localeCompare(b.name));
      pcAppList = list;
      IOUtils.writeUTF8(PCAPPS_FILE(), JSON.stringify(list)).catch(() => {});
      return list;
    } finally { pcAppLoading = null; }
  })();
  return pcAppLoading;
}

// ----- Linux and Mac lists -----
async function linuxApps() {
  const dirs = ["/usr/share/applications", "/usr/local/share/applications", PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, ".local/share/applications"),
    "/var/lib/flatpak/exports/share/applications", PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, ".local/share/flatpak/exports/share/applications")];
  const byId = new Map();
  for (const dir of dirs) {
    let files = [];
    try { files = await IOUtils.getChildren(dir); } catch { continue; }
    for (const f of files) {
      if (!f.endsWith(".desktop")) continue;
      let text = "";
      try { text = await IOUtils.readUTF8(f); } catch { continue; }
      const main = text.split(/^\[/m).find(s => s.startsWith("Desktop Entry]")) || "";
      const get = k => main.match(new RegExp(`^${k}=(.*)$`, "m"))?.[1]?.trim() || "";
      if (get("Type") !== "Application" || /true/i.test(get("NoDisplay")) || /true/i.test(get("Hidden")) || !get("Name")) continue;
      const ic = get("Icon");
      byId.set(PathUtils.filename(f), { name: get("Name"), id: f, icon: ic.startsWith("/") ? PathUtils.toFileURI(ic) : ic ? `moz-icon://stock/${encodeURIComponent(ic)}?size=48` : "" });
    }
  }
  return [...byId.values()];
}
async function macApps() {
  const list = [];
  for (const dir of ["/Applications", "/System/Applications", PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, "Applications")]) {
    let kids = [];
    try { kids = await IOUtils.getChildren(dir); } catch { continue; }
    for (const p of kids) if (p.endsWith(".app")) list.push({ name: PathUtils.filename(p).replace(/\.app$/, ""), id: p, icon: "moz-icon://" + PathUtils.toFileURI(p) + "?size=48" });
  }
  return list;
}

// ----- Opening one -----
async function launchPcApp(a) {
  SubprocessModule ??= ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs").Subprocess;
  try {
    let command, args;
    if (onWindows) { command = PathUtils.join(Services.dirsvc.get("WinD", Ci.nsIFile).path, "explorer.exe"); args = ["shell:AppsFolder\\" + a.id]; }
    else if (onLinux) { command = await SubprocessModule.pathSearch("gio"); args = ["launch", a.id]; }
    else if (onMac) { command = "/usr/bin/open"; args = ["-a", a.id]; }
    else throw new Error("Not on this computer");
    const proc = await SubprocessModule.call({ command, arguments: args, stderr: "stdout" });
    proc.stdin.close().catch(() => {});
    (async () => { try { while (await proc.stdout.readString()); } catch {} })();
    noteRecent({ id: pcAppKey(a.id) });
    toast({ title: a.name, body: "Opening… it opens as a real program" + (addon("tiler").on && addon("tiler").pc !== "off" && !onMac ? ", and Tide Tiler gives it a tile." : ".") });
  } catch (e) { toast({ title: a.name, body: "It didn't open: " + (e.message || e) }); }
}

// ----- Pinned ones, as Aquaris apps (desktop, Spotlight) -----
function pcAppApps() {
  if (!inChrome) return [];
  return (settings.aquarisPcPins || []).map(p => ({ id: pcAppKey(p.id), name: p.name, about: "PC app", color: "#0ea5e9", image: pcAppIcon(p) || undefined, pcApp: p }));
}
const _openAppPcApps = openApp;
openApp = function (app, ...rest) {
  if (app?.pcApp) { launchPcApp(app.pcApp); return null; }
  if (String(app?.id).startsWith("pcapp:")) {
    const p = (settings.aquarisPcPins || []).find(x => pcAppKey(x.id) === app.id);
    if (p) launchPcApp(p);
    return null;
  }
  return _openAppPcApps(app, ...rest);
};
// A PC app becomes an Aquaris app when you put it on the desktop or in the dock (or both). It's one
// pin; the desktop icon can be hidden (aquarisHidden) while it stays in the dock, and the other way.
const pcPinned = a => (settings.aquarisPcPins || []).some(p => p.id === a.id);
const pcOnDesk = a => pcPinned(a) && !settings.aquarisHidden.includes(pcAppKey(a.id));
const pcInDock = a => pcPinned(a) && settings.aquarisPinned.includes(pcAppKey(a.id));
async function pcPlaceApp(a, { desk = pcOnDesk(a), dock = pcInDock(a) }) {
  const key = pcAppKey(a.id);
  let pins = (settings.aquarisPcPins || []).filter(p => p.id !== a.id);
  if (desk || dock) pins.push((settings.aquarisPcPins || []).find(p => p.id === a.id) || { id: a.id, name: a.name, icon: /\.png$/i.test(a.icon || "") ? (await pcPngIcon(a.icon)) || "" : a.icon });
  await save({
    aquarisPcPins: pins,
    aquarisHidden: desk || !dock ? settings.aquarisHidden.filter(i => i !== key) : [...new Set([...settings.aquarisHidden, key])],
    aquarisPinned: dock ? [...new Set([...settings.aquarisPinned, key])] : settings.aquarisPinned.filter(i => i !== key)
  });
  drawIcons(); drawDock();
}
async function pinPcApp(a, on) {
  await pcPlaceApp(a, { desk: on });
  toast({ title: a.name, body: on ? "Added to the desktop" : "Taken off the desktop" });
}
async function dockPcApp(a, on) {
  await pcPlaceApp(a, { dock: on });
  toast({ title: a.name, body: on ? "Kept in the dock" : "Taken out of the dock" });
}
async function favPcApp(a) {
  const favs = settings.aquarisPcFavs || [];
  await save({ aquarisPcFavs: favs.includes(a.id) ? favs.filter(x => x !== a.id) : [...favs, a.id] });
}

// ----- The window -----
function buildPcApps(page, win) {
  setHTML(page, `<div class="mx-app pca"><header class="mx-toolbar"><b>PC Apps</b><input class="pca-find" type="search" placeholder="Find an app…" aria-label="Find an app">
    <span class="mx-flex"></span><span class="pca-state"></span><button class="mx-btn pca-refresh" title="Look for new apps">${icon("reload")} Refresh</button></header>
    <main class="mx-pane pca-pane"></main></div>`);
  const pane = page.querySelector(".pca-pane"), find = page.querySelector(".pca-find"), state = page.querySelector(".pca-state");
  const tile = a => {
    const b = html("button", "pca-app");
    b.title = a.name;
    const src = pcAppIcon(a), png = !src && /\.png$/i.test(a.icon || "");
    if (src || png) {
      const img = html("img"), letter = () => img.isConnected && img.replaceWith(html("i", "pca-letter", a.name[0]));
      img.alt = "";
      img.addEventListener("error", letter);
      if (src) img.src = src;
      else pcPngIcon(a.icon).then(u => (u ? (img.src = u) : letter()));
      b.append(img);
    } else b.append(html("i", "pca-letter", a.name[0]));
    b.append(html("span", "", a.name));
    if ((settings.aquarisPcFavs || []).includes(a.id)) b.classList.add("fav");
    b.addEventListener("click", () => launchPcApp(a));
    b.addEventListener("contextmenu", e => {
      e.preventDefault();
      const fav = (settings.aquarisPcFavs || []).includes(a.id), desk = pcOnDesk(a), dock = pcInDock(a);
      showMenu(e, [["Open", () => launchPcApp(a)], [fav ? "Unstar" : "Star (keep at the top)", () => favPcApp(a).then(draw)], null,
        [desk ? "Take off the desktop" : "Add to the desktop", () => pinPcApp(a, !desk).then(draw)],
        [dock ? "Take out of the dock" : "Keep in the dock", () => dockPcApp(a, !dock).then(draw)]]);
    });
    return b;
  };
  function draw() {
    pane.textContent = "";
    const list = pcAppList || [];
    if (!list.length) {
      const e = html("div", "mx-empty");
      e.append(html("b", "", pcAppLoading ? "Finding your apps…" : "No apps found"), html("small", "", pcAppLoading ? "The first time takes a few seconds." : "Try Refresh."));
      return pane.append(e);
    }
    pane.append(html("p", "hint pca-hint", "Right-click an app to put it on the desktop or keep it in the dock."));
    const q = find.value.trim().toLowerCase();
    const shown = q ? list.filter(a => a.name.toLowerCase().includes(q)) : list;
    const favs = settings.aquarisPcFavs || [];
    const groups = q ? [["", shown]] : [["Starred", shown.filter(a => favs.includes(a.id))], ["All apps", shown]];
    for (const [title, items] of groups) {
      if (!items.length) continue;
      if (title) pane.append(html("h4", "pca-head", title));
      const grid = html("div", "pca-grid");
      for (const a of items) grid.append(tile(a));
      pane.append(grid);
    }
    if (!shown.length) pane.append(html("p", "hint", `No app called "${find.value}".`));
  }
  win.drawPcApps = draw;
  find.addEventListener("input", draw);
  find.addEventListener("keydown", e => {
    if (e.key !== "Enter") return;
    const q = find.value.trim().toLowerCase(), a = (pcAppList || []).find(x => x.name.toLowerCase().includes(q));
    if (q && a) launchPcApp(a);
  });
  async function refresh() {
    state.textContent = "Looking for apps…";
    try { await pcAppsRefresh(); state.textContent = ""; }
    catch (e) { state.textContent = "Couldn't list the apps"; console.error("PC Apps:", e); }
    draw();
  }
  page.querySelector(".pca-refresh").addEventListener("click", refresh);
  pcAppsCached().then(() => { draw(); refresh(); });
  draw();
  setTimeout(() => find.focus(), 50);
}
// The window: Apps (every program) and Games (the games you added, with play time), as two tabs
function buildPcAppsWindow(page, win) {
  const tabs = inChrome ? [["apps", "Apps"], ["games", "Games"]] : [["apps", "Apps"]];
  setHTML(page, `<div class="pca-wrap">${tabs.length > 1 ? `<nav class="seg pca-tabs">${tabs.map(([id, n]) => `<button data-v="${id}">${n}</button>`).join("")}</nav>` : ""}<div class="pca-page"></div></div>`);
  const holder = page.querySelector(".pca-page");
  win.pcTab = tab => {
    if (!tabs.some(([id]) => id === tab)) tab = "apps";
    if (win.tab === tab) return;
    win.tab = tab;
    win.drawGames = null;
    page.querySelectorAll(".pca-tabs button").forEach(b => b.classList.toggle("on", b.dataset.v === tab));
    holder.textContent = "";
    const inner = html("div", "pca-inner");
    holder.append(inner);
    if (tab === "games") { buildPcGames(inner, win); win.drawGames?.(); } else buildPcApps(inner, win);
  };
  page.querySelector(".pca-tabs")?.addEventListener("click", e => { const v = e.target.closest("button")?.dataset.v; if (v) win.pcTab(v); });
  win.pcTab("apps");
}
ownBuilders.pcapps = buildPcAppsWindow;
