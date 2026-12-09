// Aquaris extras: snap layouts on the maximise button, and
// Capture (screenshots and screen recordings). Loaded after aquaris.js and live.js.

DEFAULTS.aquarisCapMic = false; DEFAULTS.aquarisCapCam = false;   // so they're remembered after a restart

// ======================================================================================
// =================================== SNAP LAYOUTS =====================================
// ======================================================================================
// Rest the pointer on a window's maximise button (or right-click it) to pick a layout and a spot in
// it, like Windows 11. The window goes there; then Aquaris offers your other windows for the
// remaining spots, one after another.

const SNAP_LAYOUTS = [
  [[0, 0, 0.5, 1], [0.5, 0, 0.5, 1]],
  [[0, 0, 2 / 3, 1], [2 / 3, 0, 1 / 3, 1]],
  [[0, 0, 1 / 3, 1], [1 / 3, 0, 1 / 3, 1], [2 / 3, 0, 1 / 3, 1]],
  [[0, 0, 0.5, 1], [0.5, 0, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]],
  [[0, 0, 0.5, 0.5], [0.5, 0, 0.5, 0.5], [0, 0.5, 0.5, 0.5], [0.5, 0.5, 0.5, 0.5]]
];
function zoneRect(z) {
  const d = deskRect(), W = d.width, H = d.height - dockSpace(), gap = 6;
  return { x: Math.round(z[0] * W + gap / 2), y: Math.round(z[1] * H + gap / 2), w: Math.round(z[2] * W - gap), h: Math.round(z[3] * H - gap) };
}
function putInZone(w, z) {
  if (w.state.startsWith("min")) restore(w);
  if (w.state === "max") maximise(w, false);
  w.before ??= { ...w.rect };
  w.rect = zoneRect(z);
  w.snapped = true;
  animateGeo(w);
  place(w);
  focusWin(w);
  saveLayout();
}
// Fill the other spots of a layout, one at a time, from the other open windows
function fillLayout(zones, placed) {
  const z = zones[0];
  if (!z) return;
  const others = wins.filter(w => w.kind !== "native" && !placed.includes(w));
  if (!others.length) return;
  $("#snapAssist")?.remove();
  const r = zoneRect(z);
  const box = html("div", "snap-assist");
  box.id = "snapAssist";
  Object.assign(box.style, { left: r.x + "px", top: r.y + "px", width: r.w + "px", height: r.h + "px" });
  box.append(html("b", "snap-title", "Pick what goes here"));
  const grid = html("div", "snap-grid");
  for (const w of others) {
    const b = html("button", "snap-pick");
    b.append(tile(w.app, "big"), html("span", "", w.name.textContent));
    b.addEventListener("click", () => { box.remove(); putInZone(w, z); fillLayout(zones.slice(1), [...placed, w]); });
    grid.append(b);
  }
  box.append(grid);
  box.addEventListener("pointerdown", e => { if (e.target === box) box.remove(); });
  $("#desktop").append(box);
}
let snapPopTimer = 0;
function openSnapPop(win, button) {
  $("#snapPop")?.remove();
  const pop = html("div", "snap-pop");
  pop.id = "snapPop";
  SNAP_LAYOUTS.forEach(layout => {
    const lay = html("div", "snap-lay");
    layout.forEach((z, i) => {
      const zb = html("button", "snap-zone");
      Object.assign(zb.style, { left: z[0] * 100 + "%", top: z[1] * 100 + "%", width: z[2] * 100 + "%", height: z[3] * 100 + "%" });
      zb.title = "Put the window here";
      zb.addEventListener("click", () => {
        pop.remove();
        putInZone(win, z);
        fillLayout(layout.filter((_, j) => j !== i), [win]);
      });
      lay.append(zb);
    });
    pop.append(lay);
  });
  document.body.append(pop);
  const r = button.getBoundingClientRect(), pw = pop.offsetWidth;
  Object.assign(pop.style, { left: Math.max(8, Math.min(innerWidth - pw - 8, r.right - pw)) + "px", top: r.bottom + 6 + "px" });
  const away = e => { if (!pop.contains(e.target) && e.target !== button) { pop.remove(); removeEventListener("pointerdown", away, true); } };
  addEventListener("pointerdown", away, true);
  pop.addEventListener("pointerleave", () => { snapPopTimer = setTimeout(() => pop.remove(), 500); });
  pop.addEventListener("pointerenter", () => clearTimeout(snapPopTimer));
}
$("#windows").addEventListener("pointerover", e => {
  const b = e.target.closest(".c-max");
  if (!b || e.pointerType === "touch") return;
  const win = wins.find(w => w.el.contains(b));
  clearTimeout(snapPopTimer);
  snapPopTimer = setTimeout(() => { if (b.matches(":hover")) openSnapPop(win, b); }, 450);
});
$("#windows").addEventListener("pointerout", e => { if (e.target.closest?.(".c-max")) clearTimeout(snapPopTimer); });
$("#windows").addEventListener("contextmenu", e => {
  const b = e.target.closest(".c-max");
  if (!b) return;
  e.preventDefault();
  e.stopPropagation();
  openSnapPop(wins.find(w => w.el.contains(b)), b);
}, true);

