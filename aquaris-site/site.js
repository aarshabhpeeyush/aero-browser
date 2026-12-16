// The top bar's clock, written the way Aquaris writes it: "Wed 16 Dec 14:05"
const clock = document.getElementById("clock");
function tick() {
  const d = new Date();
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  clock.textContent = day + " ";
  const t = document.createElement("b");
  t.textContent = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  clock.append(t);
}
tick();
setInterval(tick, 10000);

// Clicking a look shows it big at the top
const shot = document.getElementById("shot");
for (const b of document.querySelectorAll(".thumbs button")) {
  b.addEventListener("click", () => {
    document.querySelectorAll(".thumbs button").forEach(x => x.classList.toggle("on", x === b));
    shot.classList.add("fading");
    setTimeout(() => {
      shot.onload = () => shot.classList.remove("fading");
      shot.src = `shots/${b.dataset.shot}.webp`;
      shot.alt = b.dataset.alt;
    }, 150);
    shot.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
  });
}

// The big button downloads the right file for this computer straight away. The file names carry
// the version (Aquaris-Setup-1.4.2.exe), so they're read from the latest release on GitHub; if
// that can't be reached, the buttons simply go to the release page.
const ua = navigator.userAgent, isWin = /Windows/.test(ua), isLinux = /Linux/.test(ua) && !/Android/.test(ua);
const get = document.getElementById("get"), label = document.getElementById("get-label"), note = document.getElementById("get-note");
if (isWin) label.textContent = "Download for Windows";
else if (isLinux) label.textContent = "Download for Linux";
const mb = n => Math.round(n / 1048576) + " MB";
fetch("https://api.github.com/repos/aarshabhpeeyush/Aquaris-OS/releases/latest")
  .then(r => r.ok ? r.json() : Promise.reject())
  .then(rel => {
    const find = re => (rel.assets || []).find(a => re.test(a.name));
    const win = find(/^Aquaris-Setup.*\.exe$/i), linux = find(/\.AppImage$/i);
    if (win) { document.getElementById("dl-win").href = win.browser_download_url; document.getElementById("dl-win-size").textContent = mb(win.size); }
    if (linux) { document.getElementById("dl-linux").href = linux.browser_download_url; document.getElementById("dl-linux-size").textContent = mb(linux.size); }
    const mine = isWin ? win : isLinux ? linux : null;
    if (mine) {
      get.href = mine.browser_download_url;
      note.textContent = `${isWin ? "Windows 10 or 11" : "Linux AppImage"}, ${mb(mine.size)}. Free and open source, and it keeps itself up to date.`;
    }
  })
  .catch(() => {});
