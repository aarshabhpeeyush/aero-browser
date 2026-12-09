// The Drop-down add-on: one key slides down your pick of the Terminal, PC Apps or Settings
await closeAll();
const press = async (code, key, mods = {}) => { d.dispatchEvent(new d.KeyboardEvent("keydown", { code, key, bubbles: true, cancelable: true, ...mods })); await wait(450); };
check(!W.ADDON_INFO?.some?.(x => x[0] === "droppanel") && !doc.querySelector("#drop-droppanel"), "The old second drop-down is still there");
await W.setAddon("dropterm", C({ on: true, key: "ctrl+`", show: "terminal" }));
await press("Backquote", "`", { ctrlKey: true });
const box = doc.querySelector("#drop-dropterm");
check(box && !box.hidden && box.classList.contains("open"), "Ctrl+` didn't drop the Terminal down");
check(box?.querySelector(".term-in"), "The drop-down has no Terminal in it");
await shot("18-drop-terminal");
await press("Backquote", "`", { ctrlKey: true });
check(!box.classList.contains("open"), "Ctrl+` again didn't hide it");
// PC Apps
await W.setAddon("dropterm", C({ show: "pcapps" }));
await press("Backquote", "`", { ctrlKey: true });
check(box.classList.contains("open") && box.querySelector(".pca-pane"), "Ctrl+` didn't drop PC Apps down");
await press("Escape", "Escape");
check(!box.classList.contains("open"), "Esc didn't hide it");
// Settings: the real Settings window drops down
await W.setAddon("dropterm", C({ show: "settings" }));
await press("Backquote", "`", { ctrlKey: true });
const sw = T.wins.find(w => w.app.id === "settings");
check(sw && sw.dropped && sw.el.classList.contains("as-drop-win") && sw.rect.y === 0, "Ctrl+` didn't drop Settings down");
await wait(1200); await shot("18-drop-settings");
await press("Backquote", "`", { ctrlKey: true });
check(!T.wins.some(w => w.app.id === "settings"), "Ctrl+` again didn't put Settings away");
await W.setAddon("dropterm", C({ on: false, show: "terminal" }));
