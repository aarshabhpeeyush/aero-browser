// Aerlite: Aeris inside Aquaris with one small panel and three themes that own its top bar, even
// when the real Aeris has its own theme or old Customize choices
await closeAll();
await W.save(C({ aquarisAerisMode: "inside", aquarisAerlite: { theme: "aqua" } }));
const OLD = { bars: "left", tabShape: "pill", size: "compact", theme: "t:frutiger", accent: "#ff00ff", gloss: 50, ntZoom: 100, mods: { motion: true } };
await W.save(C({ aquarisAeris: OLD }));
openApp("aeris"); await wait(2500);
const w = T.wins.find(x => x.app.id === "aeris");
if (!check(w, "Aerlite didn't open")) return;
check(w.el.classList.contains("aerlite") && w.el.classList.contains("al-aqua"), "Aerlite didn't get the Aqua glass theme");
check(w.el.classList.contains("ab-bars-top"), "Old Customize choices (tabs down the side) still change Aerlite");
// Its New Tab wears Aerlite's theme, not the real Aeris's (theme-link.js reads #aerlite=)
const ntUrl = () => w.view?.currentURI?.spec || "";
check(/#aerlite=aqua$/.test(ntUrl()), "Aerlite's New Tab doesn't carry its theme: " + ntUrl());
const bar = () => d.getComputedStyle(w.el.querySelector(".ab-bar")).backgroundImage;
const aqua = bar();
// The real Aeris's theme colours can't get through
w.el.classList.add("lwt"); w.el.style.setProperty("--ab-bar", "#ff00ff"); w.el.style.setProperty("--ab-frame-a", "#ff00ff");
await wait(200);
check(bar() === aqua && !/255, 0, 255/.test(d.getComputedStyle(w.el.querySelector(".ab-tabs")).backgroundImage), "Another theme's colour got into Aerlite's top bar");
// The panel: three themes, nothing else
w.toolbar.querySelector('[data-a="customize"]').click(); await wait(400);
const panel = w.el.querySelector(".al-panel");
check(panel && d.getComputedStyle(panel).display !== "none", "Aerlite's panel didn't open");
check(panel?.querySelectorAll(".al-theme").length === 3, "The panel doesn't have exactly three themes");
check(!w.el.querySelector(".ab-drawer"), "The full Aeris Customize opened instead");
await wait(900); await shot("24-aerlite-aqua");
for (const t of ["dark", "dorfic"]) {
  panel.querySelector(`.al-theme[data-v="${t}"]`).click(); await wait(600);
  check(w.el.classList.contains("al-" + t), `Picking ${t} didn't change Aerlite`);
  await wait(400);
  check(ntUrl().endsWith("#aerlite=" + t), `The open New Tab didn't switch to ${t}: ` + ntUrl());
  await wait(900); await shot("24-aerlite-" + t);
}
const dorficBar = d.getComputedStyle(w.el.querySelector(".ab-bar")).backgroundImage;
check(/255, 1(22|54), (0|46)/.test(dorficBar), "DorFIC's bar isn't orange: " + dorficBar.slice(0, 120));
await W.save(C({ aquarisAerlite: { theme: "aqua" } }));
await W.save(C({ aquarisAeris: { ...OLD, bars: "top", tabShape: "rounded", size: "comfy", theme: "", accent: "", mods: {} } }));
