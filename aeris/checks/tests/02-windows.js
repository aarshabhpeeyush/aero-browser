// Open, minimise, bring back, maximise and close a window
await closeAll();
openApp("notepad"); await wait(900);
const w = T.wins.find(x => x.app.id === "notepad");
if (!check(w, "Notepad didn't open")) return;
check(w.el.isConnected && w.state === "normal", "Notepad isn't showing normally");
W.minimise(w); await wait(1500);
check(w.state.startsWith("min"), "Minimise didn't minimise");
check(w.el.style.visibility === "hidden", "A minimised window is still drawn (the ghost picture)");
W.restore(w); await wait(700);
check(!w.state.startsWith("min") && w.el.style.visibility !== "hidden", "Restore didn't bring it back");
W.maximise(w, true); await wait(700);
const r = w.el.getBoundingClientRect();
check(r.width > d.innerWidth * 0.8, "Maximise didn't fill the screen");
W.maximise(w, false); await wait(500);
W.closeWin(w); await wait(700);
check(!T.wins.includes(w), "Close didn't close");
