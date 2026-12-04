// The "Choose a file" window opens, its file-type list drops down and picks
W.aquarisPick(C({ title: "Open", filters: [{ title: "Pictures", exts: ["png", "jpg"] }, { title: "Music", exts: ["mp3"] }] })); await wait(1800);
const sel = doc.querySelector(".fx.picking select, .fx-pfilter");
if (!check(sel, "The picker has no file-type list")) return;
sel.dispatchEvent(new d.MouseEvent("mousedown", { bubbles: true, cancelable: true })); await wait(400);
const menu = doc.querySelector("#menu.sel-menu:not([hidden])");
check(menu && menu.querySelectorAll("button").length >= 2, "The file-type list didn't drop down");
const pick = menu?.querySelectorAll("button")[1];
if (pick) { pick.click(); await wait(300); check(sel.selectedIndex === 1, "Picking from the list didn't change it"); }
