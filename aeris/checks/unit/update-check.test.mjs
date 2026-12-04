// Runs Aeris Core's real checkForUpdate() against a mocked GitHub release, per OS. No browser needed.
//   node aeris/checks/unit/update-check.test.mjs [path to background.js]
import fs from "node:fs";
const src = fs.readFileSync(process.argv[2] || new URL("../../addon/background.js", import.meta.url), "utf8");
const grab = (start, endMarker) => { const i = src.indexOf(start); const j = src.indexOf(endMarker, i); return src.slice(i, j); };
const code = grab("function newer(", "// Mix two") + grab("// The release file for this computer", "// ================= YouTube");
const release = { tag_name: "v1.4.2", html_url: "https://github.com/x/releases/tag/v1.4.2", assets: [
  { name: "Aeris-Setup-1.4.2.exe", browser_download_url: "https://github.com/x/releases/download/v1.4.2/Aeris-Setup-1.4.2.exe" },
  { name: "Aeris-1.4.2-x86_64.AppImage", browser_download_url: "u2" },
  { name: "Aeris-1.4.2-mac-arm64.dmg", browser_download_url: "u3" } ] };
async function run(os, current, rel = release) {
  const store = {}; let downloaded = null;
  const browser = {
    aeris: { appInfo: async () => ({ aeris: current }), downloadUpdate: async (u) => { downloaded = u; } },
    runtime: { getPlatformInfo: async () => ({ os }) },
    storage: { local: { set: async o => Object.assign(store, o) } },
    browserAction: { setBadgeText() {}, setBadgeBackgroundColor() {} },
  };
  const fetch = async () => ({ json: async () => rel });
  const settings = async () => store;
  const f = new Function("browser", "fetch", "settings", "RELEASES", code + "\nreturn checkForUpdate();");
  await f(browser, fetch, settings, "x");
  return { state: store.update?.state, downloaded };
}
const cases = [
  ["mac stale 1.4.1 -> 1.4.2", "mac", "1.4.1", "available"],
  ["mac current 1.4.2", "mac", "1.4.2", "latest"],
  ["linux stale", "linux", "1.4.1", "available"],
  ["win stale (auto-download)", "win", "1.4.1", "ready"],
  ["win current", "win", "1.4.2", "latest"],
  ["mac, release without dmg (like real v1.2.0)", "mac", "1.4.1", "latest", { ...release, assets: release.assets.slice(0, 2) }],
  ["mac, release with dmg but no AppImage", "mac", "1.4.1", "available", { ...release, assets: [release.assets[0], release.assets[2]] }],
];
let fail = 0;
for (const [name, os, cur, want, rel] of cases) {
  const r = await run(os, cur, rel);
  const ok = r.state === want; if (!ok) fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: ${r.state}${r.downloaded ? " (downloaded " + r.downloaded.split("/").pop() + ")" : ""}`);
}
// version ordering spot check
const newer = new Function(grab("function newer(", "// Mix two") + "return newer;")();
for (const [a, b, w] of [["1.4.10", "1.4.9", true], ["1.4.1", "1.4.1-beta.2", true], ["1.4.1", "1.4.2", false]]) {
  const ok = newer(a, b) === w; if (!ok) fail++; console.log(`${ok ? "PASS" : "FAIL"}  newer(${a}, ${b}) = ${newer(a, b)}`);
}
process.exit(fail ? 1 : 0);
