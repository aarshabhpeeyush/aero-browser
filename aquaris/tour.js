// ======================================================================================
// ============================ THE TOUR and WHAT'S NEW ===================================
// ======================================================================================
// The first time you open Aquaris, a short tour shows the everyday things: the dock, the start
// menu, windows, Spotlight, Control Centre, Aeris, Capture and Add-ons, then a page of shortcuts.
// After an update, a small window (it can't be resized) says what's new. Both can be opened again
// from the Aquaris menu.
//
// To ship an update: bump AQUARIS_RELEASE and put what's new at the TOP of WHATS_NEW, in short,
// simple words.

DEFAULTS.aquarisToured = false;
DEFAULTS.aquarisSeenVersion = "";
const AQUARIS_RELEASE = "1.4.1";
const WHATS_NEW = [
  ["1.4.1", [
    ["star", "A look that matches the icons", "The Aquaris style is new: glossy buttons, switches, menus, dock and title bars, like its icons, in light and dark. Its wallpaper is the Aqua one. (Frutiger Aqua is gone; Minimal is still in Settings → Appearance.)"],
    ["box", "Apps built from their icons", "Calculator has a mint screen and an orange =, Notepad is yellow lined paper, Capture's Record is a red gel, and every app wears its icon's colour."],
    ["clock", "A new Clock", "The Clock is its icon, big and ticking: a glossy rim, a glass shine, an orange seconds hand. Pick its colour, day or night, the numbers and the seconds with the gear."],
    ["grid", "Several windows and a better dock", "Open more than one window of an app (right-click → New window, or Ctrl+click its dock icon). Rest the pointer on a dock icon to see its windows. Drag icons to reorder the dock, and right-click the dock to put it on the left or right."],
    ["view", "The Aquaris pointer, everywhere", "On Windows and Linux, Settings → Appearance → Pointer now changes your computer's real pointer, not just the one in Aquaris. Every kind has an Aquaris version: the arrow, the hand, text, busy, resize, move and more. Normal puts your old pointer back, and the Size slider makes it bigger right away. (A Mac doesn't allow this, so there it stays inside Aquaris.)"],
    ["folder", "Files, like a Mac's Finder", "Four views (Icons, List, Columns, Gallery: Ctrl+1 to 4), folders that fold open in List, Recents, colour tags, and Quick Look: pick a file and press Space to peek inside."],
    ["gear", "Settings in the dock, add-ons inside it", "Settings always has its place in the dock. Add-ons (Aqua Bar, Tide Tiler, Spotlight and the rest) now live in Settings, under their own heading."],
    ["globe", "Aeris keeps its own theme", "The theme you pick in Aeris dresses the whole Aeris window and no longer changes the Aquaris desktop. Firefox's look shows plain, and Aeris's settings open as a sidebar."],
    ["view", "Easier with a screen reader", "Icon buttons, the dock, menus, Files and Settings now tell a screen reader what they are: each file's name and kind, which view and setting is picked, and which apps are open."],
    ["brush", "Bigger text and high contrast", "Settings → Personalise has Text size (up to 150%) and High contrast: black and white with a stronger blue and hard edges, still in the gel style. High contrast follows your computer's own setting until you choose."],
    ["folder", "Little fixes", "Drop-down lists (like \"Files of type\") open properly, minimised windows no longer leave a small picture behind, and Tide Tiler keeps tiling while the Clock is open."]
  ]],
  ["1.4.0", [
    ["play", "Aqua Player", "Watch videos, play music and look at photos. Open them from Files, or drop them on the player. It even finds subtitles by itself."],
    ["folder", "App folders", "Drag an app onto another app, on the desktop or in the start menu, to make a folder, just like on a phone."],
    ["view", "Tab pictures", "In Aeris, hold Ctrl and tap Tab to see pictures of your tabs. Let go to jump to one."],
    ["globe", "Aeris looks like Aeris", "The Aeris window follows your Customize choices, has tab groups, and links can open in a new tab, window, desktop or group."],
    ["store", "Aqua Store", "AquaApps is now the Aqua Store. Web apps has new websites that do the job of computer programs, picking private ones where possible (Proton Mail, CryptPad, Jitsi, Ente…), plus Teams, Meet, StreamYard instead of OBS, and Claude, Gemini and ChatGPT."],
    ["wifi", "Internet speed test", "Open the Wi-Fi menu and press \"Test my speed\" to see your download, upload and ping, like fast.com."],
    ["box", "Firefox extensions", "Add uBlock Origin, Dark Reader and more from Aqua Store → Extensions. They work in every app and window."],
    ["clock", "A Bauhaus clock", "The Clock app is made of bold shapes now, with three faces and four colour sets. Click the gear to change it."],
    ["star", "The Aquaris pointer", "Aquaris's own pointer is on by default, and it stays the same inside app windows. Over links and buttons it turns into a hand."],
    ["search", "Spotlight is an add-on", "Spotlight (Ctrl+Space) replaced Ripple. It's on by default, and you can turn it off in Add-ons."]
  ]],
  ["1.3.0", [
    ["bell", "Island", "A pill at the top that shows music, timers and recordings."],
    ["camera", "Capture editor", "Trim your recordings, add zooms, a frame and a background."],
    ["drive", "Storage in Tidy", "See what fills your drive: big files, old files and duplicates."]
  ]]
];

