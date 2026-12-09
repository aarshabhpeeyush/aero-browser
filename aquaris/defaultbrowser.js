// ======================================================================================
// ================================ DEFAULT BROWSER =======================================
// ======================================================================================
// Aquaris can be the computer's default browser: a link clicked in another program (Discord, an
// email, a PDF) opens inside Aquaris, in Aerlite (Aeris inside Aquaris) or MeridiLite (Meridian
// inside Aquaris), whichever you pick.
//  - Windows: Aquaris is registered as a browser for you (your own part of the registry, HKCU), then
//    Windows' Default apps page opens. Windows only lets *you* choose the default, so you click it there.
//  - Linux: a small .desktop file is made and xdg-settings makes it the default.
// How a link gets here: Windows starts Aeris with Aquaris's profile and the link; the running
// Aquaris gets it (that's why Aquaris must be started normally, without -no-remote) and the
// window it would have opened is caught and handed to openOutsideLinks.

DEFAULTS.aquarisLinksIn = "aerlite";   // (old: now the default browser above decides)
DEFAULTS.aquarisLinksMoved = false;
const AQ_PROGID = "AquarisURL", AQ_CLIENT = "Aquaris";

function openOutsideLinks(urls) {
  urls = [].concat(urls).filter(Boolean);
  if (!inChrome || !urls.length) return openInAeris(urls);
  window.focus();
  closeOverlays();
  if (settings.aquarisBrowser === "meridian") for (const u of urls) openInMeridianTab(u);
  else for (const u of urls) openInAerisTab(u);
  return null;
}
// Pages from outside Aquaris (the add-on calls Aquaris.openInAeris for them)
window.Aquaris.openInAeris = urls => openOutsideLinks(urls);

// ----- Windows: registering Aquaris as a browser -----
const regKey = () => Cc["@mozilla.org/windows-registry-key;1"].createInstance(Ci.nsIWindowsRegKey);
function regWrite(path, values) {
  const k = regKey();
  k.create(k.ROOT_KEY_CURRENT_USER, path, k.ACCESS_WRITE);
  try { for (const [name, v] of Object.entries(values)) k.writeStringValue(name, v); } finally { k.close(); }
}
function regRead(path, name) {
  const k = regKey();
  try { k.open(k.ROOT_KEY_CURRENT_USER, path, k.ACCESS_READ); } catch { return ""; }
  try { return k.hasValue(name) ? k.readStringValue(name) : ""; } catch { return ""; } finally { k.close(); }
}
function regRemove(parent, child) {
  const k = regKey();
  try { k.open(k.ROOT_KEY_CURRENT_USER, parent, k.ACCESS_ALL); } catch { return; }
  const wipe = key => { while (key.childCount) { const name = key.getChildName(0), c = key.openChild(name, key.ACCESS_ALL); wipe(c); c.close(); key.removeChild(name); } };
  try { if (k.hasChild(child)) { const c = k.openChild(child, k.ACCESS_ALL); wipe(c); c.close(); k.removeChild(child); } } catch {} finally { k.close(); }
}
const aqExe = () => Services.dirsvc.get("XREExeF", Ci.nsIFile).path;
const aqOpen = () => `"${aqExe()}" -profile "${PathUtils.profileDir}" -osint -url "%1"`;
function registerAquarisBrowser() {
  const exe = aqExe(), iconRef = `"${exe}",0`;
  const client = `Software\\Clients\\StartMenuInternet\\${AQ_CLIENT}`;
  regWrite(`Software\\Classes\\${AQ_PROGID}`, { "": "Aquaris link", "URL Protocol": "", FriendlyTypeName: "Aquaris link" });
  regWrite(`Software\\Classes\\${AQ_PROGID}\\DefaultIcon`, { "": iconRef });
  regWrite(`Software\\Classes\\${AQ_PROGID}\\shell\\open\\command`, { "": aqOpen() });
  regWrite(client, { "": "Aquaris" });
  regWrite(`${client}\\DefaultIcon`, { "": iconRef });
  regWrite(`${client}\\shell\\open\\command`, { "": `"${exe}" -profile "${PathUtils.profileDir}"` });
  regWrite(`${client}\\Capabilities`, { ApplicationName: "Aquaris", ApplicationDescription: "Open links inside Aquaris, in Aerlite or MeridiLite", ApplicationIcon: iconRef });
  regWrite(`${client}\\Capabilities\\URLAssociations`, { http: AQ_PROGID, https: AQ_PROGID });
  regWrite(`${client}\\Capabilities\\FileAssociations`, { ".htm": AQ_PROGID, ".html": AQ_PROGID });
  regWrite(`${client}\\Capabilities\\StartMenu`, { StartMenuInternet: AQ_CLIENT });
  regWrite("Software\\RegisteredApplications", { Aquaris: `${client}\\Capabilities` });
}
function unregisterAquarisBrowser() {
  regRemove("Software\\Classes", AQ_PROGID);
  regRemove("Software\\Clients\\StartMenuInternet", AQ_CLIENT);
  const k = regKey();
  try { k.open(k.ROOT_KEY_CURRENT_USER, "Software\\RegisteredApplications", k.ACCESS_ALL); if (k.hasValue("Aquaris")) k.removeValue("Aquaris"); k.close(); } catch {}
}
const aquarisIsDefaultWin = () => regRead("Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\https\\UserChoice", "ProgId") === AQ_PROGID;
const aquarisRegistered = () => !!regRead("Software\\RegisteredApplications", "Aquaris");

