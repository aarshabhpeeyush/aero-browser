// The look switcher under the screen: swaps the photo with a quick fade.
const shot = document.getElementById("shot"), caption = document.getElementById("caption");
const CAPTIONS = {
  "sea-night": "Aquaris Sea: glossy and colourful, like its icons.",
  "minimal-light": "Minimal, light: quiet glass, with the same apps and widgets.",
  "minimal-dark": "Minimal, dark: easy on the eyes at night.",
  "aerlite": "Your own colours: Theme Studio can paint everything, even the browser."
};
for (const b of document.querySelectorAll(".looks button")) {
  b.addEventListener("click", () => {
    if (b.getAttribute("aria-selected") === "true") return;
    document.querySelectorAll(".looks button").forEach(x => x.setAttribute("aria-selected", x === b));
    shot.classList.add("fading");
    setTimeout(() => {
      shot.src = `shots/${b.dataset.shot}.webp`;
      shot.alt = b.dataset.alt;
      caption.textContent = CAPTIONS[b.dataset.shot];
      shot.onload = () => shot.classList.remove("fading");
    }, 160);
  });
}
// Preload the other looks so switching is instant
for (const id of Object.keys(CAPTIONS)) new Image().src = `shots/${id}.webp`;
