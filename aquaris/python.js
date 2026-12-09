// ======================================================================================
// ======================================= PYTHON ========================================
// ======================================================================================
// Python inside Aquaris, without installing anything on the computer. It's Pyodide (real Python,
// made to run in a web page), and it comes in two parts:
//  - The quiet one: behind the Terminal. Type "python" for the >>> prompt, or "python hello.py"
//    to run a file. It starts only when you use it, and goes back to sleep 5 minutes after you
//    stop (while you're at the >>> prompt, it stays, so nothing you made is lost).
//  - The Python app: type "install python" in the Terminal to add it (it isn't in the start menu
//    until then). It's an editor with a Run button, and it runs its own copy of Python, so a crash
//    in one never stops the other.
// Both download Python from the same place (about 10 MB the first time), and that download is
// kept, so it's only ever downloaded once.
//
// How it runs: Aquaris's own page isn't allowed to run code from the internet, so Python lives in a
// hidden web page (one per copy), and Aquaris talks to it through a small "frame script".
// input() works too: the page waits for your answer without freezing (WebAssembly "JSPI").

const PY_VERSION = "314.0.8";
const PY_BASE = `https://cdn.jsdelivr.net/pyodide/v${PY_VERSION}/full/`;

// The part that runs inside the hidden page
const PY_PAGE = `(async () => {
  const BASE = ${JSON.stringify(PY_BASE)}, WORK = "/home/pyodide/work";
  const send = o => dispatchEvent(new CustomEvent("aqpy-out", { detail: JSON.stringify(o) }));
  let py = null, answer = null, queue = Promise.resolve();
  window.aqAsk = prompt => new Promise(r => { answer = r; send({ type: "ask", prompt }); });
  addEventListener("aqpy-in", e => {
    const m = e.detail;
    if (m.type === "answer") { const a = answer; answer = null; a?.(m.text); }
    else if (m.type === "run") queue = queue.then(() => run(m));
  });
  const b64 = bytes => { let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  function clearDir(dir) {
    for (const n of py.FS.readdir(dir)) {
      if (n === "." || n === "..") continue;
      const p = dir + "/" + n;
      if (py.FS.isDir(py.FS.stat(p).mode)) { clearDir(p); py.FS.rmdir(p); } else py.FS.unlink(p);
    }
  }
  function changedSince(dir, t, out = []) {
    for (const n of py.FS.readdir(dir)) {
      if (n === "." || n === ".." || n === "__pycache__") continue;
      const p = dir + "/" + n, st = py.FS.stat(p);
      if (py.FS.isDir(st.mode)) changedSince(p, t, out);
      else if (+st.mtime >= t && st.size <= 20 * 1048576) out.push({ path: p.slice(WORK.length + 1), data: b64(py.FS.readFile(p)) });
    }
    return out;
  }
  async function run(m) {
    try {
      if (m.files) {
        clearDir(WORK);
        for (const f of m.files) {
          const p = WORK + "/" + f.path;
          py.FS.mkdirTree(p.slice(0, p.lastIndexOf("/")));
          py.FS.writeFile(p, f.data);
          py.FS.utime(p, 1000, 1000); // marked old, so only what the script changes goes back
        }
      }
      py.FS.chdir(WORK);
      const t0 = Date.now() - 1;
      await py.loadPackagesFromImports(m.code, { messageCallback: () => {}, errorCallback: () => {} }).catch(() => {});
      let result = await py.runPythonAsync(m.code, { filename: m.name || "<stdin>" });
      let text = "";
      if (m.repl && result !== undefined) {
        const repr = py.globals.get("repr");
        try { text = String(repr(result)); } finally { repr.destroy(); }
      }
      result?.destroy?.();
      send({ type: "done", id: m.id, result: text, files: changedSince(WORK, t0) });
    } catch (err) {
      send({ type: "done", id: m.id, error: String(err.message || err), files: [] });
    }
  }
  try {
    await new Promise((ok, bad) => {
      const s = document.createElement("script");
      s.src = BASE + "pyodide.js";
      s.onload = ok;
      s.onerror = () => bad(new Error("Python couldn't be downloaded. Are you online?"));
      document.documentElement.append(s);
    });
    py = await loadPyodide({ indexURL: BASE });
    py.setStdout({ batched: t => send({ type: "out", text: t }) });
    py.setStderr({ batched: t => send({ type: "err", text: t }) });
    py.FS.mkdirTree(WORK);
    py.FS.chdir(WORK);
    py.runPython(\`
import builtins, sys
import js
from pyodide.ffi import run_sync
def _aq_input(prompt=""):
    sys.stdout.flush()
    return run_sync(js.aqAsk(str(prompt)))
builtins.input = _aq_input
\`);
    send({ type: "ready", version: py.runPython("import sys; sys.version.split()[0]") });
  } catch (err) {
    send({ type: "fail", text: String(err.message || err) });
  }
})();`;

