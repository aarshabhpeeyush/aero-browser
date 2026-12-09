// Default browser: links from other apps land in Aerlite or MeridiLite (whichever you pick), and
// Settings → Web browser has the Default browser part. (The button itself isn't pressed: it would
// change this computer's registry.)
await closeAll();
await W.save(C({ aquarisBrowser: "aeris", aquarisAerisMode: "inside" }));
W.Aquaris.openInAeris(C(["https://example.com/from-discord"]));
await wait(1500);
const aer = T.wins.find(x => x.app.id === "aeris");
check(aer, "A link from outside didn't open in Aerlite");
await closeAll();
await W.save(C({ aquarisBrowser: "meridian" }));
W.Aquaris.openInAeris(C(["https://example.com/from-email"]));
await wait(1500);
check(T.wins.some(x => x.app.id === "meridian"), "A link from outside didn't open in MeridiLite");
await closeAll();
await W.save(C({ aquarisBrowser: "aeris" }));

W.openSystem("settings"); await wait(1500);
const box = doc.querySelector("#dbBox");
check(box, "Settings has no Default browser part");
if (box) {
  box.scrollIntoView();
  check(doc.querySelector("#setBrowser .on")?.dataset.v === "aeris", "The default browser choice (Aerlite / MeridiLite) doesn't show the saved one");
  check(/default browser|set up as a browser/i.test(box.querySelector("#dbState").textContent), "The default browser state isn't shown: " + box.querySelector("#dbState").textContent);
  await wait(800); await shot("23-default-browser");
}
