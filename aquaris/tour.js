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
const AQUARIS_RELEASE = "1.4.2";
const WHATS_NEW = [
  ["1.4.2", [
    ["left", "Back, Forward and Copy link on web apps", "Websites in windows (YouTube, Gmail, Discord…) have Back and Forward buttons on their title bar, lit up only when there's somewhere to go, plus a button that copies the link of the page you're on."],
    ["store", "A new-look Aqua Store", "The Aqua Store opens on Discover: a big featured app that changes every day, a Top 10, and shelves for Aquaris originals, School & work, Private picks, Learn, Create and Code. Apps are neat rows with a Get or Open button, \"See all\" opens the whole list, and the search box looks through everything at once (try \"gmail\")."],
    ["lock", "A Private tab in the Aqua Store", "Aqua Store → Private has over 100 open-source and privacy-first web apps in 12 groups, each one labelled with the big-company app it can replace: Proton Mail and Tuta instead of Gmail, DuckDuckGo instead of Google Search, Ente instead of Google Photos, Element instead of Discord, Lichess instead of Chess.com, freeCodeCamp instead of Codecademy, Lumo and Duck.ai instead of ChatGPT, and lots more."],
    ["grid", "A new Start menu, with Games and Recent", "The Start menu has a glass corner on the left: the six Arcade games as small icons (point at one to see its name, click to play it straight away) and the apps you opened last. The add, Settings and about buttons sit in one row at the bottom, with Sleep (your apps nap and the lock screen comes up), Restart and Shut down next to them."],
    ["brush", "Minimal is liquid glass now", "In Minimal the whole window is glass with a faint rainbow where the light hits the edge, your work sits on a clean panel inside it, sidebars float on the glass and the window buttons are one small capsule. Settings → Glass slides it from clear to frosted. Spotlight is liquid glass too."],
    ["star", "Aquaris windows wear the gel", "The window buttons are shiny gel beads (the close one red), every Settings section has its own coloured gel tile, and the Aqua Store's cards can be read in dark mode again. Spotlight matches: a silver gel search band, with a blue gel on the result you pick."],
    ["pc", "Your PC games moved into PC Apps", "PC Apps has two tabs now: Apps and Games. The separate Games app is gone, and so is the Arcade app (its games are in the Start menu). Prompter is in the Aqua Store instead of built in, and the top bar leaves music to the Island when the Island is on."],
    ["globe", "Aerlite: Aeris inside Aquaris, made simple", "Its sliders button opens one small panel with three themes: Aqua glass, Frutiger Dark and DorFIC (orange and white gel). The theme you pick owns the tabs and address bar, so nothing else can change them. Everything else is in the real Aeris."],
    ["store", "58 new web apps in the Aqua Store", "Aqua Store → Web apps has new Learn, Social, Play and Plan & organise sections, plus the big everyday ones: Netflix, Disney+, Instagram, Reddit, Outlook, Slack and Google Translate. Learn has Khan Academy, Duolingo, WolframAlpha and GeoGebra, and Plan & organise has Notion and Trello. Code & engineering gains GitHub, Wokwi, the Arduino Cloud Editor, a circuit simulator and Onshape. There's also Figma, Google Sheets, Slides and Drive, plus handy checks like Speedtest and VirusTotal."],
    ["sparkle", "A real CRT, over everything", "If ShaderGlass is installed, the CRT screen is now drawn by real CRT shaders on your graphics chip, over the whole screen, so programs like Spotify glow and curve just like Aquaris does. It only runs while Aquaris fills the screen, and stops when you turn the CRT off or close Aquaris."],
    ["pc", "Real programs fit in better", "While Aquaris fills the screen, the Windows taskbar stays hidden, so it no longer pops up over the dock when Spotify (or any program) is in front. It comes back as soon as Aquaris closes. Programs that won't shrink to their tile are slid back onto the screen, so their close button is never out of reach. And in PC Apps, right-click an app to put it on the desktop or keep it in the dock."],
    ["globe", "Two browsers, your pick", "Aerlite and MeridiLite are now apps of their own. Aerlite comes with Aquaris and MeridiLite is in the Aqua Store, so you can have one or both. Settings → Web browser picks your default: that's where links, searches and links from other programs open. Aerlite's New Tab now matches its theme too (Aqua glass, Frutiger Dark or DorFIC)."],
    ["sliders", "Theme Studio moved into Settings", "Design your own look from Settings → Appearance → Your own. One place for every look."],
    ["game", "A brand-new Arcade", "Six games now, all under the sea. Three new ones: Coral Break (bounce a pearl to break the coral), Sea Mines (clear the sea floor without hitting a mine) and Drift (steer a submarine through a cave). And the first three got much better: combos and special bubbles in Bubble Pop, striped drops and rainbow orbs in Drop Swap, and three sizes with a peek in Memory Tides. Every game gives you 1 to 3 stars."],
    ["grid", "Tidier, with less to learn", "Some things that did the same job are one now. Games holds your PC games and the Arcade. There's one Drop-down instead of two. Settings → Desktop → Memory is one choice (Balanced, Save the most, or Off) instead of two switches. And the just-for-fun add-ons (Keyboard sounds, Island) sit under Extras."],
    ["video", "Transcribe", "Right-click a video or voice recording in Files → Transcribe: what's said comes out as a text file next to it, with the time of each line. It runs on your computer (the speech model downloads once, about 100 MB), so nothing leaves it."],
    ["speaker", "Real keyboard sounds", "Every keyboard sound is now a real recording, with each key's own press and release: IBM Model M (buckling springs), Cherry MX Black (linear), MX Brown (tactile), MX Blue (clicky) and Topre. (Recordings from Bucklespring by Ico Doornekamp and Mechvibes by Hai Nguyen.)"],
    ["grid", "PC Apps", "Every app on your computer in one place, with its real icon: Spotify, Steam, Discord and Store apps too. Find one by typing, click to open it, star your favourites, or right-click → Add to desktop."],
    ["grid", "Tide Tiler tiles real programs", "Programs you open while Aquaris runs get their own tile next to your Aquaris windows. Only ones you can resize: games that keep one size are never touched, and a program that moves its own window, or sits behind Aquaris, never leaves an empty gap. (Windows and Linux; Tide Tiler → PC windows.)"],
    ["globe", "Aquaris can be your default browser", "Settings → Web browser → Default browser: links you click in other apps (Discord, emails, documents) open inside Aquaris, in Aerlite or MeridiLite."],
    ["code", "Python in the Terminal", 'Type python for a >>> prompt, or python file.py to run a script in the folder you\'re in (it can read and write the files there). Type install python to get the Python app with an editor.'],
    ["code", "A smarter Terminal", "Tab finishes commands and file names, and a faint guess from what you typed before shows up (→ takes it). Typing aq always brings you back from the PC shell."],
    ["down", "Drop-down", "An add-on: press Ctrl+` anywhere and the Terminal, Games or Settings (your pick) drops down from the top of the screen. Turn it on in Settings → Add-ons."],
    ["video", "CRT screen", "Settings → Appearance → CRT screen makes everything look like an old tube TV: phosphor stripes, scanlines, glow and curved glass, in Subtle, Classic or Arcade. Drawn by your graphics chip so it stays smooth; Curved picture bends it too (heavier)."],
    ["chip", "Balanced mode: less lag, memory in check", "On by default. Apps you can't see rest: they keep everything (your drawing, your video) but stop drawing themselves until you look again. Memory stays under 30% of your computer's, and the glass is a little lighter. Turn it off in Settings → Desktop or the Task manager."],
    ["moon", "Napping loses nothing", "A napped app wakes up on the page you left (the video you were watching), and apps with unsaved work or playing sound never nap by themselves. The RAM limiter now frees memory first, unloads old Aeris tabs, then naps; the CPU limiter no longer flips on and off."]
  ]],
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
