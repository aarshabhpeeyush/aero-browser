// Aquaris owning its screen on Windows: the taskbar hider.
// The checks never touch the real taskbar: they only make sure the helper knows the command
// (barShow changes nothing when nothing is hidden) and that Aquaris stays hands-off while checks run.
// ShaderGlass was removed in 1.4.2: the CRT screen is Aquaris's own and never starts a program.
if (OS !== "WINNT") return;
const calls = [], realSystem = W.system;
W.system = Cu.exportFunction((cmd, args) => { calls.push(cmd); return realSystem(cmd, args); }, W);
try {
  check((await W.system("barShow")) === true, "The helper doesn't know barShow");
  calls.length = 0;
  W.aqTaskbar(); await wait(400);
  check(!calls.includes("barHide"), "Aquaris hid the real taskbar during the checks");
  await W.save(C({ aquarisCrt: { ...T.settings.aquarisCrt, on: true } })); await wait(2500);
  check(!calls.some(c => /^sg/.test(c)), "Turning the CRT on still tried to start ShaderGlass: " + calls.join(", "));
  check(!doc.getElementById("crt").hidden, "Turning the CRT on didn't show Aquaris's own CRT screen");
  await W.save(C({ aquarisCrt: { ...T.settings.aquarisCrt, on: false } }));
} finally { W.system = realSystem; }
