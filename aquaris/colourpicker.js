// ======================================================================================
// ==================================== COLOUR PICKER =====================================
// ======================================================================================
// Aquaris's own colour picker. Every colour box in Aquaris (<input type="color">: tinted icons,
// Theme Studio, Paint, Aeris's accent…) opens this instead of Windows' old "Color" box.
// It wears the look you picked: glossy gel in Aquaris, liquid glass in Minimal (gel.css, minimal.css).
//  - a big square for how bright and how strong the colour is, and a rainbow strip for which colour
//  - an eyedropper: takes a picture of the screen, shows a magnifier, and you click any pixel
//  - the colour's code (#rrggbb) to type or copy, a row of ready colours, and your recent ones
// While you drag, the box under it changes live ("input"); closing it is the "change" (like the real one).
// Esc puts back the colour you started with.

DEFAULTS.aquarisRecentColours = [];
const CP_READY = ["#f0524f", "#f7913d", "#f5c544", "#3cc46b", "#1fb5a8", "#3d8bfd", "#8e5cf7", "#ef5da8", "#ffffff", "#8e97a3", "#3a4250", "#000000"];
const CP_DROPPER = `<svg viewBox="0 0 24 24" class="i" aria-hidden="true"><path d="M17.6 3.4a2.3 2.3 0 0 1 3.2 3.2l-2.4 2.4.9.9-1.4 1.4-1-1-7.8 7.8c-.4.4-.9.6-1.4.6H6.1L4 20.8 3.2 20l2.1-2.1v-1.6c0-.5.2-1 .6-1.4l7.8-7.8-1-1L14.1 4.7l.9.9 2.6-2.2zM9.3 13.9l-2.3 2.3v1h1l2.3-2.3-1-1zm4.4-4.4-3 3 1 1 3-3-1-1z" fill="currentColor"/></svg>`;

