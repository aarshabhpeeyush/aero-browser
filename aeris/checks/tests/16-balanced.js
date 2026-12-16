// Balanced mode: apps you can't see rest (and wake when you can), napping keeps the page, and
// apps with unsaved work never nap by themselves
await closeAll();
await W.save(C({ aquarisBalanced: true }));
await wait(300);
check(doc.body.classList.contains("balanced"), "Balanced mode didn't switch on");
const page = (t, extra = "") => "data:text/html," + encodeURIComponent(`<title>${t}</title><body style="background:#cde">${t}${extra}</body>`);
const mk = (id, url) => W.openApp(C({ id, name: id, url, color: "#1d66c8", letter: id[0] }), C({ rect: { x: 60, y: 40, w: 520, h: 380 } }));
const a = mk("chk-a", page("A")); await wait(1500);
const b = mk("chk-b", page("B")); await wait(1500);
check(a?.view && b?.view, "The test apps didn't open");
// B maximised covers A completely: A rests, B doesn't
W.maximise(b, true); await wait(400);
check(a.rested && a.view.docShellIsActive === false, "A window hidden behind a maximised one didn't rest");
check(!b.rested && b.view.docShellIsActive === true, "The window in front rested");
await shot("16-balanced");
// Minimise B: A can be seen again and wakes straight away
W.minimise(b); await wait(200);
check(!a.rested && a.view.docShellIsActive === true, "A window didn't wake when it could be seen again");
check(b.rested, "A minimised window didn't rest");
// Turning Balanced mode off wakes everything
await W.save(C({ aquarisBalanced: false })); await wait(300);
check(!b.rested && b.view.docShellIsActive === true, "Turning Balanced mode off didn't wake the apps");
await W.save(C({ aquarisBalanced: true })); await wait(300);
// Napping keeps the page you were on
W.restore(b); await wait(300);
const there = "https://example.com/?aquaris-check=1";
b.view.loadURI(Services.io.newURI(there), { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
for (let i = 0; i < 40 && !String(b.view.currentURI?.spec).includes("aquaris-check"); i++) await wait(250);
if (String(b.view.currentURI?.spec).includes("aquaris-check")) {
  W.minimise(b); await wait(200);
  W.nap(b); await wait(200);
  check(b.napped, "Nap didn't nap");
  W.restore(b);
  for (let i = 0; i < 40 && !String(b.view?.currentURI?.spec).includes("aquaris-check"); i++) await wait(250);
  check(String(b.view?.currentURI?.spec).includes("aquaris-check"), `After a nap the app went back to ${b.view?.currentURI?.spec} instead of the page it was on`);
} else info.napUrl = "skipped: no internet";
// A page with unsaved work (it asks before leaving) is never napped by itself
const c = mk("chk-c", page("C", "<script>addEventListener('beforeunload', e => { e.preventDefault(); e.returnValue = ''; })</script>")); await wait(500);
// Wait for the page itself to load (before that there's nothing that could be lost)
const unsaved = () => c.view?.browsingContext?.currentWindowGlobal?.hasBeforeUnload;
for (let i = 0; i < 60 && !unsaved(); i++) await wait(250);
W.minimise(c); c.lastUsed = 0; await wait(300);
info.unsavedPage = `${c.view?.currentURI?.spec?.slice(0, 20)} asks before leaving: ${unsaved()}`;
check(!W.safeToNap(c), "A page with unsaved work could be napped");
await W.save(C({ aquarisBalanced: true }));
