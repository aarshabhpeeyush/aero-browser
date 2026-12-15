// Aquaris motion mockup. "Today" plays what Aquaris does now; "New motion" plays the proposal:
// calm, quick and smooth, the same in both looks.
const $ = s => document.querySelector(s);
const desk = $("#desk"), win = $("#win"), menu = $("#menu"), toast = $("#toast"), dock = $("#dock"), dockNote = $("#dockNote"), words = $("#words");
let look = "sea", when = "new", maxed = false, before = null;
const sea = () => look === "sea", isNew = () => when === "new";
const say = t => (words.textContent = t);

function paintIcons() {
  for (const el of document.querySelectorAll("[data-icon]")) {
    const src = `../aquaris/icons/${sea() ? "apps" : "apps-minimal"}/${el.dataset.icon}.svg`;
    if (el.tagName === "IMG") el.src = src; else el.style.backgroundImage = `url("${src}")`;
  }
}
function pick(seg, v) { for (const b of seg.querySelectorAll("button")) b.classList.toggle("on", b.dataset.v === v); }
$("#look").addEventListener("click", e => { const v = e.target.dataset.v; if (!v) return; look = v; pick($("#look"), v); document.body.className = `${look} ${when}`; paintIcons(); });
$("#when").addEventListener("click", e => { const v = e.target.dataset.v; if (!v) return; when = v; pick($("#when"), v); document.body.className = `${look} ${when}`; });

// Where the Notepad icon is, from the window's point of view
function iconPoint() {
  const w = win.getBoundingClientRect(), i = dockNote.getBoundingClientRect();
  return { x: i.left + i.width / 2 - w.left, y: i.top + i.height / 2 - w.top, w, i };
}
// New motion, v2: calm and quick, like macOS. Everything eases out (fast at first, gentle at the
// end), nothing bounces or wobbles, and nothing takes longer than about a third of a second.
const EASE = "cubic-bezier(.25, .1, .25, 1)", OUT = "cubic-bezier(.2, .8, .2, 1)", IN = "cubic-bezier(.4, 0, 1, 1)";
const gone = () => win.hidden || win.classList.contains("gone");

function open() {
  if (!gone()) return say("Notepad is already open: try Minimise or Close first.");
  win.hidden = false; win.classList.remove("gone");
  dockNote.classList.add("run");
  if (!isNew()) {
    win.animate([{ opacity: 0, transform: "scale(.9) translateY(18px)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease" });
    return say("Today: the window fades and grows a little, in the middle of the screen.");
  }
  const p = iconPoint();
  win.style.transformOrigin = `${p.x}px ${p.y}px`;
  win.animate([{ opacity: 0, transform: "scale(.2)" }, { opacity: 1, transform: "none" }], { duration: 300, easing: OUT });
  say("New: the window grows smoothly out of its dock icon, quick and steady, and stops without any bounce.");
}

function minimise() {
  if (gone()) return say("Open Notepad first.");
  const p = iconPoint();
  win.style.transformOrigin = `${p.x}px ${p.y}px`;
  if (!isNew()) {
    win.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.06)", filter: "blur(2px)" }], { duration: 380, easing: "cubic-bezier(.5,0,.75,.4)" }).onfinish = () => win.classList.add("gone");
    return say("Today: the window shrinks and fades towards the dock.");
  }
  win.animate([{ opacity: 1, transform: "none" }, { opacity: 0.6, transform: "scale(.12)", offset: 0.85 }, { opacity: 0, transform: "scale(.08)" }], { duration: 300, easing: EASE }).onfinish = () => win.classList.add("gone");
  say("New: the window shrinks straight into its dock icon in one smooth move. Click the icon or Open to bring it back.");
}

function maximise() {
  if (gone()) return say("Open Notepad first.");
  const first = win.getBoundingClientRect();
  if (!maxed) { before = { left: win.style.left, top: win.style.top, width: win.style.width, height: win.style.height }; Object.assign(win.style, { left: "0", top: "0", width: "100%", height: "calc(100% - 96px)" }); }
  else Object.assign(win.style, before);
  maxed = !maxed;
  const last = win.getBoundingClientRect();
  const from = `translate(${first.left - last.left}px, ${first.top - last.top}px) scale(${first.width / last.width}, ${first.height / last.height})`;
  win.style.transformOrigin = "0 0";
  if (!isNew()) { win.animate([{ transform: from }, { transform: "none" }], { duration: 300, easing: "ease" }); return say("Today: the window slides to its new size."); }
  win.animate([{ transform: from }, { transform: "none" }], { duration: 260, easing: OUT });
  say("New: the window glides to its new size and slows right at the end. No stretch, no overshoot.");
}

