const stage = document.getElementById("stage");
const on = (sel, attr, v) => document.querySelectorAll(sel).forEach(b => b.classList.toggle("on", b.dataset[attr] === v));
const TOUR = ["tour", "try", "sheet", "keys"];
var step = function (s) {
  stage.classList.toggle("touring", TOUR.includes(s));
  document.querySelectorAll("[data-stop]").forEach(x => x.hidden = x.dataset.stop !== s);
  document.querySelectorAll(".wl-page").forEach(p => p.classList.toggle("on", p.dataset.p === s));
  document.querySelectorAll(".wl-rail li").forEach(li => { li.classList.toggle("on", li.dataset.s === s); li.classList.toggle("done", +li.dataset.s < +s); });
  on("#steps button", "s", s);
}
function style(k) { stage.classList.toggle("gel", k === "gel"); stage.classList.toggle("min", k === "min"); on("#styles button", "k", k); on(".wl-look", "k", k); }
function mode(m) { stage.classList.toggle("dark", m === "dark"); stage.classList.toggle("light", m !== "dark"); on("#modes button", "m", m); on("#wlMode button", "m", m); }
document.getElementById("steps").onclick = e => e.target.dataset.s && step(e.target.dataset.s);
document.getElementById("styles").onclick = e => e.target.dataset.k && style(e.target.dataset.k);
document.getElementById("modes").onclick = e => e.target.dataset.m && mode(e.target.dataset.m);
// the sheet's own choices change the look behind it, as the real one would
document.querySelectorAll(".wl-look").forEach(b => b.onclick = () => style(b.dataset.k));
document.querySelectorAll("#wlMode button").forEach(b => b.onclick = () => b.dataset.m !== "auto" ? mode(b.dataset.m) : on("#wlMode button", "m", "auto"));
document.querySelectorAll("#wlIcons button").forEach(b => b.onclick = () => { stage.classList.toggle("tinted", b.dataset.i === "tinted"); on("#wlIcons button", "i", b.dataset.i); });
document.querySelectorAll(".wl-walls button, .wl-seg:not(#wlMode):not(#wlIcons) button, .wl-dots i").forEach(b => b.addEventListener("click", () => [...b.parentElement.children].forEach(x => x.classList.toggle("on", x === b))));
// Next / Back
const order = ["1", "2", "3", "4", "5", "6", "tour", "try", "sheet"];
document.querySelectorAll(".wl-foot .btn").forEach(b => b.addEventListener("click", () => {
  const cur = order.find(s => document.querySelector(`.wl-page[data-p="${s}"].on`)) || TOUR.find(s => document.querySelector(`[data-stop="${s}"]:not([hidden])`));
  const t = b.textContent;
  if (t === "Back") step(order[Math.max(0, order.indexOf(cur) - 1)]);
  else if (/Next|Let's go|Start the tour/.test(t)) step(order[order.indexOf(cur) + 1] || "tour");
}));
function fit() { const f = document.querySelector(".fit"); stage.style.transform = `translate(-50%, -50%) scale(${Math.min(f.clientWidth / 1386, f.clientHeight / 820)})`; }
new ResizeObserver(fit).observe(document.querySelector(".fit")); fit();
const q = new URLSearchParams(location.hash.slice(1));
step(q.get("s") || "1"); style(q.get("k") || "gel"); mode(q.get("m") || "light");
document.querySelectorAll(".wl-chapters input").forEach(c => c.onchange = () => { c.parentElement.classList.toggle("on", c.checked); document.querySelector(".wl-total").textContent = `About ${document.querySelectorAll(".wl-chapters input:checked").length} min`; });
// the chapter bar follows the stop it's showing (and the key card is the end, so it has none)
const CHAP = { tour: ["Chapter 4 of 6 · Getting apps", 3], try: ["Chapter 2 of 6 · Windows", 1] };
const chapStep = step;
step = s => { chapStep(s); const bar = document.querySelector(".wl-chapbar"), c = CHAP[s]; bar.hidden = !c; if (c) { bar.querySelector("b").textContent = c[0]; bar.querySelectorAll(".wl-chap-pips i").forEach((p, i) => { p.className = i < c[1] ? "done" : i === c[1] ? "on" : ""; }); } };
step(new URLSearchParams(location.hash.slice(1)).get("s") || "1");
