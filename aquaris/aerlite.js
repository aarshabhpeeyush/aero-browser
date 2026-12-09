// ======================================================================================
// ======================================= AERLITE ========================================
// ======================================================================================
// Aerlite is Aeris inside Aquaris on a computer, made simple on purpose: no more of the full Aeris
// settings (they belong to the real Aeris window). Its sliders button opens one small side panel
// with three themes:
//   Aqua glass (the default): light, glossy sky-blue glass
//   Frutiger Dark: deep glossy navy with aqua light
//   DorFIC: orange and white gel, nothing else
// Each theme sets Aerlite's own top bar (tabs and address bar) with "absolute restrictions":
// !important rules, so nothing else (the real Aeris's theme, its colours, old Customize choices)
// can change it.

DEFAULTS.aquarisAerlite = { theme: "aqua" };
const AERLITE_THEMES = [
  ["aqua", "Aqua glass", "Light, glossy sky-blue glass"],
  ["dark", "Frutiger Dark", "Deep glossy navy with aqua light"],
  ["dorfic", "DorFIC", "Orange and white gel"]
];
const isAerlite = win => inChrome && win?.app?.id === "aeris" && win.el?.classList.contains("aeris-win");
const aerliteTheme = () => {
  const t = settings.aquarisAerlite?.theme;
  return AERLITE_THEMES.some(([id]) => id === t) ? t : "aqua";
};

// The look: the same simple layout every time, plus the theme's class
const _applyAerisLookAerlite = applyAerisLook;
applyAerisLook = function (win) {
  _applyAerisLookAerlite(win);
  if (!isAerlite(win)) return;
  const el = win.el;
  for (const c of [...el.classList]) if (/^(ab-(bars|shape|size|mod|btns)-|th-|al-)/.test(c)) el.classList.remove(c);
  el.classList.remove("lwt", "ab-plain");
  el.classList.add("aerlite", "ab-bars-top", "ab-shape-rounded", "ab-size-comfy", "ab-btns-simple", "al-" + aerliteTheme());
  if (win.tabStrip && win.toolbar) win.toolbar.before(win.tabStrip);
  for (const k of ["--ab-frame-a", "--ab-frame-b", "--ab-accent", "--ab-picked", "--ab-text", "--ab-text-shadow", "--ab-tab-on", "--ab-tab-on-text", "--ab-field", "--ab-field-text", "--ab-bar"]) el.style.removeProperty(k);
  el.style.setProperty("--shine", "1");
  win.aerlite?.sync();
};
// The real Aeris's theme colours don't reach Aerlite any more
if (typeof paintAerisFrame === "function") {
  const _paintFrame = paintAerisFrame, _paintColours = paintAerisColours;
  paintAerisFrame = win => (isAerlite(win) ? undefined : _paintFrame(win));
  paintAerisColours = win => (isAerlite(win) ? undefined : _paintColours(win));
}

// Open New Tabs switch to the new theme straight away (only the part after # changes, so nothing reloads)
function aerliteNewTabs(win) {
  if (!isAerlite(win)) return;
  for (const v of win.tabs || [win.view]) {
    const u = v && viewUrl(v);
    if (u && (u === "about:newtab" || /^moz-extension:\/\/[^/]+\/newtab\//.test(u))) loadView(v, AERIS_APP.url);
  }
}

// The side panel
function toggleAerlitePanel(win) {
  if (!win.aerlite) {
    const box = html("aside", "ab-custom al-panel");
    box.setAttribute("aria-label", "Aerlite themes");
    setHTML(box, `<div class="ab-custom-head"><b>Aerlite</b><button class="ab-btn" data-a="close" title="Close">${icon("close")}</button></div>
      <div class="ab-custom-scroll">
        <h4>Theme</h4>
        <div class="al-themes">${AERLITE_THEMES.map(([id, name, about]) => `<button class="al-theme" data-v="${id}"><span class="al-swatch al-sw-${id}"><i></i><i></i></span><b>${name}</b><small>${about}</small></button>`).join("")}</div>
        <p class="hint">Aerlite keeps things simple. Extensions, history, downloads and all of Aeris's settings are in the real Aeris.</p>
        <button class="btn" data-a="full">Open the real Aeris</button>
      </div>`);
    box.addEventListener("click", async e => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.dataset.a === "close") return toggleAerlitePanel(win);
      if (b.dataset.a === "full") return void openAerisWindow(win.view && !isNewTab(viewUrl(win.view)) ? [viewUrl(win.view)] : []);
      if (b.classList.contains("al-theme")) {
        await save({ aquarisAerlite: { ...settings.aquarisAerlite, theme: b.dataset.v } });
        aerisWins().forEach(w => { applyAerisLook(w); aerliteNewTabs(w); });
      }
    });
    win.aerlite = { box, sync() { box.querySelectorAll(".al-theme").forEach(b => b.classList.toggle("on", b.dataset.v === aerliteTheme())); } };
    win.body.append(box);
    win.aerlite.sync();
  }
  const open = !win.el.classList.contains("ab-custom-open");
  win.el.classList.toggle("ab-custom-open", open);
  win.toolbar?.querySelector('[data-a="customize"]')?.classList.toggle("on", open);
}
// The sliders button opens Aerlite's panel instead of all of Aeris's Customize
const _toggleCustomizeAerlite = toggleCustomize;
toggleCustomize = function (win) {
  if (isAerlite(win)) return toggleAerlitePanel(win);
  return _toggleCustomizeAerlite(win);
};
windowHooks.push(() => { for (const w of aerisWins()) if (isAerlite(w) && !w.el.classList.contains("aerlite")) applyAerisLook(w); });
readyHooks.push(() => aerisWins().forEach(w => applyAerisLook(w)));