// ----- Linux: a .desktop file and xdg-settings -----
const LINUX_DESKTOP = "aquaris-links.desktop";
const linuxDesktopPath = () => PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, ".local", "share", "applications", LINUX_DESKTOP);
async function makeAquarisDefaultLinux() {
  const q = s => `"${String(s).replace(/(["`$\\])/g, "\\$1")}"`;
  await IOUtils.makeDirectory(PathUtils.parent(linuxDesktopPath()), { createAncestors: true });
  await IOUtils.writeUTF8(linuxDesktopPath(), `[Desktop Entry]\nType=Application\nName=Aquaris\nComment=Open links inside Aquaris\nExec=${q(aqExe())} -profile ${q(PathUtils.profileDir)} %u\nMimeType=x-scheme-handler/http;x-scheme-handler/https;text/html;\nNoDisplay=true\n`);
  await run("xdg-settings", ["set", "default-web-browser", LINUX_DESKTOP]);
}
async function aquarisIsDefaultLinux() {
  try { return (await run("xdg-settings", ["get", "default-web-browser"])).trim() === LINUX_DESKTOP; } catch { return false; }
}

async function makeAquarisDefault() {
  if (onWindows) {
    registerAquarisBrowser();
    // Windows' own Default apps page, open at Aquaris: you pick it there (apps aren't allowed to)
    const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
    f.initWithPath(PathUtils.join(Services.dirsvc.get("WinD", Ci.nsIFile).path, "explorer.exe"));
    const p = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
    p.init(f);
    p.runwAsync([`ms-settings:defaultapps?registeredAppUser=${AQ_CLIENT}`], 1);
    toast({ title: "Default browser", body: 'Windows\' Default apps page is open at Aquaris. Press "Set default" there.' });
  } else if (onLinux) {
    await makeAquarisDefaultLinux();
    toast({ title: "Default browser", body: "Links from other apps now open in Aquaris." });
  }
}

// ----- Settings → Web browser -----
const _browserSettingsSectionDB = browserSettingsSection;
browserSettingsSection = function () {
  const extra = `<div class="computer-only" id="dbBox"><h4>Links from other programs</h4>
    <div class="row between"><span class="hint" id="dbState">…</span><span><button class="btn" id="dbMake">Make Aquaris my default browser</button> <button class="btn" id="dbUndo" hidden>Stop</button></span></div>
    <p class="hint">Then a link you click in Discord, an email or a document opens inside Aquaris, in your default browser (Aerlite or MeridiLite, above). Aquaris needs to be open (started from its own shortcut) to catch it.</p></div>`;
  return _browserSettingsSectionDB().replace(/<\/section>\s*$/, extra + "</section>");
};
const _wireBrowserSettingsDB = wireBrowserSettings;
wireBrowserSettings = function (page) {
  _wireBrowserSettingsDB(page);
  const box = page.querySelector("#dbBox");
  if (!box) return;
  if (!onWindows && !onLinux) { box.querySelector("#dbMake").disabled = true; box.querySelector("#dbState").textContent = "On a Mac, pick the default browser in System Settings → Desktop & Dock."; }
  const show = async () => {
    if (!onWindows && !onLinux) return;
    const isDefault = onWindows ? aquarisIsDefaultWin() : await aquarisIsDefaultLinux();
    const registered = onWindows ? aquarisRegistered() : await IOUtils.exists(linuxDesktopPath()).catch(() => false);
    box.querySelector("#dbState").textContent = isDefault ? "✓ Aquaris is your default browser." : registered ? "Aquaris is set up as a browser, but isn't the default yet." : "Aquaris isn't your default browser.";
    box.querySelector("#dbMake").textContent = isDefault ? "Open Default apps" : "Make Aquaris my default browser";
    box.querySelector("#dbUndo").hidden = !registered;
  };
  box.querySelector("#dbMake").addEventListener("click", () => makeAquarisDefault().catch(e => toast({ title: "Default browser", body: e.message || String(e) })).then(() => setTimeout(show, 800)));
  box.querySelector("#dbUndo").addEventListener("click", async () => {
    if (onWindows) unregisterAquarisBrowser();
    else await IOUtils.remove(linuxDesktopPath(), { ignoreAbsent: true });
    toast({ title: "Default browser", body: onWindows ? "Aquaris isn't offered as a browser any more. Pick another default in Windows' Default apps." : "Taken out. Pick another default browser in your system settings." });
    show();
  });
  // Coming back from Windows' page: show whether it worked
  addEventListener("focus", () => { if (page.isConnected) show(); });
  show();
};
