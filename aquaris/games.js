// PC Games: your computer's own games (any program, really), started from Aquaris and linked to it.
//  - Add a game's .exe (with Aquaris's own file picker): it gets its real icon, and sits on the
//    desktop, in Spotlight, Ripple and Aqua like any app (and in the dock while it runs)
//  - Linked to Aquaris like the full Aeris window: when Aquaris minimises, the game minimises too;
//    when Aquaris comes back, so does the game; it closes with Aquaris. When you minimise or close
//    the game yourself, Aquaris carries on. Its dock icon brings it up or puts it away.
//  - It starts in its own folder (games find their files there); when it closes, Aquaris says how
//    long you played
// The game itself is never changed: Aquaris only starts it. Game paths stay on this computer (no sync).

const pcRunning = new Map();   // game id → { proc, pid, start }
const pcGames = () => (inChrome ? settings.aquarisPcGames || [] : []);
const pcIcon = path => "moz-icon://" + PathUtils.toFileURI(path) + "?size=64";
// The games as apps (desktop, Spotlight, Ripple, Aqua's list)
function pcGameApps() {
  return pcGames().map(g => ({ id: "pc:" + g.id, name: g.name, about: "PC game", color: "#4f46e5", image: pcIcon(g.path), pcGame: true }));
}
const pcGameRunning = appId => pcRunning.has(String(appId).replace(/^pc:/, ""));
const pcRunningApps = () => pcGameApps().filter(a => pcGameRunning(a.id));
async function savePcGames(list) { await save({ aquarisPcGames: list }); drawIcons(); drawDock(); wins.filter(w => w.app.id === "pcgames").forEach(w => w.drawGames?.()); }
const playedText = ms => { const m = Math.round(ms / 60000); return m < 1 ? "under a minute" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
// Program arguments typed like a command line: words, or "words in quotes"
const splitArgs = s => (String(s || "").match(/"[^"]*"|\S+/g) || []).map(a => a.replace(/^"|"$/g, ""));

async function launchPcGame(g) {
  if (pcRunning.has(g.id)) return focusPcGame(g);
  if (!(await IOUtils.exists(g.path).catch(() => false))) return toast({ title: g.name, body: "Aquaris can't find the game any more. Was it moved? (PC Games → Change…)" });
  SubprocessModule ??= ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs").Subprocess;
  let proc;
  try {
    proc = await SubprocessModule.call({ command: g.path, arguments: splitArgs(g.args), workdir: PathUtils.parent(g.path), stderr: "stdout" });
  } catch (e) { return toast({ title: g.name, body: "It didn't start: " + (e.message || e) }); }
  proc.stdin.close().catch(() => {});
  // Read what it prints (and throw it away), so it never waits on a full pipe
  (async () => { try { while (await proc.stdout.readString()); } catch {} })();
  const run = { proc, pid: proc.pid, start: Date.now() };
  pcRunning.set(g.id, run);
  noteRecent({ id: "pc:" + g.id });
  drawDock();
  toast({ title: g.name, body: "Have fun! It's linked to Aquaris: it minimises and comes back with it." });
  wins.filter(w => w.app.id === "pcgames").forEach(w => w.drawGames?.());
  watchPcGames();
  const { exitCode } = await proc.wait();
  pcRunning.delete(g.id);
  const time = Date.now() - run.start;
  const list = pcGames().map(x => (x.id === g.id ? { ...x, played: (x.played || 0) + time, last: Date.now() } : x));
  await savePcGames(list);
  // Back to Aquaris (if you were in the game)
  if (run.state === "front" || run.state === "none") window.focus();
  if (time < 5000 && exitCode) notify({ app: "pcgames", title: g.name, body: `It closed straight away (code ${exitCode}). Check the game works on its own.` });
  else notify({ app: "pcgames", title: g.name, body: `You played for ${playedText(time)}.` });
}
// The dock icon: bring the game up, or put it away if it's in front (like the Aeris icon did)
async function focusPcGame(g) {
  const run = pcRunning.get(g.id);
  if (!run) return;
  if (OS === "WINNT") {
    try {
      if (run.state === "front") { await system("minimizePid", { pid: run.pid }); run.state = "min"; drawDock(); return; }
      if (await system("focusPid", { pid: run.pid })) { run.state = "front"; drawDock(); return; }
    } catch {}
  }
  toast({ title: g.name, body: "It's running. Switch to it with Alt+Tab." });
}
// Keep the dock up to date (in front, behind, minimised), like the Aeris windows
async function watchPcGames() {
  if (watchPcGames.on || OS !== "WINNT") return;
  watchPcGames.on = true;
  while (pcRunning.size) {
    let changed = false;
    for (const run of pcRunning.values()) {
      const s = await system("winState", { pid: run.pid }).catch(() => "none");
      if (s !== run.state) { run.state = s; changed = true; }
    }
    if (changed) drawDock();
    await new Promise(r => setTimeout(r, 1000));
  }
  watchPcGames.on = false;
}
const pcGameFront = appId => pcRunning.get(String(appId).replace(/^pc:/, ""))?.state === "front";
// The link: the games follow Aquaris (minimise, come back)
if (inChrome) addEventListener("sizemodechange", async () => {
  if (OS !== "WINNT") return;
  const minimised = window.windowState === window.STATE_MINIMIZED;
  for (const [id, run] of pcRunning) {
    if (pcGames().find(g => g.id === id)?.follow === false) continue;
    if (minimised && run.state !== "min") { run.hid = true; await system("minimizePid", { pid: run.pid }).catch(() => {}); }
    if (!minimised && run.hid) { run.hid = false; await system("restorePid", { pid: run.pid }).catch(() => {}); }
  }
});
// The Alt+Shift+T switcher lists the games too
const pcSwitcherItems = () => pcRunningApps().map(app => ({ app, title: app.name, used: pcRunning.get(app.id.slice(3))?.start || 0, go: () => focusPcGame(pcGames().find(g => "pc:" + g.id === app.id)) }));
function closePcGame(g) { try { pcRunning.get(g.id)?.proc.kill(); } catch {} }
// Closing Aquaris closes the games you linked (each game can opt out)
addEventListener("unload", () => { for (const [id, run] of pcRunning) if (pcGames().find(g => g.id === id)?.closeWith !== false) { try { run.proc.kill(); } catch {} } });

// Opening a game (from the desktop, dock, Spotlight, Ripple or Aqua) plays it
const _openAppGames = openApp;
openApp = function (app, ...rest) {
  if (app?.pcGame || String(app?.id).startsWith("pc:")) {
    const g = pcGames().find(x => "pc:" + x.id === app.id);
    if (g) launchPcGame(g);
    return null;
  }
  return _openAppGames(app, ...rest);
};
// Right-click a game: play, close, its settings, take it out
appMenuHooks.push((items, app) => {
  if (!app?.pcGame) return;
  const g = pcGames().find(x => "pc:" + x.id === app.id);
  if (!g) return;
  if (pcRunning.has(g.id)) items.push(null, ["Close the game", () => closePcGame(g)]);
  items.push(null, ["Game settings…", () => openApp(anyApp("pcgames"))], ["Take it out of Aquaris", () => savePcGames(pcGames().filter(x => x.id !== g.id))]);
});

// ----- The PC Games app -----
async function addPcGame() {
  const paths = await aquarisPick({ title: "Choose a game (its .exe)", filters: OS === "WINNT" ? [{ title: "Programs", exts: ["exe", "bat", "lnk"] }] : [] });
  const path = paths?.[0];
  if (!path) return;
  const name = PathUtils.filename(path).replace(/\.(exe|bat|lnk|appimage|sh)$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  const g = { id: Date.now().toString(36), name, path, args: "", follow: true, closeWith: true, played: 0, last: 0 };
  await savePcGames([...pcGames(), g]);
  return g;
}
function buildPcGames(page, win) {
  setHTML(page, `<div class="pcg">
    <div class="pcg-head"><div><b>PC Games</b><p class="hint">Games on this computer, linked to Aquaris: they start from here, minimise and come back with Aquaris, and close with it. The dock icon brings a game up or puts it away.</p></div>
      <button class="btn primary pcg-add">${icon("plus")} Add a game…</button></div>
    <div class="pcg-list"></div></div>`);
  const list = page.querySelector(".pcg-list");
  let open = null;   // the game whose settings are showing
  win.drawGames = () => {
    list.textContent = "";
    if (!pcGames().length) list.append(html("p", "hint pcg-empty", "No games yet. Press “Add a game…” and pick the game's .exe file (for a mod, the one in the mod's folder)."));
    for (const g of pcGames()) {
      const card = html("div", "pcg-card" + (pcRunning.has(g.id) ? " running" : ""));
      const pic = html("img", "pcg-icon");
      pic.src = pcIcon(g.path);
      pic.alt = "";
      const text = html("div", "pcg-text");
      text.append(html("b", "", g.name), html("small", "", pcRunning.has(g.id) ? "Playing now" : g.played ? `Played ${playedText(g.played)}${g.last ? " · last " + ago(g.last) : ""}` : "Not played yet"));
      const play = html("button", "btn primary", pcRunning.has(g.id) ? "Show" : "Play");
      if (pcRunning.has(g.id)) play.addEventListener("click", e => { e.stopImmediatePropagation(); const run = pcRunning.get(g.id); if (run.state === "front") return; focusPcGame(g); }, true);
      play.addEventListener("click", () => launchPcGame(g));
      const more = html("button", "btn", open === g.id ? "Done" : "Settings");
      more.addEventListener("click", () => { open = open === g.id ? null : g.id; win.drawGames(); });
      card.append(pic, text, play, more);
      if (pcRunning.has(g.id)) { const stop = html("button", "btn", "Close it"); stop.addEventListener("click", () => closePcGame(g)); card.append(stop); }
      list.append(card);
      if (open === g.id) list.append(gameSettings(g));
    }
  };
  const gameSettings = g => {
    const box = html("div", "pcg-set");
    const upd = changes => savePcGames(pcGames().map(x => (x.id === g.id ? { ...x, ...changes } : x)));
    const row = (label, el) => { const r = html("label", "pcg-row"); r.append(html("span", "", label), el); return r; };
    const name = Object.assign(html("input", "ao-input"), { value: g.name, maxLength: 40 });
    name.addEventListener("change", () => name.value.trim() && upd({ name: name.value.trim() }));
    const args = Object.assign(html("input", "ao-input"), { value: g.args || "", placeholder: "(none)" });
    args.addEventListener("change", () => upd({ args: args.value }));
    const check = (key, def) => { const c = Object.assign(html("input"), { type: "checkbox", checked: g[key] ?? def }); c.addEventListener("change", () => upd({ [key]: c.checked })); return c; };
    const where = html("div", "pcg-path");
    where.append(html("small", "", g.path));
    const change = html("button", "btn", "Change…");
    change.addEventListener("click", async () => {
      const p = (await aquarisPick({ title: "Choose the game's .exe", start: PathUtils.parent(g.path), filters: OS === "WINNT" ? [{ title: "Programs", exts: ["exe", "bat", "lnk"] }] : [] }))?.[0];
      if (p) upd({ path: p });
    });
    where.append(change);
    const del = html("button", "btn", "Take it out of Aquaris");
    del.addEventListener("click", () => savePcGames(pcGames().filter(x => x.id !== g.id)));
    box.append(row("Name", name), row("Extra options for the game", args),
      row("Minimises and comes back with Aquaris", check("follow", true)), row("Closing Aquaris closes the game too", check("closeWith", true)),
      where, html("small", "hint", "Aquaris only starts the game; it doesn't change it. The file stays where it is."), del);
    return box;
  };
  page.querySelector(".pcg-add").addEventListener("click", async () => { const g = await addPcGame(); if (g) { open = g.id; win.drawGames(); } });
  win.drawGames();
}
ownBuilders.pcgames = buildPcGames;