function close() {
  if (gone()) return say("Open Notepad first.");
  const done = () => { win.hidden = true; dockNote.classList.remove("run"); if (maxed) { Object.assign(win.style, before); maxed = false; } };
  win.style.transformOrigin = "50% 50%";
  if (!isNew()) { win.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.9) translateY(12px)" }], { duration: 220 }).onfinish = done; return say("Today: the window fades and drops a little."); }
  win.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.97)" }], { duration: 160, easing: IN }).onfinish = done;
  say("New: the window fades away almost instantly, shrinking just a touch.");
}

function showMenu() {
  if (!menu.hidden) {
    if (isNew()) menu.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120 }).onfinish = () => (menu.hidden = true);
    else menu.hidden = true;
    return;
  }
  menu.hidden = false;
  if (!isNew()) { menu.animate([{ opacity: 0, transform: "translateY(-8px) scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 220 }); return say("Today: the menu drops in."); }
  menu.animate([{ opacity: 0, transform: "scale(.98)" }, { opacity: 1, transform: "none" }], { duration: 110, easing: OUT });
  say("New: the menu appears straight away (a very short fade), right where you clicked, and fades out when it closes. Click again to close it.");
}

let toastTimer = 0;
function notify() {
  clearTimeout(toastTimer);
  toast.hidden = false;
  if (!isNew()) toast.animate([{ opacity: 0, transform: "translateX(40px)" }, { opacity: 1, transform: "none" }], { duration: 300 });
  else toast.animate([{ opacity: 0, transform: "translateX(calc(100% + 24px))" }, { opacity: 1, transform: "none" }], { duration: 340, easing: OUT });
  say(!isNew() ? "Today: the notification slides in from the right." : "New: it slides in from the edge of the screen and eases to a stop, then fades out after a few seconds.");
  toastTimer = setTimeout(() => {
    toast.animate([{ opacity: 1 }, { opacity: 0 }], { duration: isNew() ? 200 : 280, easing: "ease-in" }).onfinish = () => (toast.hidden = true);
  }, 3600);
}
document.querySelector(".bar").addEventListener("click", e => {
  const d = e.target.dataset.do;
  ({ open, min: minimise, max: maximise, close, menu: showMenu, note: notify })[d]?.();
});
dockNote.addEventListener("click", () => (win.hidden || win.classList.contains("gone") ? open() : minimise()));

// The dock: in New motion, icons swell gently near the pointer (like macOS magnification)
const icons = [...dock.querySelectorAll("button")];
dock.addEventListener("pointermove", e => {
  if (!isNew()) return;
  for (const b of icons) {
    const r = b.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.width / 2));
    b.style.width = b.style.height = 54 + 14 * Math.max(0, Math.cos(Math.min(1, d / 140) * Math.PI / 2)) + "px";
  }
});
dock.addEventListener("pointerleave", () => icons.forEach(b => (b.style.width = b.style.height = "")));

// Dragging the window: it follows the pointer exactly; in New motion its shadow deepens a little
const tb = win.querySelector(".tb");
tb.addEventListener("pointerdown", e => {
  if (maxed) return;
  tb.setPointerCapture(e.pointerId);
  const sx = e.clientX - win.offsetLeft, sy = e.clientY - win.offsetTop;
  if (isNew()) win.classList.add("lifted");
  const move = ev => { win.style.left = ev.clientX - sx + "px"; win.style.top = Math.max(0, ev.clientY - sy) + "px"; };
  const up = () => { tb.removeEventListener("pointermove", move); win.classList.remove("lifted"); };
  tb.addEventListener("pointermove", move);
  tb.addEventListener("pointerup", up, { once: true });
});

paintIcons();
say("Click the buttons above to see each movement. Flip between Today and New motion to compare. The new motion is the same calm style in both looks.");
