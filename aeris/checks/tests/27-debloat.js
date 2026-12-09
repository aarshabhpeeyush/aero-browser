// The merged parts: PC Apps holds your programs and your PC games (two tabs), the Arcade's six games
// are in the Start menu's Games corner (no Arcade or Games app), Settings has one Memory choice, fun
// add-ons sit under Extras, and Prompter comes from the Aqua Store
await closeAll();
check(!W.Aquaris.apps().includes("pcgames") && !W.Aquaris.apps().includes("arcade"), "Games or the Arcade is still an app");
check(!W.Aquaris.apps().includes("prompter") || (T.settings.aquarisGot || []).includes("prompter"), "Prompter still comes built in");
// PC Apps: Apps and Games tabs
openApp("pcapps"); await wait(1200);
let g = T.wins.find(w => w.app.id === "pcapps");
if (check(g, "PC Apps didn't open")) {
  check(g.el.querySelectorAll(".pca-tabs button").length === 2, "PC Apps doesn't have the Apps and Games tabs");
  g.el.querySelector('.pca-tabs [data-v="games"]').click(); await wait(500);
  check(g.el.querySelector(".pcg-pane") && !g.el.querySelector(".pca-pane"), "The Games tab doesn't show your games");
  g.el.querySelector('.pca-tabs [data-v="apps"]').click(); await wait(500);
  check(g.el.querySelector(".pca-pane"), "Back on Apps doesn't show the programs");
  await shot("27-pcapps-tabs");
}
await closeAll();
// The Start menu's Games corner: six small games; one opens straight into that game
W.toggleOverlay("#launcher", true); await wait(600);
const gm = [...doc.querySelectorAll("#lnGames .lp-game")];
check(gm.length === 6, `The Start menu has ${gm.length} games, not 6`);
check(![...doc.querySelectorAll("#lnApps .ln-app span")].some(s => /^(Games|Arcade)$/.test(s.textContent)), "Games or Arcade is still in the app grid");
await shot("27-start-menu");
gm[3]?.click(); await wait(1200);
g = T.wins.find(w => w.app.id === "arcade");
check(g && /Coral Break/.test(g.el.querySelector(".ar-title")?.textContent || ""), "A game in the Start menu didn't open that game");
await closeAll();
// Memory: one choice
const before = { b: W.settings?.aquarisBalanced };
W.openSystem("settings"); await wait(1500);
const s = T.wins.find(w => w.app.id === "settings");
const seg = s?.el.querySelector("#setMemory");
if (check(seg && !s.el.querySelector("#setBalanced") && !s.el.querySelector("#napAfter"), "Settings doesn't have the one Memory choice")) {
  seg.querySelector('[data-v="saver"]').click(); await wait(400);
  check(!doc.body.classList.contains("balanced") && /nap after 3 minutes/.test(s.el.querySelector("#memoryHint").textContent), "Save the most didn't switch to napping");
  seg.querySelector('[data-v="off"]').click(); await wait(400);
  check(seg.querySelector('[data-v="off"]').classList.contains("on"), "Off didn't stay picked");
  seg.querySelector('[data-v="balanced"]').click(); await wait(400);
  check(doc.body.classList.contains("balanced"), "Balanced didn't switch back on");
}
await closeAll();
// Add-ons in Settings: the fun ones under Extras, the old Add-ons app is gone
W.openSystem("settings"); await wait(1500);
const st = T.wins.find(w => w.app.id === "settings");
const heads = [...(st?.el.querySelectorAll(".set-list .mx-side-h") || [])].map(h => h.textContent);
check(heads.includes("Add-ons") && heads.includes("Extras"), "Settings doesn't have Add-ons and Extras headings: " + heads.join(", "));
const order = [...(st?.el.querySelectorAll(".set-list .mx-item[data-addon]") || [])].map(b => b.dataset.addon);
check(order.indexOf("keys") > order.indexOf("tiler") && order.indexOf("island") > order.indexOf("tiler"), "Extras aren't after the work add-ons: " + order.join(","));
st?.el.querySelector(".set-extras-h")?.scrollIntoView(); await wait(300);
await shot("27-settings-extras");
await closeAll();
// Theme Studio is in Settings → Appearance ("Your own"), not on the desktop or in the Store
await closeAll();
check(!W.Aquaris.apps().includes("studio"), "Theme Studio is still an app on its own");
W.openSystem("settings"); await wait(1500);
const own = doc.querySelector('#setStyle [data-v="studio"]');
check(own, "Settings → Appearance has no \"Your own\" card");
own?.click(); await wait(1200);
check(T.wins.some(w => w.app.id === "studio"), "\"Your own\" didn't open Theme Studio");
await closeAll();
