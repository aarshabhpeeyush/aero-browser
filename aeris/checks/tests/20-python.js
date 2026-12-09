// Python: the quiet one behind the Terminal (>>> prompt, input(), running a file that writes a
// file), and "install python" adding the Python app
await closeAll();
openApp("terminal"); await wait(1200);
const w = T.wins.find(x => x.app.id === "terminal");
if (!check(w, "The Terminal didn't open")) return;
const input = w.el.querySelector(".term-in");
const rows = () => [...w.el.querySelectorAll(".term-row")].map(r => r.textContent).join("\n");
const run = async (v, ms = 600) => { input.value = v; w.el.querySelector(".term-line").requestSubmit(); await wait(ms); };
const until = async (fn, ms = 90000) => { for (let t = 0; t < ms && !fn(); t += 500) await wait(500); return fn(); };
const dir = PathUtils.join(PathUtils.tempDir, "aquaris-py-check");
await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
await IOUtils.makeDirectory(dir, { createAncestors: true });
await IOUtils.writeUTF8(PathUtils.join(dir, "data.txt"), "3 4 5");
await IOUtils.writeUTF8(PathUtils.join(dir, "sum.py"), "nums = [int(x) for x in open('data.txt').read().split()]\nprint('total', sum(nums))\nopen('result.txt', 'w').write(str(sum(nums)))\n");
await run(`cd ${dir}`);
// The >>> prompt
await run("python", 1000);
if (!check(await until(() => /Python 3\.\d+/.test(rows())), "Python didn't start: " + rows().slice(-300))) return;
check(w.el.querySelector(".term-prompt").textContent === ">>>", "No >>> prompt");
await run("6 * 7", 300);
check(await until(() => rows().includes("\n42"), 15000), "6 * 7 didn't give 42");
// A block, ended by an empty line
await run("for i in range(3):", 200); await run("    print('row', i)", 200); await run("", 300);
check(await until(() => rows().includes("row 2"), 15000), "A for-loop block didn't run");
// input() asks, and the answer goes back to Python
await run("name = input('Name? ')", 300);
check(await until(() => w.el.querySelector(".term-prompt").textContent === "Name? ", 15000), "input() didn't ask");
await run("Aquaris", 300);
await run("print('Hi', name)", 300);
check(await until(() => rows().includes("Hi Aquaris"), 15000), "input()'s answer didn't reach Python");
// Errors look like Python's, without Pyodide's insides
await run("1/0", 300);
check(await until(() => rows().includes("ZeroDivisionError"), 15000), "An error didn't show");
check(!/\/lib\/python|run_async|<\d+ lines>/.test(rows()), "Errors show Pyodide's insides");
await run("exit()", 300);
check(!w.el.querySelector(".term").classList.contains("py"), "exit() didn't leave Python");
// Running a file: it reads data.txt and writes result.txt into the real folder
await run("python sum.py", 500);
check(await until(() => rows().includes("total 12"), 30000), "python sum.py didn't print its total");
check(await until(() => false, 1500) || (await IOUtils.readUTF8(PathUtils.join(dir, "result.txt")).catch(() => "")) === "12", "The file Python wrote didn't reach the real folder");
check(rows().includes("Saved 1 file it made"), "Files the script didn't change were saved back too");
await shot("20-python-terminal");
// install python: the app appears
await run("install python", 800);
check(rows().includes("Python is installed"), "install python didn't add the Python app");
openApp("python"); await wait(1200);
const pw = T.wins.find(x => x.app.id === "python");
if (check(pw, "The Python app didn't open")) {
  pw.el.querySelector(".py-code").value = "print(sum(range(101)))";
  pw.el.querySelector(".py-run").click();
  check(await until(() => pw.el.querySelector(".py-out").textContent.includes("5050"), 60000), "The Python app didn't run its code");
  await shot("20-python-app");
}
await run("uninstall python", 600);
check(rows().includes("Python was taken out"), "uninstall python didn't take the app out");
await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
