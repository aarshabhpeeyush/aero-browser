// ================= Files: the right-click toolbox =================
// Extra things Files' right-click menu can do, without opening another program:
//   Convert a picture to PNG, JPG or WebP          Compress to a ZIP file
//   Rename many files at once (numbered, or find and replace)
//   Move to… / Copy to… a folder from the sidebar (or any folder you type)
//   New Markdown file, and a new file from what you copied (text or a picture)

const PICTURE_TYPES = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };
const stemOf = name => { const dot = name.lastIndexOf("."); return dot > 0 ? name.slice(0, dot) : name; };
const extOf = name => { const dot = name.lastIndexOf("."); return dot > 0 ? name.slice(dot + 1).toLowerCase() : ""; };

// A picture file → the same picture as another type, saved next to it
async function convertPicture(path, to) {
  const blob = new Blob([await IOUtils.read(path)]);
  const bmp = await createImageBitmap(blob);
  const c = new OffscreenCanvas(bmp.width, bmp.height), g = c.getContext("2d");
  if (to === "jpg") { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); }   // JPG has no see-through parts
  g.drawImage(bmp, 0, 0);
  bmp.close();
  const out = await c.convertToBlob({ type: PICTURE_TYPES[to], quality: 0.92 });
  return new Uint8Array(await out.arrayBuffer());
}

// Things (files and folders) → one ZIP file
function zipThings(paths, zipPath) {
  const zip = Cc["@mozilla.org/zipwriter;1"].createInstance(Ci.nsIZipWriter);
  const file = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
  file.initWithPath(zipPath);
  zip.open(file, 0x02 | 0x08 | 0x20);   // write, create, truncate
  const add = (f, name) => {
    if (f.isDirectory()) {
      zip.addEntryDirectory(name + "/", f.lastModifiedTime * 1000, false);
      for (const child of f.directoryEntries) add(child, name + "/" + child.leafName);
    } else zip.addEntryFile(name, Ci.nsIZipWriter.COMPRESSION_DEFAULT, f, false);
  };
  for (const p of paths) {
    const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
    f.initWithPath(p);
    add(f, f.leafName);
  }
  zip.close();
}

// A sheet over the Files window
function filesSheet(fx, title, build) {
  const bg = html("div", "mx-sheet-bg");
  const sheet = html("div", "mx-sheet");
  sheet.append(html("div", "mx-sheet-title", title));
  const close = () => bg.remove();
  bg.addEventListener("pointerdown", e => { if (e.target === bg) close(); });
  bg.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
  build(sheet, close);
  bg.append(sheet);
  fx.page.append(bg);
  setTimeout(() => sheet.querySelector("input, select, button")?.focus(), 40);
}
const sheetFoot = (sheet, okText, ok, close) => {
  const foot = html("div", "mx-sheet-foot");
  const no = html("button", "mx-btn", "Cancel"), yes = html("button", "mx-btn primary", okText);
  no.addEventListener("click", close);
  yes.addEventListener("click", ok);
  foot.append(no, yes);
  sheet.append(foot);
  return yes;
};

// ----- Rename many -----
function renameMany(fx, items) {
  filesSheet(fx, `Rename ${items.length} items`, (sheet, close) => {
    const seg = html("div", "mx-seg tb-seg");
    let mode = "number";
    for (const [m, label] of [["number", "Number them"], ["replace", "Find and replace"]]) {
      const b = html("button", m === mode ? "on" : "", label);
      b.addEventListener("click", () => { mode = m; seg.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); draw(); });
      seg.append(b);
    }
    const group = html("div", "mx-group");
    const field = (label, value) => {
      const row = html("label", "mx-row");
      const input = html("input", "mx-field");
      input.value = value;
      input.spellcheck = false;
      row.append(html("span", "mx-label", label), input);
      group.append(row);
      input.addEventListener("input", () => draw());
      return { row, input };
    };
    const base = field("Name", stemOf(items[0].name).replace(/[\s_-]*\d+$/, "") || "File");
    const start = field("Start at", "1");
    const find = field("Find", "");
    const put = field("Replace with", "");
    const preview = html("div", "tb-preview");
    sheet.append(seg, group, preview);
    const newNames = () => items.map((it, i) => {
      const ext = it.dir ? "" : it.name.slice(stemOf(it.name).length);
      if (mode === "number") return cleanName(`${base.input.value.trim() || "File"} ${(+start.input.value || 1) + i}${ext}`);
      return find.input.value ? cleanName(it.name.split(find.input.value).join(put.input.value)) : it.name;
    });
    function draw() {
      for (const f of [base, start]) f.row.hidden = mode !== "number";
      for (const f of [find, put]) f.row.hidden = mode !== "replace";
      preview.textContent = "";
      newNames().slice(0, 4).forEach((n, i) => preview.append(html("div", "", `${items[i].name}  →  ${n}`)));
      if (items.length > 4) preview.append(html("div", "", `…and ${items.length - 4} more`));
    }
    draw();
    sheetFoot(sheet, "Rename", async () => {
      const names = newNames();
      let failed = 0;
      for (let i = 0; i < items.length; i++) {
        if (names[i] === items[i].name) continue;
        const dir = PathUtils.parent(items[i].path);
        try { await IOUtils.move(items[i].path, await fx.freeName(dir, names[i]), { noOverwrite: true }); } catch { failed++; }
      }
      close();
      fx.refresh();
      if (failed) alertIn(fx.page, `${failed} item${failed === 1 ? "" : "s"} couldn't be renamed.`);
    }, close);
  });
}

