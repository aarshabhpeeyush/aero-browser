// Files, Finder style: every view, folders that fold open, columns, gallery, Quick Look, tags, Recents
await closeAll();
const dir = PathUtils.join(PathUtils.tempDir, "aquaris-files-check");
await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
await IOUtils.makeDirectory(PathUtils.join(dir, "Project", "Inside"), { createAncestors: true });
await IOUtils.writeUTF8(PathUtils.join(dir, "notes.txt"), "Hello from the Aquaris checks.\nSecond line.");
await IOUtils.writeUTF8(PathUtils.join(dir, "Project", "plan.md"), "# Plan\n- one\n- two");
const cv = doc.createElement("canvas"); cv.width = 120; cv.height = 80; const g = cv.getContext("2d"); g.fillStyle = "#1e86e0"; g.fillRect(0, 0, 120, 80);
await IOUtils.write(PathUtils.join(dir, "blue.png"), new Uint8Array(await (await new Promise(r => cv.toBlob(r, "image/png"))).arrayBuffer()));
openApp("files"); await wait(1500);
const w = T.wins.find(x => x.app.id === "files");
if (!check(w?.fx, "Files didn't open")) return;
const el = s => w.el.querySelector(s), all = s => [...w.el.querySelectorAll(s)];
check(all(".fx-nav .mx-side-h").map(h => h.textContent).join(",").includes("Favourites"), "No Favourites in the sidebar");
for (let i = 0; i < 40 && all(".fx-nav .fx-tag").length < 7; i++) await wait(250); // the sidebar finishes after the drives are found
check(all(".fx-nav .fx-tag").length === 7, "The sidebar doesn't list the 7 tags");
w.fx.go(dir); await wait(900);
const view = async v => { el(`.fx-views [data-v="${v}"]`).click(); await wait(700); };
// List: three things, and Project folds open
await view("details");
check(all(".fx-list .fx-item").length === 3, `The list shows ${all(".fx-list .fx-item").length} things, not 3`);
const project = all(".fx-list .fx-item").find(r => r.textContent.includes("Project"));
project?.querySelector(".fx-tw")?.click(); await wait(900);
check(all(".fx-list .fx-item").length === 5, "Project didn't fold open in the list");
await shot("13-files-list");
// Icons
await view("icons");
check(el(".fx-list.icons"), "Icons view didn't switch on");
// Columns: Project opens a second column, plan.md shows a preview
await view("columns");
check(!el(".fx-cols").hidden && all(".fx-col").length >= 1, "Columns view didn't show");
all(".fx-col .fx-item").find(r => r.textContent.includes("Project"))?.click(); await wait(900);
check(all(".fx-col").length >= 2, "Opening a folder didn't add a column");
all(".fx-col")[1]?.querySelectorAll(".fx-item").forEach(r => { if (r.textContent.includes("plan.md")) r.click(); }); await wait(900);
check(el(".fx-colprev .fx-pv-text")?.textContent.includes("Plan"), "Columns didn't preview the text file");
await shot("13-files-columns");
// Gallery: the picture big
await view("gallery");
all(".fx-list .fx-item").find(r => r.textContent.includes("blue.png"))?.click(); await wait(800);
check(el(".fx-gal img"), "Gallery didn't show the picture big");
await shot("13-files-gallery");
// Quick Look with Space
await view("details");
all(".fx-list .fx-item").find(r => r.textContent.includes("notes.txt"))?.click(); await wait(300);
el(".fx-list").dispatchEvent(new d.KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true })); await wait(800);
check(el(".fx-ql .fx-pv-text")?.textContent.includes("Hello"), "Quick Look (Space) didn't show the file");
await shot("13-files-quicklook");
el(".fx-list").dispatchEvent(new d.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); await wait(300);
check(!el(".fx-ql"), "Esc didn't close Quick Look");
// Tags: tag notes.txt red, then the Red tag in the sidebar finds it
el('[data-a="tags"]').click(); await wait(300);
doc.querySelector("#menu:not([hidden]) button")?.click(); await wait(600);
check(all(".fx-list .fx-item .fx-tag.t-red").length === 1, "Tagging red didn't show a red dot");
all(".fx-nav .fx-place").find(b => b.textContent.includes("Red"))?.click(); await wait(1000);
check(all(".fx-list .fx-item").some(r => r.textContent.includes("notes.txt")), "The Red tag doesn't list the tagged file");
// Recents opens
all(".fx-nav .fx-place").find(b => b.textContent.includes("Recents"))?.click();
for (let i = 0; i < 30 && el(".fx-title").textContent !== "Recents"; i++) await wait(250); // Recents looks through a lot of files
check(el(".fx-title").textContent === "Recents", "Recents didn't open");
await W.save(C({ aquarisFileTags: {}, aquarisFilesView: "details" }));
await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
