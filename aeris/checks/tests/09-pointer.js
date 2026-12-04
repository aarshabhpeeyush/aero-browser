// The pointer: on Windows and Linux, every Aquaris pointer file is made (test copies never change
// the real computer's pointer); on a Mac it stays inside Aquaris
const L = { ...T.settings.aquarisLookMore };
await W.save(C({ aquarisLookMore: { ...L, cursor: "aquaris", cursorSize: 44 } }));
// wait for the pointers of THIS size (size 44 → Windows size 32 + 7×16 = 144)
let last = null;
for (let i = 0; i < 60; i++) { await wait(1000); last = W.Aquaris.sysCursorLast; if (OS !== "WINNT" || last?.base === 144) break; }
if (OS === "WINNT") check(last?.base === 144, `Windows' pointer size should be 144, not ${last?.base}`);
if (OS === "WINNT") {
  check(last && Object.keys(last.paths || {}).length === 17, "Not all 17 Windows pointers were made");
  for (const p of Object.values(last?.paths || {})) check(await IOUtils.exists(p), "Missing pointer file " + p);
} else if (OS === "Linux") {
  check(last?.dir, "No Linux pointer theme was made");
  if (last?.dir) for (const n of ["default", "pointer", "text", "wait", "progress", "ns-resize", "move", "not-allowed"]) check(await IOUtils.exists(PathUtils.join(last.dir, "cursors", n)), "Missing Linux pointer " + n);
} else check(!last, "A Mac shouldn't make system pointers");
await W.save(C({ aquarisLookMore: L }));