// The frame script: passes messages between Aquaris and the hidden page
const PY_FRAME = `
addEventListener("aqpy-out", e => { try { sendAsyncMessage("AqPy:out", JSON.parse(e.detail)); } catch (err) {} }, true, true);
addMessageListener("AqPy:in", m => { try { content.dispatchEvent(new content.CustomEvent("aqpy-in", { detail: Cu.cloneInto(m.data, content) })); } catch (err) {} });
addMessageListener("AqPy:boot", m => { const d = content.document, s = d.createElement("script"); s.textContent = m.data.code; (d.head || d.documentElement).append(s); });
`;

const pyEngines = new Set();
let pyHolder = null;
if (inChrome) {
  (window.getGroupMessageManager?.("browsers") || window.messageManager).addMessageListener("AqPy:out", m => {
    for (const e of pyEngines) if (e.view === m.target) e.got(m.data);
  });
}

class PyEngine {
  constructor(name) { this.name = name; this.view = null; this.ready = null; this.waiting = new Map(); this.seq = 0; this.on = {}; this.version = ""; }
  get running() { return this.waiting.size > 0; }
  start() {
    if (this.ready) return this.ready;
    if (!inChrome) return (this.ready = Promise.reject(new Error("Python works in Aquaris on a computer")));
    if (!pyHolder) {
      pyHolder = html("div");
      pyHolder.style.cssText = "position:fixed;left:-4000px;top:0;width:8px;height:8px;overflow:hidden;visibility:hidden;pointer-events:none";
      document.body.append(pyHolder);
    }
    this.ready = new Promise((ok, bad) => {
      this.boot = { ok, bad };
      const v = makeView(PY_BASE + "pyodide.js", { ctx: 0, store: "" });
      v.classList.add("py-engine");
      this.view = v;
      pyHolder.append(v);
      pyEngines.add(this);
      loadView(v, PY_BASE + "pyodide.js");
      let tries = 0;
      const wait = setInterval(() => {
        if (!this.view) return clearInterval(wait);
        const loaded = !viewLoading(v) && String(viewUrl(v)).startsWith(PY_BASE);
        if (loaded) {
          clearInterval(wait);
          try {
            v.messageManager.loadFrameScript("data:application/javascript," + encodeURIComponent(PY_FRAME), false);
            v.messageManager.sendAsyncMessage("AqPy:boot", { code: PY_PAGE });
          } catch (e) { bad(e); }
        } else if (++tries > 120) { clearInterval(wait); bad(new Error("Python couldn't be downloaded. Are you online?")); this.stop(); }
      }, 250);
    });
    this.ready.catch(() => { this.ready = null; });
    return this.ready;
  }
  got(m) {
    if (m.type === "ready") { this.version = m.version; this.boot?.ok(m.version); }
    else if (m.type === "fail") { this.boot?.bad(new Error(m.text)); this.stop(); }
    else if (m.type === "out" || m.type === "err") this.on[m.type]?.(m.text);
    else if (m.type === "ask") this.on.ask?.(m.prompt);
    else if (m.type === "done") { const w = this.waiting.get(m.id); this.waiting.delete(m.id); w?.(m); }
  }
  send(data) { this.view?.messageManager?.sendAsyncMessage("AqPy:in", data); }
  answer(text) { this.send({ type: "answer", text }); }
  async run(code, { name, repl = false, files } = {}) {
    await this.start();
    clearTimeout(this.sleepTimer);
    const id = ++this.seq;
    const done = new Promise(r => this.waiting.set(id, r));
    this.send({ type: "run", id, code, name, repl, files });
    const res = await done;
    if (res.error) res.error = tidyTraceback(res.error);
    return res;
  }
  // Put it to sleep (5 minutes after you stop using it, or when you press Stop)
  sleepSoon(ms = 5 * 60000) { clearTimeout(this.sleepTimer); this.sleepTimer = setTimeout(() => { if (!this.running) this.stop(); }, ms); }
  stop() {
    clearTimeout(this.sleepTimer);
    this.view?.remove();
    this.view = null;
    this.ready = null;
    pyEngines.delete(this);
    for (const [, w] of this.waiting) w({ error: "Python was stopped." });
    this.waiting.clear();
  }
}
// Python's own error, without the lines about Pyodide's insides
function tidyTraceback(text) {
  const lines = String(text).split("\n");
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    // a frame inside Pyodide: its File line, and the code lines under it (deeper indented, or "...<n lines>...")
    if (/^\s*File "\/lib\/python/.test(lines[i])) { while (i + 1 < lines.length && /^\s{4,}/.test(lines[i + 1])) i++; continue; }
    out.push(lines[i]);
  }
  return out.join("\n").replace(/^PythonError:\s*/, "").trim();
}

