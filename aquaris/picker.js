// Aquaris's own file picker. Whenever something in Aquaris asks you to choose a file (a website's
// upload button in an app window, or Aquaris's own "Your picture", "Your video", AquaDrop…), the
// Files app opens to pick it, instead of the Windows (or Linux / Mac) dialog. Aeris's own windows
// keep the normal one, and "Use the Windows picker" in the corner switches for that one time.
// Saving files and choosing a folder still use the system dialog.

// Open Files as a picker; gives back the chosen paths (or null)
DEFAULTS.aquarisPickDir = ""; DEFAULTS.aquarisOwnPicker = true;   // remembered after a restart
function aquarisPick({ title = "Choose a file", multiple = false, filters = [], start = "", native = null } = {}) {
  return new Promise(resolve => {
    const files = anyApp("files") || { id: "files", ui: "folder", color: "#f0a81c" };
    const app = { ...files, id: "picker-" + Date.now(), name: title, size: [940, 620] };
    const win = makeWindow({ app, title, kind: "own" });
    const page = html("div", "page own-files");
    win.body.append(page);
    buildFiles(page, win, { multiple, filters, start: start || settings.aquarisPickDir || "", native, done: resolve });
  });
}

// What the page asked for (accept="image/*", "*.png; *.jpg"…) as lists of extensions
const PICK_MASKS = [
  [8, "Images", ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "ico", "avif", "heic"]],
  [512, "Videos", ["mp4", "webm", "mkv", "mov", "avi", "m4v", "ogv"]],
  [256, "Audio", ["mp3", "wav", "ogg", "flac", "m4a", "aac", "opus"]],
  [4, "Text", ["txt", "md", "csv", "log"]],
  [2, "Web pages", ["html", "htm"]],
  [1024, "PDF", ["pdf"]],
  [16, "XML", ["xml"]]
];
const extsOf = mask => [...new Set(String(mask).split(/[;,\s]+/).map(s => s.trim().replace(/^\*?\./, "").toLowerCase()).filter(s => s && s !== "*" && !s.includes("/")))];

