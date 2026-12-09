// CRT screen: switches on from Settings, in every strength, and never catches clicks
await closeAll();
openApp("files"); await wait(1200);
await W.save(C({ aquarisCrt: { on: true, level: "classic", flicker: false } })); await wait(400);
const crt = doc.querySelector("#crt");
check(crt && !crt.hidden, "The CRT screen didn't switch on");
check(d.getComputedStyle(crt).pointerEvents === "none", "The CRT screen catches clicks");
await shot("19-crt-classic");
await W.save(C({ aquarisMode: "dark" })); await wait(500); await shot("19-crt-classic-dark");
await W.save(C({ aquarisCrt: { on: true, level: "strong", flicker: false } })); await wait(600);
// Without "Curved picture" it must only use the filter the graphics chip can draw (no bending map)
check(d.getComputedStyle(doc.body).filter.includes("crtFx\"") || /#crtFx(?!Bend)/.test(d.getComputedStyle(doc.body).filter), "The fast CRT filter isn't the one in use: " + d.getComputedStyle(doc.body).filter);
check(!doc.querySelector("#crtFx feImage, #crtFx feDisplacementMap"), "The fast CRT filter has a step the graphics chip can't draw");
await wait(800); await shot("19-crt-arcade-dark");
await W.save(C({ aquarisCrt: { on: true, level: "strong", flicker: false, bend: true } })); await wait(600);
check(doc.body.classList.contains("crt-bend") && /crtFxBend/.test(d.getComputedStyle(doc.body).filter), "Curved picture didn't switch on");
await wait(800); await shot("19-crt-arcade-curved");
await W.save(C({ aquarisMode: "light" }));
await W.save(C({ aquarisCrt: { on: true, level: "subtle", flicker: true } })); await wait(400);
await shot("19-crt-subtle");
await W.save(C({ aquarisCrt: { on: false, level: "classic", flicker: true } })); await wait(300);
check(crt.hidden, "The CRT screen didn't switch off");
