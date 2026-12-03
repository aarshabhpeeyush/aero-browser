// ======================================================================================
// ================================= DROP-DOWN LISTS =====================================
// ======================================================================================
// On a computer, Aquaris is a page inside Firefox's own window, where the engine can't pop up a
// <select>'s list: it spilled out as plain text under the box (the Files picker showed it first).
// So Aquaris opens its own list instead, in the same menu as right-click, under the box.
// (Keyboard still works the normal way: arrow keys change the choice.)
function openSelectMenu(sel) {
  const m = $("#menu");
  m.textContent = "";
  m.classList.add("sel-menu");
  for (const o of sel.options) {
    if (o.hidden) continue;
    const b = html("button", o.selected ? "on" : "", o.textContent);
    b.disabled = o.disabled;
    b.title = o.textContent;
    b.addEventListener("click", () => {
      m.hidden = true;
      if (sel.value === o.value) return;
      sel.value = o.value;
      sel.dispatchEvent(new Event("input", { bubbles: true }));
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    });
    m.append(b);
  }
  m.hidden = false;
  m.style.minWidth = sel.offsetWidth + "px";
  const box = sel.getBoundingClientRect(), r = m.getBoundingClientRect();
  m.style.left = Math.max(6, Math.min(box.left, innerWidth - r.width - 6)) + "px";
  m.style.top = (box.bottom + r.height + 6 < innerHeight ? box.bottom + 4 : Math.max(6, box.top - r.height - 4)) + "px";
  m.querySelector(".on")?.scrollIntoView({ block: "nearest" });
}
if (inChrome) {
  addEventListener("mousedown", e => {
    const sel = e.target.closest?.("select");
    if (!sel || sel.disabled || sel.multiple || sel.size > 1 || e.button !== 0) return;
    e.preventDefault();
    sel.focus();
    const m = $("#menu");
    if (!m.hidden && m.classList.contains("sel-menu") && m.dataset.for === (sel.dataset.selId ||= Math.random().toString(36).slice(2))) { m.hidden = true; return; }
    openSelectMenu(sel);
    m.dataset.for = sel.dataset.selId;
  }, true);
  // Keep the right-click menu looking like itself
  const _showMenu = showMenu;
  showMenu = function (...a) { $("#menu").classList.remove("sel-menu"); $("#menu").style.minWidth = ""; return _showMenu.apply(this, a); };
}
