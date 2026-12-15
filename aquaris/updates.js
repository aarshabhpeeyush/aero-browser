// ======================================================================================
// ===================================== UPDATES ==========================================
// ======================================================================================
// Two kinds of update:
//  - Small Aquaris updates: just Aquaris's own files (about 3 MB), from the "aquaris-<version>"
//    releases on GitHub. Aquaris checks the signature (an Ed25519 key only the GitHub build has),
//    the size and the SHA-256, unpacks it into <profile>/aquaris-updates/<version>/ and writes
//    state.json. Aeris Core loads the new files the next time Aquaris starts (see "Aquaris
//    updates" in aeris/addon/api/parent.js), and goes back to the built-in ones if it won't start.
//  - New engines (the whole of Aeris): Aeris's own updater downloads them; Aquaris shows them and
//    offers "Restart to update".
// Aquaris never restarts by itself: it says an update is ready and waits for you.
// The build makes the packages with aeris/tools/aquaris_update.py.

DEFAULTS.aquarisAutoUpdate = true;     // look for updates and download them by themselves
DEFAULTS.aquarisUpdateNote = true;     // say so when one is ready
DEFAULTS.aquarisUpdateHistory = [];    // [{ v, at, what }] updates that went in

const UPDATE_REPO = "aarshabhpeeyush/aero-browser";
const UPDATE_FROM = `https://github.com/${UPDATE_REPO}/releases/download/`;
const UPDATE_KEY = "48P0tAMfFGgX64x9AqSxqKsNwJsJQ1gCBw8/nZxeJjc=";   // the public half; the build signs with the private half
const UPDATE_EVERY = 6 * 60 * 60 * 1000;

const upd = { state: "idle", checked: 0, version: "", notes: [], size: 0, got: 0, error: "", engine: null, rolledBack: "" };
const updRedraws = new Set();
const updDraw = () => updRedraws.forEach(f => { try { f(); } catch {} });

// For checks on the test copy: a local feed and key (only when the test pref is on)
const updTest = () => inChrome && Services.prefs.getBoolPref("aeris.aquaris.testKeepWindows", false) && Services.prefs.getStringPref("aeris.aquaris.testUpdateFeed", "");
const updDir = () => PathUtils.join(PathUtils.profileDir, "aquaris-updates");
const updStateFile = () => PathUtils.join(updDir(), "state.json");
const readUpdState = async () => { try { return await IOUtils.readJSON(updStateFile()); } catch { return {}; } };
const writeUpdState = async st => { await IOUtils.makeDirectory(updDir(), { ignoreExisting: true }); await IOUtils.writeJSON(updStateFile(), st); };