const TOUR_KEYS = [
  ["Ctrl", "Space", "Spotlight: find apps, files, settings, sums"],
  ["Alt", "Shift", "T", "Switch windows"],
  ["Ctrl", "Tab", "Switch tabs in Aeris, with pictures"],
  ["Ctrl", "Shift", "S", "Capture: screenshot part of the screen"],
  ["Ctrl", "Shift", "V", "Clipboard history"],
  ["Ctrl", "Alt", "← →", "Move between desktops"],
  ["Ctrl", "Alt", "F", "Focus (an add-on): blur everything else"],
  ["Ctrl", "Alt", "L", "Lock the screen"],
  ["Ctrl", "Alt", "Esc", "Task manager"],
  ["F11", "Full screen"]
];

// Each step: [title, words, what to point at (or nothing for the middle of the screen), extra]
const TOUR_STEPS = [
  ["Welcome to Aquaris 👋", "Aquaris is a desktop for your apps and websites. This tour takes about a minute. You can skip it, and see it again any time from the Aquaris menu."],
  ["The dock", "Your favourite apps live here. Click one to open it. Right-click it for more, like keeping it in the dock.", "#dock"],
  ["All your apps", "This button shows every app, with a search box. Drag one app onto another to make a folder, like on a phone.", "#dockLauncher"],
  ["The desktop", "Double-click an icon to open it. Drag icons to move them around.", "#icons"],
  ["Windows", "Drag a window by its top bar. Drop it on the left or right edge to fill half the screen, or in a corner for a quarter. Alt+Shift+T switches between windows."],
  ["Spotlight", "Press Ctrl+Space (or click the magnifying glass) to find anything: apps, files, settings, websites, or a sum like 12*8.", "#tbSearch"],
  ["Control Centre", "Wi-Fi, sound, brightness and dark mode are all in here.", "#tbQuick"],
  ["Aeris, your browser", "Websites open in Aeris. Ctrl+Tab shows pictures of your tabs. Right-click a link to open it in a new tab, window or tab group."],
  ["Capture", "Ctrl+Shift+S takes a screenshot of part of the screen. The Capture app also records your screen, and its editor adds zooms and a nice background."],
  ["Add-ons ✨", "Add-ons change how Aquaris works: Island at the top, Aqua Bar, Tide Tiler for tidy windows, Focus, Spotlight and more. They are in Settings, under Add-ons.", null, "addons"],
  ["Shortcuts", "", null, "keys"]
];

const isTestCopy = () => inChrome && Services.prefs.getBoolPref("aeris.aquaris.testKeepWindows", false) && !Services.prefs.getBoolPref("aeris.aquaris.testTour", false);

