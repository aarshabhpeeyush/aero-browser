const stage = document.getElementById("stage");
const APPS = [["files", "Files"], ["aquaapps", "Aqua Store"], ["player", "Player"], ["clock", "Clock"], ["weather", "Weather"], ["calculator", "Calculator"],
  ["notepad", "Notepad"], ["paint", "Paint"], ["capture", "Capture"], ["aquadrop", "AquaDrop"], ["terminal", "Terminal"], ["pcgames", "PC Apps"],
  ["studio", "Theme Studio"], ["addons", "Add-ons"], ["settings", "Settings"], ["about", "About"]];
document.getElementById("apps").innerHTML = APPS.map(([i, n]) => `<button class="app"><img src="../aquaris/icons/apps/${i}.svg" alt="">${n}</button>`).join("");

// line icons for the sidebar tiles (replaces the placeholder characters)
const L = { "👤": "<circle cx='12' cy='8.5' r='3.5'/><path d='M5 19.5a7 7 0 0 1 14 0'/>", "◐": "<path d='M4 7h9M17 7h3M4 17h3M11 17h9'/><circle cx='15' cy='7' r='2.2'/><circle cx='9' cy='17' r='2.2'/>",
  "▦": "<rect x='3.5' y='4.5' width='17' height='15' rx='2.5'/><path d='M4 17l5-5 4 4 2.5-2.5L20 18'/>", "🔒": "<rect x='5.5' y='10.5' width='13' height='9' rx='2'/><path d='M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5'/>",
  "▤": "<rect x='4' y='4' width='6.5' height='6.5' rx='2'/><rect x='13.5' y='4' width='6.5' height='6.5' rx='2'/><rect x='4' y='13.5' width='6.5' height='6.5' rx='2'/><rect x='13.5' y='13.5' width='6.5' height='6.5' rx='2'/>",
  "◎": "<circle cx='12' cy='12' r='8.5'/><path d='M3.5 12h17M12 3.5c2.5 2.6 3.5 5.5 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.5-3.5-8.5s1-5.9 3.5-8.5z'/>",
  "☁": "<path d='M7 18.5a4.5 4.5 0 0 1-.6-9A6 6 0 0 1 18 9.6a4.5 4.5 0 0 1-.5 8.9z'/>", "▭": "<rect x='3.5' y='4.5' width='17' height='11.5' rx='1.8'/><path d='M9 20h6M12 16v4'/>",
  "★": "<path d='M12 4l2.4 5 5.4.6-4 3.7 1.1 5.4L12 16l-4.9 2.7 1.1-5.4-4-3.7 5.4-.6z'/>", "✚": "<path d='M12 5v14M5 12h14'/>", "↻": "<path d='M19 12a7 7 0 1 1-2-4.9M19 4v4h-4'/>",
  "⌂": "<path d='M4.5 11L12 4.5l7.5 6.5M6.5 9.5v9h11v-9'/>", "↓": "<path d='M12 4v12M7 11l5 5 5-5M5 20h14'/>",
  "◠": "<path d='M3.5 9.5a12.5 12.5 0 0 1 17 0M6.5 12.8a8 8 0 0 1 11 0M9.5 16a3.6 3.6 0 0 1 5 0'/>", "✱": "<path d='M7 7l10 10-5 4V3l5 4L7 17'/>" };
document.querySelectorAll(".tile, .qt i").forEach(t => { const p = L[t.textContent.trim()]; if (p) t.innerHTML = `<svg class="bi" viewBox="0 0 24 24">${p}</svg>`; });
document.querySelector(".qt:nth-child(3) i").innerHTML = "<svg class='bi' viewBox='0 0 24 24'><path d='M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z'/></svg>";
document.querySelector(".qt:nth-child(4) i").innerHTML = "<svg class='bi' viewBox='0 0 24 24'><rect x='3.5' y='5' width='17' height='12' rx='3'/><path d='M7 9h10M7 12.5h10'/></svg>";

const NAMES = { start: "Aquaris", settings: "Settings", store: "Aqua Store", files: "Files", quick: "Files", lock: "", spot: "Aquaris", tools: "Notepad", media: "Player", term: "Terminal" };
function set(group, attr, val) { document.querySelectorAll(`${group} button`).forEach(b => b.classList.toggle("on", b.dataset[attr] === val)); }
function screen(s) { stage.dataset.screen = s; document.querySelectorAll(".scr").forEach(x => x.hidden = !x.classList.contains("scr-" + s)); set("#screens", "s", s); document.querySelector(".app-name").textContent = NAMES[s]; }
function style(k) { stage.classList.toggle("gel", k === "gel"); stage.classList.toggle("min", k === "min"); set("#styles", "k", k); document.querySelectorAll("input[name=sty]").forEach(r => r.checked = r.value === k); }
function mode(m) { stage.classList.toggle("dark", m === "dark"); stage.classList.toggle("light", m !== "dark"); set("#modes", "m", m); document.querySelectorAll(".seg button[data-m]").forEach(b => b.classList.toggle("on", b.dataset.m === m)); }
document.getElementById("screens").onclick = e => e.target.dataset.s && screen(e.target.dataset.s);
document.getElementById("styles").onclick = e => e.target.dataset.k && style(e.target.dataset.k);
document.getElementById("modes").onclick = e => e.target.dataset.m && mode(e.target.dataset.m);
document.querySelectorAll("input[name=sty]").forEach(r => r.onchange = () => style(r.value));
document.querySelectorAll(".seg button[data-m]").forEach(b => b.onclick = () => mode(b.dataset.m));
document.querySelectorAll(".seg").forEach(s => s.addEventListener("click", e => { if (e.target.tagName === "BUTTON" && !e.target.dataset.m) s.querySelectorAll("button").forEach(b => b.classList.toggle("on", b === e.target)); }));
document.getElementById("frost").oninput = e => stage.style.setProperty("--frost", e.target.value / 100);

function fromHash() { const q = new URLSearchParams(location.hash.slice(1)); screen(q.get("s") || "start"); style(q.get("k") || "gel"); mode(q.get("m") || "light"); }
addEventListener("hashchange", fromHash); fromHash();
function fit() { const f = document.querySelector(".fit"); stage.style.transform = `translate(-50%, -50%) scale(${Math.min(f.clientWidth / 1386, f.clientHeight / 820)})`; }
new ResizeObserver(fit).observe(document.querySelector(".fit")); fit();
