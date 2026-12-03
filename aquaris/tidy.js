// ================= Tidy: the task manager's cleaner =================
// In the task manager (click the memory meter): "Tidy up" looks for things that only take space or
// memory, shows how much each one is, and cleans the ones you tick. Nothing is cleaned without you
// pressing Clean, and anything that can't be got back is named in the question first.
//   Web cache          saved copies of websites (they're downloaded again when needed)
//   Temporary files    files programs left in the temp folder over a day ago
//   Recycle Bin        things you already deleted (emptying it is for good)
//   Old installers     setup files in Downloads older than a month (moved to the Recycle Bin)
//   Memory             apps you aren't using nap (they wake up when you open them)

const TIDY_INSTALLERS = /\.(exe|msi|msix|dmg|pkg|deb|rpm|appimage|zip|7z|rar|iso)$/i;
let tidyFound = null, tidyBusy = false;
const tidyPick = { cache: true, temp: true, bin: false, installers: false, memory: true };

// The size of a folder and everything in it (gives up after a few seconds on huge folders)
async function folderSize(path, { olderThan = 0, until = performance.now() + 4000 } = {}) {
  let bytes = 0, files = 0;
  const walk = async (p, depth) => {
    if (performance.now() > until || depth > 12) return;
    for (const child of await IOUtils.getChildren(p, { ignoreAbsent: true }).catch(() => [])) {
      const st = await IOUtils.stat(child).catch(() => null);
      if (!st) continue;
      if (st.type === "directory") await walk(child, depth + 1);
      else if (!olderThan || st.lastModified < olderThan) { bytes += st.size; files++; }
    }
  };
  await walk(path, 0);
  return { bytes, files };
}
const tempDir = () => { try { return Services.dirsvc.get("TmpD", Ci.nsIFile).path; } catch { return ""; } };
const downloadsDir = () => { for (const k of ["DfltDwnld", "XDGDwnld"]) { try { return Services.dirsvc.get(k, Ci.nsIFile).path; } catch {} } return ""; };
const bytes = n => (n >= 1073741824 ? (n / 1073741824).toFixed(1) + " GB" : n >= 1048576 ? Math.round(n / 1048576) + " MB" : n >= 1024 ? Math.round(n / 1024) + " KB" : n + " bytes");

async function tidyScan() {
  const found = [];
  const dayAgo = Date.now() - 86400000, monthAgo = Date.now() - 30 * 86400000;
  // Web cache
  const cache = await new Promise(resolve => {
    try { Services.cache2.asyncGetDiskConsumption({ onNetworkCacheDiskConsumption: b => resolve(b), QueryInterface: ChromeUtils.generateQI(["nsICacheStorageConsumptionObserver", "nsISupportsWeakReference"]) }); }
    catch { resolve(0); }
  });
  found.push({ id: "cache", name: "Web cache", about: "Saved copies of websites. They download again when needed.", bytes: cache, forGood: false });
  // Temporary files (top-level things in the temp folder last changed over a day ago)
  const tmp = tempDir();
  if (tmp) {
    const old = [];
    for (const child of await IOUtils.getChildren(tmp, { ignoreAbsent: true }).catch(() => [])) {
      const st = await IOUtils.stat(child).catch(() => null);
      if (st && st.lastModified < dayAgo) old.push({ path: child, dir: st.type === "directory", size: st.size });
    }
    let total = 0;
    const until = performance.now() + 4000;
    for (const o of old) total += o.dir ? (await folderSize(o.path, { until })).bytes : o.size;
    found.push({ id: "temp", name: "Temporary files", about: "Left in the temp folder by programs, over a day ago.", bytes: total, paths: old.map(o => o.path), forGood: true });
  }
  // Recycle Bin
  const bin = await tidyBin("size").catch(() => null);
  if (bin) found.push({ id: "bin", name: onWindows ? "Recycle Bin" : "Trash", about: `${bin.count} thing${bin.count === 1 ? "" : "s"} you already deleted.`, bytes: bin.bytes, forGood: true });
  // Old installers in Downloads
  const dl = downloadsDir();
  if (dl) {
    const olds = [];
    for (const child of await IOUtils.getChildren(dl, { ignoreAbsent: true }).catch(() => [])) {
      if (!TIDY_INSTALLERS.test(child)) continue;
      const st = await IOUtils.stat(child).catch(() => null);
      if (st && st.type === "regular" && st.lastModified < monthAgo) olds.push({ path: child, size: st.size });
    }
    found.push({ id: "installers", name: "Old installers", about: olds.length ? `${olds.length} setup file${olds.length === 1 ? "" : "s"} in Downloads, over a month old.` : "None in Downloads.", bytes: olds.reduce((s, o) => s + o.size, 0), paths: olds.map(o => o.path), forGood: false });
  }
  // Memory: apps you aren't using
  const idle = wins.filter(canNap);
  found.push({ id: "memory", name: "Apps you aren't using", about: idle.length ? idle.map(w => w.app.name).slice(0, 4).join(", ") + (idle.length > 4 ? "…" : "") + " can nap." : "Nothing to nap right now.", mem: idle.reduce((s, w) => s + (w.mem || 0), 0), wins: idle });
  return found;
}

