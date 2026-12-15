// ======================================================================================
// ===================== FIRST-RUN WELCOME, THE TOUR, AND THE KEY LIST =====================
// ======================================================================================
// A new person gets a welcome sheet: hello, who's using it (name, photo, Google, PIN), the look,
// the colours, two keys to try, then a tour in chapters they pick. Each tour stop points at the
// real thing, and key stops wait for the keys to be pressed. The last stop is the key card.
// Every shortcut lives in one list (SHORTCUTS) that the key card and Settings → Keyboard
// shortcuts both draw from, so they can't drift apart.

// ----- Every shortcut, in groups. A row is [keys, words] or { addon, keys, words } -----
const keyParts = combo => combo.split("+").map(k => ({ ctrl: "Ctrl", alt: "Alt", shift: "Shift", meta: "Win", space: "Space", "`": "`" }[k.toLowerCase()] || (k.length === 1 ? k.toUpperCase() : k)));
const SHORTCUTS = [
  ["Find and switch", [
    [["Ctrl", "Space"], "Spotlight: find apps, files, settings, sums"],
    [["Alt", "Shift", "T"], "Switch windows"],
    [["Ctrl", "Alt", "← →"], "Move between desktops"],
    [["Ctrl", "Shift", "V"], "Clipboard history"]]],
  ["Websites and browsers", [
    [["Alt", "← →"], "Back and forward"],
    [["Ctrl", "Tab"], "Switch tabs, with pictures"],
    [["Ctrl", "L"], "Type an address"],
    [["Ctrl", "R"], "Reload the page"]]],
  ["Add-ons", [
    { addon: "dropterm", keys: () => keyParts(addon("dropterm").key || "ctrl+`"), words: "Drop-down: slides down from the top" },
    { addon: "focus", keys: () => ["Ctrl", "Alt", "F"], words: "Focus: blur everything else" },
    { addon: "tiler", keys: () => ["Alt", "← ↑ → ↓"], words: "Tide Tiler: move between tiles" }]],
  ["Make, capture and stay safe", [
    [["Ctrl", "Shift", "S"], "Screenshot part of the screen"],
    [["Ctrl", "Alt", "L"], "Lock the screen"],
    [["Ctrl", "Alt", "Esc"], "Task manager"],
    [["Ctrl", "Alt", "] ["], "Next or last wallpaper"],
    [["F11"], "Full screen"]]]
];
const kbds = keys => keys.map(k => `<kbd>${esc(k)}</kbd>`).join("");
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// One group as HTML; in Settings the add-on rows say whether they're on
function shortcutGroup([name, rows], inSettings) {
  const out = rows.map(r => {
    if (Array.isArray(r)) return `<div class="ks-row"><span>${esc(r[1])}</span><em>${kbds(r[0])}</em></div>`;
    const on = addon(r.addon).on;
    const link = inSettings ? `<a data-addon="${r.addon}">${on ? "Change" : "Turn on"}</a>` : "";
    return `<div class="ks-row${on ? "" : " off"}"><span>${esc(r.words)}</span><em>${kbds(r.keys())}</em>${link}</div>`;
  }).join("");
  return `<section class="ks-group"><h4>${esc(name)}${name === "Add-ons" ? " <small>(only when they're on)</small>" : ""}</h4>${out}</section>`;
}

// ----- Settings → Keyboard shortcuts -----
function keysSettingsSection() {
  return `<section class="ks-sec" data-ic="keyboard"><h3>Keyboard shortcuts</h3>
    <div class="ks-cta"><div><b>New to Aquaris, or forgot one?</b><small>Every shortcut is here. Take the tour again, or keep the key card handy.</small></div>
      <button class="btn" data-k="card">Show the key card</button><button class="btn primary" data-k="tour">Take the tour again</button></div>
    <label class="ks-find">${icon("search")}<input type="search" placeholder="Find a shortcut… (try “window”)"></label>
    <div class="ks-groups"></div><p class="hint ks-none" hidden>No shortcut matches that.</p></section>`;
}
function wireKeysSettings(page) {
  const sec = page.querySelector(".ks-sec");
  if (!sec) return;
  const groups = sec.querySelector(".ks-groups"), find = sec.querySelector(".ks-find input");
  const draw = () => {
    setHTML(groups, SHORTCUTS.map(g => shortcutGroup(g, true)).join(""));
    filter();
  };
  const filter = () => {
    const q = find.value.trim().toLowerCase();
    let any = false;
    groups.querySelectorAll(".ks-group").forEach(g => {
      let n = 0;
      g.querySelectorAll(".ks-row").forEach(r => { const hit = !q || r.textContent.toLowerCase().includes(q); r.hidden = !hit; n += hit; });
      g.hidden = !n; any ||= !!n;
    });
    sec.querySelector(".ks-none").hidden = any;
  };
  find.addEventListener("input", filter);
  sec.addEventListener("click", e => {
    const k = e.target.closest("[data-k]")?.dataset.k, a = e.target.closest("[data-addon]")?.dataset.addon;
    if (k === "card") showKeyCard();
    if (k === "tour") startWelcome(6);
    if (a) openSettingsAt(ADDON_INFO.find(x => x[0] === a)?.[1] || "Add-ons");
  });
  draw();
  sec.addEventListener("focusin", draw, { once: true });   // add-ons may have changed since Settings opened
}

