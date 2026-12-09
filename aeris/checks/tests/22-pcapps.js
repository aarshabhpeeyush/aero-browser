// PC Apps: lists the computer's own apps (Start menu on Windows), finds them by name, and a pinned
// one sits on the desktop and opens like an app. (Nothing is actually started here.)
await closeAll();
const opened = [], realLaunch = W.launchPcApp;
W.launchPcApp = Cu.exportFunction(a => { opened.push(a.name); }, W);
try {
  openApp("pcapps"); await wait(1200);
  const w = T.wins.find(x => x.app.id === "pcapps");
  if (!check(w, "PC Apps didn't open")) return;
  const tiles = () => [...w.el.querySelectorAll(".pca-app")];
  for (let t = 0; t < 180000 && tiles().length < 5; t += 500) await wait(500);
  check(tiles().length >= 5, `PC Apps found only ${tiles().length} apps`);
  const first = tiles()[0], name = first?.title || "";
  const find = w.el.querySelector(".pca-find");
  find.value = name.slice(0, 4); find.dispatchEvent(new d.Event("input", { bubbles: true })); await wait(200);
  check(tiles().length >= 1 && tiles().every(t => t.title.toLowerCase().includes(name.slice(0, 4).toLowerCase())), "Searching didn't narrow the list");
  tiles()[0].click(); await wait(200);
  check(opened.length === 1, "Clicking an app didn't open it");
  // Pin it: it's an app on the desktop now, and opening it starts the program
  const list = await W.pcAppsCached(), a = list?.find(x => x.name === tiles()[0].title);
  await W.pinPcApp(a, true); await wait(400);
  const app = [...W.pcAppApps()].find(x => x.id === "pcapp:" + a.id);
  check(app, "The pinned app isn't an Aquaris app");
  if (app) { W.openApp(app); await wait(200); check(opened.length === 2, "Opening the pinned app didn't start the program"); }
  // Keep it in the dock too; then take it off the desktop: it stays in the dock only
  await W.dockPcApp(a, true); await wait(300);
  check(doc.querySelector(`#dockApps .dock-item[data-app="pcapp:${a.id}"]`), "The PC app didn't show up in the dock");
  await W.pinPcApp(a, false); await wait(300);
  check(doc.querySelector(`#dockApps .dock-item[data-app="pcapp:${a.id}"]`) && T.settings.aquarisHidden.includes("pcapp:" + a.id), "Taking it off the desktop took it out of the dock too");
  await W.dockPcApp(a, false); await wait(300);
  check(!T.settings.aquarisPcPins.some(p => p.id === a.id), "Taking it off both didn't unpin it");
  find.value = ""; find.dispatchEvent(new d.Event("input", { bubbles: true }));
  await wait(2500);
  // The first rows (the ones you see): every app shows its icon, or at least its letter
  const blank = tiles().slice(0, 21).filter(t => !t.querySelector(".pca-letter") && !(t.querySelector("img")?.naturalWidth > 0)).map(t => t.title);
  check(!blank.length, "These apps show no icon: " + blank.join(", "));
  await shot("22-pcapps");
} finally { W.launchPcApp = realLaunch; }
