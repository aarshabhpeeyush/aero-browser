// Several windows of one app; the dock shows them once, with a count and previews
await closeAll();
openApp("notepad"); await wait(700);
openApp("notepad", { newWindow: true }); await wait(900);
const list = T.wins.filter(x => x.app.id === "notepad");
check(list.length === 2, `Expected 2 Notepad windows, got ${list.length}`);
W.drawDock(); await wait(300);
const items = doc.querySelectorAll('#dockApps .dock-item[data-app="notepad"]');
check(items.length === 1, `Notepad shows ${items.length} times in the dock`);
check(items[0]?.dataset.count === "2", "The dock icon doesn't say 2 windows");
if (items[0]) { await W.showPeek(items[0]); await wait(1200); }
check(doc.querySelectorAll(".dock-peek .dp-card").length === 2, "Window previews don't show both windows");
W.hidePeek();