// ----- Saving a picture of the key card to Downloads (Windows and Linux app only) -----
async function saveCardPicture(el) {
  try {
    const r = el.getBoundingClientRect(), scale = devicePixelRatio || 1;
    const bmp = await window.browsingContext.currentWindowGlobal.drawSnapshot(new DOMRect(r.left, r.top, r.width, r.height), scale, "white");
    const c = document.createElement("canvas");
    c.width = bmp.width; c.height = bmp.height;
    c.getContext("2d").drawImage(bmp, 0, 0);
    const blob = await new Promise(res => c.toBlob(res, "image/png"));
    const { Downloads } = ChromeUtils.importESModule("resource://gre/modules/Downloads.sys.mjs");
    const dir = await Downloads.getPreferredDownloadsDirectory();
    let path = PathUtils.join(dir, "Aquaris keys.png");
    for (let n = 2; await IOUtils.exists(path); n++) path = PathUtils.join(dir, `Aquaris keys (${n}).png`);
    await IOUtils.write(path, new Uint8Array(await blob.arrayBuffer()));
    toast({ title: "Key card saved", body: `Downloads → ${PathUtils.filename(path)}` });
  } catch (e) { toast({ title: "Couldn't save the key card", body: e.message || String(e) }); }
}

// ======================================================================================
// The welcome sheet
// ======================================================================================
const WELCOME_STEPS = ["Hello", "You", "Your look", "Colours", "Two keys", "All set"];

function welcomeShell(id) {
  $("#" + id)?.remove();
  const box = html("div", "wl");
  box.id = id;
  document.body.append(box);
  closeOverlays();
  return box;
}

