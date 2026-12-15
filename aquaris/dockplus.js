// ======================================================================================
// ============================ DOCK: PREVIEWS, ORDER, SIDE ==============================
// ======================================================================================
// Three things for the dock:
//  * Window previews: rest the pointer on an app's dock icon and little pictures of its windows
//    pop up; click one to bring that window back. (Just clicking the icon brings back the window
//    used last; Ctrl+click or the middle button opens a new window.)
//  * Reorder: drag an icon along the dock to move it. Dropping an open app that isn't kept in
//    the dock keeps it there, at that spot.
//  * Position: the dock can sit on the left or right instead of the bottom (right-click the dock,
//    or Settings → Personalise → Dock position).

DEFAULTS.aquarisDockSide = "bottom";

// ----- Position -----
function applyDockSide() {
  const side = ["left", "right"].includes(settings.aquarisDockSide) ? settings.aquarisDockSide : "bottom";
  const b = document.body;
  b.classList.toggle("dock-side", side !== "bottom");
  b.classList.toggle("dock-left", side === "left");
  b.classList.toggle("dock-right", side === "right");
}
lookHooks.push(() => { const was = document.body.className; applyDockSide(); if (was !== document.body.className) dispatchEvent(new Event("resize")); });
applyDockSide();

// ----- Window previews -----
// A picture of a window, made while it's on screen (kept for when it's minimised)
async function peekSnap(win) {
  if (!inChrome || !win?.el || win.el.style.visibility === "hidden") return win?.shot || null;
  const r = win.el.getBoundingClientRect();
  if (r.width < 20 || r.height < 20) return win.shot || null;
  try {
    const scale = Math.min(1, 240 / r.width);
    const bmp = await browsingContext.currentWindowGlobal.drawSnapshot(new DOMRect(r.left, r.top, r.width, r.height), scale, "white");
    const cv = document.createElement("canvas");
    cv.width = bmp.width;
    cv.height = bmp.height;
    cv.getContext("2d").drawImage(bmp, 0, 0);
    win.shot = cv.toDataURL("image/jpeg", 0.82);
  } catch {}
  return win.shot || null;
}
let peekBox = null, peekFor = "", peekShowT = 0, peekHideT = 0;
function hidePeek() {
  clearTimeout(peekShowT);
  if (peekBox) peekBox.hidden = true;
  peekFor = "";
}
async function showPeek(btn) {
  const id = btn.dataset.app;
  const list = appWindows(id);
  if (!list.length) return hidePeek();
  if (!peekBox) {
    peekBox = html("div", "dock-peek");
    peekBox.hidden = true;
    document.body.append(peekBox);
    peekBox.addEventListener("mouseenter", () => clearTimeout(peekHideT));
    peekBox.addEventListener("mouseleave", () => { peekHideT = setTimeout(hidePeek, 220); });
  }
  peekFor = id;
  peekBox.textContent = "";
  for (const w of list) {
    const card = html("button", "dp-card" + (isFront(w) ? " on" : "") + (w.state.startsWith("min") ? " min" : ""));
    const pic = html("span", "dp-pic");
    const name = html("span", "dp-name");
    name.append(tile(w.app, "tiny"), html("span", "", w.el.querySelector(".title")?.textContent || w.app.name));
    const x = html("span", "dp-x", "×");
    x.title = "Close this window";
    x.addEventListener("click", e => { e.stopPropagation(); closeWin(w); setTimeout(() => (appWindows(id).length ? showPeek(btn) : hidePeek()), 300); });
    card.append(pic, name, x);
    card.addEventListener("click", () => { hidePeek(); restore(w); });
    peekBox.append(card);
    peekSnap(w).then(src => {
      if (src) { const img = html("img"); img.src = src; img.alt = ""; pic.append(img); }
      else pic.append(tile(w.app));
    });
  }
  peekBox.hidden = false;
  // place it next to the icon (above it, or beside a dock on the side)
  const r = btn.getBoundingClientRect(), p = peekBox.getBoundingClientRect();
  const side = document.body.classList.contains("dock-left") ? "left" : document.body.classList.contains("dock-right") ? "right" : "bottom";
  let x, y;
  if (side === "bottom") { x = r.left + r.width / 2 - p.width / 2; y = r.top - p.height - 14; }
  else { y = r.top + r.height / 2 - p.height / 2; x = side === "left" ? r.right + 14 : r.left - p.width - 14; }
  peekBox.style.left = Math.max(8, Math.min(x, innerWidth - p.width - 8)) + "px";
  peekBox.style.top = Math.max(8, Math.min(y, innerHeight - p.height - 8)) + "px";
  peekBox.dataset.side = side;
}
{
  const dockApps = $("#dockApps");
  dockApps.addEventListener("mouseover", e => {
    const btn = e.target.closest(".dock-item[data-app]");
    if (!btn || dragging) return;
    clearTimeout(peekHideT);
    if (peekFor === btn.dataset.app && !peekBox?.hidden) return;
    clearTimeout(peekShowT);
    // straight away if previews are already showing (moving along the dock), else after a moment
    peekShowT = setTimeout(() => showPeek(btn), peekBox && !peekBox.hidden ? 0 : 450);
  });
  dockApps.addEventListener("mouseout", e => {
    if (e.relatedTarget?.closest?.(".dock-peek")) return;
    clearTimeout(peekShowT);
    peekHideT = setTimeout(hidePeek, 220);
  });
  dockApps.addEventListener("mousedown", () => { clearTimeout(peekShowT); });
  addEventListener("keydown", e => { if (e.key === "Escape") hidePeek(); });

  // ----- Reorder by dragging -----
  let dragging = null, marker = null;
  const draggableIds = () => new Set([...dockApps.querySelectorAll(".dock-item[data-app]")].map(b => b.dataset.app).filter(id => id !== "aeris" && id !== "meridian"));
  dockApps.addEventListener("pointerdown", e => {
    const btn = e.target.closest(".dock-item[data-app]");
    if (!btn || e.button !== 0 || !draggableIds().has(btn.dataset.app)) return;
    const start = { x: e.clientX, y: e.clientY };
    let moved = false;
    const side = document.body.classList.contains("dock-side");
    const move = ev => {
      if (!moved && Math.hypot(ev.clientX - start.x, ev.clientY - start.y) < 6) return;
      if (!moved) {
        moved = true;
        dragging = btn;
        hidePeek();
        btn.classList.add("dock-dragging");
        marker = html("span", "dock-marker");
      }
      // where it would go: before the icon under the pointer (or at the end)
      const items = [...dockApps.querySelectorAll(".dock-item[data-app]")].filter(b => b !== btn && draggableIds().has(b.dataset.app));
      const at = side ? ev.clientY : ev.clientX;
      const before = items.find(b => { const r = b.getBoundingClientRect(); return at < (side ? r.top + r.height / 2 : r.left + r.width / 2); });
      before ? before.before(marker) : (items.at(-1) || btn).after(marker);
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      if (!moved) return;
      // the click that follows a drag shouldn't open anything
      addEventListener("click", ev => { ev.stopPropagation(); ev.preventDefault(); }, { capture: true, once: true });
      btn.classList.remove("dock-dragging");
      // the new order of the dock's apps: what's in the dock now, with this one where the marker is
      const order = [];
      for (const el of dockApps.children) {
        if (el === marker) order.push(btn.dataset.app);
        else if (el !== btn && el.dataset?.app && draggableIds().has(el.dataset.app)) order.push(el.dataset.app);
      }
      marker.remove();
      marker = null;
      dragging = null;
      const kept = settings.aquarisPinned.filter(id => id === "aeris" || id === "meridian");
      // pinned ones keep their spots; the dragged one becomes pinned
      const pinned = order.filter(id => id === btn.dataset.app || settings.aquarisPinned.includes(id));
      save({ aquarisPinned: [...kept, ...pinned, ...settings.aquarisPinned.filter(id => !kept.includes(id) && !pinned.includes(id))] }).then(drawDock);
    };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
  });
}

// Calm motion: on the bottom dock, icons swell gently as the pointer passes (like macOS magnification)
(() => {
  const apps = $("#dockApps");
  if (!apps) return;
  apps.addEventListener("pointermove", e => {
    if (document.body.classList.contains("dock-side") || document.body.classList.contains("less-motion") || e.pointerType === "touch") return;
    apps.classList.add("magnify");
    for (const it of apps.querySelectorAll(".dock-item")) {
      const r = it.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.width / 2));
      it.style.setProperty("--mag", (1 + 0.18 * Math.max(0, Math.cos(Math.min(1, d / (r.width * 2.4)) * Math.PI / 2))).toFixed(3));
    }
  });
  apps.addEventListener("pointerleave", () => { apps.classList.remove("magnify"); for (const it of apps.querySelectorAll(".dock-item")) it.style.removeProperty("--mag"); });
})();
