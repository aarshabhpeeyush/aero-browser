// Settings opens, and every section shows without errors
await closeAll();
W.openSystem("settings"); await wait(1500);
const win = T.wins.find(w => w.app.id === "settings");
if (!check(win, "Settings didn't open")) return;
const rows = [...win.el.querySelectorAll(".set-list > *")];
check(rows.length >= 5, `Settings has only ${rows.length} sections`);
for (const r of rows) { r.click(); await wait(250); }
info.sections = rows.map(r => r.textContent.trim());
const note = win.el.querySelector("#cursorNote");
if (OS !== "Darwin") check(!note || note.textContent.length > 5, "The pointer note is empty");
// Add-ons live in Settings, under their own heading
check(win.el.querySelector(".set-addons-h"), "No Add-ons heading in Settings");
const tiler = win.el.querySelector('.set-list .mx-item[data-addon="tiler"]');
if (check(tiler, "Tide Tiler isn't in Settings")) { tiler.click(); await wait(300); check(win.el.querySelector('section[data-addon="tiler"]:not([hidden]) .mx-switch'), "Tide Tiler's switch doesn't show"); }
