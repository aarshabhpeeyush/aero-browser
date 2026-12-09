// Keyboard sounds: every switch is a real recording. The IBM Model M (a file per key) and the four
// Mechvibes packs (one recording cut into keys) all load a press and a release for each key, and
// typing plays them. The old made-up Typewriter moves to the Model M.
await closeAll();
for (const sw of ["modelm", "linear", "tactile", "clicky", "topre"]) {
  const bank = await W.loadKeySwitch(sw);
  const presses = Object.keys(bank.press || {}).length, releases = Object.keys(bank.release || {}).length;
  check(bank.real && presses >= 80 && releases >= 80, `${sw}: only ${presses} press and ${releases} release recordings loaded`);
  const a = bank.press?.[30], r = bank.release?.[30];
  check(a && a.duration > 0.03 && a.duration < 1 && r && r.duration > 0.02, `${sw}: the A key's recordings aren't right (${a?.duration}, ${r?.duration})`);
  // A key's press isn't silent
  let peak = 0; for (const v of a?.getChannelData(0) || []) peak = Math.max(peak, Math.abs(v));
  check(peak > 0.05, `${sw}: the A key's press is silent (peak ${peak.toFixed(3)})`);
}
// An old "typewriter" setting falls back to the Model M
check((await W.loadKeySwitch("typewriter")) === (await W.loadKeySwitch("modelm")), "The old Typewriter setting didn't fall back to the Model M");
await W.setAddon("keys", C({ on: true }));
await W.setAddon("keys", C({ switch: "topre" })); await W.loadKeySwitch("topre");
doc.dispatchEvent(new d.KeyboardEvent("keydown", { key: "Backspace", code: "Backspace", bubbles: true }));
doc.dispatchEvent(new d.KeyboardEvent("keyup", { key: "Backspace", code: "Backspace", bubbles: true }));
await wait(300);
await W.setAddon("keys", C({ on: false, switch: "modelm" }));
