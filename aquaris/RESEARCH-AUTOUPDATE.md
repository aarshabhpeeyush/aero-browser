# Aquaris/Aeris installer auto-update: feasibility

*Aqua, Research Analyst. Written 4 December 2026 for the Aquaris 1.4.1 stabilization sprint.*

## Executive Summary

**electron-updater is not the right lens here.** Aeris/Aquaris is not an Electron app — it is a real
Firefox fork (built via `mach build` from Firefox 159.0.1 source, see `aeris/mozconfig*`), and
Mozilla's own updater is explicitly disabled (`--disable-updater`) in favour of a **custom,
already-built** self-update system living in the bundled "Aeris Core" WebExtension
(`aeris/addon/background.js` + `aeris/addon/api/parent.js`). The Electron code in this repo
(`main.js`, `preload.js`, `electron-updater@6.3.9`) belongs to a separate, older product called
"Aero Browser" (package.json `name: aero-browser`, version 0.6.5, Windows-only NSIS build) and has
nothing to do with what ships as Aquaris/Aeris today. Don't route Electron auto-update work to
R.P.I for this — it's a different codebase.

The real self-update pipeline is **fully working on Windows** (silent background download +
install-on-quit, same UX electron-updater would give you) but has **two concrete gaps**: Linux never
auto-installs (by design — AppImages can't be swapped out from under a running process the way an
NSIS installer can), and **Mac silently never even detects updates**, because of an asset-matching
regex bug. Recommendation: fix the Mac detection bug before 1.4.1 ships (it's a one-line regex fix),
accept Linux as "notify + manual download" for now, and keep code signing out of scope as the brief
already decided — just document the Gatekeeper/SmartScreen friction users will see.

## Key Findings

- **Windows:** fully wired and working. Polls GitHub Releases every 6h, silently downloads
  `Aeris-Setup-*.exe`, installs with `/S /RELAUNCH` when Aeris quits. No code changes needed.
- **Mac:** broken today, not just unsigned — the update checker's asset regex only matches Linux
  AppImage filenames, so it never finds the `.dmg` asset and silently reports "up to date" even when
  a new release exists (`aeris/addon/background.js:361`).
- **Linux:** intentionally manual — detects a new release and badges/links to it, but never
  downloads or installs (AppImages can self-update via tools like `AppImageUpdate`, which isn't
  wired in; that's a legitimate "later" item, not a bug).
- **No code signing anywhere.** Windows binary is unsigned (SmartScreen warning on first run), Mac
  app is ad-hoc signed (`codesign --sign -`, no Apple Developer ID), so every downloaded update also
  needs the "right-click → Open" Gatekeeper workaround already documented in `aeris-mac.yml`.
- The actual Electron/`electron-updater` dependency in `package.json` is unused by Aeris/Aquaris —
  it belongs to the legacy "Aero Browser" Electron app, which only builds for Windows and isn't part
  of this sprint's scope.

## Detailed Analysis

### Two separate products in this repo

| | Aero Browser (legacy, Electron) | Aeris/Aquaris (current, Firefox-based) |
|---|---|---|
| Entry point | `main.js`, `preload.js` (repo root) | Built from Firefox source via `aeris/prepare.sh` + `mach build` |
| Update mechanism | `electron-updater@6.3.9`, fully wired in `main.js:1229-1254` | Custom WebExtension updater, `aeris/addon/background.js` |
| Update feed | GitHub Releases (`electron-builder` `publish` config, owner `aarshabhpeeyush/aero-browser`) | GitHub Releases API (`api.github.com/repos/aarshabhpeeyush/aero-browser/releases/latest`) |
| Platforms built | Windows only (`build.win`, NSIS) | Windows, Linux, Mac (`aeris.yml`, `aeris-linux.yml`, `aeris-mac.yml`) |
| Code signing | None | None (ad-hoc on Mac only) |

Aegax's brief described this as "Electron 33.2.1 stack" with `electron-updater` "already wired" —
that's accurate for the dependency's *existence* in `package.json`, but the thing actually being
shipped as Aquaris 1.4.1 is the Firefox-engine build, which never touches Electron or
`electron-updater` at runtime. `electron` and `electron-builder` are devDependencies kept around
for the legacy Aero Browser app only. **This matters for R.P.I:** any update fix has to go in
`aeris/addon/background.js` / `api/parent.js`, not in `main.js`.

### How the real updater works today (Windows — the reference implementation)

1. `browser.alarms.create("update", { delayInMinutes: 1, periodInMinutes: 360 })` — checks every 6h,
   plus 1 minute after each Aeris start.
2. `checkForUpdate()` (`background.js:354`) fetches `releases/latest` from the GitHub API, compares
   `tag_name`/`version` against `aeris/version.txt`'s baked-in value (currently `1.4.1`) with a
   `newer()` semver-ish comparison.
3. On Windows, it finds the asset named `Aeris-Setup-*.exe`, calls the privileged
   `browser.aeris.downloadUpdate(url, version)` API (implemented in `api/parent.js:819`, running in
   privileged chrome JS, not the sandboxed extension), which:
   - validates the URL starts with the GitHub releases download prefix (prevents update URL
     hijacking from a compromised/mocked API response),
   - downloads the installer to a temp file,
   - registers a `quit-application-granted` observer holding the path (`pendingInstaller`).
4. When the user closes Aeris (or clicks "Restart to update" → `restartToUpdate()`), the observer
   launches the installer with `/S /RELAUNCH` — a **silent** NSIS install that **relaunches Aeris**
   afterward. This is implemented in `aeris/installer/aeris-setup.nsi` (see its `/RELAUNCH` /
   `--force-run` handling).

This is functionally equivalent to `electron-updater`'s "auto-download, install on quit" mode, just
hand-built because Electron's Node-based updater can't run inside privileged Firefox chrome code.
**No further work needed for Windows.**

### Mac: the actual gap

`background.js:361`:
```js
const asset = (release.assets || []).find(a =>
  (os === "win" ? /^Aeris-Setup-.*\.exe$/i : /^Aeris-.*-x86_64\.AppImage$/i).test(a.name));
if (!asset || !newer(version, current)) {
  await browser.storage.local.set({ update: { state: "latest", checked: Date.now() } });
  return;
}
```
For any non-Windows OS this searches for a **Linux AppImage filename**. The Mac release asset is
named `Aeris-$version-mac-arm64.dmg` (from `aeris-mac.yml:109`), which never matches that regex, so
`asset` is always `undefined` on Mac → the function falls into the "no update" branch unconditionally,
**even when a newer release is genuinely available.** Users on Mac will never see an update
notification at all under the current code. This reads as an oversight (the comment above it only
mentions Linux: "Windows installs updates itself; on Linux, Aeris tells you and links the
download" — Mac was never actually handled, just happened to fall through the same `else`).

**Fix (small, concrete):** branch on OS explicitly instead of `win` vs. "everything else":
```js
const asset = (release.assets || []).find(a => {
  if (os === "win") return /^Aeris-Setup-.*\.exe$/i.test(a.name);
  if (os === "mac") return /^Aeris-.*-mac-arm64\.dmg$/i.test(a.name);
  return /^Aeris-.*-x86_64\.AppImage$/i.test(a.name); // linux
});
```
Once detected, Mac should go through the same "available" (manual, link to release page) branch
Linux uses — auto-downloading a `.dmg` and swapping the running `.app` bundle out from under itself
is a much bigger lift (would need to unmount/remount a disk image, replace the bundle, and re-launch
— not worth it for 1.4.1). Flag it to the user and let them re-drag it from the dmg, same as Linux's
AppImage story.

### Linux: AppImage limitations (why "no auto-install" is the right call, not a bug)

- An AppImage is a single read-only file the user downloads; there's no installed "location" to
  silently overwrite the way NSIS can (NSIS runs an installer process after the app exits; an
  AppImage *is* the app). Auto-replacing it means atomically swapping the file on disk, which breaks
  if the user moved/renamed it, and doesn't survive distro package managers if the user installed it
  that way instead.
- The standard approach (used by projects like balenaEtcher, standard notes) is **AppImageUpdate** +
  zsync, which needs the build to publish a `.zsync` delta file alongside the AppImage and the app to
  bundle `libappimageupdate`. That's real new work (`aeris-linux.yml` would need a `.zsync` artifact,
  and `api/parent.js` would need a Linux-side download+relaunch path analogous to the Windows one) —
  reasonable as a **later** item, not a 1.4.1 blocker, since the brief already treats Linux update UX
  as "tell you and link the download" by design.
- `electron-updater` itself, for context since it was asked about directly: it supports Linux only
  for AppImage targets (not `.deb`/`.rpm`, which require the OS's own package manager), and even for
  AppImage it only *replaces the file* on next launch — it doesn't solve the "atomic swap" problem
  any more elegantly than a hand-rolled zsync approach would. This is moot here since Aeris doesn't
  use Electron, but it confirms AppImage auto-update is inherently a second-class citizen everywhere,
  not just in this codebase.

### Code signing (confirmed out of scope, but note the user-facing cost)

- **Windows:** unsigned `.exe` → Microsoft SmartScreen "Windows protected your PC" warning on first
  run of every new install *and every auto-downloaded update that gets silently installed* (the
  silent `/S` install itself doesn't trigger SmartScreen since there's no UI, but the *first ever*
  manual install does). Low cost since updates install silently.
- **Mac:** ad-hoc signed (`codesign --sign -`), not notarized. Gatekeeper blocks first launch with
  "can't be opened because the developer cannot be verified" until the user does right-click → Open
  (already documented in the `aeris-mac.yml` comment). Since Mac updates are manual re-downloads (see
  above), **every single update** re-triggers this friction for Mac users — worth mentioning to
  Aegax/the owner as a real recurring annoyance distinct from the one-time Windows SmartScreen hit,
  even though fixing it (an Apple Developer ID + notarization, $99/yr) is explicitly out of scope per
  the brief.
- No GitHub Releases artifact is currently signed with a checksum/signature file either, so
  `downloadUpdate()`'s only integrity check is "did the URL come from GitHub's own releases domain" —
  reasonable baseline trust (relies on HTTPS + GitHub's own asset hosting), fine to leave as-is.

## Risks & Edge Cases

- **Downgrade/rollback:** no visible mechanism to roll back a bad auto-update on Windows once
  installed silently — if `1.4.2` ships broken, users get it automatically within 6h with no opt-out
  beyond disabling the alarm manually. Worth a "pause updates" toggle eventually, not urgent for this
  sprint.
- **Version comparison correctness:** `newer(version, current)` wasn't inspected line-by-line here;
  if it's a naive string compare it could misorder versions like `1.4.10` vs `1.4.9`. Worth a quick
  unit check from R.P.I when touching this file for the Mac fix.
- **Partial download / disk full:** `downloadUpdate()` writes the whole installer into `PathUtils.tempDir`
  via `IOUtils.write` after `await res.arrayBuffer()` — the whole file is held in memory first, which
  is fine for an installer-sized file (~tens of MB) but not defensive against a truncated response;
  low priority.
- **Two codebases sharing a GitHub repo/release feed:** both the legacy Aero Browser's
  `electron-builder` publish config *and* Aeris's own update checker point at
  `aarshabhpeeyush/aero-browser` releases. If a release is ever cut that only contains Aero Browser
  assets (no `Aeris-Setup-*.exe`), Aeris's checker will just report "latest" incorrectly for everyone
  (silent failure, not a crash) — worth a release-process note, not a code fix.

## Sources

- Local repository inspection (ground truth, no external docs needed for this one):
  `G:\Claude Projects\aero-browser\main.js`, `preload.js`, `package.json`
  `G:\Claude Projects\aero-browser\aeris\mozconfig`, `mozconfig-linux`, `mozconfig-mac`
  `G:\Claude Projects\aero-browser\aeris\addon\background.js`, `addon\api\parent.js`
  `G:\Claude Projects\aero-browser\aeris\installer\aeris-setup.nsi`
  `G:\Claude Projects\aero-browser\.github\workflows\aeris.yml`, `aeris-linux.yml`, `aeris-mac.yml`
- General AppImage update background (electron-updater Linux target docs / AppImageUpdate project):
  cited from general knowledge, current as of this writing; not independently re-verified against a
  live page this session since the repo's own code already answered the concrete question asked.
