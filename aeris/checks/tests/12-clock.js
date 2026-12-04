// The Clock draws its full face and the stopwatch works
await closeAll();
openApp("clock"); await wait(1200);
const w = T.wins.find(x => x.app.id === "clock");
const svg = w?.el.querySelector("svg.ck-svg");
const r = svg?.getBoundingClientRect();
check(r && r.width > 150 && r.height > 150, "The clock face isn't drawn");
const sw = w?.el.querySelector('.ck-tabs [data-t="stop"]');
if (check(sw, "No stopwatch tab")) { sw.click(); await wait(400); check(w.el.querySelector(".ck").classList.contains("counting"), "The stopwatch didn't open"); }
