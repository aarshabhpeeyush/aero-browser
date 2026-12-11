// Browsers can be taken off the dock (and they still show while they're open)
await closeAll();
const before = [...(T.settings.aquarisDockUnpinned || [])];
const first = () => doc.querySelector("#dockApps .dock-item")?.dataset.app;
const browserId = first();
check(browserId === "aeris" || browserId === "meridian", "The dock doesn't start with a browser: " + browserId);
try {
  await W.save(Cu.cloneInto({ aquarisDockUnpinned: [browserId] }, W)); await wait(500);
  check(!doc.querySelector(`#dockApps .dock-item[data-app="${browserId}"]`), "Removing the browser from the dock didn't take it off");
  await W.save(Cu.cloneInto({ aquarisDockUnpinned: [] }, W)); await wait(500);
  check(doc.querySelector(`#dockApps .dock-item[data-app="${browserId}"]`), "Keep in the dock didn't bring the browser back");
} finally { await W.save(Cu.cloneInto({ aquarisDockUnpinned: before }, W)); }
await shot("34-dock-browsers");
