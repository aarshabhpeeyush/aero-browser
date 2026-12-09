// Terminal smart typing: Tab finishes commands and file names, and a faint guess from what you
// typed before shows (→ takes it)
await closeAll();
openApp("terminal"); await wait(1200);
const w = T.wins.find(x => x.app.id === "terminal");
if (!check(w, "The Terminal didn't open")) return;
const input = w.el.querySelector(".term-in"), ghost = w.el.querySelector(".term-ghost b");
const type = async v => { input.value = v; input.setSelectionRange(v.length, v.length); input.dispatchEvent(new d.Event("input", { bubbles: true })); await wait(150); };
const key = async k => { input.dispatchEvent(new d.KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true })); await wait(400); };
const run = async v => { await type(v); w.el.querySelector(".term-line").requestSubmit(); await wait(600); };
// Tab finishes a command
await type("hel"); await key("Tab");
check(input.value === "help ", `Tab turned "hel" into "${input.value}", not "help "`);
// Tab finishes a file name in the folder you're in
const dir = PathUtils.join(PathUtils.tempDir, "aquaris-term-check");
await IOUtils.makeDirectory(PathUtils.join(dir, "Projects folder"), { createAncestors: true });
await IOUtils.writeUTF8(PathUtils.join(dir, "notes-for-check.txt"), "hi");
await run(`cd ${dir}`);
await type("ls note"); await key("Tab");
check(input.value === "ls notes-for-check.txt ", `Tab didn't finish the file name: "${input.value}"`);
await type("ls Proj"); await key("Tab");
check(input.value === 'ls "Projects folder/"', `Tab didn't finish a folder with a space: ${input.value}`);
// A guess from before
await run("notify hello from the checks");
await type("notify he");
check(ghost.textContent === "llo from the checks", `The guess was "${ghost.textContent}"`);
await key("ArrowRight");
check(input.value === "notify hello from the checks", "→ didn't take the guess");
// "aq" brings you back from the PC shell
await run("pc");
await run("aq");
check(!w.el.querySelector(".term").classList.contains("pc"), 'Typing aq did not switch back to Aquaris commands');
await shot("17-terminal");
await type("");
await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
