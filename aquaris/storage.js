// ================= Storage: what fills your drive =================
// Opened from Tidy in the task manager ("See what fills your drive…"). Pick a place (your home
// folder, Downloads…) and it's measured, then shown five ways:
//   Map          every folder and file as a box, as big as the space it takes (click a folder to go in)
//   Big files    the largest files
//   Old files    big files nobody has changed in over a year
//   Duplicates   the same file kept more than once (checked by its contents, not just its name)
//   App data     how much each app's website keeps on this computer, and clearing it
// Nothing is removed without asking first, and files only ever go to the Recycle Bin (or Trash).

const ST_KINDS = [
  [/\.(mp4|mkv|mov|avi|webm|m4v|wmv)$/i, "video", "#8b5cf6"],
  [/\.(png|jpe?g|gif|webp|heic|bmp|tiff?|raw|cr2|nef|psd)$/i, "picture", "#22c55e"],
  [/\.(mp3|wav|flac|m4a|aac|ogg|opus)$/i, "audio", "#ec4899"],
  [/\.(zip|7z|rar|tar|gz|iso|dmg)$/i, "archive", "#f59e0b"],
  [/\.(exe|msi|msix|appimage|deb|rpm|dll)$/i, "program", "#ef4444"],
  [/\.(pdf|docx?|xlsx?|pptx?|txt|md|csv|odt)$/i, "document", "#14b8a6"]
];
const stKind = name => ST_KINDS.find(([re]) => re.test(name)) || [null, "other", "#94a3b8"];
const stFolderColours = ["#3b82f6", "#2563eb", "#0ea5e9", "#6366f1", "#0284c7", "#4f46e5"];

// To the Recycle Bin (or the Trash)
async function stRecycle(path) {
  if (onWindows) return system("recycle", { path });
  if (onLinux) return run("gio", ["trash", path]);
  throw new Error("Not on this computer");
}

// Measure a folder and everything in it (folders in a folder are measured side by side)
async function stScan(root, onTick, stop) {
  let count = 0;
  const files = [];
  const isLink = p => { try { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(p); return f.isSymlink(); } catch { return true; } };
  const walk = async (path, up, depth) => {
    const node = { name: PathUtils.filename(path) || path, path, size: 0, kids: [], dir: true, up };
    if (stop.now || depth > 30) return node;
    let children;
    try { children = await IOUtils.getChildren(path); } catch { node.locked = true; return node; }
    const stats = await Promise.all(children.map(c => IOUtils.stat(c).catch(() => null)));
    const subdirs = [];
    children.forEach((c, i) => {
      const st = stats[i];
      if (!st) return;
      if (st.type === "directory") subdirs.push(c);
      else if (st.type === "regular") {
        const f = { name: PathUtils.filename(c), path: c, size: st.size, mod: st.lastModified, dir: false, up: node };
        node.kids.push(f);
        files.push(f);
        node.size += st.size;
      }
    });
    count += children.length;
    onTick(count, path);
    for (let i = 0; i < subdirs.length && !stop.now; i += 8) {
      const kids = await Promise.all(subdirs.slice(i, i + 8).filter(p => !isLink(p)).map(p => walk(p, node, depth + 1)));
      for (const k of kids) { node.kids.push(k); node.size += k.size; }
    }
    return node;
  };
  const tree = await walk(root, null, 0);
  return { tree, files, count };
}

// Squarified tree map: boxes as close to square as possible
function stTreemap(items, x, y, w, h) {
  const total = items.reduce((s, i) => s + i.size, 0);
  if (!total || w <= 0 || h <= 0) return [];
  const scale = (w * h) / total;
  const rest = items.map(i => ({ i, a: i.size * scale }));
  const out = [];
  const worst = (row, side) => {
    const s = row.reduce((a, n) => a + n.a, 0), mx = Math.max(...row.map(n => n.a)), mn = Math.min(...row.map(n => n.a));
    return Math.max((side * side * mx) / (s * s), (s * s) / (side * side * mn));
  };
  while (rest.length) {
    const side = Math.min(w, h), row = [rest.shift()];
    while (rest.length && worst([...row, rest[0]], side) <= worst(row, side)) row.push(rest.shift());
    const s = row.reduce((a, n) => a + n.a, 0);
    if (w >= h) {
      const cw = s / h;
      let yy = y;
      for (const n of row) { const nh = n.a / cw; out.push({ i: n.i, x, y: yy, w: cw, h: nh }); yy += nh; }
      x += cw; w -= cw;
    } else {
      const rh = s / w;
      let xx = x;
      for (const n of row) { const nw = n.a / rh; out.push({ i: n.i, x: xx, y, w: nw, h: rh }); xx += nw; }
      y += rh; h -= rh;
    }
  }
  return out;
}