// The Recycle Bin / Trash: its size, or empty it
async function tidyBin(what) {
  if (onWindows) return system(what === "size" ? "binSize" : "emptyBin");
  if (onLinux) {
    const trash = PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, ".local", "share", "Trash");
    if (what === "size") {
      const files = PathUtils.join(trash, "files");
      const count = (await IOUtils.getChildren(files, { ignoreAbsent: true }).catch(() => [])).length;
      return { count, bytes: (await folderSize(files)).bytes };
    }
    return run("gio", ["trash", "--empty"]);
  }
  throw new Error("Not on this computer");
}

async function tidyClean(box) {
  const chosen = tidyFound.filter(f => tidyPick[f.id] && (f.bytes || f.wins?.length));
  if (!chosen.length) return;
  const forGood = chosen.filter(f => f.forGood).map(f => f.name.toLowerCase());
  const total = chosen.reduce((s, f) => s + (f.bytes || 0), 0);
  const ok = await tidyAsk(box, `Clean ${total ? bytes(total) : "up"}?`,
    forGood.length ? `${forGood.join(" and ").replace(/^./, c => c.toUpperCase())} can't be got back afterwards.` : "Everything here can be got back or comes back by itself.");
  if (!ok) return;
  tidyBusy = true;
  drawTidy(box, "Cleaning…");
  let freed = 0;
  for (const f of chosen) {
    try {
      if (f.id === "cache") { Services.cache2.clear(); freed += f.bytes; }
      if (f.id === "temp") {
        for (const p of f.paths) { try { await IOUtils.remove(p, { recursive: true, ignoreAbsent: true }); } catch {} }   // ones in use stay
        freed += f.bytes;
      }
      if (f.id === "bin") { await tidyBin("empty"); freed += f.bytes; }
      if (f.id === "installers") {
        for (const p of f.paths) { try { onWindows ? await system("recycle", { path: p }) : onLinux ? await run("gio", ["trash", p]) : null; } catch {} }
        freed += f.bytes;
      }
      if (f.id === "memory") f.wins.filter(canNap).forEach(w => nap(w));
    } catch (err) { console.warn("Tidy:", f.id, err); }
  }
  tidyBusy = false;
  tidyFound = null;
  drawTidy(box, freed ? `Done. About ${bytes(freed)} freed.` : "Done.");
  setTimeout(updateRam, 800);
}
// A question inside the task manager
function tidyAsk(box, title, text) {
  return new Promise(resolve => {
    const q = html("div", "tidy-ask");
    q.append(html("b", "", title), html("small", "", text));
    const row = html("div", "tidy-ask-row");
    const no = html("button", "mx-btn", "Cancel"), yes = html("button", "mx-btn primary", "Clean");
    no.addEventListener("click", () => { q.remove(); resolve(false); });
    yes.addEventListener("click", () => { q.remove(); resolve(true); });
    row.append(no, yes);
    q.append(row);
    box.append(q);
  });
}

function drawTidy(box, note = "") {
  box.textContent = "";
  const head = html("div", "tidy-head");
  head.append(html("b", "", "Tidy up"));
  const go = html("button", "mx-btn" + (tidyFound ? " primary" : ""), tidyFound ? "Clean" : "Look for clutter");
  go.disabled = tidyBusy;
  go.addEventListener("click", async () => {
    if (tidyFound) return tidyClean(box);
    tidyBusy = true;
    drawTidy(box, "Looking…");
    try { tidyFound = await tidyScan(); } catch (err) { tidyFound = null; note = err.message; }
    tidyBusy = false;
    drawTidy(box);
  });
  head.append(go);
  box.append(head);
  if (note) box.append(html("small", "tidy-note", note));
  if (!tidyFound) { if (!note) box.append(html("small", "tidy-note", "Finds old temporary files, the web cache, the Recycle Bin, old installers and apps you aren't using.")); return; }
  for (const f of tidyFound) {
    const row = html("label", "tidy-row");
    const tick = html("input", "mx-check");
    tick.type = "checkbox";
    tick.disabled = !(f.bytes || f.wins?.length);
    tick.checked = !!tidyPick[f.id] && !tick.disabled;   // nothing there: nothing to tick
    tick.addEventListener("change", () => { tidyPick[f.id] = tick.checked; drawTidy(box); });
    const words = html("span", "tidy-words");
    words.append(html("b", "", f.name), html("small", "", f.about));
    row.append(tick, words, html("span", "tidy-size", f.id === "memory" ? (f.mem ? "≈ " + mb(f.mem) : "–") : f.bytes ? bytes(f.bytes) : "–"));
    box.append(row);
  }
  const total = tidyFound.filter(f => tidyPick[f.id] && (f.bytes || f.wins?.length)).reduce((s, f) => s + (f.bytes || 0), 0);
  go.textContent = total ? `Clean ${bytes(total)}` : "Clean";
}

// In the task manager, under the limiters
if (inChrome) {
  const tidyBox = html("div", "tidy");
  $("#tasks").append(tidyBox);
  drawTidy(tidyBox);
}
