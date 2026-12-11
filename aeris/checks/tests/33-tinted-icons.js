// Settings → Appearance → App icons: Tinted turns every app icon one colour
await closeAll();
const before = { aquarisIconStyle: T.settings.aquarisIconStyle || "colour", aquarisIconTint: T.settings.aquarisIconTint || "#3d8bfd" };
try {
  W.openSettings(); await wait(1200);
  const page = doc.querySelector(".win .set");
  check(page?.querySelector("#setIconStyle"), "Settings has no App icons choice");
  page?.querySelector('#setIconStyle button[data-v="tinted"]')?.click(); await wait(600);
  check(doc.body.classList.contains("icons-tinted"), "Choosing Tinted didn't tint the icons");
  check(!page?.querySelector("#tintRow")?.hidden, "The tint colours didn't appear");
  page?.querySelector('#setTint button[data-v="#ef5da8"]')?.click(); await wait(600);
  check(/hue-rotate/.test(doc.body.style.getPropertyValue("--icon-tint")), "The tint filter is missing: " + doc.body.style.getPropertyValue("--icon-tint"));
  const t = doc.querySelector("#dock .tile");
  if (t) check(W.getComputedStyle(t).filter.includes("sepia"), "Dock icons aren't using the tint: " + W.getComputedStyle(t).filter);
  await closeAll();
  // the icon really changes colour: Discord's tile isn't its own blurple any more
  const px = async el => { const r = el.getBoundingClientRect(), c = doc.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d"); x.drawWindow(W, r.left + r.width / 2, r.top + r.height * 0.2, 1, 1, "rgb(0,0,0)"); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const dc = [...doc.querySelectorAll(".icon, .dock-item")].find(e => /Discord/.test(e.textContent + (e.title || "") + (e.getAttribute("aria-label") || "")))?.querySelector(".tile");
  check(dc, "Couldn't find Discord's icon to look at");
  if (dc) { const [r, g, b] = await px(dc); check(r > b && r > g, `Discord's icon still has its own colour (rgb ${r},${g},${b}), not the pink tint`); }
  await shot("33-tinted-icons");
  W.openSettings(); await wait(1200);
  doc.querySelector('.win .set #setIconStyle button[data-v="colour"]')?.click(); await wait(600);
  check(!doc.body.classList.contains("icons-tinted"), "Choosing Colour didn't bring the icons' colours back");
} finally {
  await W.save(Cu.cloneInto(before, W));
  await closeAll();
}