// A fingerprint of a file's contents (the whole file up to 256 MB; bigger ones: the start, the middle and the end)
async function stHash(f) {
  const LIMIT = 256 * 1048576, PART = 4 * 1048576;
  let data;
  if (f.size <= LIMIT) data = await IOUtils.read(f.path);
  else {
    const parts = await Promise.all([0, Math.floor(f.size / 2), f.size - PART].map(offset => IOUtils.read(f.path, { offset, maxBytes: PART })));
    data = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let at = 0;
    for (const p of parts) { data.set(p, at); at += p.length; }
  }
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function stDuplicates(files, onTick, stop) {
  const bySize = new Map();
  for (const f of files) if (f.size >= 1048576) (bySize.get(f.size) || bySize.set(f.size, []).get(f.size)).push(f);
  const groups = [];
  const maybe = [...bySize.values()].filter(g => g.length > 1);
  let done = 0;
  for (const same of maybe) {
    if (stop.now) break;
    const byHash = new Map();
    for (const f of same) {
      try { const h = await stHash(f); (byHash.get(h) || byHash.set(h, []).get(h)).push(f); } catch {}
    }
    for (const g of byHash.values()) if (g.length > 1) groups.push(g.sort((a, b) => a.mod - b.mod));   // the oldest first: the original
    onTick(++done, maybe.length);
  }
  return groups.sort((a, b) => b[0].size * (b.length - 1) - a[0].size * (a.length - 1));
}

// How much each website keeps on this computer (its storage, not the web cache)
function stSiteUsage() {
  return new Promise(resolve => {
    try {
      Services.qms.getUsage(req => {
        const out = new Map();
        for (const r of req.result || []) {
          let host = "";
          try { host = new URL(r.origin.replace(/\^.*$/, "")).hostname; } catch { continue; }
          out.set(host, (out.get(host) || 0) + r.usage);
        }
        resolve(out);
      });
    } catch { resolve(new Map()); }
  });
}
function stClearSite(host) {
  return new Promise(resolve => {
    const flags = Ci.nsIClearDataService.CLEAR_DOM_STORAGES;
    try { Services.clearData.deleteDataFromSite(host, {}, true, flags, resolve); return; } catch {}
    try { Services.clearData.deleteDataFromBaseDomain(host, true, flags, resolve); return; } catch {}
    try { Services.clearData.deleteDataFromHost(host, true, flags, resolve); } catch { resolve(); }
  });
}

function openStorage() {
  const tidyApp = { id: "storage", name: "Storage", ui: "drive", color: "#2563eb" };
  const open = wins.find(w => w.app.id === "storage");
  if (open) return restore(open), open;
  const win = makeWindow({ app: { ...tidyApp, size: [960, 640] }, title: "Storage", kind: "own" });
  const page = html("div", "page own-storage");
  win.body.append(page);
  buildStorage(page, win);
  return win;
}

function buildStorage(page, win) {
  const home = Services.dirsvc.get("Home", Ci.nsIFile).path;
  const place = (key, fallback) => { try { return Services.dirsvc.get(key, Ci.nsIFile).path; } catch { return fallback; } };
  const PLACES = [
    ["Home folder", home],
    ["Downloads", downloadsDir() || PathUtils.join(home, "Downloads")],
    ["Documents", place(onWindows ? "Docs" : "XDGDocs", PathUtils.join(home, "Documents"))],
    ["Desktop", place("Desk", PathUtils.join(home, "Desktop"))],
    ["Pictures", place(onWindows ? "Pict" : "XDGPict", PathUtils.join(home, "Pictures"))],
    ["Videos", place(onWindows ? "Vids" : "XDGVids", PathUtils.join(home, "Videos"))]
  ];
  const S = { root: PLACES[1][1], tab: "map", result: null, at: null, stop: { now: false }, busy: "", dupes: null, picked: new Set(), sites: null };
  setHTML(page, `<div class="st mx-split">
    <aside class="mx-side st-side"><small class="mx-side-h">Look in</small><div class="st-places"></div>
      <label class="mx-field st-path"><input placeholder="Or type a folder's address" spellcheck="false"></label>
      <button class="mx-btn primary st-go">Measure</button>
      <small class="mx-side-h">Show</small><div class="st-tabs"></div></aside>
    <main class="st-main"><header class="mx-toolbar st-top"><b class="st-title"></b><span class="st-sum"></span></header>
      <div class="st-body mx-pane"></div>
      <footer class="st-foot" hidden><span class="st-picked"></span><button class="mx-btn st-clear">Untick all</button><button class="mx-btn primary st-bin"></button></footer></main></div>`);
  const $p = s => page.querySelector(s);
  const body = $p(".st-body");
  const TABS = [["map", "Map", "grid"], ["big", "Big files", "file"], ["old", "Old files", "clock"], ["dupes", "Duplicates", "copy"], ["apps", "App data", "box"]];

  function drawSide() {
    const places = $p(".st-places");
    places.textContent = "";
    for (const [name, path] of PLACES) {
      const b = html("button", "mx-item" + (S.root === path ? " on" : ""));
      setHTML(b, icon(path === home ? "home" : "folder"));
      b.append(html("span", "", name));
      b.title = path;
      b.addEventListener("click", () => { S.root = path; $p(".st-path input").value = ""; drawSide(); measure(); });
      places.append(b);
    }
    const tabs = $p(".st-tabs");
    tabs.textContent = "";
    for (const [id, name, ic] of TABS) {
      const b = html("button", "mx-item" + (S.tab === id ? " on" : ""));
      setHTML(b, icon(ic));
      b.append(html("span", "", name));
      b.addEventListener("click", () => { S.tab = id; S.picked.clear(); drawSide(); draw(); });
      tabs.append(b);
    }
  }
  $p(".st-go").addEventListener("click", () => { const typed = $p(".st-path input").value.trim(); if (typed) S.root = typed; drawSide(); measure(); });
  $p(".st-path input").addEventListener("keydown", e => { if (e.key === "Enter") $p(".st-go").click(); });

  async function measure() {
    S.stop.now = true;
    const stop = (S.stop = { now: false });
    S.result = null; S.dupes = null; S.at = null; S.picked.clear();
    S.busy = "Measuring…";
    draw();
    let last = 0;
    const result = await stScan(S.root, (n, path) => {
      if (performance.now() - last < 250 || stop.now) return;
      last = performance.now();
      S.busy = `Measuring… ${n.toLocaleString()} things so far`;
      const note = body.querySelector(".st-busy small");
      if (note) note.textContent = S.busy + "\n" + path;
    }, stop);
    if (stop.now) return;
    S.result = result; S.at = result.tree; S.busy = "";
    draw();
  }

  // Ticked files and the button that moves them to the Recycle Bin
  const binName = onWindows ? "Recycle Bin" : "Trash";
  function drawFoot() {
    const foot = $p(".st-foot");
    const list = [...S.picked];
    foot.hidden = !list.length;
    if (!list.length) return;
    $p(".st-picked").textContent = `${list.length} ticked · ${bytes(list.reduce((s, f) => s + f.size, 0))}`;
    $p(".st-bin").textContent = `Move to the ${binName}`;
  }
  $p(".st-clear").addEventListener("click", () => { S.picked.clear(); draw(); });
  $p(".st-bin").addEventListener("click", async () => {
    const list = [...S.picked];
    const ok = await stAsk(`Move ${list.length} file${list.length === 1 ? "" : "s"} (${bytes(list.reduce((s, f) => s + f.size, 0))}) to the ${binName}?`, `You can get them back from the ${binName} until it's emptied.`, `Move to the ${binName}`);
    if (!ok) return;
    let moved = 0;
    const gone = new Set();
    for (const f of list) {
      try {
        await stRecycle(f.path);
        moved++;
        gone.add(f);
        for (let n = f.up; n; n = n.up) n.size -= f.size;
        if (f.up) f.up.kids = f.up.kids.filter(k => k !== f);
      } catch (err) { console.warn("Storage:", f.path, err); }
    }
    S.result.files = S.result.files.filter(f => !gone.has(f));
    if (S.dupes) S.dupes = S.dupes.map(g => g.filter(f => !gone.has(f))).filter(g => g.length > 1);
    S.picked.clear();
    draw();
    notify({ app: "settings", title: "Storage", body: `${moved} file${moved === 1 ? "" : "s"} moved to the ${binName}.`, from: "storage" });
  });
  // A question inside the window
  function stAsk(title, text, yesLabel) {
    return new Promise(resolve => {
      const bg = html("div", "mx-sheet-bg"), sheet = html("div", "mx-sheet");
      sheet.append(html("b", "mx-sheet-title", title), html("p", "hint", text));
      const foot = html("div", "mx-sheet-foot");
      const no = html("button", "mx-btn", "Cancel"), yes = html("button", "mx-btn primary", yesLabel);
      const end = v => { bg.remove(); resolve(v); };
      no.addEventListener("click", () => end(false));
      yes.addEventListener("click", () => end(true));
      foot.append(no, yes);
      sheet.append(foot);
      bg.append(sheet);
      page.append(bg);
    });
  }

  // One file as a tickable row
  function fileRow(f, extra = "") {
    const r = html("label", "st-row");
    const tick = Object.assign(html("input", "mx-check"), { type: "checkbox", checked: S.picked.has(f) });
    tick.addEventListener("change", () => { tick.checked ? S.picked.add(f) : S.picked.delete(f); drawFoot(); });
    const [, , colour] = stKind(f.name);
    const dot = html("i", "st-dot");
    dot.style.background = colour;
    const words = html("span", "st-words");
    words.append(html("b", "", f.name), html("small", "", PathUtils.parent(f.path) + (extra ? " · " + extra : "")));
    const show = html("button", "mx-icon-btn");
    setHTML(show, icon("folder"));
    show.title = "Show in folder";
    show.addEventListener("click", e => { e.preventDefault(); try { const x = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); x.initWithPath(f.path); x.reveal(); } catch {} });
    r.append(tick, dot, words, html("span", "st-size", bytes(f.size)), show);
    return r;
  }

  function draw() {
    drawFoot();
    const tab = TABS.find(t => t[0] === S.tab);
    $p(".st-title").textContent = tab[1];
    $p(".st-sum").textContent = S.result ? `${bytes(S.result.tree.size)} in ${S.result.files.length.toLocaleString()} files · ${S.root}` : S.root;
    body.textContent = "";
    if (S.tab === "apps") return drawApps();
    if (S.busy) {
      const b = html("div", "st-busy");
      b.append(html("b", "", "Measuring " + PathUtils.filename(S.root) + "…"), html("small", "", S.busy));
      const stop = html("button", "mx-btn", "Stop");
      stop.addEventListener("click", () => { S.stop.now = true; S.busy = ""; draw(); });
      b.append(stop);
      return body.append(b);
    }
    if (!S.result) {
      const b = html("div", "st-busy");
      b.append(html("b", "", "Pick a place and press Measure"), html("small", "", "Big folders (like your home folder) can take a minute."));
      return body.append(b);
    }
    if (S.tab === "map") drawMap();
    if (S.tab === "big") {
      const list = [...S.result.files].sort((a, b) => b.size - a.size).filter(f => f.size >= 20 * 1048576).slice(0, 80);
      if (!list.length) body.append(html("p", "hint", "No files over 20 MB here."));
      for (const f of list) body.append(fileRow(f, new Date(f.mod).toLocaleDateString()));
    }
    if (S.tab === "old") {
      const yearAgo = Date.now() - 365 * 86400000;
      const list = S.result.files.filter(f => f.mod < yearAgo && f.size >= 5 * 1048576).sort((a, b) => b.size - a.size).slice(0, 80);
      if (!list.length) body.append(html("p", "hint", "No big files left untouched for over a year."));
      for (const f of list) body.append(fileRow(f, "last changed " + new Date(f.mod).toLocaleDateString()));
    }
    if (S.tab === "dupes") drawDupes();
  }

  function drawMap() {
    const at = S.at;
    const crumbs = html("div", "st-crumbs");
    const chain = [];
    for (let n = at; n; n = n.up) chain.unshift(n);
    chain.forEach((n, i) => {
      const b = html("button", "st-crumb", i === 0 ? PathUtils.filename(S.root) || S.root : n.name);
      b.addEventListener("click", () => { S.at = n; draw(); });
      crumbs.append(b);
      if (i < chain.length - 1) crumbs.append(html("span", "st-sep", "›"));
    });
    crumbs.append(html("span", "st-here", bytes(at.size)));
    body.append(crumbs);
    const map = html("div", "st-map");
    body.append(map);
    let items = [...at.kids].filter(k => k.size > 0).sort((a, b) => b.size - a.size);
    const small = items.slice(60);
    items = items.slice(0, 60);
    if (small.length) items.push({ name: `${small.length} smaller things`, size: small.reduce((s, k) => s + k.size, 0), rest: true });
    if (!items.length) return map.append(html("p", "hint", at.locked ? "This folder can't be opened." : "Nothing here."));
    requestAnimationFrame(() => {
      const W = map.clientWidth, H = map.clientHeight;
      stTreemap(items, 0, 0, W, H).forEach((r, idx) => {
        const k = r.i, box = html("button", "st-box" + (k.dir ? " dir" : ""));
        Object.assign(box.style, { left: r.x + "px", top: r.y + "px", width: Math.max(0, r.w - 2) + "px", height: Math.max(0, r.h - 2) + "px", background: k.rest ? "#64748b" : k.dir ? stFolderColours[idx % stFolderColours.length] : stKind(k.name)[2] });
        box.title = `${k.name} · ${bytes(k.size)}`;
        if (r.w > 60 && r.h > 34) box.append(html("b", "", k.name), html("small", "", bytes(k.size)));
        box.addEventListener("click", () => {
          if (k.dir && k.kids.length) { S.at = k; draw(); }
          else if (!k.dir && !k.rest) { S.picked.has(k) ? S.picked.delete(k) : S.picked.add(k); box.classList.toggle("picked", S.picked.has(k)); drawFoot(); }
        });
        if (S.picked.has(k)) box.classList.add("picked");
        map.append(box);
      });
    });
    body.append(html("small", "ce-hint st-legend", "Blue boxes are folders (click to go in). Click a file to tick it. " + ST_KINDS.map(([, k]) => k).join(", ") + " each have their own colour."));
  }

  async function drawDupes() {
    if (!S.dupes) {
      const b = html("div", "st-busy");
      b.append(html("b", "", "Looking for duplicates…"), html("small", "", "Reading files that are the same size to compare what's inside."));
      body.append(b);
      const stop = S.stop;
      const groups = await stDuplicates(S.result.files, (n, of) => { const s = b.querySelector("small"); if (s) s.textContent = `Compared ${n} of ${of} groups of same-size files…`; }, stop);
      if (stop.now) return;
      S.dupes = groups;
      if (S.tab === "dupes") draw();
      return;
    }
    if (!S.dupes.length) return body.append(html("p", "hint", "No duplicates over 1 MB here."));
    const wasted = S.dupes.reduce((s, g) => s + g[0].size * (g.length - 1), 0);
    const head = html("div", "st-dupe-head");
    head.append(html("span", "", `${S.dupes.length} file${S.dupes.length === 1 ? "" : "s"} kept more than once · ${bytes(wasted)} could be freed`));
    const auto = html("button", "mx-btn", "Tick the extra copies");
    auto.title = "Ticks every copy except the oldest of each";
    auto.addEventListener("click", () => { for (const g of S.dupes) g.slice(1).forEach(f => S.picked.add(f)); draw(); });
    head.append(auto);
    body.append(head);
    for (const g of S.dupes.slice(0, 60)) {
      const box = html("div", "st-group");
      box.append(html("small", "mx-side-h", `${g.length} copies of ${g[0].name}`));
      g.forEach((f, i) => box.append(fileRow(f, i === 0 ? "the oldest" : "copy")));
      body.append(box);
    }
  }

  async function drawApps() {
    const note = html("p", "hint", "What each app's website keeps on this computer (saved data, offline copies). Clearing it can sign you out of that app.");
    body.append(note);
    S.sites = await stSiteUsage();
    if (S.tab !== "apps") return;
    const rows = [];
    for (const app of allApps().filter(a => a.url)) {
      const host = typeof siteHost === "function" ? siteHost(app.url) : "";
      if (!host) continue;
      let used = 0;
      for (const [h, n] of S.sites) if (h === host || h.endsWith("." + host) || host.endsWith("." + h)) used += n;
      rows.push({ app, host, used });
    }
    rows.sort((a, b) => b.used - a.used);
    if (!rows.length) body.append(html("p", "hint", "No web apps yet."));
    for (const r of rows) {
      const row = html("div", "st-row");
      const words = html("span", "st-words");
      words.append(html("b", "", r.app.name), html("small", "", r.host));
      const clear = html("button", "mx-btn", "Clear");
      clear.disabled = !r.used;
      clear.addEventListener("click", async () => {
        if (!(await stAsk(`Clear ${r.app.name}'s data?`, `${bytes(r.used)} saved by ${r.host}. It may sign you out of ${r.app.name}, and anything it kept offline is downloaded again.`, "Clear"))) return;
        await stClearSite(r.host);
        draw();
      });
      row.append(tile(r.app, "small"), words, html("span", "st-size", r.used ? bytes(r.used) : "–"), clear);
      body.append(row);
    }
  }

  drawSide();
  draw();
  measure();
  win.storage = S;   // (for tests)
}

// Tidy gets a way in
if (inChrome) {
  const _drawTidyStorage = drawTidy;
  drawTidy = function (box, note) {
    const r = _drawTidyStorage(box, note);
    const more = html("button", "mx-btn tidy-storage", "See what fills your drive…");
    more.addEventListener("click", () => { $("#tasks").hidden = true; openStorage(); });
    box.append(more);
    return r;
  };
  const box = $("#tasks .tidy");
  if (box) drawTidy(box);
}