// at: the step to open on (1-6). Taking the tour again from Settings opens on 6.
function startWelcome(at = 1) {
  endTour(false);
  const box = welcomeShell("welcome");
  const sheet = html("div", "wl-card");
  sheet.setAttribute("role", "dialog");
  sheet.setAttribute("aria-label", "Welcome to Aquaris");
  box.append(sheet);
  const me = accounts.me();
  let step = at, triedSpace = false, triedDrop = false;
  const rail = WELCOME_STEPS.map((n, i) => `<button data-go="${i + 1}"><i>${i + 1}</i>${n}</button>`).join("");
  setHTML(sheet, `<aside class="wl-rail"><span class="wl-logo"></span><nav>${rail}</nav><small>You can change all of this later in Settings.</small></aside><div class="wl-main"><div class="wl-page"></div><footer class="wl-foot"></footer></div>`);
  const page = sheet.querySelector(".wl-page"), foot = sheet.querySelector(".wl-foot");
  const btn = (cls, text, fn) => { const b = html("button", "btn " + cls, text); b.addEventListener("click", fn); return b; };
  const segOf = (opts, value, pick) => {
    const s = html("div", "seg");
    for (const [v, label] of opts) { const b = html("button", v === value ? "on" : "", label); b.dataset.v = v; b.addEventListener("click", () => { s.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); pick(v); }); s.append(b); }
    return s;
  };
  const savePinIfTyped = async () => {
    const pin = page.querySelector(".wl-pin input")?.value.trim();
    if (!pin) return true;
    if (!/^\d{4,12}$/.test(pin)) { page.querySelector(".wl-pin small.err").hidden = false; return false; }
    await setPin(me, pin);
    return true;
  };
  const saveName = async () => {
    const v = page.querySelector(".wl-name input")?.value.trim();
    if (v != null && v && v !== me.name) { me.name = v; await accounts.save(); drawAccountsAgain(); }
  };

  const draw = () => {
    sheet.querySelectorAll(".wl-rail button").forEach(b => { const n = +b.dataset.go; b.classList.toggle("on", n === step); b.classList.toggle("done", n < step); });
    page.textContent = ""; foot.textContent = "";
    page.dataset.step = step;
    const head = (h, p) => { page.append(html("h2", "", h)); if (p) page.append(html("p", "wl-lead", p)); };
    const next = () => btn("primary", "Next", () => go(step + 1));
    const back = () => btn("", "Back", () => go(step - 1));
    if (step === 1) {
      page.classList.add("wl-hello");
      page.append(html("span", "wl-hello-logo"));
      head("Welcome to Aquaris", "A desktop for your apps and websites. Let's make it yours: it takes about a minute.");
      foot.append(btn("", "Skip, keep the defaults", () => endWelcome()), html("span", "mx-flex"), btn("primary", "Let's go", () => go(2)));
      return;
    }
    page.classList.remove("wl-hello");
    if (step === 2) {
      head("Who's using Aquaris?", "Each person gets their own desktop, settings and website sign-ins. You can add more people later.");
      const you = html("div", "wl-you");
      const av = html("div", "wl-avatar");
      av.append(avatar(me, 96));
      const edit = html("button", "wl-avatar-edit");
      edit.title = "Pick a picture";
      setHTML(edit, icon("camera"));
      const file = html("input"); file.type = "file"; file.accept = "image/*"; file.hidden = true;
      edit.addEventListener("click", () => file.click());
      file.addEventListener("change", () => {
        const f = file.files[0];
        if (!f) return;
        const img = new Image();
        img.onload = async () => {   // shrink it to a small square so the account stays light
          const c = document.createElement("canvas"), s = Math.min(img.width, img.height);
          c.width = c.height = 192;
          c.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 192, 192);
          me.photo = c.toDataURL("image/jpeg", 0.88);
          URL.revokeObjectURL(img.src);
          await accounts.save(); drawAccountsAgain(); draw();
        };
        img.src = URL.createObjectURL(f);
      });
      av.append(edit, file);
      const fields = html("div", "wl-you-fields");
      setHTML(fields, `<label class="wl-field wl-name"><small>Your name</small><input maxlength="40" autocomplete="off"></label>
        <button class="wl-google"${canUseGoogle && !me.email ? "" : " hidden"}><span class="g">G</span><span><b>Sign in with Google</b><small>Optional. Brings your name and photo, and signs you in to Gmail, YouTube and Docs here. You type your password on Google's own page, never in Aquaris.</small></span></button>
        <div class="wl-google-done"${me.email ? "" : " hidden"}>${icon("check")}<span></span></div>
        <label class="wl-field wl-pin"><small>PIN for the lock screen <i>(optional)</i></small><input inputmode="numeric" maxlength="12" placeholder="4 to 12 numbers" autocomplete="off"><small class="err" hidden>A PIN is 4 to 12 numbers.</small></label>`);
      fields.querySelector(".wl-pin input").addEventListener("input", () => { fields.querySelector(".wl-pin .err").hidden = true; });
      fields.querySelector(".wl-name input").value = me.name && me.name !== "New account" ? me.name : "";
      fields.querySelector(".wl-google-done span").textContent = `Signed in as ${me.email}`;
      if (me.pin) fields.querySelector(".wl-pin small").textContent = "Your PIN is set. Type a new one to change it.";
      fields.querySelector(".wl-google").addEventListener("click", async () => {
        await saveName();
        box.hidden = true;   // out of the way while Google's page is open
        googleSignIn(me);
        const back = setInterval(() => { if (!pendingGoogle) { clearInterval(back); box.hidden = false; draw(); } }, 800);
      });
      you.append(av, fields);
      page.append(you);
      foot.append(back(), html("span", "mx-flex"), btn("primary", "Next", async () => { await saveName(); if (await savePinIfTyped()) go(3); }));
      setTimeout(() => fields.querySelector(".wl-name input").focus(), 50);
    }
    if (step === 3) {
      head("Pick your look", "You'll see it change behind this box as you pick.");
      const looks = html("div", "wl-looks");
      for (const [v, name, about] of [["gel", "Aquaris Sea", "Glossy and colourful, like its icons"], ["aq1", "Aquaris 1", "The first look: soft glass, flat icons"], ["minimal", "Minimal", "Calm glass, flat and quiet"]]) {
        const b = html("button", "wl-look" + (settings.aquarisTheme === v ? " on" : ""));
        b.dataset.v = v;
        setHTML(b, `<span class="wl-look-pic"><i></i><i></i><i></i></span><b></b><small></small>`);
        b.querySelector("b").textContent = name; b.querySelector("small").textContent = about;
        b.addEventListener("click", () => save({ aquarisTheme: v }).then(() => { looks.querySelectorAll(".wl-look").forEach(x => x.classList.toggle("on", x === b)); }));
        looks.append(b);
      }
      const row = html("div", "wl-row");
      row.append(html("span", "", "Light or dark"), segOf([["auto", "Auto"], ["light", "Light"], ["dark", "Dark"]], settings.aquarisMode, v => save({ aquarisMode: v })));
      page.append(looks, row);
      foot.append(back(), html("span", "mx-flex"), next());
    }
    if (step === 4) {
      head("Pick your colours", "A wallpaper, and how your app icons look.");
      const walls = html("div", "wl-walls");
      const file = html("input"); file.type = "file"; file.accept = "image/*"; file.hidden = true;
      file.addEventListener("change", () => {
        const f = file.files[0];
        if (!f) return;
        const r = new FileReader();
        r.onload = () => save({ aquarisOwnWall: r.result, aquarisWall: "own" }).then(draw);
        r.readAsDataURL(f);
      });
      // Only the wallpapers made for the look picked on step 3 (all of them are in Settings)
      const mine = settings.aquarisTheme === "gel" ? id => id.startsWith("s-") || id === "aqua"
        : settings.aquarisTheme === "minimal" ? id => id.startsWith("m-")
        : id => ["tide", "dusk", "hills", "aqua"].includes(id);
      for (const [id, name] of WALLS.filter(([id]) => id === "auto" || id === "own" || mine(id))) {
        const b = html("button", "wall w-" + id + (settings.aquarisWall === id ? " on" : ""));
        b.append(html("span", "", id === "own" ? "Your picture…" : name));
        if (id === "own" && settings.aquarisOwnWall) b.style.backgroundImage = `url("${settings.aquarisOwnWall}")`;
        b.addEventListener("click", () => (id === "own" ? file.click() : save({ aquarisWall: id }).then(() => walls.querySelectorAll(".wall").forEach(x => x.classList.toggle("on", x === b)))));
        walls.append(b);
      }
      walls.append(file);
      const icons = html("div", "wl-row");
      const tints = html("div", "tint-dots wl-tints");
      const drawTints = () => {
        tints.textContent = "";
        tints.hidden = settings.aquarisIconStyle !== "tinted";
        for (const [hex, name] of ICON_TINTS) {
          const d = html("button", hex === settings.aquarisIconTint ? "on" : "");
          d.style.setProperty("--dot", hex); d.title = name;
          d.addEventListener("click", () => save({ aquarisIconTint: hex }).then(drawTints));
          tints.append(d);
        }
      };
      icons.append(html("span", "", "App icons"), segOf([["colour", "Colour"], ["tinted", "Tinted"]], settings.aquarisIconStyle, v => save({ aquarisIconStyle: v }).then(drawTints)));
      drawTints();
      page.append(walls, icons, tints);
      foot.append(back(), html("span", "mx-flex"), next());
    }
    if (step === 5) {
      head("Two keys worth knowing", "Try them now: each one ticks when you press it.");
      const D = addon("dropterm");
      const card = (keys, name, words, done) => {
        const c = html("div", "wl-key" + (done ? " done" : ""));
        setHTML(c, `<div class="wl-key-keys">${kbds(keys)}</div><div class="wl-key-text"><b></b><small></small></div><span class="wl-key-tick">${icon("check")} Nice!</span>`);
        c.querySelector("b").textContent = name; c.querySelector("small").textContent = words;
        return c;
      };
      const space = card(["Ctrl", "Space"], "Spotlight", "Find any app, file, setting or website. It does sums too.", triedSpace);
      space.dataset.k = "space";
      const drop = card(keyParts(D.key || "ctrl+`"), "Drop-down", "Slides down from the top of the screen, like a game's console. Press it again to hide it.", triedDrop);
      drop.dataset.k = "drop";
      const what = html("div", "wl-row wl-drop-what");
      const shown = D.on ? D.show || "terminal" : "off";
      what.append(html("span", "", "What slides down"), segOf([["terminal", "Terminal"], ["pcapps", "PC Apps"], ["settings", "Settings"], ["off", "Off"]].filter(([v]) => v !== "pcapps" || inChrome), shown,
        v => setAddon("dropterm", v === "off" ? { on: false } : { on: true, show: v }).then(() => drop.classList.toggle("off", v === "off"))));
      drop.classList.toggle("off", shown === "off");
      drop.append(what, html("p", "wl-key-hint", "` is the key under Esc, left of 1."));
      page.append(space, drop);
      foot.append(back(), html("span", "mx-flex"), next());
    }
    if (step === 6) {
      head(`You're all set${me.name && me.name !== "New account" ? ", " + me.name.split(/\s+/)[0] : ""}`, "Now learn your way around. Pick the chapters you want: each one shows you the real thing and lets you try it.");
      const list = html("div", "wl-chapters");
      TOUR_CHAPTERS.forEach((ch, i) => {
        const l = html("label", "on");
        setHTML(l, `<input type="checkbox" checked><i>${i + 1}</i><span><b></b><small></small></span><em>${ch.stops().length} stops</em>`);
        l.querySelector("b").textContent = ch.name; setHTML(l.querySelector("small"), ch.about);
        l.querySelector("input").addEventListener("change", e => { l.classList.toggle("on", e.target.checked); total(); });
        list.append(l);
      });
      const sum = html("span", "wl-total");
      const total = () => {
        const n = list.querySelectorAll("input:checked").length;
        sum.textContent = n ? `About ${n} min` : "Pick at least one";
        foot.querySelector(".primary").disabled = !n;
      };
      page.append(list);
      foot.append(btn("", "Skip the tour", () => endWelcome()), html("span", "mx-flex"), sum, btn("primary", "Start the tour", () => {
        const picked = [...list.querySelectorAll("input")].map((x, i) => x.checked && i).filter(i => i !== false);
        endWelcome(); startTour(picked);
      }));
      total();
    }
  };
  const go = n => { step = Math.max(1, Math.min(6, n)); draw(); sheet.querySelector(".wl-foot .primary")?.focus({ preventScroll: true }); };
  sheet.querySelector(".wl-rail nav").addEventListener("click", e => { const n = e.target.closest("[data-go]")?.dataset.go; if (n) go(+n); });
  // Step 5: catch the two keys so they tick (they don't open anything while the welcome is up)
  const keys = e => {
    if (box.hidden) return;
    if (e.key === "Escape" && !e.target.closest?.("input")) { e.preventDefault(); e.stopImmediatePropagation(); endWelcome(); return; }
    if (step !== 5) return;
    const D = addon("dropterm");
    const isSpace = e.ctrlKey && !e.altKey && e.code === "Space";
    const isDrop = D.on && matchesCombo(e, D.key || "ctrl+`");
    if (!isSpace && !isDrop) return;
    e.preventDefault(); e.stopImmediatePropagation();
    if (isSpace) triedSpace = true; else triedDrop = true;
    page.querySelector(`.wl-key[data-k="${isSpace ? "space" : "drop"}"]`)?.classList.add("done");
  };
  addEventListener("keydown", keys, true);
  startWelcome.off = () => removeEventListener("keydown", keys, true);
  draw();
}
function endWelcome() {
  startWelcome.off?.();
  $("#welcome")?.remove();
  markToured();
}
function markToured() {
  if (settings.aquarisToured && settings.aquarisSeenVersion === AQUARIS_RELEASE) return;
  Object.assign(settings, { aquarisToured: true, aquarisSeenVersion: AQUARIS_RELEASE });
  store.set({ aquarisToured: true, aquarisSeenVersion: AQUARIS_RELEASE });
}
// "ctrl+`" → does this key press match it?
function matchesCombo(e, combo) {
  const parts = combo.toLowerCase().split("+"), key = parts.pop();
  if (e.ctrlKey !== parts.includes("ctrl") || e.altKey !== parts.includes("alt") || e.shiftKey !== parts.includes("shift")) return false;
  return key === "`" ? e.code === "Backquote" : e.key.toLowerCase() === key;
}

