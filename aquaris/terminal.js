// Terminal: one window with two shells.
//  - Aquaris: Aquaris's own commands (open apps, windows, sound, look, files…), on every device
//  - PC: your computer's real shell (PowerShell on Windows, bash/sh on Linux and Mac), computer only

const term = {
  mode: "aquaris",          // "aquaris" or "pc"
  cwd: inChrome ? Services.dirsvc.get("Home", Ci.nsIFile).path : "",
  lines: [],                // { text, kind: "in" | "out" | "err" | "info" | "ai", mode }
  history: [],
  running: null,            // the PC process that's running (to stop it)
  views: new Set()          // open Terminal windows, to redraw
};
const PC_SHELL = OS === "WINNT" ? "PowerShell" : OS === "Darwin" ? "zsh" : "bash";
const shortPath = p => { const home = inChrome ? Services.dirsvc.get("Home", Ci.nsIFile).path : ""; return home && p.startsWith(home) ? "~" + p.slice(home.length) : p; };
function termPrompt(mode = term.mode) {
  if (mode === "python") return typeof pyAsking !== "undefined" && pyAsking ? (term.askPrompt || "") : pyBlock.length ? "..." : ">>>";
  if (mode === "pc") return OS === "WINNT" ? `PS ${term.cwd}>` : `${shortPath(term.cwd)} $`;
  return `aquaris ${inChrome ? shortPath(term.cwd) : ""} ❯`.replace("  ", " ");
}
function termWrite(text, kind = "out", mode = term.mode) {
  const clean = String(text).replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").replace(/\r\n?/g, "\n");
  term.lines.push({ text: clean, kind, mode });
  if (term.lines.length > 3000) term.lines.splice(0, term.lines.length - 3000);
  for (const v of term.views) v.draw();
}

