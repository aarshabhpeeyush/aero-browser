// Screen readers: every control in the dock, top bar, launcher, Settings and Files has a name,
// pickers say which choice is on, and Files' views have list/tree roles with picked items marked
await closeAll();
const fix = async () => { W.aquarisA11y.fix(); await wait(250); };
const shown = e => e.getClientRects().length > 0 && !e.closest("[hidden]");
const named = e => {
  if (e.getAttribute("aria-label")?.trim() || e.getAttribute("aria-labelledby")) return true;
  if (e.closest("label")?.textContent.trim()) return true;
  if (e.id && doc.querySelector(`label[for="${e.id}"]`)) return true;
  if (e.matches("button, a, [role=button], [role=option], [role=treeitem], [role=radio], [role=menuitem]") && e.textContent.replace(/\s+/g, "").length) return true;
  return !!e.querySelector("img[alt]:not([alt=''])");
};
const CONTROLS = "button, a[href], input:not([type=hidden]):not([type=file]), select, textarea, [role=button]";
const unnamed = root => [...root.querySelectorAll(CONTROLS)].filter(e => shown(e) && !named(e))
  .map(e => (e.id ? "#" + e.id : e.className || e.tagName) + (e.title ? ` "${e.title}"` : ""));

// The dock and the top bar
await fix();
let missing = [...unnamed(doc.querySelector("#dock")), ...unnamed(doc.querySelector("#topbar"))];
check(!missing.length, "Dock/top bar controls with no name: " + missing.slice(0, 6).join(", "));
check(doc.querySelector("#dockLauncher").getAttribute("aria-label"), "The dock's apps button has no name");
// The launcher (start menu)
W.toggleOverlay("#launcher", true); await wait(500); await fix();
missing = unnamed(doc.querySelector("#launcher"));
check(!missing.length, "Launcher controls with no name: " + missing.slice(0, 6).join(", "));
check(doc.querySelector("#launcher").getAttribute("role") === "dialog", "The launcher isn't a dialog for screen readers");
W.toggleOverlay("#launcher", false); await wait(300);
// The Aquaris menu
doc.querySelector("#tbLauncher").click(); await wait(300); await fix();
check(doc.querySelector("#tbLauncher").getAttribute("aria-expanded") === "true", "The Aquaris menu button doesn't say it's open");
check([...doc.querySelectorAll("#mbMenu > button")].every(b => b.getAttribute("role") === "menuitem"), "The Aquaris menu's items aren't menu items");
W.closeMenuBar(); await wait(200);

// Settings: every page
W.openSystem("settings"); await wait(1500);
const win = T.wins.find(w => w.app.id === "settings");
if (check(win, "Settings didn't open")) {
  const bad = new Set();
  for (const r of [...win.el.querySelectorAll(".set-list .mx-item")]) {
    r.click(); await wait(300); await fix();
    for (const m of unnamed(win.el)) bad.add(`${r.textContent.trim()}: ${m}`);
    check(r.getAttribute("aria-current") === "page", `${r.textContent.trim()} isn't marked as the page showing`);
  }
  check(!bad.size, `Settings controls with no name (${bad.size}): ` + [...bad].slice(0, 8).join("; "));
  info.settingsUnnamed = bad.size;
  win.el.querySelector('.set-list .mx-item[data-name="Appearance"]')?.click(); await wait(300); await fix();
  const mode = win.el.querySelector("#setMode");
  check(mode?.getAttribute("role") === "radiogroup" && mode.getAttribute("aria-label") === "Light or dark", "Light or dark isn't a named radio group");
  check(mode?.querySelectorAll('[role=radio][aria-checked="true"]').length === 1, "Light or dark doesn't say which one is on");
  check(win.el.querySelector("#setGlass")?.getAttribute("aria-label") === "Glass", "The Glass slider has no name");
}
await closeAll();

// Files: each view
const dir = PathUtils.join(PathUtils.tempDir, "aquaris-a11y-check");
await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
await IOUtils.makeDirectory(PathUtils.join(dir, "Folder"), { createAncestors: true });
await IOUtils.writeUTF8(PathUtils.join(dir, "notes.txt"), "Hello");
openApp("files"); await wait(1500);
const fw = T.wins.find(x => x.app.id === "files");
if (check(fw?.fx, "Files didn't open")) {
  const el = s => fw.el.querySelector(s), all = s => [...fw.el.querySelectorAll(s)];
  fw.fx.go(dir); await wait(900);
  const view = async v => { el(`.fx-views [data-v="${v}"]`).click(); await wait(700); await fix(); };
  await view("details");
  check(el(".fx-list").getAttribute("role") === "tree", "List view isn't a tree");
  check(all(".fx-list .fx-item").every(r => r.getAttribute("role") === "treeitem" && r.getAttribute("aria-label")), "List rows aren't named tree items");
  check(all(".fx-list .fx-item").find(r => r.textContent.includes("Folder"))?.getAttribute("aria-expanded") === "false", "A folder in List doesn't say it's folded");
  all(".fx-list .fx-item").find(r => r.textContent.includes("notes"))?.click(); await wait(300);
  const picked = el(".fx-list").getAttribute("aria-activedescendant");
  check(picked && fw.el.querySelector("#" + picked)?.getAttribute("aria-selected") === "true", "The picked file isn't announced");
  check(el('.fx-views [data-v="details"]').getAttribute("aria-checked") === "true", "The view picker doesn't say List is on");
  await view("icons");
  check(el(".fx-list").getAttribute("role") === "listbox" && all(".fx-list .fx-item").every(r => r.getAttribute("role") === "option"), "Icons view isn't a list box of options");
  await view("columns");
  all(".fx-col .fx-item").find(r => r.textContent.includes("notes"))?.click(); await wait(600); await fix();
  check(el(".fx-colprev")?.getAttribute("aria-label") === "Preview", "Columns' preview has no name");
  check(all(".fx-col:not(.fx-colprev)").every(c => c.getAttribute("role") === "listbox" && c.getAttribute("aria-label")), "Columns aren't named list boxes");
  await view("gallery");
  check(el(".fx-gal").getAttribute("aria-label") === "Preview", "Gallery's preview has no name");
  missing = unnamed(fw.el);
  check(!missing.length, "Files controls with no name: " + missing.slice(0, 6).join(", "));
}
await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