// ======================================================================================
// The tour: chapters of stops
// ======================================================================================
// A stop: { t: title, w: words, at: what to point at (a selector or a function), try: words for
// the "Try it" line, done: () => true once they've done it, show: () => opens the real thing }
// or a key stop: { t, w, keys: [...], match: e => true for the right keys, demo: "switch" }.
// the app in the dock, else its desktop icon, else the Start menu button
const dockOf = id => () => [$(`#dockApps [data-app="${id}"]`), $(`#icons [data-app="${id}"]`)].find(el => el && el.getBoundingClientRect().width) || $("#dockLauncher");
const winOpen = id => () => wins.some(w => w.app.id === id && !w.el.hidden);
const TOUR_CHAPTERS = [
  { name: "The desktop", about: "Dock, Start menu, Games corner, the Aquaris menu", stops: () => [
    { t: "The dock", w: "Your favourite apps live here. Click one to open it. Right-click it to keep it in the dock, or take it off.", at: "#dockApps" },
    { t: "The Start menu", w: "Every app, with a search box, and a Games corner with little games. Drag one app onto another to make a folder, like on a phone.", at: "#dockLauncher", try: "Click it to open the Start menu", done: () => !$("#launcher").hidden },
    { t: "Your desktop", w: "Double-click an icon to open it. Drag icons to move them. Right-click the desktop for wallpapers and more.", at: "#icons" },
    { t: "The Aquaris menu", w: "Settings, What's new, Sleep, Restart and Lock are all in here. So is this tour, if you want it again.", at: "#tbLauncher" }] },
  { name: "Windows", about: "Snap to halves, <kbd>Alt</kbd><kbd>Shift</kbd><kbd>T</kbd> to switch, desktops, napping", stops: () => [
    { t: "Snap windows", w: "Drag a window by its top bar. Drop it on the left or right edge to fill half the screen, at the top to fill it all, or in a corner for a quarter." },
    { t: "Switch windows", w: "Hold Alt and Shift, then tap T to move along your open windows. Let go to jump to the one that's picked.", keys: ["Alt", "Shift", "T"], match: e => e.altKey && e.shiftKey && !e.ctrlKey && e.code === "KeyT", demo: "switch" },
    { t: "Move between desktops", w: "Keep school on one desktop and games on another. Ctrl+Alt and an arrow moves between them.", keys: ["Ctrl", "Alt", "→"], match: e => e.ctrlKey && e.altKey && (e.key === "ArrowRight" || e.key === "ArrowLeft") },
    { t: "Napping apps", w: "A minimised app naps after a few minutes so your computer stays fast. Click it in the dock and it wakes up where you left it." }] },
  { name: "Finding things", about: "Spotlight, clipboard history, Control Centre, notifications", stops: () => [
    { t: "Spotlight", w: "Find any app, file, setting or website, or type a sum like 12*8.", keys: ["Ctrl", "Space"], match: e => e.ctrlKey && !e.altKey && e.code === "Space" },
    { t: "Clipboard history", w: "Everything you copied lately, ready to paste again.", keys: ["Ctrl", "Shift", "V"], match: e => e.ctrlKey && e.shiftKey && !e.altKey && e.code === "KeyV" },
    { t: "Control Centre", w: "Wi-Fi, sound, brightness, light or dark, and your look are all in here.", at: "#tbQuick", try: "Click it to open Control Centre", done: () => !$("#quick").hidden },
    { t: "Notifications", w: "Messages from your apps wait here. Click the bell to see them.", at: "#tbBell" }] },
  { name: "Getting apps", about: "Aqua Store (Top 10, Private), PC Apps and games, web apps, the browsers", stops: () => [
    { t: "The Aqua Store", w: "<b>Discover</b> has a featured app each day and the <b>Top 10</b>. The <b>Private</b> tab has open-source apps that keep your data yours.", at: dockOf("aquaapps"), try: "Open the Aqua Store", show: () => openApp(anyApp("aquaapps")), done: winOpen("aquaapps") },
    ...(inChrome ? [{ t: "PC Apps", w: "The programs and games already on your computer, like Steam, in two tabs: Apps and Games. Open them right from Aquaris.", at: dockOf("pcapps"), try: "Open PC Apps", show: () => openApp(anyApp("pcapps")), done: winOpen("pcapps") }] : []),
    { t: "Web apps", w: "Any website can be an app, with its own window and dock icon. Find one in the Aqua Store's Web apps, or add your own website there." },
    { t: "Your browser", w: "Aeris is your full web browser. Ctrl+Tab shows pictures of your tabs, and Ctrl+L lets you type an address.", at: dockOf("aeris") }] },
  { name: "Making things", about: "Capture, Files, Paint, Notepad, Terminal", stops: () => [
    { t: "Capture", w: "Drag over part of the screen to take a screenshot. The Capture app also records your screen.", keys: ["Ctrl", "Shift", "S"], match: e => e.ctrlKey && e.shiftKey && !e.altKey && e.code === "KeyS" },
    { t: "Files, Paint and Notepad", w: "Your folders and files, a drawing app, and notes that save by themselves. They're all in the Start menu.", at: "#dockLauncher", try: "Open Files", show: () => openApp(anyApp("files")), done: winOpen("files") },
    { t: "Terminal", w: "Type Aquaris commands, or your computer's own. Type help to see what it can do." }] },
  { name: "Add-ons and power keys", about: "Drop-down, Focus, Tide Tiler, lock, task manager, the key card", stops: () => [
    { t: "Add-ons", w: "Add-ons change how Aquaris works: the Island at the top, Aqua Bar, Tide Tiler for tidy windows, Focus, the Drop-down and more. Turn them on in Settings → Add-ons.", try: "Open Add-ons", show: () => openSettingsAt(ADDON_INFO[0][1]), done: winOpen("settings") },
    { t: "Lock the screen", w: "Walking away? Lock it. Your PIN (if you set one) opens it again.", keys: ["Ctrl", "Alt", "L"], match: e => e.ctrlKey && e.altKey && e.code === "KeyL" },
    { t: "Task manager", w: "See what's running and how much memory each app uses, and close one that's stuck.", keys: ["Ctrl", "Alt", "Esc"], match: e => e.ctrlKey && e.altKey && e.key === "Escape" }] }
];