// ----- Aquaris's own commands -----
const AQ_COMMANDS = {
  help: ["help", "What you can type", () => Object.entries(AQ_COMMANDS).filter(([, [use]]) => use).map(([, [use, what]]) => `  ${use.padEnd(22)} ${what}`).join("\n") + (inChrome ? `\n\n  Type "pc" to use ${PC_SHELL}, and "aq" to come back.` : "")],
  clear: ["clear", "Empty the screen", () => { term.lines = []; return ""; }],
  apps: ["apps", "Your apps", () => everyApp().map(a => `  ${a.name}`).join("\n")],
  open: ["open <app or website>", "Open an app (or a website in the browser)", (arg) => {
    if (!arg) throw new Error("Open what? Like: open youtube");
    const app = everyApp().find(a => a.name.toLowerCase() === arg.toLowerCase()) || everyApp().find(a => a.name.toLowerCase().includes(arg.toLowerCase()));
    if (app) { openApp(app); return `Opened ${app.name}`; }
    if (/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(arg) || /^https?:\/\//.test(arg)) { openInAeris([/^https?:/.test(arg) ? arg : "https://" + arg]); return `Opened ${arg} in ${browserName()}`; }
    throw new Error(`No app called "${arg}". Type "apps" to see them.`);
  }],
  windows: ["windows", "The windows that are open", () => wins.map((w, i) => `  ${String(i + 1).padStart(2)}  ${w.app.name}${w.view ? "  ·  " + (viewTitle(w.view) || "") : ""}`).join("\n") || "  No windows are open."],
  focus: ["focus <number>", "Bring a window to the front", arg => { const w = wins[+arg - 1]; if (!w) throw new Error("No window with that number (type: windows)"); restore(w); return `Showing ${w.app.name}`; }],
  close: ["close <number>", "Close a window", arg => { const w = wins[+arg - 1]; if (!w) throw new Error("No window with that number (type: windows)"); closeWin(w); return `Closed ${w.app.name}`; }],
  vol: ["vol [0-100]", "See or set the sound level", async arg => {
    if (arg === "") { const v = await system("getVolume"); return v ? `Sound: ${v.muted ? "muted" : v.level + "%"}` : "No sound control here"; }
    const n = Math.round(+arg);
    if (!(n >= 0 && n <= 100)) throw new Error("Use a number from 0 to 100");
    await system("setVolume", { level: n });
    return `Sound set to ${n}%`;
  }],
  mute: ["mute / unmute", "Turn the sound off or on", async () => { await system("setMute", { muted: true }); return "Muted"; }],
  unmute: ["", "", async () => { await system("setMute", { muted: false }); return "Sound on"; }],
  dark: ["dark / light", "Dark or light mode", async () => { await save({ aquarisMode: "dark" }); return "Dark mode on"; }],
  light: ["", "", async () => { await save({ aquarisMode: "light" }); return "Light mode on"; }],
  pwd: ["pwd", "Which folder you're in", () => term.cwd || "(no folders here)"],
  cd: ["cd <folder>", "Go into a folder (.. goes up)", async arg => {
    if (!inChrome) throw new Error("Folders work on a computer");
    const home = Services.dirsvc.get("Home", Ci.nsIFile).path;
    let to = !arg || arg === "~" ? home : arg.startsWith("~") ? PathUtils.join(home, arg.slice(1).replace(/^[\\/]/, "")) : /^([a-z]:[\\/]|\/)/i.test(arg) ? arg : PathUtils.join(term.cwd, arg);
    to = PathUtils.normalize(to);
    if ((await IOUtils.stat(to).catch(() => null))?.type !== "directory") throw new Error(`There's no folder "${arg}"`);
    term.cwd = to;
    return "";
  }],
  ls: ["ls [folder]", "What's in a folder", async arg => {
    if (!inChrome) throw new Error("Folders work on a computer");
    const dir = arg ? (/^([a-z]:[\\/]|\/)/i.test(arg) ? arg : PathUtils.join(term.cwd, arg)) : term.cwd;
    const kids = await IOUtils.getChildren(dir);
    const rows = await Promise.all(kids.slice(0, 400).map(async p => { const s = await IOUtils.stat(p).catch(() => null); return s ? `  ${s.type === "directory" ? "📁" : "  "} ${PathUtils.filename(p)}${s.type === "directory" ? "/" : ""}` : null; }));
    return rows.filter(Boolean).filter(r => !/ \./.test(r)).sort().join("\n") + (kids.length > 400 ? `\n  …and ${kids.length - 400} more` : "") || "  (empty)";
  }],
  find: ["find <name>", "Find files by name in your folders", async arg => {
    if (!inChrome) throw new Error("Files work on a computer");
    if (!arg) throw new Error("Find what?");
    await buildFileIndex();
    const hits = (fileIndex || []).filter(f => f.name.toLowerCase().includes(arg.toLowerCase())).slice(0, 40);
    return hits.map(f => `  ${f.dir ? "📁" : "  "} ${shortPath(f.path)}`).join("\n") || "  Nothing found";
  }],
  notify: ["notify <text>", "Send yourself a notification", arg => { notify({ app: "terminal", title: "Terminal", body: arg || "Hello!" }); return "Sent"; }],
  history: ["history", "What you typed before", () => term.history.slice(-30).map((h, i) => `  ${String(i + 1).padStart(3)}  ${h}`).join("\n")],
  pc: ["pc", inChrome ? `Switch to ${PC_SHELL} (your computer's shell)` : "(computer only)", () => { if (!inChrome) throw new Error("The PC shell is only on a computer"); term.mode = "pc"; return `Now in ${PC_SHELL}. Type "aq" to go back to Aquaris commands.`; }],
  aq: ["aq", "Back to Aquaris commands", () => { term.mode = "aquaris"; return "Aquaris commands"; }]
};
async function runAquarisCommand(line) {
  const [word, ...rest] = line.trim().split(/\s+/);
  const c = AQ_COMMANDS[(word || "").toLowerCase()];
  if (!c) throw new Error(`"${word}" isn't an Aquaris command. Type "help".`);
  return (await c[2](rest.join(" ").trim())) ?? "";
}

// ----- Your computer's own shell -----
// Each command runs in a fresh shell in the folder you're in; the folder it ends in is kept.
// The command is the script itself (that's what a terminal is for); the folder goes in as data.
const CWD_MARK = "__AQUARIS_CWD__";
async function runPcCommand(cmd, { timeout = 0, onOutput } = {}) {
  if (!inChrome) throw new Error("The PC shell is only on a computer");
  SubprocessModule ??= ChromeUtils.importESModule("resource://gre/modules/Subprocess.sys.mjs").Subprocess;
  let command, args;
  if (OS === "WINNT") {
    command = await SubprocessModule.pathSearch("powershell.exe");
    const script = `[Console]::OutputEncoding=[Text.Encoding]::UTF8; $ProgressPreference='SilentlyContinue'; Set-Location -LiteralPath $env:AQ_CWD; & { ${cmd} } 2>&1 | Out-String -Width 160 -Stream; Write-Output ("${CWD_MARK}" + (Get-Location).Path)`;
    args = ["-NoLogo", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", script];
  } else {
    command = (await SubprocessModule.pathSearch("bash").catch(() => null)) || "/bin/sh";
    args = ["-c", `cd "$AQ_CWD" 2>/dev/null; eval "$AQ_CMD" 2>&1; printf '\\n${CWD_MARK}%s\\n' "$(pwd)"`];
  }
  const proc = await SubprocessModule.call({ command, arguments: args, stderr: "stdout", environment: { AQ_CWD: term.cwd, AQ_CMD: cmd }, environmentAppend: true });
  proc.stdin.close().catch(() => {});
  term.running = proc;
  let out = "", timer = null, timedOut = false;
  if (timeout) timer = setTimeout(() => { timedOut = true; proc.kill(); }, timeout);
  try {
    let chunk;
    while ((chunk = await proc.stdout.readString())) {
      out += chunk;
      const shown = out.split(CWD_MARK)[0];
      onOutput?.(shown);
    }
    const { exitCode } = await proc.wait();
    const at = out.lastIndexOf(CWD_MARK);
    if (at >= 0) { const cwd = out.slice(at + CWD_MARK.length).trim(); if (cwd) term.cwd = cwd; out = out.slice(0, at); }
    return { output: out.replace(/\r\n?/g, "\n").replace(/\s+$/, ""), code: exitCode, timedOut };
  } finally {
    clearTimeout(timer);
    term.running = null;
  }
}
function stopTerminal() { try { term.running?.kill(); } catch {} }

// Run one line in a shell, show it in the terminal, and give back what happened
async function termExec(line, { mode = term.mode, by = "" } = {}) {
  line = line.trim();
  if (!line) return { ok: true, output: "" };
  if (!by) rememberLine(line);
  termWrite(`${termPrompt(mode)} ${line}`, by ? "ai" : "in", mode);
  if (by) term.lines[term.lines.length - 1].by = by;
  try {
    if (mode === "aquaris") {
      const out = await runAquarisCommand(line);
      if (out) termWrite(out, "out", mode);
      return { ok: true, output: out };
    }
    const live = { text: "", kind: "out", mode };
    term.lines.push(live);
    const res = await runPcCommand(line, { timeout: by ? 120000 : 0, onOutput: t => { live.text = t.replace(/\s+$/, ""); for (const v of term.views) v.draw(); } });
    live.text = res.output;
    if (!live.text) term.lines.splice(term.lines.indexOf(live), 1);
    if (res.timedOut) termWrite("(stopped: it took longer than 2 minutes)", "err", mode);
    else if (res.code) termWrite(`(finished with code ${res.code})`, "info", mode);
    for (const v of term.views) v.draw();
    return { ok: !res.code && !res.timedOut, output: res.output, code: res.code, timedOut: res.timedOut };
  } catch (e) {
    termWrite(e.message || String(e), "err", mode);
    return { ok: false, output: e.message || String(e) };
  }
}

// ----- Smart typing -----
// What you type is remembered (also after a restart), so the Terminal can guess the rest of a
// line, and Tab finishes command, app, folder and file names.
DEFAULTS.aquarisTermHistory = [];
let historyLoaded = false;
function loadTermHistory() {
  if (historyLoaded) return;
  historyLoaded = true;
  term.history = [...(settings.aquarisTermHistory || []), ...term.history].slice(-300);
}
function rememberLine(line) {
  loadTermHistory();
  term.history = [...term.history.filter(h => h !== line), line].slice(-300);
  settings.aquarisTermHistory = term.history;
  store.set({ aquarisTermHistory: term.history });
}
// The newest line you typed before that starts with what's typed now: the rest of it
function termGuess(typed) {
  loadTermHistory();
  if (!typed.trim()) return "";
  for (let i = term.history.length - 1; i >= 0; i--) {
    const h = term.history[i];
    if (h.length > typed.length && h.startsWith(typed)) return h.slice(typed.length);
  }
  return "";
}
const PC_WORDS = ["cd", "ls", "dir", "cls", "clear", "echo", "mkdir", "cat", "type", "copy", "move", "del", "rm", "ren", "git", "python", "pip", "node", "npm", "npx", "code", "winget", "ping", "ipconfig", "curl", "tree", "where", "which", "exit"];
const commonStart = list => list.reduce((a, b) => { let i = 0; while (i < a.length && i < b.length && a[i].toLowerCase() === b[i].toLowerCase()) i++; return a.slice(0, i); });
async function termComplete(value) {
  if (term.mode === "python") return {};
  const mode = /^\s*(aq|pc)\s*$/i.test(value) ? "aquaris" : term.mode;
  const lead = value.match(/^\s*/)[0];
  const words = value.slice(lead.length).split(/\s+/);
  const last = words[words.length - 1] || "";
  const before = value.slice(0, value.length - last.length);
  let names = [];
  if (words.length === 1) {
    // The first word: a command
    const pool = mode === "aquaris" ? Object.keys(AQ_COMMANDS) : [...new Set([...PC_WORDS, ...term.history.map(h => h.split(/\s+/)[0])])];
    names = pool.filter(k => k && k.toLowerCase().startsWith(last.toLowerCase())).map(k => k + " ");
  } else if (mode === "aquaris" && words[0].toLowerCase() === "open") {
    const typed = value.slice(value.indexOf(" ") + 1).trimStart().toLowerCase();
    const hits = everyApp().map(a => a.name).filter(n => n.toLowerCase().startsWith(typed));
    if (hits.length === 1) return { value: value.slice(0, value.length - typed.length) + hits[0] };
    return hits.length ? { value: value.slice(0, value.length - typed.length) + commonStart(hits), choices: hits } : {};
  } else if (inChrome) {
    // A folder or file name, inside the folder it's typed from
    const bare = last.replace(/^["']/, "");
    const cut = Math.max(bare.lastIndexOf("/"), bare.lastIndexOf("\\"));
    const dirPart = cut >= 0 ? bare.slice(0, cut + 1) : "", start = bare.slice(cut + 1);
    const home = Services.dirsvc.get("Home", Ci.nsIFile).path;
    let dir = dirPart.startsWith("~") ? PathUtils.join(home, dirPart.slice(1).replace(/^[\\/]/, "") || ".") : /^([a-z]:[\\/]|\/)/i.test(dirPart) ? dirPart : PathUtils.join(term.cwd, dirPart || ".");
    try { dir = PathUtils.normalize(dir); } catch {}
    const kids = await IOUtils.getChildren(dir).catch(() => []);
    const found = [];
    for (const k of kids) {
      const n = PathUtils.filename(k);
      if (!n.toLowerCase().startsWith(start.toLowerCase()) || (n.startsWith(".") && !start.startsWith("."))) continue;
      const st = await IOUtils.stat(k).catch(() => null);
      found.push(n + (st?.type === "directory" ? "/" : ""));
      if (found.length > 200) break;
    }
    const quote = s => (/\s/.test(dirPart + s) ? `"${dirPart}${s}"` : dirPart + s);
    if (found.length === 1) return { value: before + quote(found[0]) + (found[0].endsWith("/") ? "" : " ") };
    if (found.length) return { value: before + (/\s/.test(commonStart(found)) ? last : dirPart + commonStart(found)), choices: found.sort() };
    return {};
  }
  if (names.length === 1) return { value: before + names[0] };
  if (names.length) return { value: before + commonStart(names).trimEnd(), choices: names.map(n => n.trim()) };
  return {};
}

// ----- The Terminal app -----
function buildTerminal(page, win) {
  setHTML(page, `<div class="term">
    <div class="term-bar">
      <div class="seg term-modes"><button data-m="aquaris">Aquaris</button>${inChrome ? `<button data-m="pc">${PC_SHELL}</button><button data-m="python">Python</button>` : ""}</div>
      <span class="term-cwd"></span>
      <button class="btn term-stop" hidden>Stop</button>
    </div>
    <div class="term-out" tabindex="0"></div>
    <form class="term-line"><span class="term-prompt"></span><span class="term-in-wrap"><span class="term-ghost" aria-hidden="true"><i></i><b></b></span><input class="term-in" spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Command"></span></form>
  </div>`);
  const $p = s => page.querySelector(s);
  const out = $p(".term-out"), input = $p(".term-in");
  let drawn = 0, hist = -1;
  const view = {
    draw() {
      if (drawn > term.lines.length) { out.textContent = ""; drawn = 0; }
      // Redraw the last line too (a running command's output keeps growing)
      if (drawn > 0) { out.lastElementChild?.remove(); drawn--; }
      for (; drawn < term.lines.length; drawn++) {
        const l = term.lines[drawn];
        const row = html("pre", "term-row t-" + l.kind + " m-" + l.mode, l.text);
        if (l.by) row.prepend(html("span", "term-by", l.by));
        out.append(row);
      }
      out.scrollTop = out.scrollHeight;
      $p(".term-prompt").textContent = termPrompt();
      $p(".term-cwd").textContent = inChrome ? shortPath(term.cwd) : "";
      page.querySelectorAll(".term-modes button").forEach(b => b.classList.toggle("on", b.dataset.m === term.mode));
      $p(".term-stop").hidden = !term.running;
      $p(".term").classList.toggle("pc", term.mode === "pc");
      $p(".term").classList.toggle("py", term.mode === "python");
    }
  };
  loadTermHistory();
  term.views.add(view);
  win.onClose = () => term.views.delete(view);
  if (!term.lines.length) termWrite(`Aquaris Terminal. Type "help" to see what you can do.${inChrome ? ` Type "pc" for ${PC_SHELL}, or "python" to start coding.` : ""}`, "info");
  view.draw();
  $p(".term-line").addEventListener("submit", async e => {
    e.preventDefault();
    const line = input.value;
    input.value = "";
    hist = -1;
    showGhost();
    // "aq" and "pc" switch shells from either one (they're Aquaris's words, never sent to PowerShell)
    if (typeof pyAsking !== "undefined" && pyAsking) await pyTerminalLine(line);
    else if (term.mode === "python" && /^\s*(aq|pc)\s*$/i.test(line)) { pyLeaveTerminal(); await termExec(line, { mode: "aquaris" }); }
    else if (term.mode === "python") await pyTerminalLine(line);
    else if (/^\s*(aq|pc)\s*$/i.test(line) || term.mode === "aquaris") await termExec(line, { mode: "aquaris" });
    else await termExec(line, { mode: "pc" });
    view.draw();
  });
  // Smart typing: a faint guess from what you typed before (→ takes it), and Tab finishes names
  const ghost = $p(".term-ghost");
  const showGhost = () => {
    const g = input.selectionStart === input.value.length ? termGuess(input.value) : "";
    ghost.querySelector("i").textContent = input.value;
    ghost.querySelector("b").textContent = g;
    ghost.scrollLeft = input.scrollLeft;
  };
  input.addEventListener("input", showGhost);
  input.addEventListener("keyup", showGhost);
  input.addEventListener("scroll", showGhost);
  input.addEventListener("keydown", e => {
    const guess = ghost.querySelector("b").textContent;
    if ((e.key === "ArrowRight" || e.key === "End") && guess && input.selectionStart === input.value.length) {
      e.preventDefault();
      input.value += guess;
      showGhost();
    } else if (e.key === "Tab") {
      e.preventDefault();
      termComplete(input.value).then(r => {
        if (r.value != null) input.value = r.value;
        if (r.choices?.length > 1) termWrite(r.choices.join("   "), "info");
        input.setSelectionRange(input.value.length, input.value.length);
        showGhost();
      });
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      if (!term.history.length) return;
      hist = hist < 0 ? term.history.length : hist;
      hist = Math.max(0, Math.min(term.history.length, hist + (e.key === "ArrowUp" ? -1 : 1)));
      input.value = term.history[hist] || "";
      showGhost();
    } else if (e.ctrlKey && e.key.toLowerCase() === "c" && term.running) { e.preventDefault(); stopTerminal(); }
    else if (e.ctrlKey && e.key.toLowerCase() === "l") { e.preventDefault(); term.lines = []; view.draw(); }
  });
  page.querySelector(".term-modes").addEventListener("click", async e => {
    const m = e.target.closest("[data-m]")?.dataset.m;
    if (!m || m === term.mode) return input.focus();
    if (term.mode === "python") pyLeaveTerminal();
    if (m === "python") await pyStartTerminal(); else term.mode = m;
    view.draw(); input.focus();
  });
  $p(".term-stop").addEventListener("click", stopTerminal);
  out.addEventListener("click", () => { if (!getSelection().toString()) input.focus(); });
  setTimeout(() => input.focus(), 50);
}
ownBuilders.terminal = buildTerminal;
