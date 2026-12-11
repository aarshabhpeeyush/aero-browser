// The web version's offline copy: Aquaris itself keeps working without internet
// (the apps that are websites still need it). A new version replaces the old copy.
const VERSION = "aquaris-web-40";
const FILES = ["./", "index.html", "aquaris.js", "live.js", "extras.js", "arcade.js", "accounts.js", "wallpapers.js", "desk.js", "share.js", "studio.js", "addons.js", "picker.js", "browser.js", "games.js", "tools.js", "sound.js", "tidy.js", "toolbox.js", "island.js", "capedit.js", "storage.js", "media.js", "tour.js", "extensions.js", "speedtest.js", "selects.js", "clock.js", "dockplus.js", "syscursor.js", "settingsplus.js", "a11y.js", "balance.js", "dropdown.js", "crt.js", "colourpicker.js", "welcome.js", "python.js", "pcapps.js", "defaultbrowser.js", "aerlite.js", "transcribe.js", "clock.css", "icons/apps/player.svg", "meridian.png", "meridian-ui/base.css", "meridian-ui/newtab.css", "meridian-ui/backdrops.js", "meridian-ui/newtab.js", "terminal.js", "apps.js", "aquaris.css", "skins.css", "skins-retro.css", "minimal.css", "gel.css", "appcolours.css", "icon-256.png", "manifest.webmanifest",
  "walls/tide-light.svg", "walls/tide-dark.svg", "walls/dusk.svg", "walls/aqua.svg", "walls/waves.svg", "walls/aero-shine.svg", "walls/woodland.svg", "walls/metro-tiles.svg", "walls/neon-grid.svg", "walls/green-hill.svg", "../themes/index.json", "../icons/aeris-128.png",
  "icons/apps/about.svg", "icons/apps/add.svg", "icons/apps/addons.svg", "icons/apps/aquaapps.svg", "icons/apps/aquadrop.svg", "icons/apps/arcade.svg", "icons/apps/calculator.svg", "icons/apps/capture.svg", "icons/apps/clock.svg", "icons/apps/files.svg", "icons/apps/notepad.svg", "icons/apps/paint.svg", "icons/apps/pcapps.svg", "icons/apps/prompter.svg", "icons/apps/settings.svg", "icons/apps/studio.svg", "icons/apps/terminal.svg", "icons/apps/weather.svg", "icons/games/bubble.svg", "icons/games/swap.svg", "icons/games/memory.svg", "icons/games/coral.svg", "icons/games/mines.svg", "icons/games/drift.svg"];
self.addEventListener("install", e => e.waitUntil(caches.open(VERSION).then(c => Promise.allSettled(FILES.map(f => c.add(f)))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Aquaris's own files: the newest from the internet, or the saved copy when offline
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
