// ======================================================================================
// ====================== SETTINGS: ADD-ONS INSIDE, ALWAYS IN THE DOCK ==================
// ======================================================================================
// Add-ons (Aqua Bar, Tide Tiler, Spotlight, Focus, Keyboard sounds, Island, Browser extensions)
// live in Settings now, under their own heading in its sidebar, instead of a separate app. And
// Settings has its own place in the dock, like on a Mac.

// One add-on's switch and settings, drawn into any box
function drawAddonInto(host, id) {
  const redraw = () => drawAddonInto(host, id);
  host.textContent = "";
  const extra = ADDON_PAGES.find(p => p.id === id);
  if (extra) { extra.draw(host, redraw); return; }
  const [, name, about] = ADDON_INFO.find(x => x[0] === id);
  const A = addon(id);
  const head = html("div", "mx-group");
  const r = html("label", "mx-row");
  const t = html("div", "mx-row-text");
  t.append(html("b", "", name), html("small", "", about));
  const box = Object.assign(html("input", "mx-switch"), { type: "checkbox", checked: A.on });
  box.addEventListener("change", async () => { await setAddon(id, { on: box.checked }); redraw(); markAddonsOn(); });
  r.append(t, box);
  head.append(r);
  host.append(head);
  if (A.on) { const s = ADDON_SETTINGS[id](redraw); s.classList.add("mx-group", "mx-form"); host.append(s); }
}
// A little dot next to add-ons that are on, in Settings' sidebar
function markAddonsOn() {
  for (const b of document.querySelectorAll(".set-list .mx-item[data-addon]")) {
    b.querySelector(".mx-dot")?.remove();
    if (addon(b.dataset.addon)?.on) b.append(html("i", "mx-dot"));
  }
}
// Tools for working first, then pages like Browser extensions, then the just-for-fun ones (Extras)
const addonList = () => [...ADDON_INFO.filter(x => !x[5]).map(([id, name, , ui]) => ({ id, name, ui })), ...ADDON_PAGES.map(p => ({ id: p.id, name: p.name, ui: p.ui })),
  ...ADDON_INFO.filter(x => x[5]).map(([id, name, , ui]) => ({ id, name, ui, extra: true }))];

// Settings: a section for each add-on, after the usual ones, under an "Add-ons" heading
const _drawSettingsSide = drawSettingsSide;
drawSettingsSide = function (page) {
  const pane = page.querySelector(".set-pane");
  if (!pane.querySelector("section[data-addon]")) {
    for (const a of addonList()) {
      const s = html("section");
      s.dataset.addon = a.id;
      s.dataset.ic = a.ui;
      s.append(html("h3", "", a.name));
      const host = html("div", "ao-in");
      s.append(host);
      pane.append(s);
      drawAddonInto(host, a.id);
    }
  }
  _drawSettingsSide(page);
  const list = page.querySelector(".set-list");
  const names = new Map(addonList().map(a => [a.name, a.id]));
  let first = null;
  const colours = new Map(ADDON_INFO.map(a => [a[0], a[4]]));
  for (const b of list.querySelectorAll(".mx-item")) if (names.has(b.dataset.name)) {
    b.dataset.addon = names.get(b.dataset.name); first ??= b;
    // each add-on's tile wears the add-on's own colour (not all orange)
    const c = colours.get(b.dataset.addon);
    if (c) { b.style.setProperty("--t1", `color-mix(in oklab, ${c}, #fff 38%)`); b.style.setProperty("--t2", c); }
  }
  if (first) first.before(html("small", "mx-side-h set-addons-h", "Add-ons"));
  const firstExtra = addonList().find(a => a.extra);
  const fx = firstExtra && list.querySelector(`.mx-item[data-addon="${firstExtra.id}"]`);
  if (fx && !list.querySelector(".set-extras-h")) fx.before(html("small", "mx-side-h set-extras-h", "Extras"));
  markAddonsOn();
};

// Open Settings at a section (an add-on's, or any other)
function openSettingsAt(name) {
  settingsShowing = name;
  const open = wins.find(w => w.app.id === "settings" && w.kind === "native");
  if (open) {
    restore(open);
    open.el.querySelector(`.set-list .mx-item[data-name="${CSS.escape(name)}"]`)?.click();
  } else openSystem("settings");
}
// Anything that opens the old Add-ons app now opens Settings → Add-ons
ownBuilders.addons = (page, win) => { setTimeout(() => { closeWin(win); openSettingsAt(ADDON_INFO[0][1]); }, 0); };

// ----- Settings in the dock -----
const _drawDockSettings = drawDock;
drawDock = function (...a) {
  const r = _drawDockSettings(...a);
  const bar = $("#dockApps");
  if (bar && !bar.querySelector('.dock-item[data-app="settings"]')) {
    const b = dockItem(SYSTEM.settings, "Settings");
    b.dataset.app = "settings";
    b.addEventListener("click", () => openSystem("settings"));
    b.addEventListener("contextmenu", e => { e.preventDefault(); showMenu(e, [["Open Settings", () => openSystem("settings")], ["Add-ons", () => openSettingsAt(ADDON_INFO[0][1])]]); });
    bar.append(b);
  }
  return r;
};
drawDock();
