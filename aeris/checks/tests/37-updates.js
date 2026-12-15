// Small Aquaris updates: a signed package is found, checked, downloaded and unpacked; a badly signed
// or changed one is refused; the files load in place of the built-in ones; Settings → Updates shows it.
// Everything is local: the check makes its own key and a fake "Aquaris 9.9.9" in a temp folder.
await closeAll();
const { FileUtils } = ChromeUtils.importESModule("resource://gre/modules/FileUtils.sys.mjs");
const crypto = globalThis.crypto || W.crypto;
const feed = PathUtils.join(PathUtils.tempDir, "aquaris-update-check");
const updates = PathUtils.join(PathUtils.profileDir, "aquaris-updates");
const prefs = Services.prefs;
const hadState = await IOUtils.readJSON(PathUtils.join(updates, "state.json")).catch(() => ({}));
check(!hadState.ready, "The test profile already has an update waiting; the check needs a clean one");
const fileUrl = p => Services.io.newFileURI(new FileUtils.File(p)).spec;
const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
async function makePackage(version, { badSig = false, badZip = false } = {}) {
  const src = PathUtils.join(feed, "src-" + version);
  await IOUtils.makeDirectory(PathUtils.join(src, "sub"), { createAncestors: true, ignoreExisting: true });
  await IOUtils.writeUTF8(PathUtils.join(src, "index.html"), "<!DOCTYPE html><title>Aquaris " + version + "</title>");
  await IOUtils.writeUTF8(PathUtils.join(src, "tour.js"), `const AQUARIS_RELEASE = "${version}"; // FROM THE UPDATE`);
  await IOUtils.writeUTF8(PathUtils.join(src, "sub", "new-file.js"), "// a brand new file");
  const zipPath = PathUtils.join(feed, `aquaris-update-${version}.zip`);
  const zw = Cc["@mozilla.org/zipwriter;1"].createInstance(Ci.nsIZipWriter);
  zw.open(new FileUtils.File(zipPath), 0x04 | 0x08 | 0x20);
  for (const name of ["index.html", "tour.js", "sub/new-file.js"]) zw.addEntryFile(name, Ci.nsIZipWriter.COMPRESSION_DEFAULT, new FileUtils.File(PathUtils.join(src, ...name.split("/"))), false);
  zw.close();
  let zip = await IOUtils.read(zipPath);
  const sha = [...new Uint8Array(await crypto.subtle.digest("SHA-256", zip))].map(b => b.toString(16).padStart(2, "0")).join("");
  if (badZip) { zip = zip.slice(); zip[zip.length - 30] ^= 0xff; await IOUtils.write(zipPath, zip); }
  const info = { aquaris: version, minEngine: "0.0.1", zip: `aquaris-update-${version}.zip`, size: zip.length, sha256: sha, files: 3, notes: [["star", "A test update", "Made by the check."]] };
  const json = enc.encode(JSON.stringify(info, null, 2));
  await IOUtils.write(PathUtils.join(feed, `aquaris-update-${version}.json`), json);
  const signWith = badSig ? (await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"])).privateKey : keys.privateKey;
  await IOUtils.writeUTF8(PathUtils.join(feed, `aquaris-update-${version}.json.sig`), b64(await crypto.subtle.sign({ name: "Ed25519" }, signWith, json)));
  return { tag_name: "aquaris-" + version, draft: false, prerelease: false, html_url: "", assets: ["zip", "json", "json.sig"].map(x => ({ name: `aquaris-update-${version}.${x}`, browser_download_url: fileUrl(PathUtils.join(feed, `aquaris-update-${version}.${x}`)) })) };
}
const keys = await crypto.subtle.generateKey({ name: "Ed25519" }, true, ["sign", "verify"]);
const before = { aquarisUpdateHistory: T.settings.aquarisUpdateHistory || [] };
try {
  await IOUtils.remove(feed, { recursive: true, ignoreAbsent: true });
  await IOUtils.makeDirectory(feed, { createAncestors: true });
  prefs.setStringPref("aeris.aquaris.testUpdateFeed", feed);
  prefs.setStringPref("aeris.aquaris.testUpdateKey", b64(await crypto.subtle.exportKey("raw", keys.publicKey)));
  const feedWith = list => IOUtils.writeUTF8(PathUtils.join(feed, "releases.json"), JSON.stringify(list));

  // nothing newer → up to date
  await feedWith([{ tag_name: "aquaris-1.0.0", draft: false, prerelease: false, assets: [] }]);
  await W.checkUpdates(true); await wait(200);
  check(W.upd.state === "latest", "With nothing newer it didn't say up to date: " + W.upd.state + " " + W.upd.error);

  // signed by someone else → refused, nothing unpacked
  await feedWith([await makePackage("9.9.7", { badSig: true })]);
  await W.checkUpdates(); await wait(200);
  check(W.upd.state === "error" && /signed/.test(W.upd.error) && !(await IOUtils.exists(PathUtils.join(updates, "9.9.7"))), "A wrongly signed update wasn't refused: " + W.upd.state + " " + W.upd.error);

  // changed after signing → refused
  await feedWith([await makePackage("9.9.8", { badZip: true })]);
  await W.checkUpdates(); await wait(200);
  check(W.upd.state === "error" && /match/.test(W.upd.error) && !(await IOUtils.exists(PathUtils.join(updates, "9.9.8"))), "A changed download wasn't refused: " + W.upd.state + " " + W.upd.error);

  // a good one → downloaded, unpacked, ready, and the note shows
  await feedWith([await makePackage("9.9.9")]);
  await W.checkUpdates(); await wait(300);
  check(W.upd.state === "ready" && W.upd.version === "9.9.9", "A good update didn't get ready: " + W.upd.state + " " + W.upd.error);
  const st = await IOUtils.readJSON(PathUtils.join(updates, "state.json"));
  check(st.ready?.aquaris === "9.9.9" && st.ready.files.length === 3 && await IOUtils.exists(PathUtils.join(updates, "9.9.9", "sub", "new-file.js")), "The update wasn't unpacked with its list of files");
  check(doc.querySelector("#updNote"), "No note in the corner when the update was ready");
  await shot("37-updates-note");

  // Settings → Updates shows it ready, with what's new
  W.openSettingsAt("Updates"); await wait(1200);
  const sec = doc.querySelector(".win .upd-sec");
  check(sec && !sec.hidden && /9\.9\.9 is ready/.test(sec.querySelector(".upd-hero b")?.textContent || ""), "Settings → Updates doesn't show the ready update");
  check(sec?.querySelector(".upd-new:not([hidden])") && sec.querySelector('[data-u="now"]'), "No what's new or Restart button");
  await shot("37-updates-settings-ready");

  // the files load in place of the built-in ones (what Aeris Core does at start, with the same list)
  const base = Services.io.newFileURI(new FileUtils.File(PathUtils.join(updates, "9.9.9")));
  const reg = Cc["@mozilla.org/addons/addon-manager-startup;1"].getService(Ci.amIAddonManagerStartup)
    .registerChrome(Services.io.newURI("state.json", null, base), st.ready.files.map(f => ["override", "chrome://aquaris/content/aquaris/" + encodeURI(f), encodeURI(f)]));
  const text = async u => (await (await W.fetch(u)).text());
  check(/FROM THE UPDATE/.test(await text("chrome://aquaris/content/aquaris/tour.js")) && /brand new/.test(await text("chrome://aquaris/content/aquaris/sub/new-file.js")), "The update's files don't load in place of the built-in ones");
  reg.destruct?.();
  check(!/FROM THE UPDATE/.test(await text("chrome://aquaris/content/aquaris/tour.js")), "Taking the update away didn't bring the built-in files back");

  // a start that reached "all fine" resets the tries and notes the update
  await IOUtils.writeJSON(PathUtils.join(updates, "state.json"), { ...st, using: "9.9.9", tries: 1 });
  await W.updStarted(); await wait(200);
  const after = await IOUtils.readJSON(PathUtils.join(updates, "state.json"));
  check(after.tries === 0 && (T.settings.aquarisUpdateHistory || []).some(h => h.v === "9.9.9"), "Starting fine didn't reset the tries or add it to Past updates");

  // turned off: the page says so
  await W.save(C({ aquarisAutoUpdate: false })); W.upd.state = "latest"; W.updDraw(); await wait(400);
  check(/off/.test(sec.querySelector(".upd-hero b").textContent), "Turning automatic updates off didn't show on the page");
  await shot("37-updates-settings-off");
} finally {
  prefs.clearUserPref("aeris.aquaris.testUpdateFeed");
  prefs.clearUserPref("aeris.aquaris.testUpdateKey");
  await W.save(C({ aquarisAutoUpdate: true, ...before }));
  Object.assign(W.upd, { state: "idle", version: "", error: "" });
  doc.querySelector("#updNote")?.remove();
  await IOUtils.remove(updates, { recursive: true, ignoreAbsent: true });
  await IOUtils.remove(feed, { recursive: true, ignoreAbsent: true });
  await closeAll();
}