function verNewer(a, b) {
  const p = v => String(v || "0").split(/[.-]/).map(n => parseInt(n, 10) || 0), x = p(a), y = p(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
}
// The engine's version (Aeris Core's version.json, next to the aquaris folder)
let engineVersionCache = "";
async function engineVersion() {
  if (engineVersionCache) return engineVersionCache;
  for (const f of ["../version.json", "../manifest.json"]) {
    try { const v = (await (await fetch(f)).json()).version; if (v) return (engineVersionCache = String(v)); } catch {}
  }
  return "0";
}

// Bytes from a release (or, on the test copy, from the local feed folder)
async function updBytes(url, onProgress) {
  if (updTest() && url.startsWith("file:")) return IOUtils.read(Services.io.newURI(url).QueryInterface(Ci.nsIFileURL).file.path);
  if (!url.startsWith(UPDATE_FROM)) throw new Error("Updates only come from Aquaris's GitHub releases.");
  const res = await fetch(url, { cache: "no-store", credentials: "omit" });
  if (!res.ok) throw new Error(`Download failed (${res.status})`);
  if (!onProgress || !res.body) return new Uint8Array(await res.arrayBuffer());
  const reader = res.body.getReader(), parts = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length; onProgress(got);
  }
  const out = new Uint8Array(got);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
const b64 = s => Uint8Array.from(atob(s.trim()), c => c.charCodeAt(0));
async function updVerify(bytes, sigText) {
  const keyText = updTest() ? Services.prefs.getStringPref("aeris.aquaris.testUpdateKey", UPDATE_KEY) : UPDATE_KEY;
  const key = await crypto.subtle.importKey("raw", b64(keyText), { name: "Ed25519" }, false, ["verify"]);
  return crypto.subtle.verify({ name: "Ed25519" }, key, b64(sigText), bytes);
}
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");

// The releases: the newest Aquaris update newer than this one, and the newest engine
async function updReleases() {
  if (updTest()) return JSON.parse(await IOUtils.readUTF8(PathUtils.join(updTest(), "releases.json")));
  const res = await fetch(`https://api.github.com/repos/${UPDATE_REPO}/releases?per_page=30`, { cache: "no-store", credentials: "omit", headers: { Accept: "application/vnd.github+json" } });
  if (!res.ok) throw new Error(`GitHub said ${res.status}`);
  return res.json();
}

let updBusy = null;
function checkUpdates(manual = false) {
  if (!inChrome) return Promise.resolve();
  return (updBusy ??= doCheckUpdates(manual).finally(() => { updBusy = null; }));
}
async function doCheckUpdates(manual) {
  const st = await readUpdState();
  upd.error = "";
  if (upd.state !== "ready") { upd.state = "checking"; updDraw(); }
  try {
    const rels = (await updReleases()).filter(r => !r.draft && !r.prerelease);
    const engine = await engineVersion();
    // a new engine?
    const eng = rels.filter(r => /^v\d/.test(r.tag_name)).map(r => ({ v: r.tag_name.slice(1), url: r.html_url })).sort((a, b) => (verNewer(a.v, b.v) ? -1 : 1))[0];
    const host = window.aerisHost?.engineUpdate?.() || {};
    upd.engine = eng && verNewer(eng.v, engine) ? { version: eng.v, url: eng.url, ready: !!host.ready && host.version === eng.v, windows: navigator.platform.startsWith("Win") } : null;
    // a small Aquaris update?
    const bad = st.bad || [];
    const found = rels.filter(r => /^aquaris-\d/.test(r.tag_name)).map(r => ({ v: r.tag_name.slice(8), r }))
      .filter(x => verNewer(x.v, AQUARIS_RELEASE) && !bad.includes(x.v)).sort((a, b) => (verNewer(a.v, b.v) ? -1 : 1))[0];
    upd.checked = Date.now();
    if (!found) { if (upd.state !== "ready") upd.state = "latest"; return; }
    if (st.ready?.aquaris === found.v) { Object.assign(upd, { state: "ready", version: found.v, notes: st.ready.notes || [], size: st.ready.size || 0 }); return; }
    const asset = name => found.r.assets?.find(a => a.name === name)?.browser_download_url;
    const jUrl = asset(`aquaris-update-${found.v}.json`), sUrl = asset(`aquaris-update-${found.v}.json.sig`);
    if (!jUrl || !sUrl) throw new Error(`Aquaris ${found.v} is missing its files`);
    const jBytes = await updBytes(jUrl), sig = new TextDecoder().decode(await updBytes(sUrl));
    if (!(await updVerify(jBytes, sig))) throw new Error(`Aquaris ${found.v} isn't signed by Aquaris, so it wasn't put in.`);
    const info = JSON.parse(new TextDecoder().decode(jBytes));
    if (info.aquaris !== found.v) throw new Error("That update's label doesn't match.");
    if (verNewer(info.minEngine, engine)) { upd.state = "latest"; upd.waiting = { version: info.aquaris, engine: info.minEngine }; return; }
    const zUrl = asset(info.zip);
    if (!zUrl) throw new Error(`Aquaris ${found.v} is missing its files`);
    Object.assign(upd, { state: "getting", version: info.aquaris, notes: info.notes || [], size: info.size, got: 0 });
    updDraw();
    let last = 0;
    const zip = await updBytes(zUrl, got => { upd.got = got; if (Date.now() - last > 250) { last = Date.now(); updDraw(); } });
    if (zip.length !== info.size || hex(await crypto.subtle.digest("SHA-256", zip)) !== info.sha256) throw new Error("The download didn't match what was signed, so it wasn't put in.");
    const files = await updUnpack(zip, info.aquaris);
    const fresh = await readUpdState();
    // the old unpacked update (if any) goes once the new one is in place
    if (fresh.ready?.aquaris && fresh.ready.aquaris !== info.aquaris && fresh.ready.aquaris !== fresh.using) await IOUtils.remove(PathUtils.join(updDir(), fresh.ready.aquaris), { recursive: true, ignoreAbsent: true });
    fresh.ready = { aquaris: info.aquaris, minEngine: info.minEngine, files, notes: info.notes || [], size: info.size, at: Date.now() };
    await writeUpdState(fresh);
    upd.state = "ready";
    if (settings.aquarisUpdateNote !== false) updNote();
  } catch (e) {
    upd.state = upd.state === "ready" ? "ready" : "error";
    upd.error = e.message || String(e);
    if (manual) toast({ title: "Couldn't check for updates", body: upd.error });
  } finally { updDraw(); }
}

// Unpack the zip into aquaris-updates/<version>/, refusing any odd path
async function updUnpack(bytes, version) {
  const dest = PathUtils.join(updDir(), version), tmp = dest + ".part", zipPath = PathUtils.join(updDir(), version + ".zip");
  await IOUtils.makeDirectory(updDir(), { ignoreExisting: true });
  await IOUtils.remove(tmp, { recursive: true, ignoreAbsent: true });
  await IOUtils.write(zipPath, bytes);
  const zr = Cc["@mozilla.org/libjar/zip-reader;1"].createInstance(Ci.nsIZipReader);
  zr.open(new UpdFileUtils.File(zipPath));
  const files = [];
  try {
    const all = zr.findEntries("*");
    while (all.hasMore()) {
      const name = all.getNext();
      if (name.endsWith("/")) continue;
      if (!name || name.startsWith("/") || /(^|\/)\.\.(\/|$)|\\|:/.test(name)) throw new Error("The update has an odd file in it, so it wasn't put in.");
      const target = PathUtils.join(tmp, ...name.split("/"));
      await IOUtils.makeDirectory(PathUtils.parent(target), { createAncestors: true, ignoreExisting: true });
      zr.extract(name, new UpdFileUtils.File(target));
      files.push(name);
    }
  } finally { zr.close(); await IOUtils.remove(zipPath, { ignoreAbsent: true }); }
  if (!files.includes("index.html")) throw new Error("The update isn't a whole Aquaris.");
  await IOUtils.remove(dest, { recursive: true, ignoreAbsent: true });
  await IOUtils.move(tmp, dest);
  return files;
}
const UpdFileUtils = inChrome ? ChromeUtils.importESModule("resource://gre/modules/FileUtils.sys.mjs").FileUtils : null;

// ----- After a start: say it went fine, and note an update that just went in -----
async function updStarted() {
  const st = await readUpdState();
  if (!st.rolledBack && !(st.using && st.tries)) return;
  if (st.rolledBack) {
    notify({ app: "settings", title: "Aquaris went back to the last version", body: `Aquaris ${st.rolledBack} didn't start properly, so it was set aside. Your things are all still here.`, from: "updates" });
    delete st.rolledBack;
  }
  if (st.using && st.tries) {
    st.tries = 0;
    const h = settings.aquarisUpdateHistory || [];
    if (!h.some(x => x.v === st.using)) {
      const what = (st.ready?.notes || []).slice(0, 2).map(n => n[1]).join(", ");
      save({ aquarisUpdateHistory: [{ v: st.using, at: Date.now(), what }, ...h].slice(0, 12) });
      notify({ app: "settings", title: `Aquaris ${st.using} is in`, body: what || "Fixes and new things.", from: "updates" });
    }
  }
  await writeUpdState(st).catch(() => {});
}

// ----- The note in the corner -----
function updNote() {
  $("#updNote")?.remove();
  const n = html("div", "toast upd-note");
  n.id = "updNote";
  n.setAttribute("role", "status");
  const big = upd.engine?.ready && upd.state !== "ready";
  setHTML(n, `<span class="upd-ic ok sm"></span><div class="toast-text"><b></b><span></span><span class="upd-note-btns"><button class="btn upd-what">What's new</button><button class="btn primary upd-go">${big ? "Restart to update" : "Restart now"}</button></span></div><button class="toast-x" title="Not now">${icon("close")}</button>`);
  n.querySelector("b").textContent = big ? `Aeris ${upd.engine.version} is ready` : `Aquaris ${upd.version} is ready`;
  n.querySelector(".toast-text > span").textContent = big ? "A new engine. It goes in when you restart." : "Fixes and new things. It goes in next time Aquaris starts.";
  n.addEventListener("click", e => {
    if (e.target.closest(".upd-go")) restartForUpdate(big);
    else if (e.target.closest(".upd-what")) openSettingsAt("Updates");
    else if (!e.target.closest(".toast-x")) return;
    n.remove();
  });
  chime();
  $("#toasts").prepend(n);
}

// ----- Restart: a moment of "Updating Aquaris…", then Aquaris comes back -----
async function restartForUpdate(engine = false) {
  if (engine) return window.aerisHost?.restartToUpdate?.();
  const s = html("div", "upd-restart");
  setHTML(s, `<span class="upd-logo"></span><b></b><span class="upd-bar"><i></i></span><small>Your windows come back in a moment.</small>`);
  s.querySelector("b").textContent = `Updating Aquaris to ${upd.version}`;
  document.body.append(s);
  await new Promise(r => setTimeout(r, 900));
  if (typeof saveLayout === "function") saveLayout();
  restartAquaris();
}

// ----- Settings → Updates -----
function updatesSettingsSection() {
  return `<section class="upd-sec computer-only" data-ic="down"><h3>Updates</h3><div class="upd-hero"></div><div class="upd-new" hidden></div>
    <div class="upd-rows">
      <label class="row between switch"><span><b>Get updates automatically</b><small>Small Aquaris updates and new engines download by themselves.</small></span><input type="checkbox" id="setAutoUpdate"></label>
      <label class="row between switch"><span><b>Tell me when one is ready</b><small>A note in the corner. Aquaris never restarts by itself.</small></span><input type="checkbox" id="setUpdateNote"></label>
    </div>
    <div class="upd-safe"><span class="upd-lock">${icon("lock")}</span><p><b>Every update is checked.</b> Updates come only from Aquaris's own page on GitHub and are signed when they're built. Aquaris won't put in one it can't check, and if an update ever stops Aquaris starting, it goes back to the last one that worked.</p></div>
    <div class="upd-hist"></div></section>`;
}
function wireUpdatesSettings(page) {
  const sec = page.querySelector(".upd-sec");
  if (!sec) return;
  const auto = sec.querySelector("#setAutoUpdate"), note = sec.querySelector("#setUpdateNote");
  auto.addEventListener("change", () => { save({ aquarisAutoUpdate: auto.checked }); draw(); if (auto.checked) checkUpdates(); });
  note.addEventListener("change", () => save({ aquarisUpdateNote: note.checked }));
  const draw = async () => {
    if (!sec.isConnected) return updRedraws.delete(draw);
    auto.checked = settings.aquarisAutoUpdate !== false;
    note.checked = settings.aquarisUpdateNote !== false;
    const engine = await engineVersion();
    const hero = sec.querySelector(".upd-hero");
    const ago = upd.checked ? timeAgo(upd.checked) : "not yet";
    const off = settings.aquarisAutoUpdate === false;
    let ic = "", title = "", words = "", btns = "";
    const eng = upd.engine;
    if (upd.state === "getting") {
      ic = "busy"; title = `Getting Aquaris ${upd.version}…`;
      const pct = upd.size ? Math.round((upd.got / upd.size) * 100) : 0;
      words = `Keep going: it downloads in the background.</small><span class="upd-bar"><i style="width:${pct}%"></i></span><small class="upd-num">${(upd.got / 1e6).toFixed(1)} MB of ${(upd.size / 1e6).toFixed(1)} MB`;
    } else if (upd.state === "ready") {
      ic = "ok"; title = `Aquaris ${upd.version} is ready`;
      words = `A small update (${(upd.size / 1e6).toFixed(1)} MB). It goes in next time Aquaris starts, or now: Aquaris restarts in a few seconds and your windows come back where they were.`;
      btns = `<button class="btn" data-u="later">Later</button><button class="btn primary" data-u="now">Restart Aquaris now</button>`;
    } else if (eng?.ready) {
      ic = "ok engine"; title = `A new engine is ready: Aeris ${eng.version}`;
      words = "The engine is the part that shows websites. This one is bigger. It installs when you restart or shut down, and takes about a minute.";
      btns = `<button class="btn" data-u="later">Later</button><button class="btn primary" data-u="engine">Restart to update</button>`;
    } else if (eng && !eng.windows) {
      ic = "ok engine"; title = `A new engine is out: Aeris ${eng.version}`;
      words = "Download it from Aeris's page and install it over this one. Aquaris and your things stay as they are.";
      btns = `<button class="btn primary" data-u="page">Get it</button>`;
    } else if (off) {
      ic = "paused"; title = "Automatic updates are off";
      words = `Aquaris only looks for updates when you press Check now. Aquaris ${AQUARIS_RELEASE} · Aeris engine ${engine}`;
      btns = `<button class="btn" data-u="check">Check now</button>`;
    } else {
      ic = upd.state === "checking" ? "busy" : upd.state === "error" ? "paused" : "";
      title = upd.state === "checking" ? "Looking for updates…" : upd.state === "error" ? "Couldn't check for updates" : "Aquaris is up to date";
      words = upd.state === "error" ? esc(upd.error) + " It tries again later." : `Aquaris ${AQUARIS_RELEASE} · Aeris engine ${engine} · Checked ${ago}`;
      if (upd.waiting) words += `<br>Aquaris ${esc(upd.waiting.version)} is out and waits for engine ${esc(upd.waiting.engine)}.`;
      if (eng && !eng.ready) words += `<br>A new engine (Aeris ${esc(eng.version)}) is downloading.`;
      btns = `<button class="btn" data-u="check"${upd.state === "checking" ? " disabled" : ""}>Check now</button>`;
    }
    setHTML(hero, `<span class="upd-ic ${ic}"></span><div><b></b><small>${words}</small></div>${btns}`);
    hero.querySelector("b").textContent = title;
    hero.classList.toggle("ready", /ok/.test(ic));
    // what's new in a ready update
    const nw = sec.querySelector(".upd-new");
    nw.hidden = upd.state !== "ready" || !upd.notes.length;
    if (!nw.hidden) setHTML(nw, `<h4>What's new in Aquaris ${esc(upd.version)}</h4>` + upd.notes.slice(0, 6).map(n => `<div><span class="upd-pill">${icon(n[0] || "star")}</span><span><b>${esc(n[1])}</b><small>${esc(n[2] || "")}</small></span></div>`).join(""));
    const hist = settings.aquarisUpdateHistory || [];
    const h = sec.querySelector(".upd-hist");
    h.hidden = !hist.length;
    setHTML(h, `<h4>Past updates</h4>` + hist.map(x => `<div><b>${esc(x.v)}</b><span>${esc(x.what || "Fixes and new things")}</span><em>${new Date(x.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</em></div>`).join(""));
  };
  sec.addEventListener("click", e => {
    const u = e.target.closest("[data-u]")?.dataset.u;
    if (u === "check") checkUpdates(true);
    if (u === "now") restartForUpdate(false);
    if (u === "engine") restartForUpdate(true);
    if (u === "page" && upd.engine?.url) openInAerisOrApp(upd.engine.url);
    if (u === "later") $("#updNote")?.remove();
  });
  updRedraws.add(draw);
  draw();
}
// (esc comes from welcome.js, loaded before this file)
function timeAgo(t) {
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} minute${m === 1 ? "" : "s"} ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} hour${h === 1 ? "" : "s"} ago` : new Date(t).toLocaleDateString();
}
function openInAerisOrApp(url) {
  if (typeof openInAeris === "function") return openInAeris([url]);
  window.open(url, "_blank");
}

// ----- Start-up: say it's fine, then look now and every 6 hours -----
if (inChrome) (async () => {
  for (let i = 0; i < 120 && !document.body.dataset.account; i++) await new Promise(r => setTimeout(r, 250));
  setTimeout(() => updStarted().catch(() => {}), 15000);   // fifteen seconds up and running = this version works
  const st = await readUpdState();
  if (st.ready?.aquaris && verNewer(st.ready.aquaris, AQUARIS_RELEASE)) Object.assign(upd, { state: "ready", version: st.ready.aquaris, notes: st.ready.notes || [], size: st.ready.size || 0 });
  // (test copies never look on GitHub by themselves)
  const tick = () => { if (settings.aquarisAutoUpdate !== false && !Services.prefs.getBoolPref("aeris.aquaris.testKeepWindows", false)) checkUpdates(); };
  setTimeout(tick, 60000);
  setInterval(tick, UPDATE_EVERY);
})();

// (for checks and the console)
Object.assign(window, { upd, updDraw });
