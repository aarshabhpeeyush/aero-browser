// Right-click a picture: Save picture to Downloads and Copy picture
// (saves into a temporary folder, and the real clipboard isn't touched: a stand-in clipboard is swapped in)
const dir = PathUtils.join(PathUtils.tempDir, "aquaris-picture-check");
await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
await IOUtils.makeDirectory(dir, { createAncestors: true });
const cv = doc.createElement("canvas"); cv.width = 40; cv.height = 30;
cv.getContext("2d").fillStyle = "#3a8"; cv.getContext("2d").fillRect(0, 0, 40, 30);
const pic = cv.toDataURL("image/png");
check(typeof W.savePicture === "function" && typeof W.copyPicture === "function", "Aquaris has no Save picture / Copy picture");

const prefs = Services.prefs, oldList = prefs.getIntPref("browser.download.folderList", 1), hadDir = prefs.prefHasUserValue("browser.download.dir");
const oldDir = hadDir ? prefs.getStringPref("browser.download.dir") : "";
prefs.setIntPref("browser.download.folderList", 2); prefs.setStringPref("browser.download.dir", dir);
try {
  await W.savePicture(pic, null); await W.savePicture(pic, null);
  const files = (await IOUtils.getChildren(dir)).map(p => PathUtils.filename(p)).sort();
  check(files.length === 2, "Saving twice didn't make two files: " + files.join(", "));
  check(files.every(f => f.endsWith(".png")), "The saved pictures don't end in .png: " + files.join(", "));
  if (files[0]) check((await IOUtils.read(PathUtils.join(dir, files[0]))).length > 50, "The saved picture is empty");
} finally {
  prefs.setIntPref("browser.download.folderList", oldList);
  if (hadDir) prefs.setStringPref("browser.download.dir", oldDir); else prefs.clearUserPref("browser.download.dir");
  await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
}

let put = null;
const real = Object.getOwnPropertyDescriptor(W.Services, "clipboard");
Object.defineProperty(W.Services, "clipboard", { configurable: true, value: Cu.cloneInto({ setData: t => { put = t; } }, W, { cloneFunctions: true }) });
try { await W.copyPicture(pic, null); } finally { if (real) Object.defineProperty(W.Services, "clipboard", real); else delete W.Services.clipboard; }
check(put, "Copy picture didn't put anything on the clipboard");
if (put) {
  const out = {}; try { put.getTransferData("application/x-moz-nativeimage", out); } catch {}
  check(out.value, "What Copy picture put on the clipboard isn't a picture");
}
await shot("32-picture-menu");