// ----- Files: a script can read and write the files in its own folder -----
// The folder's files go in with it (not hidden ones or huge ones), and anything the script makes or
// changes comes back out into the real folder.
const PY_SKIP = new Set(["node_modules", ".git", "__pycache__", ".venv", "venv"]);
async function pyFolderFiles(dir) {
  const files = [];
  let total = 0;
  async function walk(d, rel, depth) {
    for (const p of await IOUtils.getChildren(d).catch(() => [])) {
      const n = PathUtils.filename(p);
      if (n.startsWith(".") || PY_SKIP.has(n)) continue;
      const st = await IOUtils.stat(p).catch(() => null);
      if (!st) continue;
      if (st.type === "directory") { if (depth < 2) await walk(p, rel + n + "/", depth + 1); continue; }
      if (st.size > 2 * 1048576 || total + st.size > 20 * 1048576 || files.length > 400) continue;
      total += st.size;
      files.push({ path: rel + n, data: await IOUtils.read(p) });
    }
  }
  await walk(dir, "", 0);
  return files;
}
async function pySaveBack(dir, files) {
  for (const f of files || []) {
    const parts = f.path.split("/");
    if (parts.some(x => x === ".." || !x)) continue;
    const dest = PathUtils.join(dir, ...parts);
    await IOUtils.makeDirectory(PathUtils.parent(dest), { createAncestors: true }).catch(() => {});
    const bin = atob(f.data), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    await IOUtils.write(dest, bytes).catch(() => {});
  }
}

// ======================================================================================
// The quiet Python, in the Terminal
// ======================================================================================
const termPy = new PyEngine("terminal");
let pyBlock = [];          // lines of a block being typed (after a line ending in ":")
let pyAsking = null;       // input() is waiting for an answer
termPy.on.out = t => termWrite(t, "out", "python");
termPy.on.err = t => termWrite(t, "err", "python");
termPy.on.ask = prompt => { pyAsking = true; term.askPrompt = prompt; for (const v of term.views) v.draw(); };