function startTour(chapters = TOUR_CHAPTERS.map((_, i) => i)) {
  if (!Array.isArray(chapters)) chapters = TOUR_CHAPTERS.map((_, i) => i);
  endTour(false);
  const box = welcomeShell("tour");
  const stops = [];
  chapters.forEach((c, n) => TOUR_CHAPTERS[c].stops().forEach((s, i, all) => stops.push({ ...s, chapter: c, n, i, of: all.length })));
  stops.push({ card: true });
  let at = 0, pressed = 0, timer = 0;
  const bar = html("div", "tour-bar");
  const hole = html("div", "tour-hole");
  const card = html("div", "tour-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "Aquaris tour");
  box.append(hole, card, bar);
  const drawBar = s => {
    bar.hidden = !!s.card;
    if (s.card) return;
    setHTML(bar, `<b>Chapter ${s.n + 1} of ${chapters.length} · ${esc(TOUR_CHAPTERS[s.chapter].name)}</b><span class="tour-pips">${chapters.map((_, i) => `<i class="${i < s.n ? "done" : i === s.n ? "on" : ""}"></i>`).join("")}</span><button class="tour-chaps">Next chapter</button><button class="tour-leave">Leave the tour</button>`);
    bar.querySelector(".tour-chaps").hidden = s.n === chapters.length - 1;
  };
  const show = i => {
    clearInterval(timer);
    at = i; pressed = 0;
    const s = stops[i];
    drawBar(s);
    box.classList.toggle("keystop", !!s.keys);
    box.classList.toggle("cardstop", !!s.card);
    if (s.card) return drawKeyCard(card, () => endTour(true), () => show(at - 1));
    const target = typeof s.at === "function" ? s.at() : s.at && $(s.at);
    const r = target && !target.hidden && target.getBoundingClientRect();
    const has = !s.keys && r && r.width && r.height;
    box.classList.toggle("centre", !has);
    box.classList.remove("did");
    if (has) Object.assign(hole.style, { left: r.left - 8 + "px", top: r.top - 8 + "px", width: r.width + 16 + "px", height: r.height + 16 + "px" });
    setHTML(card, `<div class="tour-step">Chapter ${s.n + 1} · stop ${s.i + 1} of ${s.of}</div>
      ${s.keys ? `<div class="tour-bigkeys">${s.keys.map(k => `<kbd>${esc(k)}</kbd>`).join("<span>+</span>")}</div>` : ""}
      <h2></h2><p></p><div class="tour-demo"></div>
      ${s.try ? `<button class="tour-try">${icon("play")}<span></span></button>` : ""}
      ${s.keys ? `<div class="tour-try tour-press">${icon("check")}<span>Press them now</span></div>` : ""}
      <div class="tour-foot">${i ? `<button class="btn tour-back">Back</button>` : `<button class="btn tour-skip">Skip</button>`}<span class="mx-flex"></span><button class="btn primary tour-next">Next</button></div>`);
    card.querySelector("h2").textContent = s.t;
    setHTML(card.querySelector("p"), s.w);
    if (s.try) card.querySelector(".tour-try span").textContent = "Try it: " + s.try;
    if (s.demo === "switch") drawSwitchDemo(card.querySelector(".tour-demo"));
    // Put the card next to what it's about, or in the middle
    card.style.left = card.style.top = "";
    if (has) {
      const cw = 380, ch = card.offsetHeight || 220;
      const left = Math.max(12, Math.min(innerWidth - cw - 12, r.left + r.width / 2 - cw / 2));
      const below = r.bottom + 20, above = r.top - 20 - ch;
      card.style.left = left + "px";
      card.style.top = (below + ch < innerHeight - 12 ? below : Math.max(56, above)) + "px";
    }
    if (s.done) timer = setInterval(() => { if (stops[at] === s && s.done()) { clearInterval(timer); did(); } }, 300);
    card.querySelector(".tour-next").focus({ preventScroll: true });
  };
  const did = () => {
    box.classList.add("did");
    const t = card.querySelector(".tour-try");
    if (t) { t.classList.add("done"); setHTML(t, `${icon("check")}<span>You did it!</span>`); }
  };
  card.addEventListener("click", e => {
    const s = stops[at];
    if (e.target.closest(".tour-next")) show(at + 1);
    else if (e.target.closest(".tour-back")) show(at - 1);
    else if (e.target.closest(".tour-skip")) endTour(true);
    else if (e.target.closest("button.tour-try") && s.show && !box.classList.contains("did")) { s.show(); }
  });
  bar.addEventListener("click", e => {
    if (e.target.closest(".tour-leave")) endTour(true);
    if (e.target.closest(".tour-chaps")) { const n = stops[at].n; show(stops.findIndex(s => s.card || s.n > n)); }
  });
  // Key stops catch their keys (so Lock doesn't really lock); Esc leaves, arrows step
  const keys = e => {
    const s = stops[at];
    if (s.keys && s.match(e)) {
      e.preventDefault(); e.stopImmediatePropagation();
      pressed++;
      card.querySelectorAll(".tour-bigkeys kbd").forEach(k => { k.classList.add("pressed"); setTimeout(() => k.classList.remove("pressed"), 180); });
      card.querySelectorAll(".tour-switch span").forEach((x, n, all) => x.classList.toggle("on", n === pressed % all.length));
      const t = card.querySelector(".tour-press");
      if (t && !t.classList.contains("done")) { t.classList.add("done"); setHTML(t, `${icon("check")}<span>You did it!${s.demo === "switch" ? " Keep tapping T to move along." : ""}</span>`); }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); endTour(true); return; }
    if (e.target.closest?.("input, textarea, [contenteditable]")) return;
    if (e.key === "ArrowRight" && !e.altKey && !e.ctrlKey) { e.preventDefault(); show(Math.min(stops.length - 1, at + 1)); }
    if (e.key === "ArrowLeft" && !e.altKey && !e.ctrlKey) { e.preventDefault(); show(Math.max(0, at - 1)); }
  };
  addEventListener("keydown", keys, true);
  const re = () => $("#tour") && !stops[at].card && show(at);
  addEventListener("resize", re);
  startTour.off = () => { clearInterval(timer); removeEventListener("keydown", keys, true); removeEventListener("resize", re); };
  show(0);
}
function endTour(done) {
  startTour.off?.();
  startTour.off = null;
  $("#tour")?.remove();
  if (done) markToured();
}

