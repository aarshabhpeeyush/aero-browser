// Aquaris's automatic checks: starts a hidden Aeris with a brand-new Aquaris profile, then runs every
// check in tests/ one after another and says which passed. Run before every release, on Windows,
// Linux and Mac (locally, or by .github/workflows/aquaris-checks.yml on GitHub's computers).
//
//   node aeris/checks/run.mjs --app <aeris program> [--omni <its omni.ja>] [--out <folder>] [--only <name>]
//
// --omni puts today's Aquaris into that Aeris first (patch_omni.py), so a browser built last week
// still tests today's code. Each check gets the helpers in PRELUDE below and ends with a list of
// what went wrong (empty = passed). Any error Aquaris throws while a check runs also fails it.
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, all) => (v.startsWith("--") ? [...a, [v.slice(2), all[i + 1]?.startsWith("--") || all[i + 1] === undefined ? true : all[i + 1]]] : a), []));
if (!args.app) { console.error("Usage: node run.mjs --app <aeris program> [--omni <omni.ja>] [--out <folder>] [--only <name>]"); process.exit(2); }
const out = path.resolve(args.out || path.join(os.tmpdir(), "aquaris-checks-out"));
fs.mkdirSync(out, { recursive: true });
const PORT = +(args.port || 28790);

if (args.omni) {
  const py = process.platform === "win32" ? "python" : "python3";
  const r = spawnSync(py, ["-I", path.join(here, "patch_omni.py"), args.omni], { stdio: "inherit" });
  if (r.status !== 0) { console.error("Couldn't put today's Aquaris into that Aeris"); process.exit(2); }
}

// A fresh profile named "Aquaris" (that's what makes Aeris start as Aquaris), plus the linked Aeris one
const base = fs.mkdtempSync(path.join(os.tmpdir(), "aquaris-checks-"));
const profile = path.join(base, "Aquaris"), linked = path.join(base, "linked-aeris");
fs.mkdirSync(profile); fs.mkdirSync(linked);
fs.writeFileSync(path.join(profile, "user.js"), [
  `user_pref("marionette.port", ${PORT});`,
  `user_pref("aeris.aquaris.testKeepWindows", true);`,
  `user_pref("aeris.aquaris.checks", true);`,
  `user_pref("aeris.aquaris.aerisProfile", ${JSON.stringify(linked.replace(/\\/g, "/"))});`,
  `user_pref("browser.shell.checkDefaultBrowser", false);`,
  `user_pref("dom.disable_open_during_load", false);`,
  `user_pref("media.autoplay.default", 0);`,
  `user_pref("media.volume_scale", "0.0");`,
  `user_pref("media.navigator.streams.fake", true);`,
  `user_pref("media.navigator.permission.disabled", true);`,
  `user_pref("browser.aboutwelcome.enabled", false);`,
  `user_pref("datareporting.policy.dataSubmissionEnabled", false);`
].join("\n") + "\n");

// --visible shows the window on the real screen, with the real graphics chip (for speed checks)
const env = { ...process.env, MOZ_MARIONETTE: "1", MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: "1", ...(args.visible ? {} : { MOZ_HEADLESS: "1", MOZ_HEADLESS_WIDTH: "1366", MOZ_HEADLESS_HEIGHT: "800" }) };
const browser = spawn(args.app, [...(args.visible ? [] : ["-headless"]), "-marionette", "-no-remote", "-profile", profile], { env, stdio: "ignore", detached: process.platform !== "win32" });
const stop = () => {
  try {
    if (process.platform === "win32") spawnSync("taskkill", ["/T", "/F", "/PID", String(browser.pid)], { stdio: "ignore" });
    else process.kill(-browser.pid, "SIGKILL");
  } catch {}
};
process.on("exit", stop);