async function pyStartTerminal() {
  term.mode = "python";
  pyBlock = [];
  if (!termPy.version) termWrite("Starting Python… (the first time, it downloads about 10 MB)", "info", "python");
  try {
    const ver = await termPy.start();
    termWrite(`Python ${ver}. Type Python, or exit() to go back. Files in ${shortPath(term.cwd)} can be opened by name.`, "info", "python");
    clearTimeout(termPy.sleepTimer);
  } catch (e) {
    termWrite(e.message || String(e), "err", "python");
    term.mode = "aquaris";
  }
  for (const v of term.views) v.draw();
}
function pyLeaveTerminal() {
  term.mode = "aquaris";
  pyBlock = [];
  termPy.sleepSoon();
  termWrite("Back to Aquaris commands. (Python sleeps after 5 minutes, which clears its variables.)", "info");
}
// One line typed at >>> (or ...)
async function pyTerminalLine(line) {
  if (pyAsking) {
    termWrite((term.askPrompt || "") + line, "in", "python");
    pyAsking = null; term.askPrompt = "";
    termPy.answer(line);
    return;
  }
  termWrite(`${termPrompt("python")} ${line}`, "in", "python");
  if (line.trim()) rememberLine(line);
  if (!pyBlock.length && /^\s*(exit|quit)(\(\))?\s*$/.test(line)) return pyLeaveTerminal();
  // A block (if, for, def…) goes on until an empty line
  if (pyBlock.length || /:\s*(#.*)?$/.test(line)) {
    if (line.trim()) { pyBlock.push(line); return; }
  }
  const code = pyBlock.length ? pyBlock.join("\n") : line;
  pyBlock = [];
  if (!code.trim()) return;
  term.running = { kill: () => { termPy.stop(); termWrite("Python was stopped, and its variables were cleared.", "err", "python"); } };
  for (const v of term.views) v.draw();
  const dir = term.cwd;
  try {
    // The first time, the folder you're in comes along, so open("notes.txt") works
    const files = inChrome && termPy.folder !== dir ? await pyFolderFiles(dir) : undefined;
    if (files) termPy.folder = dir;
    const res = await termPy.run(code, { repl: true, files });
    if (res.error) termWrite(res.error, "err", "python");
    else if (res.result) termWrite(res.result, "out", "python");
    await pySaveBack(termPy.folder || dir, res.files);
  } finally {
    term.running = null;
    for (const v of term.views) v.draw();
  }
}
// "python hello.py": run a file, in its own folder, then go to sleep later
async function pyRunFile(arg) {
  const home = inChrome ? Services.dirsvc.get("Home", Ci.nsIFile).path : "";
  const file = PathUtils.normalize(/^([a-z]:[\\/]|\/)/i.test(arg) ? arg : arg.startsWith("~") ? PathUtils.join(home, arg.slice(1).replace(/^[\\/]/, "")) : PathUtils.join(term.cwd, arg.replace(/^["']|["']$/g, "")));
  const code = await IOUtils.readUTF8(file).catch(() => null);
  if (code == null) throw new Error(`There's no file "${arg}"`);
  const dir = PathUtils.parent(file);
  if (!termPy.version) termWrite("Starting Python… (the first time, it downloads about 10 MB)", "info");
  term.running = { kill: () => { termPy.stop(); termWrite("Stopped.", "err"); } };
  for (const v of term.views) v.draw();
  try {
    const files = await pyFolderFiles(dir);
    termPy.folder = dir;
    const res = await termPy.run(code, { name: PathUtils.filename(file), files });
    if (res.error) termWrite(res.error, "err");
    await pySaveBack(dir, res.files);
    if (res.files?.length) termWrite(`Saved ${res.files.length} file${res.files.length === 1 ? "" : "s"} it made or changed in ${shortPath(dir)}`, "info");
  } finally {
    term.running = null;
    termPy.folder = null;   // next time, the folder comes in fresh
    if (term.mode !== "python") termPy.sleepSoon();
    for (const v of term.views) v.draw();
  }
  return "";
}

AQ_COMMANDS.python = ["python [file.py]", "Python: type it line by line, or run a file", async arg => {
  if (!inChrome) throw new Error("Python works in Aquaris on a computer");
  if (arg) return pyRunFile(arg);
  await pyStartTerminal();
  return "";
}];
AQ_COMMANDS.py = ["", "", arg => AQ_COMMANDS.python[2](arg)];

// ----- install / uninstall: extra apps, from the Terminal -----
const TERM_INSTALLS = { python: "python" };
AQ_COMMANDS.install = ["install <app>", "Add an extra app (try: install python)", async arg => {
  const id = TERM_INSTALLS[arg.toLowerCase()];
  if (!id) throw new Error(arg ? `There's nothing called "${arg}" to install. You can install: ${Object.keys(TERM_INSTALLS).join(", ")}` : `Install what? You can install: ${Object.keys(TERM_INSTALLS).join(", ")}`);
  const app = anyApp(id);
  if (settings.aquarisGot.includes(id) && !settings.aquarisRemoved.includes(id)) return `${app.name} is already installed.`;
  await install(app);
  drawIcons(); drawDock();
  return `${app.name} is installed. Find it in the start menu, or type: open ${app.name.toLowerCase()}`;
}];
AQ_COMMANDS.uninstall = ["uninstall <app>", "Take out an app you installed here", async arg => {
  const id = TERM_INSTALLS[arg.toLowerCase()];
  if (!id || !settings.aquarisGot.includes(id)) throw new Error(`"${arg}" isn't installed.`);
  const app = anyApp(id);
  await uninstall(app);
  await save({ aquarisRemoved: settings.aquarisRemoved.filter(i => i !== id) });
  drawIcons(); drawDock();
  return `${app.name} was taken out. (The quiet Python in the Terminal stays.)`;
}];

// ======================================================================================
// The Python app (after "install python")
// ======================================================================================
OWN_APPS.push({ id: "python", name: "Python", about: "Write and run Python", color: "#3776ab", ui: "code", own: true, termOnly: true, size: [940, 640] });
DEFAULTS.aquarisPyCode = 'name = input("What\'s your name? ")\nprint(f"Hello, {name}! This is Python {__import__(\'sys\').version.split()[0]}.")\n';

function buildPython(page, win) {
  setHTML(page, `<div class="pyapp">
    <header class="mx-toolbar"><button class="mx-btn py-run" title="Run (Ctrl+Enter)">${icon("play")} Run</button><button class="mx-btn py-stop" hidden>${icon("close")} Stop</button>
      <span class="py-name"></span><span class="mx-flex"></span>
      <button class="mx-btn py-open" title="Open a .py file">${icon("folder")} Open</button><button class="mx-btn py-save" title="Save (Ctrl+S)">${icon("down")} Save</button></header>
    <textarea class="py-code" spellcheck="false" aria-label="Python code"></textarea>
    <div class="py-out" aria-live="polite"></div>
    <form class="py-ask" hidden><span class="py-ask-p"></span><input aria-label="Answer"></form>
  </div>`);
  const $p = s => page.querySelector(s);
  const code = $p(".py-code"), out = $p(".py-out"), ask = $p(".py-ask");
  const eng = new PyEngine("app");
  let file = null;
  code.value = settings.aquarisPyCode;
  const name = () => { $p(".py-name").textContent = file ? PathUtils.filename(file) : "Not saved yet"; };
  name();
  const line = (text, kind = "out") => { out.append(html("pre", "py-" + kind, text)); out.scrollTop = out.scrollHeight; };
  eng.on.out = t => line(t);
  eng.on.err = t => line(t, "err");
  eng.on.ask = prompt => { $p(".py-ask-p").textContent = prompt; ask.hidden = false; ask.querySelector("input").value = ""; ask.querySelector("input").focus(); };
  ask.addEventListener("submit", e => { e.preventDefault(); const v = ask.querySelector("input").value; line($p(".py-ask-p").textContent + v, "in"); ask.hidden = true; eng.answer(v); });
  let saveTimer = 0;
  code.addEventListener("input", () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { settings.aquarisPyCode = code.value; store.set({ aquarisPyCode: code.value }); }, 600); });
  // Tab is four spaces, and Enter keeps the indent (one more after a ":")
  code.addEventListener("keydown", e => {
    if (e.key === "Tab") { e.preventDefault(); code.setRangeText("    ", code.selectionStart, code.selectionEnd, "end"); }
    else if (e.key === "Enter" && !e.ctrlKey) {
      const before = code.value.slice(0, code.selectionStart), cur = before.slice(before.lastIndexOf("\n") + 1);
      const indent = cur.match(/^\s*/)[0] + (/:\s*(#.*)?$/.test(cur) ? "    " : "");
      e.preventDefault();
      code.setRangeText("\n" + indent, code.selectionStart, code.selectionEnd, "end");
    } else if (e.key === "Enter" && e.ctrlKey) { e.preventDefault(); runIt(); }
    else if (e.key.toLowerCase() === "s" && e.ctrlKey) { e.preventDefault(); saveIt(); }
  });
  async function runIt() {
    out.textContent = "";
    if (!eng.version) line("Starting Python… (the first time, it downloads about 10 MB)", "info");
    $p(".py-run").hidden = true; $p(".py-stop").hidden = false;
    try {
      const dir = file ? PathUtils.parent(file) : null;
      const res = await eng.run(code.value, { name: file ? PathUtils.filename(file) : "main.py", files: dir ? await pyFolderFiles(dir) : [] });
      if (res.error) line(res.error, "err");
      else line("✓ Finished", "info");
      if (dir) await pySaveBack(dir, res.files);
    } catch (e) { line(e.message || String(e), "err"); }
    $p(".py-run").hidden = false; $p(".py-stop").hidden = true; ask.hidden = true;
  }
  const pick = (mode, then) => {
    const fp = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    fp.init(window.browsingContext, mode === "save" ? "Save Python file" : "Open Python file", mode === "save" ? Ci.nsIFilePicker.modeSave : Ci.nsIFilePicker.modeOpen);
    fp.appendFilter("Python", "*.py");
    if (mode === "save") fp.defaultString = "main.py";
    fp.open(r => { if (r !== Ci.nsIFilePicker.returnCancel) then(fp.file.path); });
  };
  async function saveIt() {
    if (!inChrome) return;
    if (file) { await IOUtils.writeUTF8(file, code.value); line(`Saved ${PathUtils.filename(file)}`, "info"); return; }
    pick("save", async p => { file = p; await IOUtils.writeUTF8(file, code.value); name(); line(`Saved ${PathUtils.filename(file)}`, "info"); });
  }
  $p(".py-run").addEventListener("click", runIt);
  $p(".py-stop").addEventListener("click", () => { eng.stop(); line("Stopped.", "err"); });
  $p(".py-save").addEventListener("click", saveIt);
  $p(".py-open").addEventListener("click", () => inChrome && pick("open", async p => { file = p; code.value = await IOUtils.readUTF8(p); name(); }));
  win.onClose = () => eng.stop();
  setTimeout(() => code.focus(), 50);
}
ownBuilders.python = buildPython;
