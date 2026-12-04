// The dock on the left and right, and back at the bottom
const was = T.settings.aquarisDockSide || "bottom";
for (const side of ["left", "right", "bottom"]) {
  await W.save(C({ aquarisDockSide: side })); await wait(500);
  check(doc.body.classList.contains("dock-" + side) || (side === "bottom" && !doc.body.classList.contains("dock-side")), `The dock didn't move to the ${side}`);
}
await W.save(C({ aquarisDockSide: was }));
// Settings always has a place in the dock
W.drawDock(); await wait(200);
check(doc.querySelector('#dockApps .dock-item[data-app="settings"]'), "Settings isn't in the dock");
