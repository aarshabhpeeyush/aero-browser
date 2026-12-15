// ======================================================================================
// ====================================== THE TRASH ======================================
// ======================================================================================
// A Trash can at the end of the dock: far right when the dock is along the bottom, at the bottom
// when it's on a side. It shows the computer's real Recycle Bin (Trash on a Mac or Linux): click to
// open it, right-click to empty it (always asks first). It looks full when something's in it.

const TRASH_APP = { id: "trash", name: onWindows ? "Recycle Bin" : "Trash", color: "#6d839e", ui: "trash" };
const trashBtn = dockItem(TRASH_APP);
trashBtn.id = "dockTrash";
trashBtn.classList.add("dock-trash");
const trashSep = html("span", "dock-sep dock-trash-sep");
trashSep.setAttribute("aria-hidden", "true");
$("#dock").append(trashSep, trashBtn);
// Not on the web version: there's no computer bin to show
if (!inChrome) trashBtn.hidden = trashSep.hidden = true;

let trashCount = 0;
async function checkTrash() {
  if (trashBtn.hidden) return;
  try { trashCount = (await tidyBin("size"))?.count || 0; } catch { trashCount = 0; }
  const img = trashBtn.querySelector("img");
  if (img) { img.dataset.art = trashCount ? "trash-full" : "trash"; img.src = artSrc(img.dataset.art); }
  trashBtn.dataset.label = TRASH_APP.name + (trashCount ? ` (${trashCount})` : " (empty)");
}
function runQuiet(command, args) {
  const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
  f.initWithPath(command);
  const p = Cc["@mozilla.org/process/util;1"].createInstance(Ci.nsIProcess);
  p.init(f);
  p.run(false, args, args.length);
}
function openTrash() {
  try {
    if (onWindows) runQuiet(PathUtils.join(Services.dirsvc.get("WinD", Ci.nsIFile).path, "explorer.exe"), ["shell:RecycleBinFolder"]);
    else if (onMac) runQuiet("/usr/bin/open", [PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, ".Trash")]);
    else runQuiet("/usr/bin/gio", ["open", "trash:///"]);
  } catch (e) { toast({ title: TRASH_APP.name, body: "It couldn't be opened here." }); }
  setTimeout(checkTrash, 4000);
}
async function emptyTrash() {
  await checkTrash();
  if (!trashCount) return toast({ title: TRASH_APP.name, body: "It's already empty." });
  const sure = await askYes(document.body, `Empty the ${TRASH_APP.name}? The ${trashCount} item${trashCount === 1 ? "" : "s"} in it will be gone for good.`);
  if (!sure) return;
  try { await tidyBin("empty"); } catch (e) { toast({ title: TRASH_APP.name, body: e.message }); }
  checkTrash();
}
trashBtn.addEventListener("click", openTrash);
trashBtn.addEventListener("contextmenu", e => {
  e.preventDefault(); e.stopPropagation();
  showMenu(e, [["Open", openTrash], null, [`Empty ${TRASH_APP.name}…`, emptyTrash]]);
});
// Check now and then (and whenever Aquaris comes back to the front)
readyHooks.push(() => setTimeout(checkTrash, 3000));
setInterval(() => document.visibilityState === "visible" && checkTrash(), 60000);
document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && checkTrash());
