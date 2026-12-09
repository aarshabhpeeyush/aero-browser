// Aerlite and MeridiLite are two apps: Aerlite comes with Aquaris, MeridiLite is in the Aqua Store,
// you can have both, and Settings picks the default (which can't be removed while it's the default)
await closeAll();
await W.save(C({ aquarisBrowser: "aeris", aquarisMeridianMode: "inside", aquarisGot: C([...T.settings.aquarisGot].filter(i => i !== "meridian")), aquarisRemoved: C([...T.settings.aquarisRemoved].filter(i => i !== "aeris" && i !== "meridian")) }));
W.drawDock(); await wait(300);
const dockIds = () => [...doc.querySelectorAll("#dockApps .dock-item[data-app]")].map(b => b.dataset.app);
check(dockIds()[0] === "aeris" && !dockIds().includes("meridian"), "Only Aerlite should be in the dock at first: " + dockIds().slice(0, 3));
// The Aqua Store has both
W.openApp(W.Aquaris.app("aquaapps")); await wait(1200);
const store = T.wins.find(w => w.app.id === "aquaapps");
store?.storeTab?.("aquaris"); await wait(400);
const card = name => [...store.el.querySelectorAll(".store-card")].find(c => c.querySelector("b")?.textContent === name);
check(card("Aerlite") && card("MeridiLite"), "The Aqua Store doesn't list both Aerlite and MeridiLite");
check(/Your default browser/.test(card("Aerlite")?.textContent), "Aerlite isn't marked as the default (it could be removed)");
[...card("MeridiLite").querySelectorAll("button")].find(b => b.textContent === "Get")?.click(); await wait(1200);
check(T.settings.aquarisGot.includes("meridian"), "Getting MeridiLite didn't install it");
W.drawDock(); await wait(300);
check(dockIds()[0] === "aeris" && dockIds()[1] === "meridian", "Both browsers should be in the dock, the default first: " + dockIds().slice(0, 3));
await shot("29-store-both");
// Removing the default is refused
await W.uninstall(W.Aquaris.app("aeris")); await wait(300);
check(!T.settings.aquarisRemoved.includes("aeris"), "The default browser got removed");
// Make MeridiLite the default in Settings, then Aerlite can go
await closeAll();
W.openSystem("settings"); await wait(1500);
doc.querySelector('#setBrowser [data-v="meridian"]')?.click(); await wait(800);
check(T.settings.aquarisBrowser === "meridian", "Settings didn't make MeridiLite the default");
check(dockIds()[0] === "meridian" && dockIds()[1] === "aeris", "MeridiLite should be first in the dock now: " + dockIds().slice(0, 3));
await W.uninstall(W.Aquaris.app("aeris")); W.drawDock(); await wait(300);
check(!dockIds().includes("aeris") && dockIds()[0] === "meridian", "Aerlite didn't come out of the dock after removing it");
// Picking Aerlite again in Settings gets it back
doc.querySelector('#setBrowser [data-v="aeris"]')?.click(); await wait(800);
check(!T.settings.aquarisRemoved.includes("aeris") && dockIds()[0] === "aeris", "Picking Aerlite as the default didn't bring it back");
await closeAll();
await W.save(C({ aquarisBrowser: "aeris", aquarisGot: C([...T.settings.aquarisGot].filter(i => i !== "meridian")) }));
W.drawDock();
