// The Arcade: six games, each with a start card; every game starts, takes input and draws, and a
// finished game shows its finish card with stars
await closeAll();
openApp("arcade"); await wait(1200);
const g = T.wins.find(w => w.app.id === "arcade");
if (!check(g, "The Arcade didn't open")) return;
if (g.state !== "max") { W.maximise?.(g); await wait(500); }
await wait(800);
const el = s => g.el.querySelector(s), all = s => [...g.el.querySelectorAll(s)];
check(all(".ar-card").length === 6, `The Arcade has ${all(".ar-card").length} games, not 6`);
await wait(400); await shot("28-arcade-home");
const area = () => el(".ar-area"), at = (fx, fy) => { const r = area().getBoundingClientRect(); return { clientX: r.left + r.width * fx, clientY: r.top + r.height * fy, bubbles: true, pointerId: 1, isPrimary: true }; };
const canvas = () => el(".ar-canvas");
const open = async id => {
  el(".ar-back")?.click(); await wait(500);
  el(`.ar-card[data-g="${id}"]`)?.click(); await wait(600);
  check(el(".ar-intro h3"), `${id}: no start card`);
};
const play = async () => { el(".ar-intro .ar-play")?.click(); await wait(900); };
// Bubble Pop
await open("bubble"); await shot("28-bubble-intro"); await play(); await wait(2500);
for (let i = 0; i < 12; i++) { canvas()?.dispatchEvent(new d.PointerEvent("pointerdown", at(0.2 + (i % 6) * 0.12, 0.5 + (i % 3) * 0.12))); await wait(60); }
await wait(300); await shot("28-bubble");
check(/Points/.test(el(".ar-chips")?.textContent), "Bubble Pop shows no score");
// Drop Swap: drag a drop across, a few times
await open("swap"); await play(); await wait(1500);
for (let i = 0; i < 6; i++) {
  const a = at(0.3 + i * 0.07, 0.5), c = canvas();
  c?.dispatchEvent(new d.PointerEvent("pointerdown", a));
  c?.dispatchEvent(new d.PointerEvent("pointermove", { ...a, clientX: a.clientX + 60 }));
  d.dispatchEvent(new d.PointerEvent("pointerup", a)); await wait(700);
}
await shot("28-swap");
check(/Moves/.test(el(".ar-chips")?.textContent), "Drop Swap shows no moves");
// Memory Tides (Hard): the peek, then turn two cards
await open("memory"); all(".ar-intro .ar-seg button")[2]?.click(); await wait(200); await play();
check(all(".mem-card").length === 24, `Hard Memory Tides has ${all(".mem-card").length} cards, not 24`);
await wait(500); await shot("28-memory-peek");
await wait(2800);
all(".mem-card")[0]?.click(); await wait(300); all(".mem-card")[1]?.click(); await wait(300);
await shot("28-memory");
// Coral Break
await open("coral"); await play();
d.dispatchEvent(new d.KeyboardEvent("keydown", { key: " ", bubbles: true })); await wait(1500);
canvas()?.dispatchEvent(new d.PointerEvent("pointermove", at(0.5, 0.9))); await wait(600);
await shot("28-coral");
check(/Level/.test(el(".ar-chips")?.textContent), "Coral Break shows no level");
// Drift: hold, then let go
await open("drift"); await shot("28-drift-intro"); await play();
canvas()?.dispatchEvent(new d.PointerEvent("pointerdown", at(0.5, 0.5))); await wait(500);
d.dispatchEvent(new d.PointerEvent("pointerup", at(0.5, 0.5))); await wait(700);
await shot("28-drift");
// Sea Mines: keep uncovering until the game ends, so the finish card shows
await open("mines"); await play();
check(all(".mine-cell").length === 81, `Small Sea Mines has ${all(".mine-cell").length} squares`);
all(".mine-cell")[40].click(); await wait(500);
check(all(".mine-cell.open").length > 1, "The first click didn't open the sea floor");
await shot("28-mines");
for (let i = 0; i < 81 && !el(".ar-finish"); i++) { const c = all(".mine-cell:not(.open)")[0]; if (!c) break; c.click(); await wait(60); }
await wait(3500);
check(el(".ar-finish .ar-card-big"), "No finish card after Sea Mines ended");
await shot("28-finish");
el(".ar-finish .ar-ghost")?.click(); await wait(600);
check(all(".ar-card").length === 6, "The finish card's Arcade button didn't go back");
await closeAll();
