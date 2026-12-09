// Aquaris owning its screen on Windows: the taskbar hider and the real CRT (ShaderGlass).
// The checks never touch the real taskbar or put anything over the real screen: they only make sure
// the helper knows the commands (barShow/sgStop change nothing when nothing is hidden or running)
// and that Aquaris stays hands-off while checks run.
if (OS !== "WINNT") return;
const calls = [], realSystem = W.system;
W.system = Cu.exportFunction((cmd, args) => { calls.push(cmd); return realSystem(cmd, args); }, W);
try {
  check((await W.system("barShow")) === true, "The helper doesn't know barShow");
  check((await W.system("sgStop")) === true, "The helper doesn't know sgStop");
  calls.length = 0;
  W.aqTaskbar(); await wait(400);
  check(!calls.includes("barHide"), "Aquaris hid the real taskbar during the checks");
  await W.save(C({ aquarisCrt: { ...T.settings.aquarisCrt, on: true } })); await wait(600);
  check(!calls.includes("sgStart") && !doc.body.classList.contains("crt-real"), "The real CRT (ShaderGlass) went over the real screen during the checks");
  await W.save(C({ aquarisCrt: { ...T.settings.aquarisCrt, on: false } }));
} finally { W.system = realSystem; }
