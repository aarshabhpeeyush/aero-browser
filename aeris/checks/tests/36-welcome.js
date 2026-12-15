// The first-run welcome, the chapter tour, the key card and Settings → Keyboard shortcuts
await closeAll();
const before = { aquarisTheme: T.settings.aquarisTheme, aquarisMode: T.settings.aquarisMode, aquarisWall: T.settings.aquarisWall, aquarisIconStyle: T.settings.aquarisIconStyle, aquarisToured: T.settings.aquarisToured };
const key = (code, k, mods = {}) => W.dispatchEvent(new W.KeyboardEvent("keydown", C({ code, key: k, bubbles: true, cancelable: true, ...mods })));
const fitsIn = (el, box) => { const a = el.getBoundingClientRect(), b = box.getBoundingClientRect(); return a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1; };
try {
  // ----- the welcome sheet -----
  W.startWelcome(); await wait(600);
  const wl = doc.querySelector("#welcome .wl-card");
  check(wl, "The welcome didn't open");
  check(wl.querySelectorAll(".wl-rail nav button").length === 6, "The welcome doesn't have 6 steps");
  await shot("36-welcome-1-hello");
  const next = () => wl.querySelector(".wl-foot .primary").click();
  next(); await wait(300);
  check(wl.querySelector(".wl-name input") && wl.querySelector(".wl-avatar .avatar"), "Step 2 has no name box or picture");
  check(wl.querySelector(".wl-pin input"), "Step 2 has no PIN box");
  // a PIN that's too short is refused, and nothing moves on
  wl.querySelector(".wl-pin input").value = "12";
  next(); await wait(300);
  check(wl.querySelector(".wl-page").dataset.step === "2" && !wl.querySelector(".wl-pin .err").hidden, "A 2-number PIN wasn't refused");
  wl.querySelector(".wl-pin input").value = "";
  await shot("36-welcome-2-you");
  next(); await wait(300);
  // step 3: picking Minimal changes the look straight away
  wl.querySelector('.wl-look[data-v="minimal"]').click(); await wait(500);
  check(T.settings.aquarisTheme === "minimal" && doc.body.dataset.theme === "minimal", "Picking Minimal didn't change the look");
  await shot("36-welcome-3-look-minimal");
  wl.querySelector('.wl-look[data-v="gel"]').click(); await wait(500);
  next(); await wait(300);
  // step 4: wallpapers and tinted icons
  check(wl.querySelectorAll(".wl-walls .wall").length >= 5, "Step 4 has no wallpapers");
  check(wl.querySelector(".wl-walls .w-s-seaglass") && !wl.querySelector(".wl-walls .w-m-silk"), "Step 4 doesn't show Aquaris Sea's own wallpapers");
  wl.querySelector(".wl-walls .w-s-caustics")?.click(); await wait(400);
  check(T.settings.aquarisWall === "s-caustics", "Picking a wallpaper didn't set it");
  wl.querySelector('.wl-row .seg [data-v="tinted"]').click(); await wait(400);
  check(T.settings.aquarisIconStyle === "tinted" && !wl.querySelector(".wl-tints").hidden, "Tinted icons didn't turn on or show their colours");
  await shot("36-welcome-4-colours");
  next(); await wait(300);
  // step 5: pressing Ctrl+Space ticks it, and doesn't open Spotlight under the welcome
  key("Space", " ", { ctrlKey: true }); await wait(200);
  check(wl.querySelector('.wl-key[data-k="space"]').classList.contains("done"), "Pressing Ctrl+Space didn't tick");
  check(doc.querySelector("#spotlight").hidden, "Ctrl+Space opened Spotlight behind the welcome");
  await shot("36-welcome-5-keys");
  next(); await wait(300);
  // step 6: chapters; unticking changes the time
  const chs = wl.querySelectorAll(".wl-chapters label");
  check(chs.length === 6, "There aren't 6 chapters: " + chs.length);
  const total = () => wl.querySelector(".wl-total").textContent;
  check(total() === "About 6 min", "The time isn't 6 min: " + total());
  chs[0].querySelector("input").click(); await wait(100);
  check(total() === "About 5 min", "Unticking a chapter didn't change the time: " + total());
  for (const el of wl.querySelectorAll(".wl-page > *, .wl-foot > *")) check(fitsIn(el, wl), "Something on step 6 spills out of the welcome: " + el.className);
  await shot("36-welcome-6-chapters");
  // every step fits in Minimal dark too
  await W.save(C({ aquarisTheme: "minimal", aquarisMode: "dark" })); await wait(500);
  for (let s = 1; s <= 6; s++) {
    wl.querySelector(`.wl-rail [data-go="${s}"]`).click(); await wait(200);
    for (const el of wl.querySelectorAll(".wl-page > *, .wl-foot > *")) check(fitsIn(el, wl), `Step ${s} spills out in Minimal dark: ` + el.className);
  }
  await shot("36-welcome-6-minimal-dark");
  await W.save(C({ aquarisTheme: "gel", aquarisMode: "light" })); await wait(400);
  // start the tour with only chapters 2 and 4
  wl.querySelector(".wl-chapters label:nth-child(1) input").click();
  wl.querySelectorAll(".wl-chapters input").forEach((x, i) => { if (x.checked !== (i === 1 || i === 3)) x.click(); });
  wl.querySelector(".wl-foot .primary").click(); await wait(600);
  check(!doc.querySelector("#welcome"), "The welcome didn't close when the tour started");
  check(T.settings.aquarisToured, "Finishing the welcome didn't remember it");

  // ----- the tour -----
  const tour = doc.querySelector("#tour");
  check(tour && /Chapter 1 of 2 · Windows/.test(tour.querySelector(".tour-bar b")?.textContent || ""), "The tour's chapter bar is wrong: " + tour?.querySelector(".tour-bar b")?.textContent);
  const nextStop = () => tour.querySelector(".tour-next").click();
  nextStop(); await wait(400);
  check(tour.classList.contains("keystop") && tour.querySelectorAll(".tour-bigkeys kbd").length === 3, "Stop 2 isn't the Alt+Shift+T key stop");
  key("KeyT", "T", { altKey: true, shiftKey: true }); await wait(250);
  check(tour.querySelector(".tour-press.done"), "Pressing Alt+Shift+T didn't tick");
  check(tour.querySelector(".tour-switch span.on") !== tour.querySelector(".tour-switch span"), "The window switcher picture didn't move along");
  await shot("36-tour-alt-shift-t");
  // Next chapter → the Aqua Store stop points at something real
  tour.querySelector(".tour-chaps").click(); await wait(500);
  check(/Chapter 2 of 2 · Getting apps/.test(tour.querySelector(".tour-bar b").textContent), "Next chapter didn't jump to Getting apps");
  check(!tour.classList.contains("centre") && tour.querySelector(".tour-hole").getBoundingClientRect().width > 20, "The Aqua Store stop doesn't point at anything");
  await shot("36-tour-store");
  tour.querySelector("button.tour-try").click();
  for (let i = 0; i < 20 && !tour.classList.contains("did"); i++) await wait(300);
  check(tour.classList.contains("did") && T.wins.some(w => w.app.id === "aquaapps"), "Trying it didn't open the Aqua Store and tick");
  await shot("36-tour-store-done");
  // the lock key is caught on its stop, not really locking
  W.startTour(C([5])); await wait(500);
  const t2 = doc.querySelector("#tour");
  t2.querySelector(".tour-next").click(); await wait(300);
  key("KeyL", "l", { ctrlKey: true, altKey: true }); await wait(300);
  check(t2.querySelector(".tour-press.done") && (doc.querySelector("#lock")?.hidden ?? true), "Ctrl+Alt+L on its tour stop locked the screen or didn't tick");
  // the last stop is the key card
  for (let i = 0; i < 10 && !t2.classList.contains("cardstop"); i++) { t2.querySelector(".tour-next")?.click(); await wait(250); }
  check(t2.classList.contains("cardstop") && t2.querySelectorAll(".ks-group").length === 4, "The tour doesn't end on the key card");
  await shot("36-tour-key-card");
  t2.querySelector(".kc-done").click(); await wait(300);
  check(!doc.querySelector("#tour"), "Start using Aquaris didn't close the tour");

  // ----- Settings → Keyboard shortcuts -----
  W.openSettings(); await wait(1200);
  const item = [...doc.querySelectorAll(".win .set-list .mx-item")].find(b => b.dataset.name === "Keyboard shortcuts");
  check(item, "Settings has no Keyboard shortcuts page");
  item?.click(); await wait(300);
  const sec = doc.querySelector(".win .ks-sec");
  check(sec && !sec.hidden && sec.querySelectorAll(".ks-row").length >= 15, "The Keyboard shortcuts page is missing shortcuts");
  const find = sec.querySelector(".ks-find input");
  find.value = "window"; find.dispatchEvent(new W.Event("input", { bubbles: true })); await wait(200);
  const shown = [...sec.querySelectorAll(".ks-row")].filter(r => !r.hidden);
  check(shown.length >= 1 && shown.every(r => /window/i.test(r.textContent)), "Finding “window” didn't filter the shortcuts");
  find.value = ""; find.dispatchEvent(new W.Event("input", { bubbles: true })); await wait(200);
  await shot("36-settings-shortcuts");
  sec.querySelector('[data-k="card"]').click(); await wait(400);
  check(doc.querySelector("#tour.cardstop .kc-groups"), "Show the key card didn't open it");
  key("Escape", "Escape"); await wait(300);
  check(!doc.querySelector("#tour"), "Esc didn't close the key card");
} finally {
  W.endWelcome?.(); W.endTour?.(false);
  await W.save(C(before));
  await closeAll();
}