// ======================================================================================
// ====================================== CAPTURE =======================================
// ======================================================================================
// Screenshots (everything, one window, or an area you drag) and screen recordings of Aquaris.
// On a computer they're saved in Pictures → Aquaris Captures (and screenshots are copied too).
// In the iPad app they go to the Photos app.

const captures = [];      // this session's captures: { kind, name, url (to show), path }
function capFolder() {
  let pics;
  for (const k of ["Pict", "XDGPict"]) { try { pics = Services.dirsvc.get(k, Ci.nsIFile).path; break; } catch {} }
  pics ??= PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, "Pictures");
  return PathUtils.join(pics, "Aquaris Captures");
}
const capName = (ext) => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `Capture ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}.${ext}`; };
async function snapshotRect(rect) {
  const dpr = devicePixelRatio || 1;
  const bmp = await browsingContext.currentWindowGlobal.drawSnapshot(new DOMRect(rect.x, rect.y, rect.w, rect.h), dpr, "white");
  const c = document.createElement("canvas");
  c.width = bmp.width; c.height = bmp.height;
  c.getContext("2d").drawImage(bmp, 0, 0);
  return c;
}
// Hide Capture's own window while the picture is taken
async function withCaptureHidden(fn) {
  const me = wins.find(w => w.app.id === "capture");
  const wasOpen = me && !me.state.startsWith("min");
  if (wasOpen) { me.el.style.visibility = "hidden"; }
  await new Promise(r => setTimeout(r, 180));
  try { return await fn(); } finally { if (wasOpen) me.el.style.visibility = ""; }
}
async function takeShot(rect) {
  if (inShell) return shell.postMessage({ cmd: "capture", rect: rect || null });
  if (!inChrome) return;
  const canvas = await withCaptureHidden(() => snapshotRect(rect || { x: 0, y: 0, w: innerWidth, h: innerHeight }));
  const blob = await new Promise(r => canvas.toBlob(r, "image/png"));
  const dir = capFolder(), name = capName("png"), path = PathUtils.join(dir, name);
  await IOUtils.makeDirectory(dir, { ignoreExisting: true });
  await IOUtils.write(path, new Uint8Array(await blob.arrayBuffer()));
  try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]); } catch {}
  addCapture({ kind: "shot", name, url: URL.createObjectURL(blob), path });
  notify({ app: "capture", title: "Screenshot saved", body: `${name} (also copied)`, from: "capture" });
}
// Drag over the screen to pick an area
function pickArea() {
  return new Promise(resolve => {
    const veil = html("div", "cap-veil"), box = html("div", "cap-box");
    veil.append(box, html("span", "cap-help", "Drag over the part to capture · Esc to cancel"));
    document.body.append(veil);
    let start = null;
    const end = r => { veil.remove(); removeEventListener("keydown", key, true); resolve(r); };
    const key = e => { if (e.key === "Escape") end(null); };
    addEventListener("keydown", key, true);
    veil.addEventListener("pointerdown", e => { start = { x: e.clientX, y: e.clientY }; try { veil.setPointerCapture(e.pointerId); } catch {} });
    veil.addEventListener("pointermove", e => {
      if (!start) return;
      const x = Math.min(start.x, e.clientX), y = Math.min(start.y, e.clientY);
      Object.assign(box.style, { left: x + "px", top: y + "px", width: Math.abs(e.clientX - start.x) + "px", height: Math.abs(e.clientY - start.y) + "px", display: "block" });
    });
    veil.addEventListener("pointerup", e => {
      if (!start) return;
      const r = { x: Math.min(start.x, e.clientX), y: Math.min(start.y, e.clientY), w: Math.abs(e.clientX - start.x), h: Math.abs(e.clientY - start.y) };
      end(r.w > 8 && r.h > 8 ? r : null);
    });
  });
}