// ----- Move to / Copy to -----
function moveOrCopy(fx, items, how) {
  filesSheet(fx, `${how === "move" ? "Move" : "Copy"} ${items.length === 1 ? `"${items[0].name}"` : items.length + " items"} to…`, (sheet, close) => {
    const list = html("div", "mx-group tb-places");
    let target = "";
    const other = html("input", "mx-field");
    other.placeholder = "Or type a folder's address";
    other.spellcheck = false;
    let ok;
    const choose = (path, b) => {
      target = path;
      list.querySelectorAll(".mx-item").forEach(x => x.classList.toggle("on", x === b));
      if (b) other.value = "";
      ok.disabled = !target;
    };
    for (const [name, path] of fx.places()) {
      if (path === fx.here) continue;
      const b = html("button", "mx-item");
      setHTML(b, icon("folder"));
      b.append(html("span", "", name));
      b.title = path;
      b.addEventListener("click", () => choose(path, b));
      list.append(b);
    }
    other.addEventListener("input", () => choose(other.value.trim(), null));
    sheet.append(list, other);
    ok = sheetFoot(sheet, how === "move" ? "Move" : "Copy", async () => {
      if ((await IOUtils.stat(target).catch(() => null))?.type !== "directory") return alertIn(fx.page, "Aquaris can't find that folder.");
      let failed = 0;
      for (const it of items) {
        if (target === it.path || target.startsWith(it.path + "\\") || target.startsWith(it.path + "/")) { failed++; continue; }
        try {
          const dst = await fx.freeName(target, it.name);
          how === "move" ? await IOUtils.move(it.path, dst) : await IOUtils.copy(it.path, dst, { recursive: true });
        } catch { failed++; }
      }
      close();
      fx.refresh();
      if (failed) alertIn(fx.page, `${failed} item${failed === 1 ? "" : "s"} couldn't be ${how === "move" ? "moved" : "copied"}.`);
    }, close);
    ok.disabled = true;
  });
}

// ----- What's on the clipboard → a new file -----
async function fileFromClipboard(fx) {
  try {
    const items = await navigator.clipboard.read();
    for (const item of items) {
      const pic = item.types.find(t => t.startsWith("image/"));
      if (pic) {
        const blob = await item.getType(pic);
        await IOUtils.write(await fx.freeName(fx.here, "Pasted picture.png"), new Uint8Array(await blob.arrayBuffer()));
        return fx.refresh();
      }
    }
  } catch {}
  const text = await navigator.clipboard.readText().catch(() => "");
  if (!text) return alertIn(fx.page, "There's nothing copied to make a file from.");
  await IOUtils.writeUTF8(await fx.freeName(fx.here, "Pasted text.txt"), text);
  fx.refresh();
}

filesMenuHooks.push((fx, kind) => {
  if (kind === "new") return [
    ["New Markdown file", async () => { await IOUtils.writeUTF8(await fx.freeName(fx.here, "Notes.md"), "# Notes\n\n"); fx.refresh(); }],
    ["New file from what you copied", () => fileFromClipboard(fx).catch(err => alertIn(fx.page, err.message))]
  ];
  if (kind !== "item") return [];
  const items = fx.chosen().filter(i => !i.drive);
  if (!items.length) return [];
  const out = [];
  // Pictures: convert to the other types
  const pics = items.filter(i => !i.dir && /^(png|jpe?g|webp|gif|bmp)$/.test(extOf(i.name)));
  if (pics.length === items.length) {
    for (const to of ["png", "jpg", "webp"]) {
      if (pics.every(p => extOf(p.name).replace("jpeg", "jpg") === to)) continue;
      out.push([`Convert to ${to.toUpperCase()}`, async () => {
        let failed = 0;
        for (const p of pics) {
          try { await IOUtils.write(await fx.freeName(PathUtils.parent(p.path), `${stemOf(p.name)}.${to}`), await convertPicture(p.path, to)); }
          catch { failed++; }
        }
        fx.refresh();
        if (failed) alertIn(fx.page, `${failed} picture${failed === 1 ? "" : "s"} couldn't be converted.`);
      }]);
    }
  }
  out.push(["Compress to ZIP", async () => {
    const name = items.length === 1 ? stemOf(items[0].name) : "Archive";
    try { zipThings(items.map(i => i.path), await fx.freeName(fx.here, name + ".zip")); } catch (err) { alertIn(fx.page, "Couldn't make the ZIP file: " + err.message); }
    fx.refresh();
  }]);
  if (items.length > 1) out.push(["Rename these…", () => renameMany(fx, items)]);
  out.push(["Move to…", () => moveOrCopy(fx, items, "move")], ["Copy to…", () => moveOrCopy(fx, items, "copy")]);
  return out;
});
