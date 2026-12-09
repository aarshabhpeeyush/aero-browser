// Tide Tiler with real PC windows: a resizable program gets a tile next to Aquaris's windows, and a
// program that moves its own window is let go. (Windows' side is faked here, so no real windows move.)
await closeAll();
const realSystem = W.system, placed = [];
let empty = false;
const fake = [{ id: "111", pid: 4242, title: "Spotify", exe: "spotify", x: 300, y: 200, w: 700, h: 500, mouse: false }];
W.system = Cu.exportFunction(async (cmd, a) => {
  if (cmd === "pcWindows") return empty ? C({}) : C(fake.map(f => ({ ...f })));
  if (cmd === "placeWin") {
    const f = fake.find(x => x.id === String(a.id));
    if (!f) return null;
    placed.push({ ...a });
    Object.assign(f, { x: a.x, y: a.y, w: a.w, h: a.h });
    return C({ x: a.x, y: a.y, w: a.w, h: a.h });
  }
  return realSystem(cmd, a);
}, W);
try {
  await W.setAddon("tiler", C({ on: true, pc: "all", layout: "columns", floatNew: false }));
  openApp("files"); await wait(1200);
  const w = T.wins.find(x => x.app.id === "files");
  if (!check(w, "Files didn't open")) return;
  await wait(3500);
  const desk = doc.querySelector("#desktop").getBoundingClientRect();
  check(placed.length > 0, "The PC window was never given a tile");
  check(w.rect.w < desk.width * 0.6, `Files didn't make room for the PC window (it's ${Math.round(w.rect.w)} of ${Math.round(desk.width)} wide)`);
  const p = placed.at(-1);
  check(p && p.x > w.rect.x + w.rect.w - 5, "The PC window's tile isn't beside Files");
  // The program moves its own window: the tiler lets it go and Files gets the whole screen back
  await wait(1200);
  const before = placed.length;
  fake[0].x += 260; fake[0].y += 40;
  await wait(3800);
  check(placed.length === before, "The tiler kept pulling back a window that moves itself");
  check(w.rect.w > desk.width * 0.8, "Files didn't take the space back after the PC window was let go");
  await shot("21-tiler-pc");
  // No PC windows at all (Windows sends back an empty answer): no empty gap
  empty = true; W.pcFreed?.clear?.();
  await W.setAddon("tiler", C({ on: false })); await wait(300);
  await W.setAddon("tiler", C({ on: true })); await wait(3800);
  check(w.rect.w > desk.width * 0.8, `An empty answer left a gap (Files is ${Math.round(w.rect.w)} of ${Math.round(desk.width)} wide)`);
} finally {
  W.system = realSystem;
  await W.setAddon("tiler", C({ on: false, pc: "off", layout: "dwindle" }));
}