// A little window switcher, for the Alt+Shift+T stop
function drawSwitchDemo(box) {
  const open = wins.filter(w => !w.el.hidden).slice(-4).map(w => w.app);
  const apps = (open.length >= 3 ? open : ["files", "aquaapps", "paint", "terminal"].map(anyApp).filter(Boolean)).slice(0, 4);
  const row = html("div", "tour-switch");
  apps.forEach((a, i) => {
    const s = html("span", i ? "" : "on");
    const ic = html("i", "tour-switch-ic");
    ic.style.setProperty("--c", a.color || "#3d8bfd");
    setHTML(ic, icon(a.ui || "globe"));
    s.append(ic, html("small", "", a.name));
    row.append(s);
  });
  box.append(row);
}

// The key card: every shortcut on one page. In the tour it's the last stop; from Settings or the
// Aquaris menu it opens on its own.
function drawKeyCard(card, done, back) {
  setHTML(card, `<h2>Your key card</h2><p class="kc-lead">Every shortcut on one page. It's always in Settings → Keyboard shortcuts.</p>
    <div class="kc-groups">${SHORTCUTS.map(g => shortcutGroup(g, false)).join("")}</div>
    <div class="tour-foot">${back ? `<button class="btn kc-back">Back</button>` : ""}${inChrome ? `<button class="btn kc-save">Save it as a picture</button>` : ""}<span class="mx-flex"></span><button class="btn primary kc-done">${back ? "Start using Aquaris" : "Done"}</button></div>`);
  card.querySelector(".kc-done").addEventListener("click", done);
  card.querySelector(".kc-back")?.addEventListener("click", back);
  card.querySelector(".kc-save")?.addEventListener("click", () => saveCardPicture(card.querySelector(".kc-groups")));
  card.querySelector(".kc-done").focus({ preventScroll: true });
}
function showKeyCard() {
  endTour(false);
  const box = welcomeShell("tour");
  box.classList.add("cardstop");
  const card = html("div", "tour-card");
  card.setAttribute("role", "dialog");
  card.setAttribute("aria-label", "Your key card");
  box.append(card);
  const keys = e => { if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); endTour(false); } };
  addEventListener("keydown", keys, true);
  startTour.off = () => removeEventListener("keydown", keys, true);
  drawKeyCard(card, () => endTour(false));
}