function startTour(at = 0) {
  endTour(false);
  const box = html("div");
  box.id = "tour";
  const hole = html("div", "tour-hole");
  const card = html("div", "tour-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "Aquaris tour");
  box.append(hole, card);
  document.body.append(box);
  closeOverlays();
  const show = i => {
    at = i;
    const [title, words, target, extra] = TOUR_STEPS[i];
    const el = target && $(target);
    const r = el && !el.hidden && el.getBoundingClientRect();
    const has = r && r.width && r.height;
    box.classList.toggle("centre", !has);
    if (has) Object.assign(hole.style, { left: r.left - 8 + "px", top: r.top - 8 + "px", width: r.width + 16 + "px", height: r.height + 16 + "px" });
    setHTML(card, `<div class="tour-step">${i + 1} of ${TOUR_STEPS.length}</div><h2></h2><p></p><div class="tour-extra"></div>
      <div class="tour-foot"><button class="btn tour-skip">${i === TOUR_STEPS.length - 1 ? "" : "Skip"}</button><span class="mx-flex"></span>
      ${i ? `<button class="btn tour-back">Back</button>` : ""}<button class="btn primary tour-next">${i === TOUR_STEPS.length - 1 ? "Start using Aquaris" : "Next"}</button></div>`);
    card.querySelector("h2").textContent = title;
    card.querySelector("p").textContent = words;
    card.querySelector("p").hidden = !words;
    card.querySelector(".tour-skip").hidden = i === TOUR_STEPS.length - 1;
    const x = card.querySelector(".tour-extra");
    if (extra === "keys") {
      const t = html("div", "tour-keys");
      for (const k of TOUR_KEYS) {
        const row = html("div", "tour-key");
        const keys = html("span", "tour-kbds");
        for (const p of k.slice(0, -1)) keys.append(html("kbd", "", p));
        row.append(keys, html("span", "", k[k.length - 1]));
        t.append(row);
      }
      x.append(t);
    } else if (extra === "addons") {
      const b = html("button", "btn", "Open Add-ons now");
      b.addEventListener("click", () => { endTour(true); openSettingsAt(ADDON_INFO[0][1]); });
      x.append(b);
    }
    // Put the card next to what it's about, or in the middle
    card.style.left = card.style.top = "";
    if (has) {
      const cw = 360, below = r.bottom + 20, above = r.top - 20;
      const ch = card.offsetHeight || 200;
      const left = Math.max(12, Math.min(innerWidth - cw - 12, r.left + r.width / 2 - cw / 2));
      card.style.left = left + "px";
      card.style.top = (below + ch < innerHeight - 12 ? below : Math.max(12, above - ch)) + "px";
    }
    card.querySelector(".tour-next").focus();
  };
  card.addEventListener("click", e => {
    if (e.target.closest(".tour-next")) at === TOUR_STEPS.length - 1 ? endTour(true) : show(at + 1);
    else if (e.target.closest(".tour-back")) show(at - 1);
    else if (e.target.closest(".tour-skip")) endTour(true);
  });
  box.addEventListener("keydown", e => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); endTour(true); }
    if (e.key === "ArrowRight") show(Math.min(TOUR_STEPS.length - 1, at + 1));
    if (e.key === "ArrowLeft") show(Math.max(0, at - 1));
  });
  addEventListener("resize", startTour.re = () => $("#tour") && show(at));
  show(at);
}
function endTour(done) {
  $("#tour")?.remove();
  removeEventListener("resize", startTour.re || (() => {}));
  if (done) store.set({ aquarisToured: true, aquarisSeenVersion: AQUARIS_RELEASE }), Object.assign(settings, { aquarisToured: true, aquarisSeenVersion: AQUARIS_RELEASE });
}

// The "What's new" window: small, and it can't be resized
function showWhatsNew() {
  const app = { id: "whatsnew", name: "What's new", color: "#2a86e8", ui: "star", size: [460, 520] };
  const old = wins.find(w => w.app.id === "whatsnew");
  if (old) return restore(old);
  const win = makeWindow({ app, title: `What's new in Aquaris ${AQUARIS_RELEASE}`, kind: "native" });
  win.el.classList.add("fixed-size");
  win.el.querySelectorAll(".rz").forEach(r => r.remove());
  win.bar.addEventListener("dblclick", e => e.stopImmediatePropagation(), true);
  win.fixedSize = true;
  const page = html("div", "page wn");
  const [ver, items] = WHATS_NEW[0];
  setHTML(page, `<div class="wn-head"><div class="wn-badge">${icon("star")}</div><div><h2>Aquaris ${ver}</h2><p>Here's what we added.</p></div></div><ul class="wn-list"></ul>
    <div class="wn-foot"><button class="btn wn-tour">Take the tour</button><span class="mx-flex"></span><button class="btn primary wn-ok">Got it</button></div>`);
  const ul = page.querySelector(".wn-list");
  for (const [ic, title, words] of items) {
    const li = html("li");
    setHTML(li, `<span class="wn-ic">${icon(ic)}</span><div><b></b><p></p></div>`);
    li.querySelector("b").textContent = title;
    li.querySelector("p").textContent = words;
    ul.append(li);
  }
  page.querySelector(".wn-ok").addEventListener("click", () => closeWin(win));
  page.querySelector(".wn-tour").addEventListener("click", () => { closeWin(win); startTour(); });
  win.body.append(page);
  settings.aquarisSeenVersion = AQUARIS_RELEASE;
  store.set({ aquarisSeenVersion: AQUARIS_RELEASE });
  return win;
}

// On start: new here → the tour; been here before, but not since this update → What's new
(async () => {
  for (let i = 0; i < 120 && !document.body.dataset.account; i++) await new Promise(r => setTimeout(r, 250));
  await new Promise(r => setTimeout(r, 2800));   // after the start-up animation
  while ($("#lock") && !$("#lock").hidden) await new Promise(r => setTimeout(r, 1000));
  if (isTestCopy()) return;
  // Someone who used Aquaris before the tour existed isn't new: they get What's new instead
  const usedBefore = settings.aquarisRecent?.length || settings.aquarisLayout?.length || settings.aquarisApps?.length;
  if (!settings.aquarisToured && !usedBefore) return startTour();
  if (!settings.aquarisToured) { settings.aquarisToured = true; store.set({ aquarisToured: true }); }
  if (settings.aquarisSeenVersion !== AQUARIS_RELEASE) showWhatsNew();
})();
