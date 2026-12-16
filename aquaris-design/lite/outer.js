// The browser around Aquaris: its tabs, and the buttons on the bar at the top
const frame = document.getElementById("aq"), tabs = document.getElementById("tabs"), pages = document.getElementById("pages");
const url = document.getElementById("url"), browser = document.getElementById("browser");

frame.addEventListener("load", () => {
  const d = frame.contentDocument;
  setTimeout(() => {
    const skip = [...d.querySelectorAll("button")].find(b => /Skip, keep/.test(b.textContent));
    if (skip) skip.click();
    const s = d.createElement("script"); s.src = "../aquaris-design/lite/live.js?" + Date.now(); d.body.append(s);
  }, 900);
});

function show(id) {
  for (const t of tabs.querySelectorAll(".tab")) t.classList.toggle("on", t.dataset.tab === id);
  for (const p of pages.querySelectorAll(".page")) p.classList.toggle("on", p.dataset.page === id);
  const t = tabs.querySelector(`.tab[data-tab="${id}"]`);
  url.textContent = id === "aq" ? "Search or enter address" : t.dataset.host;
  document.querySelector(".address .ext").hidden = id !== "aq";
}
tabs.addEventListener("click", e => {
  const t = e.target.closest(".tab"); if (!t) return;
  if (e.target.classList.contains("x")) {
    pages.querySelector(`.page[data-page="${t.dataset.tab}"]`).remove(); t.remove(); show("aq"); return;
  }
  show(t.dataset.tab);
});

// Aquaris Lite asks for a real tab (a site that won't fit inside a window)
addEventListener("message", e => {
  const m = e.data; if (!m || m.lite !== "tab") return;
  const id = "t-" + m.host;
  if (!tabs.querySelector(`.tab[data-tab="${id}"]`)) {
    const t = document.createElement("div");
    t.className = "tab"; t.dataset.tab = id; t.dataset.host = m.host;
    const dot = document.createElement("span"); dot.className = "dot"; dot.style.background = m.color; dot.textContent = m.name[0];
    const name = document.createElement("span"); name.textContent = m.name;
    const snd = document.createElement("span"); snd.className = "sound"; snd.textContent = "♪";
    const x = document.createElement("span"); x.className = "x"; x.textContent = "×";
    t.append(dot, name, snd, x);
    tabs.insertBefore(t, tabs.querySelector(".newtab"));
    const p = document.createElement("iframe");
    p.className = "page"; p.dataset.page = id;
    p.src = `lite/tabpage.html?name=${encodeURIComponent(m.name)}&host=${encodeURIComponent(m.host)}&c=${encodeURIComponent(m.color)}`;
    pages.append(p);
  }
  show(id);
});

document.querySelectorAll("[data-do]").forEach(b => b.onclick = () => { show("aq"); frame.contentWindow.__lite?.do(b.dataset.do); });
document.querySelectorAll("[data-look]").forEach(b => b.onclick = () => {
  document.querySelectorAll("[data-look]").forEach(x => x.classList.toggle("on", x === b));
  browser.className = "browser " + b.dataset.look;
});
