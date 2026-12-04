// The desktop starts: top bar, dock with apps, desktop icons, no errors
await wait(2500);
check(doc.querySelector("#dockApps .dock-item"), "The dock has no apps");
check(doc.querySelector("#tbClock") || doc.querySelector("#clockTime"), "No clock in the top bar");
check(doc.querySelectorAll("#icons > *").length > 0, "No desktop icons");
info.apps = W.Aquaris.apps().length;
check(info.apps > 10, "Fewer than 10 apps known");
