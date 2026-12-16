// The top bar's clock, written the way Aquaris writes it: "Wed, 16 Dec 14:05"
const clock = document.getElementById("clock");
function tick() {
  const d = new Date();
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", ",");
  clock.innerHTML = `${day} <b>${d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</b>`;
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
