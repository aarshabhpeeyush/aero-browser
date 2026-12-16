// ======================================================================================
// ============================ THE TOUR and WHAT'S NEW ===================================
// ======================================================================================
// The first time you open Aquaris, the welcome (welcome.js) sets it up and offers the tour.
// After an update, a small window (it can't be resized) says what's new. Both can be opened again
// from the Aquaris menu.
//
// To ship an update: bump AQUARIS_RELEASE and put what's new at the TOP of WHATS_NEW, in short,
// simple words.

DEFAULTS.aquarisToured = false;
DEFAULTS.aquarisSeenVersion = "";
const AQUARIS_RELEASE = "1.5.0";
const WHATS_NEW = [
  ["1.5.0", [
    ["heart", "Desktop buddies", "Little pixel friends that live on your desktop: Pip the axolotl, Onyx the cat, Sunny the chick, Moss the frog and Glimmer the jellyfish. They walk about, sit on your windows, and the cheeky ones drag windows around. Pick one up with the mouse, or fling it and let go to throw it. Get them in the Aqua Store, under Buddies."],
    ["up", "Make your own buddy", "Put your drawings, GIFs or videos in a zip and add it in Aqua Store, Buddies. Aquaris checks it and plays every animation for you, and you can send it to the store so other people can get it."]
  ]],
  ["1.4.3", [
    ["down", "Updates arrive by themselves", "Aquaris now gets its own small updates from GitHub, checks they really came from Aquaris, and puts them in the next time it starts. You'll see a note when one is ready. (Turn it off in Settings, Updates.)"],
  ]],
  ["1.4.2", [
    ["puzzle", "Extensions in Aqua Bar", "The Extensions button (the puzzle piece) is also a module in Aqua Bar, next to Control Centre."],
    ["grid", "Widgets and icons share one grid", "Widgets now snap to the same spots as your desktop icons, and icons step out of the way instead of hiding underneath a widget."],
    ["shapes", "Matching icon shapes", "In Minimal, website icons like Zoom, Discord and Gmail sit on the same rounded tile as Aquaris's own icons, tinted to match each one (and darker in dark mode). In Aquaris Sea they get the same gel shine as Aquaris's icons."],
    ["lock", "A polished lock screen", "The date above a big, bold time, your wallpaper clear behind it, and a soft pill to unlock. The Games corner in the launcher is never empty any more."],
    ["wallpaper", "All the wallpapers, everywhere", "Silk, Bloom, Sunset hills, Arcs, Panes, Sea glass, Caustics, Surface and Midnight are now in the top-bar wallpaper picker, Theme Studio and the lock screen too."],
    ["motion", "Calmer, smoother motion", "Windows grow out of their dock icon and shrink straight back into it, menus appear straight away, and the dock's icons swell gently as you pass. Nothing bounces. (Less motion still turns it all off.)"],
    ["clock", "New desktop widgets", "Widgets snap into a neat grid and come in Small or Wide (right-click one). Each looks like its app: a real clock dial, a piece of sky for Weather, a yellow notepad. Drag one onto another and it moves out of the way."],
    ["box", "Extensions on the top bar", "The puzzle piece on the top bar lists your Firefox extensions. Click one, like a VPN, to open its own panel right there."],
    ["folder", "Gel and glass inside apps", "Files, Capture, Aqua Store and Theme Studio match the rest of your look on the inside too: gel toolbars and plates in Aquaris Sea, floating glass in Minimal."],
    ["sun", "Minimal gets its own icons", "Every Aquaris app has a new icon in Minimal: calm rounded tiles with Liquid Glass pictures, to match its glass switches. Aquaris Sea keeps the glossy gel ones."],
    ["trash", "A Trash can on the dock", "At the far right of the dock: click to open the Recycle Bin, right-click to empty it (it always asks first). It looks full when something's in it."],
    ["sliders", "Colour boost", "The CRT screen's richer colours without the CRT lines: Settings → Appearance, in Gentle, Classic or Punchy."],
    ["image", "Video wallpapers from the top bar", "The wallpaper button now takes videos as well as pictures. They sit in your list with a little play badge, and work with the slideshow too."],
    ["folder", "Files remembers how you sort", "Files starts with the newest first, and keeps whatever sort you pick for next time."],
    ["grid", "Windows stay clear of the dock", "New windows never open with their bottom hidden behind the dock any more."],
    ["brush", "Gel everywhere in Aquaris Sea", "Round gel window buttons, a different coloured tile for every add-on in Settings, glossy setting groups, menus with symbols, and a little green tick when you're all caught up. Dark mode is now deep blue glass instead of grey."],
    ["sun", "Three looks: Aquaris Sea, Aquaris 1 and Minimal", "The glossy look is now called Aquaris Sea. Aquaris 1 brings back the first look, with soft white glass, flat colour icons and the Tide wallpaper. Pick one in Settings → Appearance or in the quick settings."],
    ["image", "Nine new wallpapers", "Minimal gets Silk, Bloom, Sunset hills, Arcs and Panes. Aquaris Sea gets Sea glass, Caustics, Surface and Midnight. \"Matches the style\" now picks each style's own one, for light and dark."],
    ["down", "Aquaris updates itself", "Small Aquaris updates (about 3 MB) download by themselves and go in the next time Aquaris starts, or straight away with Restart now. Every one is signed and checked, and if one ever stops Aquaris starting, it goes back to the last one that worked. Settings → Updates shows it all, and new Aeris engines too."],
    ["star", "A welcome for new people", "The first time someone opens Aquaris, a welcome sets it up: their name, photo, Google sign-in and PIN, the look, the colours, and two keys to try. Then a tour in chapters they pick shows the real dock, Store, PC Apps and more, and waits for them to press each shortcut."],
    ["keyboard", "Every shortcut in Settings", "Settings → Keyboard shortcuts lists every shortcut, with a search box, the key card, and a button to take the tour again. The key card is also in the Aquaris menu."],
    ["code", "Settings in the Drop-down", "When the Drop-down add-on shows Settings, all of Settings slides down in the same panel as the Terminal and PC Apps, instead of a separate window."],
    ["brush", "Aquaris's own colour picker", "Every colour choice now opens a picker that matches your look (glossy gel or liquid glass): a colour square, a rainbow strip, the colour's code, ready colours, your recent ones, and an eyedropper that grabs any colour on the screen."],
    ["brush", "Tinted app icons", "Settings → Appearance → App icons → Tinted turns every app icon one colour. Pick from eight colours or any colour you like."],
    ["pin", "Take the browsers off the dock", "Right-click Aerlite or MeridiLite in the dock → Remove from the dock. They still show up while they're open."],
    ["down", "Save and copy pictures", "Right-click a picture on any website: Save picture to Downloads, or Copy picture to paste it straight into another app."],
    ["left", "Back, Forward and Copy link on web apps", "Websites in windows (YouTube, Gmail, Discord…) have Back and Forward buttons on their title bar, lit up only when there's somewhere to go, plus a button that copies the link of the page you're on."],
    ["store", "A new-look Aqua Store", "The Aqua Store opens on Discover: a big featured app that changes every day, a Top 10, and shelves for Aquaris originals, School & work, Private picks, Learn, Create and Code. Apps are neat rows with a Get or Open button, \"See all\" opens the whole list, and the search box looks through everything at once (try \"gmail\")."],
    ["lock", "A Private tab in the Aqua Store", "Aqua Store → Private has over 100 open-source and privacy-first web apps in 12 groups, each one labelled with the big-company app it can replace: Proton Mail and Tuta instead of Gmail, DuckDuckGo instead of Google Search, Ente instead of Google Photos, Element instead of Discord, Lichess instead of Chess.com, freeCodeCamp instead of Codecademy, Lumo and Duck.ai instead of ChatGPT, and lots more."],
    ["grid", "A new Start menu, with Games and Recent", "The Start menu has a glass corner on the left: the six Arcade games as small icons (point at one to see its name, click to play it straight away) and the apps you opened last. The add, Settings and about buttons sit in one row at the bottom, with Sleep (your apps nap and the lock screen comes up), Restart and Shut down next to them."],
    ["brush", "Minimal is liquid glass now", "In Minimal the whole window is glass with a faint rainbow where the light hits the edge, your work sits on a clean panel inside it, sidebars float on the glass and the window buttons are one small capsule. Settings → Glass slides it from clear to frosted. Spotlight is liquid glass too."],
    ["star", "Aquaris windows wear the gel", "The window buttons are shiny gel beads (the close one red), every Settings section has its own coloured gel tile, and the Aqua Store's cards can be read in dark mode again. Spotlight matches: a silver gel search band, with a blue gel on the result you pick."],
    ["pc", "Your PC games moved into PC Apps", "PC Apps has two tabs now: Apps and Games. The separate Games app is gone, and so is the Arcade app (its games are in the Start menu). Prompter is in the Aqua Store instead of built in, and the top bar leaves music to the Island when the Island is on."],
    ["globe", "Aerlite: Aeris inside Aquaris, made simple", "Its sliders button opens one small panel with three themes: Aqua glass, Frutiger Dark and DorFIC (orange and white gel). The theme you pick owns the tabs and address bar, so nothing else can change them. Everything else is in the real Aeris."],
    ["store", "58 new web apps in the Aqua Store", "Aqua Store → Web apps has new Learn, Social, Play and Plan & organise sections, plus the big everyday ones: Netflix, Disney+, Instagram, Reddit, Outlook, Slack and Google Translate. Learn has Khan Academy, Duolingo, WolframAlpha and GeoGebra, and Plan & organise has Notion and Trello. Code & engineering gains GitHub, Wokwi, the Arduino Cloud Editor, a circuit simulator and Onshape. There's also Figma, Google Sheets, Slides and Drive, plus handy checks like Speedtest and VirusTotal."],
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

const isTestCopy = () => inChrome && Services.prefs.getBoolPref("aeris.aquaris.testKeepWindows", false) && !Services.prefs.getBoolPref("aeris.aquaris.testTour", false);

// The welcome, the tour and the key card are in welcome.js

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
  page.querySelector(".wn-tour").addEventListener("click", () => { closeWin(win); startWelcome(6); });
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
  if (!settings.aquarisToured && !usedBefore) return startWelcome();
  if (!settings.aquarisToured) { settings.aquarisToured = true; store.set({ aquarisToured: true }); }
  if (settings.aquarisSeenVersion !== AQUARIS_RELEASE) showWhatsNew();
})();
