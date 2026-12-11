// Aquaris's own colour picker: colour boxes open it, it changes the colour live, wears each look,
// and the eyedropper reads a pixel of the screen
await closeAll();
const before = { aquarisIconStyle: T.settings.aquarisIconStyle, aquarisIconTint: T.settings.aquarisIconTint, aquarisTheme: T.settings.aquarisTheme };
try {
  await W.save(C({ aquarisIconStyle: "tinted" }));
  W.openSettings(); await wait(1200);
  const box = doc.querySelector(".win .set #setTintOwn");
  check(box, "No colour box in Settings to try");
  box.click(); await wait(400);
  const cp = doc.querySelector(".cp");
  check(cp && !cp.hidden, "Clicking a colour box didn't open Aquaris's colour picker");
  if (cp) {
    // drag across the square: the colour box follows live
    const sv = cp.querySelector(".cp-sv").getBoundingClientRect();
    let fired = 0; box.addEventListener("input", () => fired++);
    const ev = (t, x, y) => cp.querySelector(".cp-sv").dispatchEvent(new W.PointerEvent(t, { bubbles: true, clientX: x, clientY: y, pointerId: 1, isPrimary: true, button: 0, buttons: 1 }));
    ev("pointerdown", sv.left + sv.width * 0.9, sv.top + sv.height * 0.1); ev("pointerup", sv.left + sv.width * 0.9, sv.top + sv.height * 0.1);
    await wait(200);
    check(fired > 0, "Dragging in the picker didn't change the colour box");
    // typing a code
    const code = cp.querySelector(".cp-code"); code.value = "#3cc46b"; code.dispatchEvent(new W.Event("input", { bubbles: true })); await wait(300);
    check(box.value === "#3cc46b", "Typing a colour code didn't set it: " + box.value);
    await shot("35-colour-picker-gel");
    // Minimal dresses it differently
    await W.save(C({ aquarisTheme: "minimal" })); await wait(600);
    check(W.getComputedStyle(cp).borderRadius !== "18px", "The picker didn't change with the Minimal look");
    await shot("35-colour-picker-minimal");
    // the eyedropper: a sheet with a magnifier; clicking reads a pixel
    cp.querySelector(".cp-eye-btn").click();
    for (let i = 0; i < 40 && !doc.querySelector(".cp-sheet"); i++) await wait(250);
    const sheet = doc.querySelector(".cp-sheet");
    check(sheet, "The eyedropper didn't open");
    if (sheet) {
      const t = doc.querySelector("#topbar").getBoundingClientRect();
      sheet.dispatchEvent(new W.PointerEvent("pointermove", { bubbles: true, clientX: 400, clientY: t.top + 3 }));
      await wait(200);
      check(/^#[0-9a-f]{6}$/.test(doc.querySelector(".cp-sheet-code")?.textContent || ""), "The eyedropper's magnifier shows no colour");
      sheet.dispatchEvent(new W.PointerEvent("pointerdown", { bubbles: true, clientX: 400, clientY: t.top + 3, button: 0 }));
      await wait(300);
      check(!doc.querySelector(".cp-sheet") && !cp.hidden, "The eyedropper didn't finish and bring the picker back");
      check(box.value !== "#3cc46b", "The eyedropper's colour didn't reach the colour box");
    }
    cp.querySelector(".cp-done").click(); await wait(300);
    check(!doc.querySelector(".cp"), "Done didn't close the picker");
  }
} finally { await W.save(C(before)); await closeAll(); }
