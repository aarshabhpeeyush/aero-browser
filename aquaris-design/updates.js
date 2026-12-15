const stage = document.getElementById("stage");
const on = (sel, attr, v) => document.querySelectorAll(sel).forEach(b => b.classList.toggle("on", b.dataset[attr] === v));
function step(s) {
  const inSettings = !["toast", "restart"].includes(s);
  document.getElementById("set").hidden = !inSettings;
  document.getElementById("toast").hidden = s !== "toast";
  document.getElementById("restart").hidden = s !== "restart";
  stage.classList.toggle("has-update", ["small", "big", "toast"].includes(s));
  document.querySelectorAll("[data-st]").forEach(x => x.hidden = !x.dataset.st.split(" ").includes(s));
  document.getElementById("autoSw").classList.toggle("on", s !== "off");
  document.querySelector(".up-badge").hidden = !["small", "big"].includes(s);
  on("#steps button", "s", s);
  history.replaceState(null, "", "#s=" + s + "&k=" + (stage.classList.contains("min") ? "min" : "gel") + "&m=" + (stage.classList.contains("dark") ? "dark" : "light"));
}
function style(k) { stage.classList.toggle("gel", k === "gel"); stage.classList.toggle("min", k === "min"); on("#styles button", "k", k); }
function mode(m) { stage.classList.toggle("dark", m === "dark"); stage.classList.toggle("light", m !== "dark"); on("#modes button", "m", m); }
let cur = "latest";
document.getElementById("steps").onclick = e => e.target.dataset.s && step(cur = e.target.dataset.s);
document.getElementById("styles").onclick = e => e.target.dataset.k && (style(e.target.dataset.k), step(cur));
document.getElementById("modes").onclick = e => e.target.dataset.m && (mode(e.target.dataset.m), step(cur));
document.querySelectorAll(".sw").forEach(s => s.addEventListener("click", () => s.classList.toggle("on")));
const q = new URLSearchParams(location.hash.slice(1));
style(q.get("k") || "gel"); mode(q.get("m") || "light"); step(cur = q.get("s") || "latest");
function fit() { const f = document.querySelector(".fit"); stage.style.transform = `translate(-50%, -50%) scale(${Math.min(f.clientWidth / 1386, f.clientHeight / 820)})`; }
new ResizeObserver(fit).observe(document.querySelector(".fit")); fit();
addEventListener("hashchange", () => { const q = new URLSearchParams(location.hash.slice(1)); style(q.get("k") || "gel"); mode(q.get("m") || "light"); step(cur = q.get("s") || "latest"); });
