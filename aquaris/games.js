// PC Games: your computer's own games (any program, really), started from Aquaris and linked to it.
//  - Add a game's .exe (with Aquaris's own file picker): it gets its real icon, and sits on the
//    desktop, in Spotlight and Aqua like any app (and in the dock while it runs)
//  - Linked to Aquaris like the full Aeris window: when Aquaris minimises, the game minimises too;
//    when Aquaris comes back, so does the game; it closes with Aquaris. When you minimise or close
//    the game yourself, Aquaris carries on. Its dock icon brings it up or puts it away.
//  - It starts in its own folder (games find their files there); when it closes, Aquaris says how
//    long you played
// The game itself is never changed: Aquaris only starts it. Game paths stay on this computer (no sync).

const pcRunning = new Map();   // game id → { proc, pid, start }
const pcGames = () => (inChrome ? settings.aquarisPcGames || [] : []);
const pcIcon = path => "moz-icon://" + PathUtils.toFileURI(path) + "?size=64";
// The games as apps (desktop, Spotlight, Aqua's list)
function pcGameApps() {
  return pcGames().map(g => ({ id: "pc:" + g.id, name: g.name, about: "PC game", color: "#4f46e5", image: pcIcon(g.path), pcGame: true }));
}
const pcGameRunning = appId => pcRunning.has(String(appId).replace(/^pc:/, ""));
const pcRunningApps = () => pcGameApps().filter(a => pcGameRunning(a.id));
async function savePcGames(list) { await save({ aquarisPcGames: list }); drawIcons(); drawDock(); wins.filter(w => w.app.id === "pcapps").forEach(w => w.drawGames?.()); }
const playedText = ms => { const m = Math.round(ms / 60000); return m < 1 ? "under a minute" : m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`; };
// Program arguments typed like a command line: words, or "words in quotes"
const splitArgs = s => (String(s || "").match(/"[^"]*"|\S+/g) || []).map(a => a.replace(/^"|"$/g, ""));

async function launchPcGame(g) {
  if (pcRunning.has(g.id)) return focusPcGame(g);
  if (!(await IOUtils.exists(g.path).catch(() => false))) return toast({ title: g.name, body: "Aquaris can't find the game any more. Was it moved? (PC Apps → Games → Change…)" });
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
  wins.filter(w => w.app.id === "pcapps").forEach(w => w.drawGames?.());
  watchPcGames();
  const { exitCode } = await proc.wait();
  pcRunning.delete(g.id);
  const time = Date.now() - run.start;
  const list = pcGames().map(x => (x.id === g.id ? { ...x, played: (x.played || 0) + time, last: Date.now() } : x));
  await savePcGames(list);
  // Back to Aquaris (if you were in the game)
  if (run.state === "front" || run.state === "none") window.focus();
  if (time < 5000 && exitCode) notify({ app: "pcapps", title: g.name, body: `It closed straight away (code ${exitCode}). Check the game works on its own.` });
  else notify({ app: "pcapps", title: g.name, body: `You played for ${playedText(time)}.` });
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

// Opening a game (from the desktop, dock, Spotlight or Aqua) plays it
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
  items.push(null, ["Game settings…", () => { const w = openApp(anyApp("pcapps")); (w || appWindows("pcapps")[0])?.pcTab?.("games"); }], ["Take it out of Aquaris", () => savePcGames(pcGames().filter(x => x.id !== g.id))]);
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
  setHTML(page, `<div class="mx-app"><header class="mx-toolbar"><b>Library</b><span class="mx-flex"></span><button class="mx-btn pcg-add" title="Add a game">${icon("plus")} Add Game</button></header>
    <main class="mx-pane pcg-pane"></main></div>`);
  const pane = page.querySelector(".pcg-pane");
  win.drawGames = () => {
    pane.textContent = "";
    if (!pcGames().length) {
      const e = html("div", "mx-empty");
      e.append(html("b", "", "No Games"), html("small", "", "Add a game's .exe to start it from here."));
      const add = html("button", "mx-btn", "Add Game…");
      add.addEventListener("click", addAndOpen);
      e.append(add);
      return pane.append(e);
    }
    const group = html("div", "mx-group");
    for (const g of pcGames()) {
      const running = pcRunning.has(g.id);
      const row = html("div", "mx-row pcg-row" + (running ? " running" : ""));
      const pic = html("img", "pcg-icon");
      pic.src = pcIcon(g.path);
      pic.alt = "";
      const t = html("div", "mx-row-text");
      t.append(html("b", "", g.name), html("small", "", running ? "Playing" : g.played ? `${playedText(g.played)} played${g.last ? " · " + ago(g.last) : ""}` : "Not played"));
      const play = html("button", "mx-btn" + (running ? "" : " primary"), running ? "Show" : "Play");
      play.addEventListener("click", () => launchPcGame(g));
      const more = html("button", "mx-btn mx-icon-btn", "⋯");
      more.title = "Options";
      more.addEventListener("click", e => {
        const items = [["Game Settings…", () => gameSheet(g)], ["Show in Folder", () => { try { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(g.path); f.reveal(); } catch {} }]];
        if (running) items.push(null, ["Quit Game", () => closePcGame(g)]);
        items.push(null, ["Remove from Library", () => savePcGames(pcGames().filter(x => x.id !== g.id))]);
        const r = more.getBoundingClientRect();
        showMenu({ clientX: r.left, clientY: r.bottom + 4 }, items);
      });
      row.append(pic, t, play, more);
      group.append(row);
    }
    pane.append(group);
  };
  // A game's settings, as a sheet over the window
  const gameSheet = g => {
    page.querySelector(".mx-sheet-bg")?.remove();
    const bg = html("div", "mx-sheet-bg"), sheet = html("div", "mx-sheet");
    const upd = changes => savePcGames(pcGames().map(x => (x.id === g.id ? { ...x, ...changes } : x)));
    const row = (label, el) => { const r = html("label", "mx-row"); r.append(html("span", "mx-label", label), el); return r; };
    const name = Object.assign(html("input", "mx-field"), { value: g.name, maxLength: 40 });
    name.addEventListener("change", () => name.value.trim() && upd({ name: name.value.trim() }));
    const args = Object.assign(html("input", "mx-field"), { value: g.args || "", placeholder: "None" });
    args.addEventListener("change", () => upd({ args: args.value }));
    const check = (key) => { const c = Object.assign(html("input", "mx-switch"), { type: "checkbox", checked: g[key] ?? true }); c.addEventListener("change", () => upd({ [key]: c.checked })); return c; };
    const where = html("div", "mx-path");
    where.append(html("span", "", g.path));
    const change = html("button", "mx-btn", "Change…");
    change.addEventListener("click", async () => {
      const p = (await aquarisPick({ title: "Choose the game", start: PathUtils.parent(g.path), filters: OS === "WINNT" ? [{ title: "Programs", exts: ["exe", "bat", "lnk"] }] : [] }))?.[0];
      if (p) { await upd({ path: p }); where.firstChild.textContent = p; }
    });
    where.append(change);
    const g1 = html("div", "mx-group");
    g1.append(row("Name", name), row("Launch options", args));
    const g2 = html("div", "mx-group");
    g2.append(row("Follow Aquaris (minimise and restore with it)", check("follow")), row("Quit when Aquaris closes", check("closeWith")));
    const g3 = html("div", "mx-group");
    g3.append(where);
    const done = html("button", "mx-btn primary", "Done");
    done.addEventListener("click", () => bg.remove());
    const foot = html("div", "mx-sheet-foot");
    foot.append(done);
    sheet.append(html("b", "mx-sheet-title", g.name), g1, g2, g3, foot);
    bg.append(sheet);
    bg.addEventListener("pointerdown", e => { if (e.target === bg) bg.remove(); });
    page.append(bg);
  };
  const addAndOpen = async () => { const g = await addPcGame(); if (g) { win.drawGames(); gameSheet(g); } };
  page.querySelector(".pcg-add").addEventListener("click", addAndOpen);
  win.drawGames();
}
// ----- Your PC's games now live in PC Apps (its Games tab), and the Arcade's six games sit in the
// Start menu's Games corner. The old Games app (and the Arcade before it) are gone: their dock pins
// and removed-app entries become PC Apps.
readyHooks.push(() => {
  const p = settings.aquarisPinned || [];
  if (p.some(id => id === "arcade" || id === "pcgames")) save({ aquarisPinned: [...new Set(p.map(id => (id === "arcade" || id === "pcgames" ? "pcapps" : id)))] });
});
// Open one Arcade game straight away, in its own window (Back still shows all six)
let arcadeWanted = null;
function openArcadeGame(id) {
  const open = appWindows("arcade")[0];
  if (open?.playArcade) { focusWin(open); return open.playArcade(id); }
  arcadeWanted = id;
  return openApp(anyApp("arcade"));
}