if (inChrome) {
  const P = Ci.nsIFilePicker;
  const CONTRACT = "@mozilla.org/filepicker;1";
  const registrar = Components.manager.QueryInterface(Ci.nsIComponentRegistrar);
  const realCID = registrar.contractIDToCID(CONTRACT);
  const myCID = Components.ID("{7c1e4b2a-5d3f-4e8a-9b6c-a1d2e3f4a5b6}");
  const nsFile = path => { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(path); return f; };
  const enumerate = list => ({
    QueryInterface: ChromeUtils.generateQI(["nsISimpleEnumerator"]),
    i: 0,
    hasMoreElements() { return this.i < list.length; },
    getNext() { if (this.i >= list.length) throw Components.Exception("", Cr.NS_ERROR_FAILURE); return list[this.i++]; },
    [Symbol.iterator]() { return list[Symbol.iterator](); }
  });

  class AquarisFilePicker {
    constructor() {
      // Make a normal dialog to hand over to: point the name back at it for a moment, then at ours again
      registrar.registerFactory(realCID, "", CONTRACT, null);
      try { this.real = Cc[CONTRACT].createInstance(Ci.nsIFilePicker); }
      finally { registrar.registerFactory(myCID, "", CONTRACT, null); }
      this.ours = false;
      this.filters = [];
      this.paths = [];
      this.doms = [];
    }
    QueryInterface = ChromeUtils.generateQI(["nsIFilePicker"]);
    init(target, title, mode) {
      const bc = target?.browsingContext || target;
      // Only for Aquaris (its own page and the websites in its windows), and only for opening files
      this.ours = settings.aquarisOwnPicker !== false && (mode === P.modeOpen || mode === P.modeOpenMultiple) && bc?.topChromeWindow === window;
      this.title = title;
      this._mode = mode;
      // (the normal dialog can't always start, like with no screen: ours doesn't need it)
      try { this.real.init(target, title, mode); } catch (e) { if (!this.ours) throw e; }
    }
    isModeSupported(mode) { return this.real.isModeSupported(mode); }
    appendFilters(mask) {
      try { this.real.appendFilters(mask); } catch {}
      for (const [bit, name, exts] of PICK_MASKS) if (mask & bit) this.filters.push({ title: name, exts });
    }
    appendFilter(title, filter) {
      try { this.real.appendFilter(title, filter); } catch {}
      const exts = extsOf(filter);
      if (exts.length) this.filters.push({ title: title || exts.map(e => "." + e).join(" "), exts });
    }
    appendRawFilter(filter) {
      try { this.real.appendRawFilter(filter); } catch {}
      const exts = extsOf(filter);
      if (exts.length) this.filters.push({ title: exts.map(e => "." + e).join(" "), exts });
    }
    open(callback) {
      if (!this.ours) return this.real.open(callback);
      window.focus();
      // A page asking for "image/*" plus ".png" etc. gets one combined choice first
      let filters = this.filters;
      if (filters.length > 1) filters = [{ title: "All the types it takes", exts: [...new Set(filters.flatMap(f => f.exts))] }, ...filters];
      let start = "";
      try { start = this.real.displayDirectory?.path || ""; } catch {}
      aquarisPick({
        title: (this.title && this.title !== "File Upload" ? this.title : "") || (this._mode === P.modeOpenMultiple ? "Choose files" : "Choose a file"),
        multiple: this._mode === P.modeOpenMultiple,
        filters,
        start,
        native: () => { this.ours = false; this.real.open(callback); }
      }).then(async paths => {
        if (!paths) { if (this.ours) callback?.done(P.returnCancel); return; }
        this.paths = paths;
        this.doms = await Promise.all(paths.map(p => File.createFromNsIFile(nsFile(p)).catch(() => null)));
        this.doms = this.doms.filter(Boolean);
        callback?.done(P.returnOK);
      });
    }
    close() { this.real.close?.(); }
    // What was chosen (ours) or the normal dialog's answer
    get file() { return this.ours ? (this.paths[0] ? nsFile(this.paths[0]) : null) : this.real.file; }
    get fileURL() { return this.ours ? (this.paths[0] ? Services.io.newFileURI(nsFile(this.paths[0])) : null) : this.real.fileURL; }
    get files() { return this.ours ? enumerate(this.paths.map(nsFile)) : this.real.files; }
    get domFileOrDirectory() { return this.ours ? this.doms[0] || null : this.real.domFileOrDirectory; }
    get domFileOrDirectoryEnumerator() { return this.ours ? enumerate(this.doms) : this.real.domFileOrDirectoryEnumerator; }
    get mode() { return this.real.mode; }
    // Everything else is passed to the normal dialog as it is
    get defaultString() { return this.real.defaultString; } set defaultString(v) { this.real.defaultString = v; }
    get defaultExtension() { return this.real.defaultExtension; } set defaultExtension(v) { this.real.defaultExtension = v; }
    get filterIndex() { return this.real.filterIndex; } set filterIndex(v) { this.real.filterIndex = v; }
    get displayDirectory() { return this.real.displayDirectory; } set displayDirectory(v) { this.real.displayDirectory = v; }
    get displaySpecialDirectory() { return this.real.displaySpecialDirectory; } set displaySpecialDirectory(v) { this.real.displaySpecialDirectory = v; }
    get addToRecentDocs() { return this.real.addToRecentDocs; } set addToRecentDocs(v) { this.real.addToRecentDocs = v; }
    get okButtonLabel() { return this.real.okButtonLabel; } set okButtonLabel(v) { this.real.okButtonLabel = v; }
    get capture() { return this.real.capture; } set capture(v) { this.real.capture = v; }
  }
  const factory = {
    QueryInterface: ChromeUtils.generateQI(["nsIFactory"]),
    createInstance(iid) { return new AquarisFilePicker().QueryInterface(iid); }
  };
  try {
    registrar.registerFactory(myCID, "Aquaris file picker", CONTRACT, factory);
    // When Aquaris closes, Aeris goes back to the normal dialog
    addEventListener("unload", () => {
      try { registrar.unregisterFactory(myCID, factory); registrar.registerFactory(realCID, "", CONTRACT, null); } catch {}
    });
  } catch (e) { console.error("Aquaris file picker:", e); }
}
