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
await wait(800); await shot("18-drop-pcapps");
await press("Escape", "Escape");
check(!box.classList.contains("open"), "Esc didn't hide it");
// Settings: all of Settings, in the same sliding panel as the others (not a window)
await W.setAddon("dropterm", C({ show: "settings" }));
await press("Backquote", "`", { ctrlKey: true });
check(box.classList.contains("open") && box.querySelector(".drop-settings .set-list .mx-item"), "Ctrl+` didn't drop Settings down in the panel");
check(!T.wins.some(w => w.app.id === "settings"), "Settings opened as a window instead of in the drop-down");
box.querySelectorAll(".set-list .mx-item")[2]?.click(); await wait(300);
check(box.querySelector(".set-title")?.textContent, "Picking a section in the dropped Settings didn't work");
await wait(800); await shot("18-drop-settings");
await press("Backquote", "`", { ctrlKey: true });
check(!box.classList.contains("open"), "Ctrl+` again didn't put Settings away");
await W.setAddon("dropterm", C({ on: false, show: "terminal" }));