const cpHex = s => (/^#?[0-9a-f]{6}$/i.test(s || "") ? "#" + s.replace("#", "").toLowerCase() : /^#?[0-9a-f]{3}$/i.test(s || "") ? "#" + s.replace("#", "").split("").map(c => c + c).join("").toLowerCase() : null);
function cpToHsv(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  let h = 0;
  if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: (h * 60 + 360) % 360, s: max ? d / max : 0, v: max };
}
function cpFromHsv({ h, s, v }) {
  const f = n => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
  return "#" + [f(5), f(3), f(1)].map(x => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}

let cp = null;   // the picker that's open: { el, input, start, hsv }
function openColourPicker(input) {
  closeColourPicker();
  const start = cpHex(input.value) || "#3d8bfd";
  const el = html("div", "cp");
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-label", "Pick a colour");
  const recent = (settings.aquarisRecentColours || []).slice(0, 8);
  const dot = c => `<button class="cp-dot" data-c="${c}" style="--dot:${c}" title="${c}" aria-label="${c}"></button>`;
  setHTML(el, `
    <div class="cp-sv" tabindex="0" aria-label="Brightness and strength"><i class="cp-knob"></i></div>
    <div class="cp-row">
      <button class="cp-eye-btn" title="Pick a colour from the screen" aria-label="Eyedropper">${CP_DROPPER}</button>
      <div class="cp-hue" tabindex="0" aria-label="Colour"><i class="cp-hknob"></i></div>
    </div>
    <div class="cp-row">
      <span class="cp-pair"><span class="cp-was" title="The colour you started with" style="--dot:${start}"></span><span class="cp-now" title="The new colour"></span></span>
      <input class="cp-code" spellcheck="false" maxlength="7" aria-label="Colour code">
      <button class="btn primary cp-done">Done</button>
    </div>
    <div class="cp-dots">${CP_READY.map(dot).join("")}</div>
    ${recent.length ? `<small class="cp-label">Recent</small><div class="cp-dots">${recent.map(dot).join("")}</div>` : ""}`);
  document.body.append(el);
  cp = { el, input, start, hsv: cpToHsv(start), last: start };

  // next to the colour box it came from, kept on the screen
  const r = input.getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight;
  let x = r.left, y = r.bottom + 8;
  if (y + h > innerHeight - 8) y = r.top - h - 8;
  el.style.left = Math.max(8, Math.min(x, innerWidth - w - 8)) + "px";
  el.style.top = Math.max(8, Math.min(y, innerHeight - h - 8)) + "px";

  const sv = el.querySelector(".cp-sv"), hue = el.querySelector(".cp-hue"), code = el.querySelector(".cp-code");
  const drag = (area, fn) => area.addEventListener("pointerdown", e => {
    e.preventDefault();
    try { area.setPointerCapture(e.pointerId); } catch {}   // (a pretend pointer, as in the checks, can't be held)
    const go = ev => { const b = area.getBoundingClientRect(); fn(Math.max(0, Math.min(1, (ev.clientX - b.left) / b.width)), Math.max(0, Math.min(1, (ev.clientY - b.top) / b.height))); };
    go(e);
    area.onpointermove = go;
    area.onpointerup = () => { area.onpointermove = area.onpointerup = null; };
  });
  drag(sv, (x, y) => { cp.hsv = { ...cp.hsv, s: x, v: 1 - y }; cpShow(true); });
  drag(hue, x => { cp.hsv = { ...cp.hsv, h: x * 359.9 }; cpShow(true); });
  // arrow keys nudge it too
  sv.addEventListener("keydown", e => {
    const d = e.shiftKey ? 0.1 : 0.02, k = { ArrowLeft: [-d, 0], ArrowRight: [d, 0], ArrowUp: [0, d], ArrowDown: [0, -d] }[e.key];
    if (!k) return; e.preventDefault();
    cp.hsv = { ...cp.hsv, s: Math.max(0, Math.min(1, cp.hsv.s + k[0])), v: Math.max(0, Math.min(1, cp.hsv.v + k[1])) }; cpShow(true);
  });
  hue.addEventListener("keydown", e => {
    const k = { ArrowLeft: -1, ArrowRight: 1, ArrowDown: -1, ArrowUp: 1 }[e.key];
    if (!k) return; e.preventDefault();
    cp.hsv = { ...cp.hsv, h: (cp.hsv.h + k * (e.shiftKey ? 20 : 4) + 360) % 360 }; cpShow(true);
  });
  code.addEventListener("input", () => { const c = cpHex(code.value); if (c) { cp.hsv = cpToHsv(c); cpShow(true, true); } });
  code.addEventListener("keydown", e => { if (e.key === "Enter") closeColourPicker(); });
  el.querySelectorAll(".cp-dot").forEach(b => b.addEventListener("click", () => { cp.hsv = cpToHsv(b.dataset.c); cpShow(true); }));
  el.querySelector(".cp-was").addEventListener("click", () => { cp.hsv = cpToHsv(start); cpShow(true); });
  el.querySelector(".cp-done").addEventListener("click", () => closeColourPicker());
  el.querySelector(".cp-eye-btn").addEventListener("click", cpEyedropper);
  if (!inChrome && !window.EyeDropper) el.querySelector(".cp-eye-btn").hidden = true;   // a browser that can't do it
  cpShow(false);
}

// Draws the knobs and the colour, and (when it changed) tells the colour box
function cpShow(tell, typing) {
  const { el, hsv, input } = cp, hex = cpFromHsv(hsv);
  el.style.setProperty("--hue", `hsl(${hsv.h} 100% 50%)`);
  el.style.setProperty("--pick", hex);
  const k = el.querySelector(".cp-knob");
  k.style.left = hsv.s * 100 + "%"; k.style.top = (1 - hsv.v) * 100 + "%";
  el.querySelector(".cp-hknob").style.left = (hsv.h / 359.9) * 100 + "%";
  if (!typing) el.querySelector(".cp-code").value = hex;
  el.querySelectorAll(".cp-dot").forEach(b => b.classList.toggle("on", b.dataset.c === hex));
  if (tell && hex !== cp.last) {
    cp.last = hex;
    input.value = hex;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

// Closing it: "change" if the colour is new (Esc first puts the start colour back)
function closeColourPicker(cancel) {
  if (!cp) return;
  const { el, input, start } = cp;
  if (cancel && cp.last !== start) { cp.last = start; input.value = start; input.dispatchEvent(new Event("input", { bubbles: true })); }
  const now = cpHex(input.value);
  cp = null;
  el.remove();
  if (now && now !== start) {
    input.dispatchEvent(new Event("change", { bubbles: true }));
    settings.aquarisRecentColours = [now, ...(settings.aquarisRecentColours || []).filter(c => c !== now)].slice(0, 8);
    store.set({ aquarisRecentColours: settings.aquarisRecentColours });
  }
}

// ----- The eyedropper -----
// Aquaris takes a still picture of its whole screen (web pages in windows too), lays it under an
// invisible sheet with a magnifier, and reads the pixel you click. Esc or a right-click gives up.
async function cpEyedropper() {
  if (!cp) return;
  const box = cp.el;
  if (!inChrome && window.EyeDropper) {
    box.hidden = true;
    try { const r = await new EyeDropper().open(); if (cp) { cp.hsv = cpToHsv(cpHex(r.sRGBHex) || cp.last); cpShow(true); } } catch {}
    box.hidden = false;
    return;
  }
  box.hidden = true;
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const k = devicePixelRatio || 1;
  let shot;
  try { shot = await window.browsingContext.currentWindowGlobal.drawSnapshot(new DOMRect(0, 0, innerWidth, innerHeight), k, "white"); }
  catch (e) { box.hidden = false; return void toast({ title: "Eyedropper", body: "Couldn't see the screen: " + (e.message || e) }); }
  const pic = document.createElement("canvas");
  pic.width = shot.width; pic.height = shot.height;
  const g = pic.getContext("2d", { willReadFrequently: true });
  g.drawImage(shot, 0, 0);
  const sheet = html("div", "cp-sheet"), loupe = html("canvas", "cp-loupe"), tag = html("span", "cp-sheet-code");
  loupe.width = loupe.height = 121;
  sheet.append(loupe, tag);
  document.documentElement.append(sheet);   // outside <body>: never under the CRT glow
  const lg = loupe.getContext("2d");
  lg.imageSmoothingEnabled = false;
  const at = (x, y) => { const d = g.getImageData(Math.min(pic.width - 1, Math.round(x * k)), Math.min(pic.height - 1, Math.round(y * k)), 1, 1).data; return "#" + [d[0], d[1], d[2]].map(n => n.toString(16).padStart(2, "0")).join(""); };
  const move = e => {
    const px = Math.round(e.clientX * k), py = Math.round(e.clientY * k);
    lg.clearRect(0, 0, 121, 121);
    lg.drawImage(pic, px - 5, py - 5, 11, 11, 0, 0, 121, 121);
    lg.strokeStyle = "#fff"; lg.lineWidth = 2; lg.strokeRect(55, 55, 11, 11);
    lg.strokeStyle = "#000"; lg.lineWidth = 1; lg.strokeRect(54, 54, 13, 13);
    const c = at(e.clientX, e.clientY);
    tag.textContent = c; tag.style.setProperty("--dot", c);
    const lx = e.clientX + 20 + 130 > innerWidth ? e.clientX - 150 : e.clientX + 20, ly = e.clientY + 20 + 150 > innerHeight ? e.clientY - 170 : e.clientY + 20;
    loupe.style.transform = tag.style.transform = `translate(${lx}px, ${ly}px)`;
  };
  const done = c => {
    sheet.remove();
    removeEventListener("keydown", key, true);
    box.hidden = false;
    if (c && cp) { cp.hsv = cpToHsv(c); cpShow(true); }
  };
  const key = e => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); done(null); } };
  sheet.addEventListener("pointermove", move);
  sheet.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); done(e.button === 0 ? at(e.clientX, e.clientY) : null); });
  sheet.addEventListener("contextmenu", e => e.preventDefault());
  addEventListener("keydown", key, true);
}

// Every colour box opens this one (clicking it, its label, or Enter/Space on it all arrive as a click)
document.addEventListener("click", e => {
  const input = e.target?.closest?.('input[type="color"]');
  if (!input || input.disabled || input.dataset.nativePicker !== undefined) return;
  e.preventDefault();
  if (cp?.input === input) return closeColourPicker();
  openColourPicker(input);
}, true);
// Clicking somewhere else closes it; Esc puts the start colour back
document.addEventListener("pointerdown", e => { if (cp && !cp.el.contains(e.target) && !e.target?.closest?.('input[type="color"]') && !e.target.closest?.(".cp-sheet")) closeColourPicker(); }, true);
addEventListener("keydown", e => { if (cp && e.key === "Escape" && !document.querySelector(".cp-sheet")) { e.preventDefault(); e.stopPropagation(); closeColourPicker(true); } }, true);
