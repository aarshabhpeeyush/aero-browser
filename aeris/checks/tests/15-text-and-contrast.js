// Text size and high contrast (Settings → Personalise): every text size follows --text-scale, and
// high contrast swaps the gel's colours for black/white and a darker blue, in light and dark
await closeAll();
const keep = { aquarisLookMore: { ...T.settings.aquarisLookMore }, aquarisTheme: T.settings.aquarisTheme, aquarisMode: T.settings.aquarisMode };
const look = o => W.save(C({ aquarisTheme: "gel", aquarisLookMore: { ...keep.aquarisLookMore, ...o } }));
const css = (e, p) => d.getComputedStyle(e).getPropertyValue(p).trim();
openApp("notepad"); await wait(1200);
const title = () => doc.querySelector(".win .titlebar .title");

// Text size: 100% and 150%
await look({ textScale: 1, contrast: "normal" }); await wait(400);
const base = parseFloat(css(title(), "font-size"));
await look({ textScale: 1.5 }); await wait(400);
check(css(doc.body, "--text-scale") === "1.5", "--text-scale isn't 1.5 at 150%");
const big = parseFloat(css(title(), "font-size"));
check(Math.abs(big - base * 1.5) < 0.6, `A window title should be 1.5× bigger at 150%: ${base}px → ${big}px`);
const dockBig = doc.querySelector("#dock").getBoundingClientRect().height;
await look({ textScale: 1 }); await wait(400);
check(Math.abs(doc.querySelector("#dock").getBoundingClientRect().height - dockBig) < 1, "The dock changed height with the text size");
await look({ textScale: 1.5 }); await wait(400);
await shot("15-text-150");
await look({ textScale: 7 }); await wait(300);
check(css(doc.body, "--text-scale") === "1", "A text size that isn't one of the four should fall back to 100%");

// High contrast, light and dark
for (const [mode, text, accent] of [["light", "#000000", "#0a4fa0"], ["dark", "#ffffff", "#66b2ff"]]) {
  await W.save(C({ aquarisMode: mode })); await look({ textScale: 1, contrast: "high" }); await wait(500);
  check(doc.body.dataset.contrast === "high", `High contrast didn't switch on (${mode})`);
  check(css(doc.body, "--text") === text, `High contrast ${mode}: text should be ${text}, not ${css(doc.body, "--text")}`);
  check(css(doc.body, "--accent") === accent, `High contrast ${mode}: the blue should be ${accent}, not ${css(doc.body, "--accent")}`);
  const w = doc.querySelector(".win[data-art]");
  if (w) check(css(w, "--accent") === accent, `High contrast ${mode}: an app window kept its own colour for picked things (${css(w, "--accent")})`);
  await shot(`15-contrast-${mode}`);
}
await look({ contrast: "normal" }); await wait(400);
check(doc.body.dataset.contrast === "normal", "High contrast didn't switch off");

// Both are in Settings
await closeAll();
W.openSystem("settings"); await wait(1500);
const sw = T.wins.find(w => w.app.id === "settings");
if (check(sw, "Settings didn't open")) {
  for (const r of sw.el.querySelectorAll(".set-list .mx-item")) { r.click(); await wait(250); if (sw.el.querySelector("#setTextScale")) break; }
  check(sw.el.querySelectorAll("#setTextScale button").length === 4, "Settings has no Text size picker with 4 sizes");
  check(sw.el.querySelector("#setContrast"), "Settings has no High contrast switch");
}
await closeAll();
await W.save(C(keep)); await wait(300);
