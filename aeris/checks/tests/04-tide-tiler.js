// Tide Tiler tiles windows (even with the ticking Clock open) and fills the gap after a minimise
await closeAll();
const before = JSON.stringify(T.addon("tiler"));
await T.setAddon("tiler", C({ on: true, pc: "off", floatNew: false, layout: "dwindle", ratio: 0.55, gap: 8, outer: 8 })); await wait(400);
openApp("clock"); await wait(500);
openApp("notepad"); await wait(500);
openApp("calculator"); await wait(1500);
const rects = T.wins.map(w => w.el.getBoundingClientRect());
const overlap = (a, b) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
let clash = false;
for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) if (overlap(rects[i], rects[j])) clash = true;
check(T.wins.length === 3, "Not all three apps opened");
check(!clash, "Tiled windows overlap");
const calc = T.wins.find(w => w.app.id === "calculator"), wBefore = calc?.el.getBoundingClientRect().height;
W.minimise(T.wins.find(w => w.app.id === "notepad")); await wait(1200);
check(calc && calc.el.getBoundingClientRect().height > wBefore + 50, "The other windows didn't fill the gap");
await T.setAddon("tiler", C(JSON.parse(before)));