// ----- Recording -----
const rec = { on: false, recorder: null, timer: 0, started: 0, loop: 0 };
async function startRecording() {
  if (rec.on) return;
  if (inShell) { rec.on = true; rec.started = Date.now(); showRecBar(); return shell.postMessage({ cmd: "record", on: true }); }
  if (!inChrome) return;
  // Your voice and your camera, if you asked for them (the camera is kept as its own video, so the
  // editor can put it in a bubble wherever you like)
  let mic = null, cam = null;
  if (settings.aquarisCapMic) { try { mic = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (err) { notify({ app: "capture", title: "No microphone", body: "Recording without your voice.", from: "capture" }); } }
  if (settings.aquarisCapCam) { try { cam = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } }); } catch (err) { notify({ app: "capture", title: "No camera", body: "Recording without your camera.", from: "capture" }); } }
  // Draw Aquaris into a canvas about 15 times a second, and record that canvas
  const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d");
  canvas.width = innerWidth; canvas.height = innerHeight;
  const stream = canvas.captureStream(15);
  const chunks = [], camChunks = [];
  const tracks = [...stream.getVideoTracks(), ...(mic ? mic.getAudioTracks() : [])];
  rec.recorder = new MediaRecorder(new MediaStream(tracks), { mimeType: mic ? "video/webm;codecs=vp8,opus" : "video/webm" });
  rec.recorder.ondataavailable = e => e.data.size && chunks.push(e.data);
  const camDone = new Promise(resolve => {
    if (!cam) return resolve(null);
    rec.camRec = new MediaRecorder(cam, { mimeType: "video/webm" });
    rec.camRec.ondataavailable = e => e.data.size && camChunks.push(e.data);
    rec.camRec.onstop = () => resolve(new Blob(camChunks, { type: "video/webm" }));
  });
  rec.recorder.onstop = async () => {
    const blob = new Blob(chunks, { type: "video/webm" });
    const dir = capFolder(), name = capName("webm"), path = PathUtils.join(dir, name);
    await IOUtils.makeDirectory(dir, { ignoreExisting: true });
    await IOUtils.write(path, new Uint8Array(await blob.arrayBuffer()));
    const camBlob = await camDone;
    for (const s of [mic, cam]) s?.getTracks().forEach(t => t.stop());
    let camInfo = null;
    if (camBlob) {
      const camPath = path.replace(/\.webm$/, " camera.webm");
      await IOUtils.write(camPath, new Uint8Array(await camBlob.arrayBuffer()));
      camInfo = { url: URL.createObjectURL(camBlob), path: camPath };
    }
    addCapture({ kind: "video", name, url: URL.createObjectURL(blob), path, cam: camInfo });
    notify({ app: "capture", title: "Recording saved", body: name, from: "capture" });
  };
  rec.on = true;
  rec.started = Date.now();
  let busy = false;
  rec.loop = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      const bmp = await browsingContext.currentWindowGlobal.drawSnapshot(new DOMRect(0, 0, innerWidth, innerHeight), 1, "white");
      ctx.drawImage(bmp, 0, 0);
    } catch {}
    busy = false;
  }, 66);
  rec.recorder.start(1000);
  rec.camRec?.start(1000);
  showRecBar();
}
function stopRecording() {
  if (!rec.on) return;
  rec.on = false;
  clearInterval(rec.loop);
  clearInterval(rec.timer);
  $("#recBar")?.remove();
  if (inShell) return shell.postMessage({ cmd: "record", on: false });
  rec.recorder?.stop();
  rec.camRec?.stop();
  rec.camRec = null;
}
function showRecBar() {
  $("#recBar")?.remove();
  const bar = html("button", "tb-btn rec-bar");
  bar.id = "recBar";
  bar.title = "Stop recording";
  bar.append(html("i", "rec-dot"), html("span", "rec-time", "0:00"));
  bar.addEventListener("click", stopRecording);
  $("#tbBell").before(bar);
  rec.timer = setInterval(() => { const s = Math.floor((Date.now() - rec.started) / 1000); bar.querySelector(".rec-time").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }, 500);
}

