// ======================================================================================
// ============================== BROWSER EXTENSIONS =====================================
// ======================================================================================
// Aquaris runs on Firefox's engine, so real Firefox extensions work in it: uBlock Origin blocks
// ads in every app window and Aeris tab, Dark Reader darkens websites, and so on.
// Aqua Store → Extensions lists the ones you have (turn on/off, settings, remove) and finds
// new ones on addons.mozilla.org, Mozilla's official extension shop. Before anything is added,
// Aquaris says in plain words what the extension will be allowed to do.
// (Only on a computer: the iPad app runs on Apple's engine, which can't run them.)

const AMO = "https://addons.mozilla.org/api/v5/addons/";
const extManager = () => ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs").AddonManager;
// The ones you added (not the ones built into Aeris and Aquaris)
async function myExtensions() {
  const all = await extManager().getAddonsByTypes(["extension"]);
  return all.filter(a => !a.isSystem && !a.isBuiltin && !a.hidden).sort((x, y) => x.name.localeCompare(y.name));
}
// What an extension's permissions mean, in plain words
function plainPermissions(perms = [], hosts = []) {
  const out = new Set();
  const all = hosts.some(h => h === "<all_urls>" || /^\*:\/\/\*\/|^https?:\/\/\*\//.test(h)) || perms.includes("<all_urls>");
  if (all) out.add("See and change every website you visit");
  else if (hosts.length) out.add("See and change these websites: " + hosts.slice(0, 3).map(h => h.replace(/^\*:\/\/|\/\*$/g, "")).join(", ") + (hosts.length > 3 ? "…" : ""));
  const words = {
    tabs: "See which websites are open", history: "See and delete your browsing history", bookmarks: "See and change your bookmarks",
    downloads: "Download files and see your downloads", clipboardRead: "Read what you copy", clipboardWrite: "Put things on your clipboard",
    cookies: "See and change cookies", notifications: "Show notifications", geolocation: "Know where you are",
    privacy: "Change privacy settings", proxy: "Change how you connect to the internet", nativeMessaging: "Talk to programs on your computer",
    management: "See your other extensions", webRequestBlocking: "Block or change what websites load", declarativeNetRequest: "Block what websites load",
    storage: "Keep its own settings", unlimitedStorage: "Keep a lot of its own data"
  };
  for (const p of perms) if (words[p]) out.add(words[p]);
  return [...out];
}
// The shop sends names in many languages: { "en-US": "…", de: "…" }; pick English (or the first)
const amoText = v => (typeof v === "string" ? v : v?.["en-US"] || v?.["en-GB"] || Object.values(v || {})[0] || "");
async function amoSearch(q) {
  const u = new URL(AMO + "search/");
  Object.entries({ app: "firefox", type: "extension", sort: q ? "relevance,users" : "users", page_size: "16", lang: "en-US", ...(q ? { q } : { promoted: "recommended" }) }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { credentials: "omit" });
  if (!r.ok) throw new Error("addons.mozilla.org didn't answer (" + r.status + ")");
  return ((await r.json()).results || []).map(x => ({ ...x, name: amoText(x.name), summary: amoText(x.summary) }));
}
async function installExtension(info, pane) {
  const file = info.current_version?.file;
  if (!file?.url) throw new Error("This one has no Firefox version to add.");
  const said = plainPermissions(file.permissions || [], file.host_permissions || file.optional_permissions?.filter(p => p.includes("://")) || []);
  const ok = await askYes(pane, `Add ${info.name}?\n\nIt will be able to:\n${(said.length ? said : ["Nothing special"]).map(s => "• " + s).join("\n")}\n\nOnly add extensions you trust.`);
  if (!ok) return null;
  const AM = extManager();
  const install = await AM.getInstallForURL(file.url, { hash: file.hash, name: info.name, icons: { 64: info.icon_url }, telemetryInfo: { source: "aquaris" } });
  const addon = await install.install();
  notify({ app: "settings", title: "Extension added", body: `${info.name} is on. It works in every app window and Aeris tab.`, from: "extensions" });
  return addon;
}

// Aqua Store → Extensions
function drawExtensionsPage(pane) {
  {
    if (!inChrome) {
      setHTML(pane, `<div class="mx-group ext-note"><b>Browser extensions</b><small>They need Aquaris on a computer: the iPad runs on Apple's engine, which can't run Firefox extensions.</small></div>`);
      return;
    }
    setHTML(pane, `<h4 class="ext-h">Yours</h4><div class="ext-mine mx-group"></div>
      <h4 class="ext-h">Get more <small>from addons.mozilla.org</small></h4>
      <label class="ext-search"><svg class="i"><use href="#i-search"/></svg><input type="search" placeholder="Search extensions (try uBlock, Dark Reader)" spellcheck="false"></label>
      <div class="ext-results"></div>`);
    const $e = s => pane.querySelector(s);
    const mineIds = new Set();
    const drawMine = async () => {
      const box = $e(".ext-mine");
      const mine = await myExtensions();
      mineIds.clear();
      mine.forEach(a => mineIds.add(a.id));
      box.textContent = "";
      if (!mine.length) box.append(html("div", "ext-empty", "None yet. uBlock Origin (blocks ads) is a good first one."));
      for (const a of mine) {
        const row = html("div", "ext-row" + (a.isActive ? "" : " off"));
        const img = html("img", "ext-icon");
        img.src = a.iconURL || "icons/apps/addons.svg";
        img.alt = "";
        const t = html("div", "mx-row-text");
        t.append(html("b", "", a.name), html("small", "", a.description || "Version " + a.version));
        const opts = html("button", "mx-btn", "Settings");
        opts.hidden = !a.optionsURL || !a.isActive;
        opts.addEventListener("click", () => openAerisWindow([a.optionsURL]));
        const del = html("button", "mx-btn", "Remove");
        del.addEventListener("click", async () => { if (await askYes(pane, `Remove ${a.name}?`)) { await a.uninstall(); drawMine(); drawResults(); } });
        const sw = Object.assign(html("input", "mx-switch"), { type: "checkbox", checked: !a.userDisabled, title: a.userDisabled ? "Turn on" : "Turn off" });
        sw.addEventListener("change", async () => { sw.checked ? await a.enable() : await a.disable(); drawMine(); });
        row.append(img, t, opts, del, sw);
        box.append(row);
      }
    };
    let results = [], timer = 0;
    const drawResults = () => {
      const box = $e(".ext-results");
      box.textContent = "";
      for (const r of results) {
        const card = html("div", "ext-card");
        const img = html("img", "ext-icon");
        img.src = r.icon_url || "";
        img.alt = "";
        const t = html("div", "mx-row-text");
        const users = r.average_daily_users >= 1e6 ? (r.average_daily_users / 1e6).toFixed(1) + "M" : r.average_daily_users >= 1e3 ? Math.round(r.average_daily_users / 1e3) + "K" : r.average_daily_users;
        t.append(html("b", "", r.name), html("small", "", r.summary || ""), html("small", "ext-meta", `★ ${(r.ratings?.average || 0).toFixed(1)} · ${users} people use it`));
        const have = mineIds.has(r.guid);
        const b = html("button", "mx-btn" + (have ? "" : " primary"), have ? "Added" : "Add");
        b.disabled = have;
        b.addEventListener("click", async () => {
          b.disabled = true;
          b.textContent = "Adding…";
          try { (await installExtension(r, pane)) ? (b.textContent = "Added") : ((b.textContent = "Add"), (b.disabled = false)); await drawMine(); }
          catch (e) { b.textContent = "Add"; b.disabled = false; alertIn(pane, "Couldn't add it: " + e.message); }
        });
        card.append(img, t, b);
        box.append(card);
      }
    };
    const search = async q => {
      const box = $e(".ext-results");
      box.textContent = "";
      box.append(html("div", "ext-empty", "Looking…"));
      try { results = await amoSearch(q); drawResults(); if (!results.length) box.append(html("div", "ext-empty", "Nothing found.")); }
      catch (e) { box.textContent = ""; box.append(html("div", "ext-empty", "Couldn't reach addons.mozilla.org: " + e.message)); }
    };
    $e(".ext-search input").addEventListener("input", e => { clearTimeout(timer); timer = setTimeout(() => search(e.target.value.trim()), 350); });
    drawMine().then(() => search(""));
  }
}

// ======================================================================================
// The top bar's Extensions button: your Firefox extensions (Proton VPN, uBlock…) in a list;
// click one to open its own menu, the little window it shows from Firefox's toolbar.
// ======================================================================================
const extFly = html("div", "flyout ext-fly");
extFly.id = "extFly";
extFly.hidden = true;
document.body.append(extFly);
const extPop = html("div", "flyout ext-pop");
extPop.id = "extPop";
extPop.hidden = true;
document.body.append(extPop);
// An extension's own menu (its "popup" page), or null if it hasn't one
function extPopupURL(id) {
  try {
    const policy = WebExtensionPolicy.getByID(id), m = policy?.extension?.manifest;
    const page = m?.action?.default_popup || m?.browser_action?.default_popup;
    return page ? policy.getURL(page.replace(/^\//, "")) : null;
  } catch { return null; }
}
function placeUnder(el, btn, width) {
  const r = btn.getBoundingClientRect();
  el.style.left = Math.max(8, Math.min(r.right - width, innerWidth - width - 8)) + "px";
}
function closeExtPop() {
  extPop.hidden = true;
  extPop.textContent = "";        // unloads the extension's page
}
async function openExtFly() {
  closeExtPop();
  extFly.textContent = "";
  extFly.append(html("h4", "ext-fly-h", "Extensions"));
  const list = html("div", "ext-fly-list");
  extFly.append(list);
  const mine = (await myExtensions()).filter(a => a.isActive);
  if (!mine.length) list.append(html("p", "ext-fly-none", "No extensions yet."));
  for (const a of mine) {
    const b = html("button", "ext-fly-row");
    const img = html("img", "ext-icon");
    img.src = a.iconURL || "icons/apps/addons.svg";
    img.alt = "";
    const popup = extPopupURL(a.id);
    b.append(img, html("span", "", a.name));
    b.title = popup ? `Open ${a.name}'s menu` : a.optionsURL ? `Open ${a.name}'s settings` : a.name;
    b.disabled = !popup && !a.optionsURL;
    b.addEventListener("click", () => {
      if (!popup) { extFly.hidden = true; return openAerisWindow([a.optionsURL]); }
      extFly.hidden = true;
      extPop.textContent = "";
      const head = html("div", "ext-pop-h");
      const back = html("button", "ext-pop-back");
      setHTML(back, icon("left"));
      back.title = "All extensions";
      back.addEventListener("click", openExtFly);
      head.append(back, html("b", "", a.name));
      const v = makeView(popup);
      v.classList.add("ext-pop-view");
      extPop.append(head, v);
      extPop.hidden = false;
      placeUnder(extPop, $("#tbExt"), 380);
      loadView(v, popup);
    });
    list.append(b);
  }
  const more = html("button", "ext-fly-more", "Manage extensions…");
  more.addEventListener("click", () => {
    extFly.hidden = true;
    const store = appById("aquaapps");
    if (!store) return;
    openApp(store);
    setTimeout(() => [...document.querySelectorAll(".store-nav button")].reverse().find(x => /extensions/i.test(x.textContent))?.click(), 400);
  });
  extFly.append(more);
  extFly.hidden = false;
  placeUnder(extFly, $("#tbExt"), 280);
}
if (inChrome) {
  $("#tbExt").hidden = false;
  $("#tbExt").addEventListener("click", () => (extFly.hidden && extPop.hidden ? openExtFly() : (extFly.hidden = true, closeExtPop())));
  document.addEventListener("pointerdown", e => {
    if (e.target.closest("#extFly, #extPop, #tbExt, #menu")) return;
    extFly.hidden = true;
    if (!extPop.hidden) closeExtPop();
  });
  addEventListener("keydown", e => { if (e.key === "Escape" && !(extFly.hidden && extPop.hidden)) { extFly.hidden = true; closeExtPop(); } });
}

// In Aqua Bar too (as the "Extensions" module, next to Control Centre). A bar set up before this
// button existed gets it once; after that your layout is left alone.
if (typeof BAR_MODULES === "object" && $("#tbExt")) {
  const extBtn = $("#tbExt");
  BAR_MODULES.extensions = ["Extensions", () => extBtn];
  BAR_ORIGINAL.push(extBtn);
  const R = ADDON_DEFAULTS.bar.right;
  if (!R.includes("extensions")) R.splice(R.indexOf("control") < 0 ? R.length : R.indexOf("control"), 0, "extensions");
  readyHooks.push(() => {
    const B = settings.aquarisAddons?.bar;
    if (!B || B.gotExtensions || ["left", "center", "right"].some(s => B[s]?.includes("extensions"))) return;
    const right = [...(B.right || R)].filter(m => m !== "extensions");
    const at = right.indexOf("control");
    right.splice(at < 0 ? right.length : at, 0, "extensions");
    settings.aquarisAddons = { ...settings.aquarisAddons, bar: { ...B, right, gotExtensions: true } };
    store.set({ aquarisAddons: settings.aquarisAddons });
    if (addon("bar").on) applyBar();
  });
}
