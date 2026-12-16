// Desktop buddies: one drops onto the desktop and lands, jumps onto a window and stands on it,
// drags a window (Pip bites and pulls, Onyx pushes), tilts the other way when you carry it, and
// comes back after a restart's worth of loading. The Aqua Store's Buddies page lists the five,
// the settings page shows the cheeky switch only for buddies that can drag, and a buddy zip is
// checked (a good one is read with every animation; a broken one is refused). Nothing leaves the
// computer: the "made by people" list is replaced with an empty one.
await closeAll();
// buddies move on timers; the test window is hidden, so stop Firefox slowing hidden windows' timers while this runs
const tp = Services.prefs;
tp.setIntPref("dom.min_background_timeout_value", 4);
tp.setBoolPref("dom.timeout.enable_budget_timer_throttling", false);
const B = W.Aquaris.buddies();
const before = { aquarisBuddies: [...(T.settings.aquarisBuddies || [])], aquarisBuddySets: { ...(T.settings.aquarisBuddySets || {}) }, aquarisBuddyMine: [...(T.settings.aquarisBuddyMine || [])] };
const until = async (fn, ms = 6000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await wait(100); } return false; };
const pixels = cv => { const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 0) n++; return n; };
try {
  B.setFeed(C([]));
  for (const b of [...B.out]) B.putBuddyAway(b.id);
  await wait(300);

  // Pip drops in from the top and lands on the floor
  const pip = await B.putBuddyOut("pip", C({ drop: true, x: 80 }));
  B.stopRoam();
  check(pip && doc.querySelector(".buddy-layer .buddy canvas"), "Getting Pip didn't put a buddy on the desktop");
  check(await until(() => !pip.falling && pip.y > W.innerHeight - 200, 9000), `Pip didn't land after dropping in: y ${pip.y} of ${W.innerHeight}, falling ${pip.falling}, busy ${pip.busy}, on ${pip.on?.id || pip.on?.className || "-"}`);
  await wait(400);
  check(pixels(pip.el.querySelector("canvas")) > 60, "Pip's picture is blank");
  check(T.settings.aquarisBuddies.includes("pip"), "Pip being out wasn't saved");

  // a window to play on, nowhere near the edges
  const n = W.openApp(W.Aquaris.app("notepad")); await wait(900);
  Object.assign(n.el.style, { left: "420px", top: "360px", width: "420px", height: "260px" });
  n.el.classList.remove("active"); doc.activeElement?.blur?.();
  await wait(300);

  // jump onto it and stand on its top edge
  await pip.do("jump");
  const r = n.el.getBoundingClientRect(), pr = pip.el.getBoundingClientRect();
  check(pip.on === n.el, "Pip didn't jump onto the window");
  check(Math.abs(pr.bottom - pip.SC - r.top) < 6, `Pip isn't standing on the window's top edge: feet ${pr.bottom} vs ${r.top}`);
  await shot("38-buddies-on-window");

  // a drag moves the window (Pip pulls it with its teeth)
  const at = () => [parseFloat(n.el.style.left), parseFloat(n.el.style.top)];
  const p0 = at(); await pip.do("drag"); await wait(300);
  const p1 = at();
  check(Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) > 60, `Pip's drag didn't move the window: ${p0} → ${p1}`);
  check(await until(() => !pip.falling && !pip.busy), "Pip didn't settle after dragging");

  // Onyx pushes: it never stands on the side it's pushing towards
  // (buddies never move the window you are using: click away from Notepad first)
  Object.assign(n.el.style, { left: "520px", top: "360px" });
  doc.activeElement?.blur?.(); n.el.classList.remove("active");
  const onyx = await B.putBuddyOut("onyx", C({ x: 200 })); B.stopRoam(); await wait(600);
  const o0 = at();
  await until(() => !onyx.busy && !onyx.falling);
  onyx.on = null; onyx.x = 200; onyx.y = W.innerHeight - onyx.SZ + onyx.SC;
  await onyx.do("drag"); await wait(300);
  const o1 = at();
  check(Math.hypot(o1[0] - o0[0], o1[1] - o0[1]) > 60, `Onyx's push didn't move the window: ${o0} → ${o1} (screen ${W.innerWidth}×${W.innerHeight}, active ${n.el.classList.contains("active")}, focus ${doc.activeElement?.tagName}, onyx ${Math.round(onyx.x)},${Math.round(onyx.y)} on ${onyx.on ? "a window" : "-"}, drag ${onyx.lastDrag})`);

  // a buddy with no drag pictures never drags (Moss): it just walks instead
  const moss = await B.putBuddyOut("moss", C({ x: 700 })); B.stopRoam(); await wait(500);
  const m0 = at(); await moss.do("drag"); await wait(200);
  check(at()[0] === m0[0] && at()[1] === m0[1], "Moss moved a window, but Moss has no drag pictures");

  // pick Pip up and move right: it swings left (tilts the other way), then settles when let go
  const pr2 = pip.el.getBoundingClientRect();
  let x = pr2.left + pr2.width / 2, y = pr2.top + pr2.height / 2;
  const ev = (t, px, py) => pip.el.dispatchEvent(new d.PointerEvent(t, ({ bubbles: true, clientX: px, clientY: py, button: 0, pointerId: 1 })));
  ev("pointerdown", x, y);
  check(pip.held, "Pressing on Pip didn't pick it up");
  let most = 0;
  for (let i = 0; i < 10; i++) { x += 28; ev("pointermove", x, y - 120); most = Math.max(most, pip.swing); await wait(30); }
  check(most > 4, "Carrying Pip to the right didn't swing it the other way: swing " + most);
  for (let i = 0; i < 15 && pip.tilt < 2; i++) { x += 28; ev("pointermove", x, y - 120); await wait(60); }
  check(pip.tilt > 2 && /rotate\(/.test(pip.el.style.transform), "Pip's tilt isn't drawn: " + pip.tilt + " " + pip.el.style.transform);
  await shot("38-buddies-carried");
  ev("pointerup", x, y - 120);
  check(await until(() => !pip.falling && Math.abs(pip.tilt) < 1), "Pip didn't fall and straighten up after being let go: tilt " + pip.tilt);

  // let go while moving fast: it flies that way, bounces off the screen's edge, and lands
  await until(() => !pip.falling && !pip.busy);
  const pr3 = pip.el.getBoundingClientRect();
  let tx = pr3.left + pr3.width / 2, ty = pr3.top + 20;
  ev("pointerdown", tx, ty);
  for (let i = 0; i < 6; i++) { tx -= 40; ty -= 30; ev("pointermove", tx, ty); await wait(16); }
  const x0 = pip.x;
  ev("pointerup", tx, ty);
  check(pip.falling, "Letting go of a fast-moving Pip didn't throw it");
  await wait(250);
  check(pip.x < x0 - 60, `Thrown left, Pip didn't fly left: ${x0} → ${pip.x}`);
  check(await until(() => !pip.falling, 6000) && pip.x >= 0, "Thrown Pip didn't land on the screen: x " + pip.x);

  const store = W.openApp(W.Aquaris.app("aquaapps")); await wait(800);
  store.storeTab("buddies");
  check(await until(() => store.el.querySelectorAll(".bud-card").length >= 6, 15000), "The Buddies page doesn't list the five buddies and Add a buddy");
  check(store.el.querySelector('.store-nav [data-tab="buddies"].on'), "No Buddies button in the store's side bar");
  check(store.el.querySelector(".store-hero .bud-stage canvas"), "No 'On your desktop' card");
  await wait(600);
  await shot("38-buddies-store");

  // settings: Pip can drag (cheeky switch), Moss can't (no switch)
  B.openBuddies("settings", "pip"); await wait(900);
  check(/Drag windows around/.test(store.el.querySelector(".bud-sets")?.textContent || ""), "Pip's settings have no 'Drag windows around' switch");
  await shot("38-buddies-settings");
  B.openBuddies("settings", "moss"); await wait(900);
  check(store.el.querySelector(".bud-sets") && !/Drag windows around/.test(store.el.querySelector(".bud-sets").textContent), "Moss's settings offer dragging, but Moss can't drag");

  // a buddy zip: made here from Pip's own pictures, read back with every animation
  const { FileUtils } = ChromeUtils.importESModule("resource://gre/modules/FileUtils.sys.mjs");
  const tmp = PathUtils.join(PathUtils.tempDir, "aquaris-buddy-check");
  await IOUtils.remove(tmp, { recursive: true, ignoreAbsent: true });
  await IOUtils.makeDirectory(tmp, { createAncestors: true });
  const zipPath = PathUtils.join(tmp, "test-buddy.zip");
  const zw = Cc["@mozilla.org/zipwriter;1"].createInstance(Ci.nsIZipWriter);
  zw.open(new FileUtils.File(zipPath), 0x04 | 0x08 | 0x20);
  const meta = { name: "Testy", about: "Made by the check", mood: "calm", fps: { idle: 6 } };
  await IOUtils.writeUTF8(PathUtils.join(tmp, "buddy.json"), JSON.stringify(meta));
  zw.addEntryFile("buddy.json", Ci.nsIZipWriter.COMPRESSION_DEFAULT, new FileUtils.File(PathUtils.join(tmp, "buddy.json")), false);
  for (const [anim, count] of [["idle", 3], ["walk", 4], ["drag-up", 2]]) for (let i = 1; i <= count; i++) {
    const src = `chrome://aquaris/content/aquaris/buddy-art/pip/${anim}/${String(i).padStart(2, "0")}.png`;
    const bytes = new Uint8Array(await (await W.fetch(src)).arrayBuffer());
    const p = PathUtils.join(tmp, `${anim}-${i}.png`); await IOUtils.write(p, bytes);
    zw.addEntryFile(`${anim}/${String(i).padStart(2, "0")}.png`, Ci.nsIZipWriter.COMPRESSION_DEFAULT, new FileUtils.File(p), false);
  }
  // a run made as one GIF (3 frames, 4×4 pixels, red/green/blue), next to the picture folders
  const gif = new Uint8Array([71,73,70,56,57,97,4,0,4,0,129,0,0,255,0,0,0,0,0,0,0,0,0,0,0,33,255,11,78,69,84,83,67,65,80,69,50,46,48,3,1,0,0,0,33,249,4,0,10,0,0,0,44,0,0,0,0,4,0,4,0,0,8,9,0,1,8,28,72,176,32,128,128,0,33,249,4,1,10,0,1,0,44,0,0,0,0,4,0,4,0,129,0,255,0,0,0,0,0,0,0,0,0,0,8,9,0,1,8,28,72,176,32,128,128,0,33,249,4,1,10,0,1,0,44,0,0,0,0,4,0,4,0,129,0,0,255,0,0,0,0,0,0,0,0,0,8,9,0,1,8,28,72,176,32,128,128,0,59]);
  await IOUtils.write(PathUtils.join(tmp, "run.gif"), gif);
  zw.addEntryFile("run.gif", Ci.nsIZipWriter.COMPRESSION_NONE, new FileUtils.File(PathUtils.join(tmp, "run.gif")), false);
  zw.addEntryFile("notes.txt", Ci.nsIZipWriter.COMPRESSION_DEFAULT, new FileUtils.File(PathUtils.join(tmp, "buddy.json")), false);
  zw.close();
  const zipBytes = await IOUtils.read(zipPath);
  const c = await B.checkBuddyZip(new W.File(Cu.cloneInto([zipBytes], W), "test-buddy.zip")).catch(e => ({ err: e.message }));
  check(c && !c.err, "A good buddy zip wasn't read: " + c?.err);
  check(c.meta.name === "Testy" && c.frames.idle.length === 3 && c.frames.walk.length === 4 && c.frames["drag-up"].length === 2 && c.problems.length === 0, "The zip's animations weren't all read: " + [...c.problems].join("; "));
  check(c.frames.run?.length === 3 && c.meta.fps.run === 10, "A run.gif wasn't turned into its 3 frames at 10 a second: " + c.frames.run?.length + " " + c.meta.fps.run);
  check([...c.notes].some(t => /notes\.txt/.test(t)), "A stray file in the zip wasn't mentioned");
  const bad = await B.checkBuddyZip(new W.File(Cu.cloneInto([new Uint8Array([1, 2, 3, 4])], W), "x.zip")).then(() => "accepted", e => e.message);
  check(/zip/.test(bad), "A file that isn't a zip wasn't refused: " + bad);

  // kept on this device, it walks out like any buddy, then is removed again
  const id = await B.keepBuddy(c);
  check(id && T.settings.aquarisBuddyMine.includes(id), "A buddy from a zip wasn't kept");
  const testy = await B.putBuddyOut(id, C({ x: 900 })); B.stopRoam(); await wait(800);
  check(testy && pixels(testy.el.querySelector("canvas")) > 60, "A buddy from a zip isn't drawn");
  await B.forgetBuddy(id); await wait(300);
  check(!T.settings.aquarisBuddyMine.includes(id) && !B.out.some(b => b.id === id), "Removing a buddy from a zip didn't take it away");

  // the upload page shows the "how to make one" guide
  B.openBuddies("upload"); await wait(900);
  check(/drag-up-right/.test(store.el.querySelector(".bud-how")?.textContent || ""), "Add a buddy has no guide to the zip");
  await shot("38-buddies-upload");
  await IOUtils.remove(tmp, { recursive: true, ignoreAbsent: true });
} finally {
  tp.clearUserPref("dom.min_background_timeout_value");
  tp.clearUserPref("dom.timeout.enable_budget_timer_throttling");
  for (const b of [...B.out]) B.putBuddyAway(b.id);
  await W.save(C(before));
  for (const id of before.aquarisBuddies) await B.putBuddyOut(id);
  await closeAll();
}