function addCapture(c) {
  captures.unshift(c);
  for (const w of wins) if (w.app.id === "capture") w.drawCaptures?.();
}
function buildCapture(page, win) {
  setHTML(page, `<div class="capture">
    <div class="cap-modes">
      <button class="cap-mode" data-m="screen">${icon("pc")}<b>Whole screen</b></button>
      <button class="cap-mode" data-m="window">${icon("square")}<b>A window</b></button>
      <button class="cap-mode" data-m="area">${icon("cut")}<b>An area</b></button>
      <button class="cap-mode rec" data-m="record">${icon("video")}<b>Record</b></button>
    </div>
    <div class="cap-opts"></div>
    <p class="hint cap-where"></p>
    <div class="cap-pick" hidden></div>
    <div class="cap-list-head"><h3>Captures</h3><button class="mx-btn cap-open">Edit a recording…</button></div>
    <div class="cap-list"></div></div>`);
  page.querySelector(".cap-where").textContent = inShell ? "Screenshots and recordings go to your Photos." : `Saved in ${capFolder()}. Screenshots are copied too, ready to paste.`;
  // Recording options: your voice, and your camera (for a bubble in the editor)
  const opts = page.querySelector(".cap-opts");
  if (inChrome) {
    for (const [key, label] of [["aquarisCapMic", "Record my voice"], ["aquarisCapCam", "Record my camera too (for a bubble)"]]) {
      const r = html("label", "cap-opt");
      const cb = Object.assign(html("input", "mx-check"), { type: "checkbox", checked: !!settings[key] });
      cb.addEventListener("change", () => save({ [key]: cb.checked }));
      r.append(cb, html("span", "", label));
      opts.append(r);
    }
    page.querySelector(".cap-open").addEventListener("click", async () => {
      const paths = await aquarisPick({ title: "Choose a recording", start: capFolder(), filters: [{ title: "Videos", exts: ["webm", "mp4", "mkv", "mov", "m4v", "ogv"] }] });
      if (!paths?.[0]) return;
      const path = paths[0], camPath = path.replace(/\.webm$/i, " camera.webm");
      const hasCam = camPath !== path && await IOUtils.exists(camPath);
      editRecording({ kind: "video", name: PathUtils.filename(path), path, cam: hasCam ? { path: camPath } : null });
    });
  } else page.querySelector(".cap-open").hidden = true;
  const pickWin = page.querySelector(".cap-pick");
  page.querySelector(".cap-modes").addEventListener("click", async e => {
    const m = e.target.closest("[data-m]")?.dataset.m;
    pickWin.hidden = true;
    if (m === "screen") takeShot();
    if (m === "area") { const r = await withCaptureHidden(pickArea); if (r) takeShot(r); }
    if (m === "record") rec.on ? stopRecording() : startRecording();
    if (m === "window") {
      pickWin.textContent = "";
      for (const w of wins.filter(w => w !== win && !w.state.startsWith("min"))) {
        const b = html("button", "snap-pick");
        b.append(tile(w.app, "small"), html("span", "", w.name.textContent));
        b.addEventListener("click", () => { pickWin.hidden = true; const r = w.el.getBoundingClientRect(); takeShot({ x: r.left, y: r.top, w: r.width, h: r.height }); });
        pickWin.append(b);
      }
      if (!pickWin.children.length) pickWin.append(html("p", "hint", "Open a window first."));
      pickWin.hidden = false;
    }
    page.querySelector('[data-m="record"] b').textContent = rec.on ? "Stop" : "Record";
  });
  win.drawCaptures = () => {
    const list = page.querySelector(".cap-list");
    list.textContent = "";
    if (!captures.length) return list.append(html("p", "hint", "Nothing yet. Your screenshots and recordings show up here."));
    for (const c of captures) {
      const item = html("div", "cap-item");
      const media = c.kind === "video" ? Object.assign(html("video"), { src: c.url, controls: true }) : Object.assign(html("img"), { src: c.url, alt: c.name });
      item.append(media, html("span", "", c.name + (c.cam ? " · with camera" : "")));
      if (c.kind === "video" && inChrome) {
        const edit = html("button", "btn primary", "Edit");
        edit.addEventListener("click", () => editRecording(c));
        item.append(edit);
      }
      if (c.path && inChrome) {
        const show = html("button", "btn", "Show in folder");
        show.addEventListener("click", () => { try { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(c.path); f.reveal(); } catch {} });
        item.append(show);
      }
      list.append(item);
    }
  };
  win.drawCaptures();
}
ownBuilders.capture = buildCapture;
// From the iPad app: a screenshot (saved to Photos) or a recording finished
extraShell = ev => {
  if (ev.type === "captured") { addCapture({ kind: "shot", name: "Saved to Photos", url: ev.thumb }); notify({ app: "capture", title: "Screenshot saved", body: "It's in your Photos.", from: "capture" }); }
  if (ev.type === "recorded") { rec.on = false; clearInterval(rec.timer); $("#recBar")?.remove(); }
};
// Keyboard: Ctrl+Shift+S takes a screenshot of the area you drag
addEventListener("keydown", async e => {
  if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.code === "KeyS" && (inChrome || inShell)) { e.preventDefault(); const r = await pickArea(); if (r) takeShot(r); }
});