// ----- A tiny Marionette client -----
function connect() {
  return new Promise((resolve, reject) => {
    const sock = net.connect(PORT, "127.0.0.1");
    let buf = Buffer.alloc(0), id = 0, greeted;
    const waiting = new Map(), greeting = new Promise(r => (greeted = r));
    sock.on("data", d => {
      buf = Buffer.concat([buf, d]);
      for (;;) {
        const colon = buf.indexOf(":");
        if (colon < 0) return;
        const len = +buf.subarray(0, colon).toString();
        if (buf.length < colon + 1 + len) return;
        const msg = JSON.parse(buf.subarray(colon + 1, colon + 1 + len).toString("utf8"));
        buf = buf.subarray(colon + 1 + len);
        if (!Array.isArray(msg)) { greeted(msg); continue; }
        const [, mid, err, result] = msg;
        const w = waiting.get(mid);
        waiting.delete(mid);
        err ? w.reject(new Error(err.message || JSON.stringify(err))) : w.resolve(result);
      }
    });
    sock.on("error", reject);
    sock.on("connect", async () => {
      await greeting;
      const send = (name, params) => {
        const mid = ++id, body = JSON.stringify([0, mid, name, params]);
        sock.write(Buffer.byteLength(body) + ":" + body);
        return new Promise((res, rej) => waiting.set(mid, { resolve: res, reject: rej }));
      };
      resolve({ send, close: () => sock.end() });
    });
  });
}
async function waitForPort() {
  for (let i = 0; i < 120; i++) {
    const ok = await new Promise(r => { const s = net.connect(PORT, "127.0.0.1", () => { s.end(); r(true); }); s.on("error", () => r(false)); });
    if (ok) return;
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error("Aeris never started");
}

// Helpers every check gets
const PRELUDE = `
const OUT = ${JSON.stringify(out)};
const wait = ms => new Promise(r => setTimeout(r, ms));
const fail = [], errs = [], info = {};
const check = (ok, msg) => { if (!ok) fail.push(msg); return ok; };
let d;
for (let i = 0; i < 120 && !(d = Services.wm.getMostRecentWindow("aquaris:desktop"))?.document?.body?.dataset?.account; i++) await wait(500);
if (!d) return { fail: ["The Aquaris desktop never opened"], errs: [], info: {} };
const doc = d.document, W = d.wrappedJSObject, T = W.Aquaris.state(), C = o => Cu.cloneInto(o, W);
if (d.innerWidth < 1200) { d.resizeTo(1366, 800); await wait(1200); }
const onErr = e => errs.push(String(e.message) + " @" + String(e.filename).split("/").pop() + ":" + e.lineno);
d.addEventListener("error", onErr);
const onRej = e => errs.push("Unhandled promise: " + String(e.reason?.message || e.reason));
d.addEventListener("unhandledrejection", onRej);
const shot = async name => {
  const bmp = await d.browsingContext.currentWindowGlobal.drawSnapshot(new d.DOMRect(0, 0, d.innerWidth, d.innerHeight), 1, "white");
  const cv = doc.createElement("canvas"); cv.width = bmp.width; cv.height = bmp.height; cv.getContext("2d").drawImage(bmp, 0, 0);
  const blob = await new Promise(r => cv.toBlob(r, "image/png"));
  await IOUtils.write(PathUtils.join(OUT, name + ".png"), new Uint8Array(await blob.arrayBuffer()));
};
const closeAll = async () => { for (const w of [...T.wins]) W.closeWin(w); await wait(500); };
const app = id => W.Aquaris.app(id);
const openApp = (id, opts) => W.openApp(app(id), C(opts || {}));
const OS = Services.appinfo.OS;
`;
const wrap = (name, body) => `const resolve = arguments[arguments.length - 1];
(async () => {
  const run = async () => {${PRELUDE}
    try { await (async () => {\n${body}\n})(); }
    catch (e) { fail.push("Crashed: " + e + " " + String(e.stack || "").split("\\n").slice(0, 3).join(" | ")); }
    try { await shot(${JSON.stringify(name)}); } catch {}
    try { await closeAll(); } catch {}
    d.removeEventListener("error", onErr); d.removeEventListener("unhandledrejection", onRej);
    return { fail, errs, info };
  };
  try { resolve(await run()); } catch (e) { resolve({ fail: ["Check didn't run: " + e], errs: [], info: {} }); }
})();`;

const tests = fs.readdirSync(path.join(here, "tests")).filter(f => f.endsWith(".js")).sort().filter(f => !args.only || f.includes(args.only));
const results = [];
try {
  await waitForPort();
  let m;
  for (let i = 0; i < 20 && !m; i++) m = await connect().catch(async () => { await new Promise(r => setTimeout(r, 1500)); return null; });
  if (!m) throw new Error("Couldn't talk to Aeris");
  await m.send("WebDriver:NewSession", { capabilities: {} });
  await m.send("WebDriver:SetTimeouts", { script: 240000 });
  await m.send("Marionette:SetContext", { value: "chrome" });
  for (const f of tests) {
    const name = f.replace(/\.js$/, "");
    const body = fs.readFileSync(path.join(here, "tests", f), "utf8");
    const t0 = Date.now();
    let r;
    try { r = (await m.send("WebDriver:ExecuteAsyncScript", { script: wrap(name, body), args: [], scriptTimeout: 240000 })).value; }
    catch (e) { r = { fail: ["Marionette: " + e.message], errs: [], info: {} }; }
    const ok = !r.fail.length && !r.errs.length;
    results.push({ name, ok, secs: Math.round((Date.now() - t0) / 1000), ...r });
    console.log(`${ok ? "PASS" : "FAIL"}  ${name}  (${Math.round((Date.now() - t0) / 1000)}s)`);
    for (const x of r.fail) console.log("      ✗ " + x);
    for (const x of r.errs) console.log("      ! " + x);
  }
  m.close();
} catch (e) {
  results.push({ name: "start", ok: false, fail: [String(e.message || e)], errs: [] });
  console.log("FAIL  start: " + (e.message || e));
}
fs.writeFileSync(path.join(out, "results.json"), JSON.stringify({ os: process.platform, results }, null, 1));
const bad = results.filter(r => !r.ok).length;
console.log(`\n${results.length - bad} of ${results.length} checks passed on ${process.platform}. Pictures and results: ${out}`);
stop();
process.exit(bad ? 1 : 0);
