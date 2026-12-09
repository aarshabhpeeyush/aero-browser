// ======================================================================================
// ================================= DROP-DOWN ADD-ONS ===================================
// ======================================================================================
// One add-on that slides down from the top of the screen when you press a key anywhere, like the
// console in a game, and slides back up when you press it again (or Esc). It shows your pick of:
//  - the Terminal (the same one as the app: same history, same folder)
//  - Games (your PC's games)
//  - Settings (the real Settings window, dropping from the top middle)
// (There used to be two of these, a Drop-down Terminal and a Drop-down panel. They're one now.)

ADDON_DEFAULTS.dropterm = { on: false, key: "ctrl+`", show: "terminal", height: 45, hideOnClick: true };
ADDON_INFO.push(["dropterm", "Drop-down", "Press a key anywhere (Ctrl+` to start with) and the Terminal, Games or Settings slides down from the top. Press it again to hide it.", "code", "#334155"]);
// The old Drop-down panel moves into it (only if the Terminal one wasn't on)
readyHooks.push(() => {
  const all = settings.aquarisAddons || {}, P = all.droppanel;
  if (!P) return;
  const next = { ...all };
  delete next.droppanel;
  if (P.on && !all.dropterm?.on) next.dropterm = { ...ADDON_DEFAULTS.dropterm, ...all.dropterm, on: true, key: P.key || "alt+`", show: P.show === "pcgames" ? "pcapps" : "settings", height: P.height || 70 };
  save({ aquarisAddons: next });
});
const DROP_SHOWS = [["terminal", "Terminal"], ["pcapps", "PC Apps"], ["settings", "Settings"]];

const DROP_KEYS = [["ctrl+`", "Ctrl+`"], ["alt+`", "Alt+`"], ["ctrl+alt+`", "Ctrl+Alt+`"], ["f9", "F9"], ["f10", "F10"], ["f12", "F12"]];
const keyName = e => [e.ctrlKey && "ctrl", e.altKey && "alt", e.shiftKey && "shift"].filter(Boolean).concat(e.code === "Backquote" ? "`" : e.key.toLowerCase()).join("+");

const drops = {};   // id → { el, open, built }
function dropBox(id) {
  if (drops[id]) return drops[id];
  const el = html("div", "drop-down");
  el.id = "drop-" + id;
  el.hidden = true;
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", ADDON_INFO.find(x => x[0] === id)[1]);
  const body = html("div", "drop-body"), grip = html("div", "drop-grip");
  el.append(body, grip);
  document.body.append(el);
  // Drag the little bar at the bottom to change how tall it is
  grip.addEventListener("pointerdown", e => {
    e.preventDefault();
    grip.setPointerCapture(e.pointerId);
    const move = ev => { const pct = Math.round(Math.min(90, Math.max(20, (ev.clientY / innerHeight) * 100))); el.style.height = pct + "vh"; drops[id].pct = pct; };
    const up = () => { grip.removeEventListener("pointermove", move); if (drops[id].pct) setAddon(id, { height: drops[id].pct }); };
    grip.addEventListener("pointermove", move);
    grip.addEventListener("pointerup", up, { once: true });
  });
  drops[id] = { el, body, open: false, built: "" };
  return drops[id];
}

function fillDrop(id) {
  const D = dropBox(id), A = addon(id);
  const what = A.show === "pcapps" || A.show === "pcgames" ? "pcapps" : "terminal";
  if (D.built === what) return;
  D.body.textContent = "";
  D.built = what;
  // A stand-in for a window, for the apps' builders
  const fake = { app: anyApp(what) || { id: what }, el: D.el, body: D.body, kind: "drop" };
  if (what === "terminal") buildTerminal(D.body, fake);
  else buildPcAppsWindow(D.body, fake);
}

const settingsWin = () => wins.find(w => w.app.id === "settings" && w.kind === "native");
function dropSettingsWin(open, A) {
  const w = settingsWin();
  open ??= !(w?.dropped && !w.state.startsWith("min"));
  if (!open) { if (w?.dropped) closeWin(w); return; }
  if (!w) openSystem("settings"); else restore(w);
  const s = settingsWin();
  if (!s) return;
  const dk = deskRect(), wd = Math.min(1000, dk.width - 24);
  s.dropped = true;
  s.floating = true;
  s.rect = { x: Math.round((dk.width - wd) / 2), y: 0, w: wd, h: Math.round(dk.height * A.height / 100) };
  if (s.state === "max") maximise(s, false);
  place(s);
  s.el.classList.add("as-drop-win");
  focusWin(s);
}
function showDrop(id, open) {
  const A = addon(id);
  if (!A.on) return;
  // Settings is the real Settings window, dropping from the top middle
  if (A.show === "settings") return dropSettingsWin(open, A);
  open ??= !dropBox(id).open;
  const D = dropBox(id);
  for (const other of Object.keys(drops)) if (other !== id && drops[other].open) showDrop(other, false);
  if (open) {
    fillDrop(id);
    D.el.style.height = A.height + "vh";
    D.el.hidden = false;
    requestAnimationFrame(() => requestAnimationFrame(() => D.el.classList.add("open")));
    setTimeout(() => D.el.querySelector("input")?.focus(), 120);
  } else {
    D.el.classList.remove("open");
    clearTimeout(D.hideTimer);
    D.hideTimer = setTimeout(() => { if (!D.open) D.el.hidden = true; }, 260);
  }
  D.open = open;
}

addEventListener("keydown", e => {
  const k = keyName(e);
  for (const id of ["dropterm"]) {
    const A = addon(id);
    if (A.on && A.key === k) { e.preventDefault(); e.stopPropagation(); showDrop(id); return; }
  }
  if (e.key === "Escape") {
    for (const id of Object.keys(drops)) if (drops[id].open) showDrop(id, false);
    if (settingsWin()?.dropped) closeWin(settingsWin());
  }
}, true);
// Clicking somewhere else hides it (unless you turned that off)
addEventListener("pointerdown", e => {
  for (const id of Object.keys(drops)) if (drops[id].open && addon(id).hideOnClick && !drops[id].el.contains(e.target)) showDrop(id, false);
  const sw = settingsWin();
  if (sw?.dropped && addon("dropterm").hideOnClick && !sw.el.contains(e.target) && !e.target.closest?.("#menu, .menu")) closeWin(sw);
}, true);

const dropSettings = (id, redraw) => {
  const A = addon(id), box = html("div", "ao-set");
  box.append(row("Key", seg(DROP_KEYS, A.key, v => setAddon(id, { key: v }).then(redraw))));
  box.append(row("Shows", seg(DROP_SHOWS, A.show || "terminal", v => {
    if (drops[id]) { showDrop(id, false); drops[id].built = ""; }
    if (settingsWin()?.dropped) closeWin(settingsWin());
    setAddon(id, { show: v }).then(redraw);
  })));
  box.append(slider("Height", 20, 90, A.height, "% of the screen", v => setAddon(id, { height: v })));
  box.append(toggle("Hide it when you click somewhere else", A.hideOnClick, v => setAddon(id, { hideOnClick: v })));
  const tryIt = html("button", "btn", "Try it");
  tryIt.addEventListener("click", e => { e.stopPropagation(); setTimeout(() => showDrop(id, true), 0); });
  box.append(tryIt);
  return box;
};
ADDON_SETTINGS.dropterm = redraw => dropSettings("dropterm", redraw);
// Turning one off hides it
storeHooks.push(changes => { if ("aquarisAddons" in changes) setTimeout(() => { for (const id of Object.keys(drops)) if (!addon(id).on && drops[id].open) showDrop(id, false); }, 0); });
