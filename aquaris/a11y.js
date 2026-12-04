// Aquaris for screen readers: names and roles for controls that only show an icon or a tooltip.
// Many buttons across Aquaris carry just a `title` (a tooltip), which screen readers don't reliably
// read out. This gives every such control a proper name, turns the segmented pickers and card pickers
// into radio groups that say which choice is on, and names Settings' sliders, menus and text boxes
// after the label in their row. It runs whenever Aquaris draws something new, so apps and settings
// added later are covered too. Nothing here changes how anything looks.

(() => {
  const NAMED = "button, a[href], [role=button], [role=menuitem], [role=option], [role=tab], [role=radio], summary";
  const FIELDS = "input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea, input[type=checkbox], input[type=radio]";

  // Text a screen reader would already read for this element
  const hasName = el => el.hasAttribute("aria-label") || el.hasAttribute("aria-labelledby")
    || (el.textContent || "").replace(/\s+/g, "").length > 0
    || !!el.querySelector("img[alt]:not([alt=''])");
  // "Back (Alt+Left)" → "Back"; the shortcut stays in the tooltip
  const clean = t => t.replace(/\s*\((?:[^()]*\+[^()]*|F\d+|Esc|Space)\)\s*$/i, "").trim();
  const setAttr = (el, name, value) => { if (el.getAttribute(name) !== value) el.setAttribute(name, value); };

  // The words that label a settings row: its first plain text, before the control
  function rowLabel(control) {
    const row = control.closest(".row, .qs-row, .set-row");
    if (!row) return "";
    const first = row.querySelector(":scope > span, :scope > b, :scope > label:not(:has(input, select, textarea))");
    if (!first || first.contains(control)) return "";
    return first.textContent.replace(/\s+/g, " ").trim();
  }

  function fix(root) {
    if (!root.querySelectorAll) return;
    // Icons drawn inside buttons are decoration
    root.querySelectorAll("button svg, [role=button] svg, .dock-icon svg, .tb-btn svg").forEach(svg => {
      setAttr(svg, "aria-hidden", "true");
      setAttr(svg, "focusable", "false");
    });
    // Icon-only controls: their tooltip becomes their name
    root.querySelectorAll(NAMED).forEach(el => {
      const t = el.getAttribute("title");
      if (t && !hasName(el)) setAttr(el, "aria-label", clean(t));
      else if (!t && !hasName(el) && el.dataset.label) setAttr(el, "aria-label", el.dataset.label);
    });
    // Segmented pickers (Light/Dark, dock side, Files' views…) and card pickers: one choice is on
    root.querySelectorAll(".seg, .mx-seg, .cards").forEach(group => {
      const choices = [...group.querySelectorAll(":scope > button")];
      if (!choices.length) return;
      setAttr(group, "role", "radiogroup");
      if (!group.hasAttribute("aria-label") && !group.hasAttribute("aria-labelledby")) {
        const label = rowLabel(group) || group.closest("section")?.querySelector("h3")?.textContent.trim();
        if (label) setAttr(group, "aria-label", label);
      }
      for (const b of choices) {
        setAttr(b, "role", "radio");
        setAttr(b, "aria-checked", String(b.classList.contains("on")));
      }
    });
    // Sliders, menus and text boxes in a labelled row
    root.querySelectorAll(FIELDS).forEach(f => {
      if (f.hasAttribute("aria-label") || f.hasAttribute("aria-labelledby") || f.closest("label") || (f.id && document.querySelector(`label[for="${CSS.escape(f.id)}"]`))) {
        if (!f.hasAttribute("aria-label") && f.placeholder && f.closest("label") && !f.closest("label").textContent.trim()) setAttr(f, "aria-label", f.placeholder);
        return;
      }
      const label = rowLabel(f) || f.placeholder || f.getAttribute("title");
      if (label) setAttr(f, "aria-label", clean(label));
    });
    // Settings pages: each section is a region named by its heading
    root.querySelectorAll(".set-pane > section").forEach((s, i) => {
      const h = s.querySelector("h3");
      if (!h) return;
      if (!h.id) h.id = "set-h-" + Math.random().toString(36).slice(2, 9);
      setAttr(s, "role", "region");
      setAttr(s, "aria-labelledby", h.id);
    });
    // Menus that pop up from the top bar and from right-clicks
    root.querySelectorAll("#menu, #mbMenu").forEach(m => {
      setAttr(m, "role", "menu");
      m.querySelectorAll(":scope > button").forEach(b => setAttr(b, "role", "menuitem"));
      m.querySelectorAll(":scope > hr").forEach(hr => setAttr(hr, "role", "separator"));
    });
    // The dock says which apps are open and which one you're using
    root.querySelectorAll("#dockApps .dock-item").forEach(b => {
      const base = b.dataset.label || b.getAttribute("aria-label");
      if (!base) return;
      b.dataset.label = base;
      setAttr(b, "aria-label", base + (b.classList.contains("running") ? ", open" : ""));
      if (b.classList.contains("front")) setAttr(b, "aria-current", "true");
      else if (b.hasAttribute("aria-current")) b.removeAttribute("aria-current");
    });
    // Sidebars (Settings pages, Files places): the one showing is the current one
    root.querySelectorAll(".set-list .mx-item, .fx-nav .mx-item").forEach(b => {
      if (b.classList.contains("on")) setAttr(b, "aria-current", "page");
      else if (b.hasAttribute("aria-current")) b.removeAttribute("aria-current");
    });
    // The top bar's menu titles open menus
    root.querySelectorAll("#tbLauncher, .tb-menu").forEach(b => {
      setAttr(b, "aria-haspopup", "menu");
      setAttr(b, "aria-expanded", String(b.classList.contains("open")));
    });
  }

  // Batched: however much Aquaris redraws at once, this runs at most every 150 ms
  let queued = false;
  const run = () => { queued = false; fix(document); };
  const later = () => { if (!queued) { queued = true; setTimeout(run, 150); } };
  new MutationObserver(later).observe(document.documentElement, {
    subtree: true, childList: true, attributes: true, attributeFilter: ["class", "title", "hidden"],
  });
  run();
  window.aquarisA11y = { fix: () => fix(document) };   // (the automatic checks call this)
})();
