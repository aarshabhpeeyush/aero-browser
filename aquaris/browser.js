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
  launchMeridian(urls).catch(e => { toast({ title: "Meridian", body: e.message + " Opening Aeris instead." }); _openInAerisBrowser(urls); });
  return null;
};
// The Meridian app starts the browser (it isn't a window inside Aquaris)
const _openAppBrowser = openApp;
openApp = function (app, ...rest) {
  if (app?.id === "meridian") { launchMeridian().catch(e => toast({ title: "Meridian", body: e.message })); return null; }
  return _openAppBrowser(app, ...rest);
};

// ----- Settings: the "Web browser" part -----
function browserSettingsSection() {
  return `<section class="computer-only"><h3>Web browser</h3>
    <p class="hint">Where links and web searches open. Aeris is built into Aquaris; Meridian is installed on its own.</p>
    <div class="seg" id="setBrowser"><button data-v="aeris">Aeris</button><button data-v="meridian">Meridian</button></div>
    <div class="row between" id="meridianRow"><span class="hint" id="meridianWhere">…</span><button class="btn" id="meridianPick">Find Meridian…</button></div></section>`;
}
function wireBrowserSettings(page) {
  const seg = page.querySelector("#setBrowser");
  if (!seg) return;
  const show = async () => {
    seg.querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.v === (settings.aquarisBrowser || "aeris")));
    const p = await meridianPath();
    page.querySelector("#meridianWhere").textContent = p ? `Meridian: ${p}` : "Meridian isn't found yet. Install it, or press Find Meridian and pick meridian.exe.";
  };
  seg.addEventListener("click", async e => {
    const v = e.target.closest("[data-v]")?.dataset.v;
    if (!v) return;
    if (v === "meridian" && !(await meridianPath())) toast({ title: "Meridian", body: "Pick meridian.exe first (Find Meridian…)." });
    await save({ aquarisBrowser: v });
    drawIcons(); drawDock(); show();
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
