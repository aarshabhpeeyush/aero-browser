// ================= Capture's editor =================
// Turns a screen recording into a video worth sharing: the recording sits in a frame (a window, a
// laptop, or just rounded corners) on a background, your camera in a bubble in a corner, zooms in on
// the parts that matter, and the start and end trimmed. Export makes a new video (the recording itself
// is never changed). Everything is drawn on a canvas and recorded again, so it runs in real time:
// a one-minute recording takes about a minute to export.

DEFAULTS.aquarisCapEdit = {};   // the editor's look, remembered after a restart
const CE_BACKGROUNDS = {
  ocean: ["#0ea5e9", "#1e3a8a"],
  dusk: ["#f97316", "#7c3aed"],
  mint: ["#34d399", "#0f766e"],
  rose: ["#fb7185", "#9f1239"],
  graphite: ["#4b5563", "#111827"],
  paper: ["#fafaf9", "#d6d3d1"]
};
const CE_SIZES = { "16:9": [1920, 1080], "1:1": [1080, 1080], "9:16": [1080, 1920], "4:3": [1440, 1080] };
const CE_DEFAULTS = { size: "16:9", bg: "ocean", colour: "#1e293b", pad: 8, radius: 14, shadow: true, frame: "none", camOn: true, camCorner: "br", camSize: 24, camShape: "circle" };
const ceClamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ceSmooth = k => k * k * (3 - 2 * k);
const ceTime = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

// A video element that's ready, with a real length (recordings made in the browser don't say how
// long they are until the end has been read once)
async function ceVideo(src) {
  const v = Object.assign(document.createElement("video"), { src, muted: false, preload: "auto", playsInline: true });
  await new Promise((resolve, reject) => {
    if (v.readyState >= 1) return resolve();
    v.addEventListener("loadedmetadata", resolve, { once: true });
    v.addEventListener("error", () => reject(new Error("This video can't be opened.")), { once: true });
  });
  if (!isFinite(v.duration)) {
    await new Promise(resolve => {
      const done = () => { v.removeEventListener("durationchange", check); clearTimeout(wait); resolve(); };
      const check = () => { if (isFinite(v.duration)) done(); };
      const wait = setTimeout(done, 5000);
      v.addEventListener("durationchange", check);
      v.currentTime = 1e9;
    });
  }
  await ceSeek(v, 0);
  return v;
}
function ceSeek(v, t) {
  return new Promise(resolve => {
    if (Math.abs(v.currentTime - t) < 0.01 && v.readyState >= 2) return resolve();
    const wait = setTimeout(resolve, 1500);
    v.addEventListener("seeked", () => { clearTimeout(wait); resolve(); }, { once: true });
    v.currentTime = t;
  });
}
async function ceSource(item) {
  if (item.url) return item.url;
  return URL.createObjectURL(new Blob([await IOUtils.read(item.path)], { type: "video/webm" }));
}

async function editRecording(item) {
  const capApp = anyApp("capture") || { id: "capture", ui: "camera", color: "#e8487b" };
  const app = { ...capApp, id: "capedit-" + Date.now(), name: "Edit · " + item.name, size: [1080, 720] };
  const win = makeWindow({ app, title: app.name, kind: "own" });
  const page = html("div", "page own-capedit");
  win.body.append(page);
  setHTML(page, `<p class="hint ce-loading">Opening the recording…</p>`);
  let v, cam = null;
  try {
    v = await ceVideo(await ceSource(item));
    if (item.cam) cam = await ceVideo(await ceSource(item.cam)).catch(() => null);
  } catch (err) { setHTML(page, ""); page.append(html("p", "hint", err.message)); return; }
  if (cam) cam.muted = true;
  buildCapEdit(page, win, item, v, cam);
}

function buildCapEdit(page, win, item, v, cam) {
  const E = { ...CE_DEFAULTS, ...(settings.aquarisCapEdit || {}), zooms: [], start: 0, end: v.duration || 0 };
  const keep = () => { const { zooms, start, end, ...look } = E; save({ aquarisCapEdit: look }); };
  let chosenZoom = null, exporting = null;
  setHTML(page, `<div class="ce mx-split">
    <main class="ce-main">
      <div class="ce-stage"><canvas class="ce-canvas"></canvas><div class="ce-busy" hidden><b></b><div class="ce-bar"><i></i></div><button class="mx-btn">Cancel</button></div></div>
      <div class="ce-time">
        <button class="mx-icon-btn ce-play" title="Play (Space)">${icon("play")}</button>
        <span class="ce-now">0:00</span>
        <div class="ce-track"><div class="ce-keep"></div><div class="ce-zooms"></div><i class="ce-head"></i><b class="ce-h ce-h-start" title="Drag to trim the start"></b><b class="ce-h ce-h-end" title="Drag to trim the end"></b></div>
        <span class="ce-len"></span>
      </div>
    </main>
    <aside class="ce-side mx-pane"></aside>
  </div>`);
  const $p = s => page.querySelector(s);
  const canvas = $p(".ce-canvas"), ctx = canvas.getContext("2d"), side = $p(".ce-side"), track = $p(".ce-track");
  const outSize = () => E.size === "same" ? [v.videoWidth || 1920, v.videoHeight || 1080] : CE_SIZES[E.size];

  // ----- Drawing one frame -----
  const zoomAt = t => {
    let z = 1, fx = 0.5, fy = 0.5;
    for (const Z of E.zooms) {
      const ramp = Math.min(0.5, Z.len / 3);
      const k = ceSmooth(ceClamp((t - Z.at) / ramp, 0, 1)) * ceSmooth(ceClamp((Z.at + Z.len - t) / ramp, 0, 1));
      if (k > 0) { z = 1 + (Z.scale - 1) * k; fx = 0.5 + (Z.x - 0.5) * k; fy = 0.5 + (Z.y - 0.5) * k; }
    }
    return { z, fx, fy };
  };
  const layout = (W, H) => {
    const vw = v.videoWidth || 16, vh = v.videoHeight || 9, a = vw / vh;
    const pad = (E.pad / 100) * Math.min(W, H);
    let top = 0, rim = 0, base = 0;
    if (E.frame === "window") top = 0.035;
    if (E.frame === "laptop") { rim = 0.025; base = 0.035; }
    const devW = 1 + 2 * rim, devH = 1 / a + 2 * rim + top;
    const totalW = E.frame === "laptop" ? devW * 1.14 : devW, totalH = devH + base;
    const s = Math.min((W - 2 * pad) / totalW, (H - 2 * pad) / totalH);
    const dx = (W - devW * s) / 2, dy = (H - totalH * s) / 2;
    return { s, dev: { x: dx, y: dy, w: devW * s, h: devH * s }, content: { x: dx + rim * s, y: dy + (rim + top) * s, w: s, h: s / a }, top: top * s, base: base * s, totalW: totalW * s };
  };
  function paint(c, W, H, t) {
    const unit = Math.min(W, H) / 1080;
    // Background
    if (E.bg === "colour") c.fillStyle = E.colour;
    else {
      const [a, b] = CE_BACKGROUNDS[E.bg] || CE_BACKGROUNDS.ocean, g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, a); g.addColorStop(1, b);
      c.fillStyle = g;
    }
    c.fillRect(0, 0, W, H);
    const L = layout(W, H), { dev, content } = L;
    const r = E.frame === "laptop" ? 10 * unit : E.radius * unit;
    // The frame, with its shadow
    c.save();
    if (E.shadow) { c.shadowColor = "rgba(0, 0, 0, 0.45)"; c.shadowBlur = 50 * unit; c.shadowOffsetY = 18 * unit; }
    if (E.frame === "laptop") {
      const bw = L.totalW, bx = (W - bw) / 2, by = dev.y + dev.h;
      c.fillStyle = "#c8cbd0";
      c.beginPath(); c.roundRect(bx, by, bw, L.base, [0, 0, L.base * 0.6, L.base * 0.6]); c.fill();
      c.shadowColor = "transparent";
      c.fillStyle = "#9da1a8";
      c.beginPath(); c.roundRect(W / 2 - bw * 0.08, by, bw * 0.16, L.base * 0.35, [0, 0, 6 * unit, 6 * unit]); c.fill();
      c.fillStyle = "#0c0d10";
      c.beginPath(); c.roundRect(dev.x, dev.y, dev.w, dev.h, [18 * unit, 18 * unit, 0, 0]); c.fill();
    } else {
      c.fillStyle = E.frame === "window" ? "#eceef1" : "#000";
      c.beginPath(); c.roundRect(dev.x, dev.y, dev.w, dev.h, r); c.fill();
    }
    c.restore();
    if (E.frame === "window") {
      // A plain title bar with three grey dots
      for (let i = 0; i < 3; i++) {
        c.fillStyle = "#c3c7ce";
        c.beginPath(); c.arc(dev.x + L.top * (0.7 + i * 0.55), dev.y + L.top / 2, L.top * 0.16, 0, Math.PI * 2); c.fill();
      }
    }
    // The recording, zoomed where you asked
    const { z, fx, fy } = zoomAt(t);
    const vw = v.videoWidth, vh = v.videoHeight;
    if (vw && vh) {
      const sw = vw / z, sh = vh / z;
      const sx = ceClamp(fx * vw - sw / 2, 0, vw - sw), sy = ceClamp(fy * vh - sh / 2, 0, vh - sh);
      c.save();
      c.beginPath();
      c.roundRect(content.x, content.y, content.w, content.h, E.frame === "window" ? [0, 0, r, r] : E.frame === "laptop" ? 0 : r);
      c.clip();
      c.drawImage(v, sx, sy, sw, sh, content.x, content.y, content.w, content.h);
      c.restore();
    }
    // Your camera, in a bubble
    if (cam && E.camOn && cam.videoWidth) {
      const size = (E.camSize / 100) * Math.min(W, H), m = 0.04 * Math.min(W, H);
      const x = E.camCorner.endsWith("l") ? m : W - m - size, y = E.camCorner.startsWith("t") ? m : H - m - size;
      const cw = cam.videoWidth, ch = cam.videoHeight, sq = Math.min(cw, ch);
      const rr = E.camShape === "circle" ? size / 2 : size * 0.22;
      c.save();
      c.shadowColor = "rgba(0, 0, 0, 0.4)"; c.shadowBlur = 30 * unit; c.shadowOffsetY = 10 * unit;
      c.fillStyle = "#fff";
      c.beginPath(); c.roundRect(x - 4 * unit, y - 4 * unit, size + 8 * unit, size + 8 * unit, rr + 4 * unit); c.fill();
      c.restore();
      c.save();
      c.beginPath(); c.roundRect(x, y, size, size, rr); c.clip();
      c.translate(x + size, y); c.scale(-1, 1);   // like a mirror, the way you see yourself
      c.drawImage(cam, (cw - sq) / 2, (ch - sq) / 2, sq, sq, 0, 0, size, size);
      c.restore();
    }
  }

  // ----- Preview -----
  const fitCanvas = () => { const [W, H] = outSize(); canvas.width = Math.round(W / 2); canvas.height = Math.round(H / 2); };
  fitCanvas();
  const syncCam = () => { if (cam && Math.abs(cam.currentTime - v.currentTime) > 0.15) cam.currentTime = Math.min(v.currentTime, cam.duration || v.currentTime); };
  const frame = () => {
    if (!wins.includes(win)) { v.pause(); cam?.pause(); return; }
    if (!exporting) {
      if (!v.paused && v.currentTime >= E.end) { v.currentTime = E.start; syncCam(); }
      const ctxScale = canvas.width / outSize()[0];
      ctx.setTransform(ctxScale, 0, 0, ctxScale, 0, 0);
      paint(ctx, ...outSize(), v.currentTime);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawTime();
    }
    requestAnimationFrame(frame);
  };
  const playPause = () => {
    if (exporting) return;
    if (v.paused) {
      if (v.currentTime >= E.end - 0.05 || v.currentTime < E.start) v.currentTime = E.start;
      syncCam();
      v.play(); cam?.play();
    } else { v.pause(); cam?.pause(); }
    setHTML($p(".ce-play"), icon(v.paused ? "play" : "pause"));
  };
  $p(".ce-play").addEventListener("click", playPause);
  page.tabIndex = -1;
  page.addEventListener("keydown", e => { if (e.code === "Space" && !e.target.closest("input, button")) { e.preventDefault(); playPause(); } });
  v.addEventListener("pause", () => setHTML($p(".ce-play"), icon("play")));

  // ----- Timeline: trim handles, zooms, the playhead -----
  const D = () => v.duration || 1;
  const pct = t => (t / D()) * 100 + "%";
  function drawTime() {
    $p(".ce-now").textContent = ceTime(v.currentTime);
    $p(".ce-len").textContent = ceTime(E.end - E.start);
    $p(".ce-head").style.left = pct(v.currentTime);
    $p(".ce-h-start").style.left = pct(E.start);
    $p(".ce-h-end").style.left = pct(E.end);
    Object.assign($p(".ce-keep").style, { left: pct(E.start), width: pct(E.end - E.start) });
  }
  function drawZoomBlocks() {
    const box = $p(".ce-zooms");
    box.textContent = "";
    for (const Z of E.zooms) {
      const b = html("button", "ce-zoom" + (Z === chosenZoom ? " on" : ""));
      b.title = `Zoom ×${Z.scale.toFixed(1)}`;
      Object.assign(b.style, { left: pct(Z.at), width: pct(Z.len) });
      b.addEventListener("pointerdown", e => e.stopPropagation());
      b.addEventListener("click", e => { e.stopPropagation(); chosenZoom = Z; v.currentTime = Z.at + Z.len / 2; syncCam(); drawSide(); drawZoomBlocks(); });
      box.append(b);
    }
  }
  const timeAt = e => { const r = track.getBoundingClientRect(); return ceClamp((e.clientX - r.left) / r.width, 0, 1) * D(); };
  track.addEventListener("pointerdown", e => {
    const handle = e.target.closest(".ce-h");
    try { track.setPointerCapture(e.pointerId); } catch {}
    const move = ev => {
      const t = timeAt(ev);
      if (handle?.classList.contains("ce-h-start")) { E.start = Math.min(t, E.end - 0.5); v.currentTime = E.start; }
      else if (handle) { E.end = Math.max(t, E.start + 0.5); v.currentTime = E.end; }
      else v.currentTime = t;
      syncCam();
    };
    move(e);
    const up = () => { track.removeEventListener("pointermove", move); track.removeEventListener("pointerup", up); };
    track.addEventListener("pointermove", move);
    track.addEventListener("pointerup", up);
  });
  // Clicking the picture picks where the chosen zoom looks
  canvas.addEventListener("click", e => {
    if (!chosenZoom) return;
    const r = canvas.getBoundingClientRect(), [W, H] = outSize();
    const L = layout(W, H), px = ((e.clientX - r.left) / r.width) * W, py = ((e.clientY - r.top) / r.height) * H;
    chosenZoom.x = ceClamp((px - L.content.x) / L.content.w, 0, 1);
    chosenZoom.y = ceClamp((py - L.content.y) / L.content.h, 0, 1);
    v.currentTime = chosenZoom.at + chosenZoom.len / 2;
    syncCam();
  });

  // ----- The settings on the right -----
  const group = (title, ...rows) => {
    const g = html("section", "ce-group");
    g.append(html("small", "mx-side-h", title), ...rows);
    side.append(g);
  };
  const segOf = (opts, value, pick) => {
    const s = html("div", "mx-seg ce-seg");
    for (const [val, label, tip] of opts) {
      const b = html("button", val === value ? "on" : "", label);
      if (tip) b.title = tip;
      b.addEventListener("click", () => { pick(val); keep(); drawSide(); });
      s.append(b);
    }
    return s;
  };
  const range = (label, min, max, step, value, unit, pick) => {
    const r = html("label", "ce-range");
    const out = html("small", "", value + unit);
    const inp = Object.assign(html("input"), { type: "range", min, max, step, value });
    inp.addEventListener("input", () => { pick(+inp.value); out.textContent = inp.value + unit; });
    inp.addEventListener("change", keep);
    r.append(html("span", "", label), inp, out);
    return r;
  };
  const toggle = (label, value, pick) => {
    const r = html("label", "ce-range");
    const cb = Object.assign(html("input", "mx-switch"), { type: "checkbox", checked: value });
    cb.addEventListener("change", () => { pick(cb.checked); keep(); drawSide(); });
    r.append(html("span", "", label), cb);
    return r;
  };
  function drawSide() {
    side.textContent = "";
    group("Size", segOf([["16:9", "16:9", "Wide"], ["1:1", "1:1", "Square"], ["9:16", "9:16", "Tall, for phones"], ["4:3", "4:3"], ["same", "Original", "The recording's own size"]], E.size, x => { E.size = x; fitCanvas(); }));
    const swatches = html("div", "ce-swatches");
    for (const [id, [a, b]] of Object.entries(CE_BACKGROUNDS)) {
      const s = html("button", "ce-swatch" + (E.bg === id ? " on" : ""));
      s.title = id[0].toUpperCase() + id.slice(1);
      s.style.background = `linear-gradient(135deg, ${a}, ${b})`;
      s.addEventListener("click", () => { E.bg = id; keep(); drawSide(); });
      swatches.append(s);
    }
    const col = Object.assign(html("input", "ce-swatch ce-colour" + (E.bg === "colour" ? " on" : "")), { type: "color", value: E.colour, title: "One colour" });
    col.addEventListener("input", () => { E.bg = "colour"; E.colour = col.value; });
    col.addEventListener("change", () => { keep(); drawSide(); });
    swatches.append(col);
    group("Background", swatches,
      range("Space around", 0, 25, 1, E.pad, "%", x => (E.pad = x)),
      range("Corners", 0, 40, 1, E.radius, "", x => (E.radius = x)),
      toggle("Shadow", E.shadow, x => (E.shadow = x)));
    group("Frame", segOf([["none", "None"], ["window", "Window"], ["laptop", "Laptop"]], E.frame, x => (E.frame = x)));
    if (cam) {
      const rows = [toggle("Show my camera", E.camOn, x => (E.camOn = x))];
      if (E.camOn) rows.push(
        segOf([["tl", "Top left"], ["tr", "Top right"], ["bl", "Bottom left"], ["br", "Bottom right"]], E.camCorner, x => (E.camCorner = x)),
        range("Size", 10, 40, 1, E.camSize, "%", x => (E.camSize = x)),
        segOf([["circle", "Circle"], ["rounded", "Rounded"]], E.camShape, x => (E.camShape = x)));
      group("Camera", ...rows);
    }
    // Zooms
    const add = html("button", "mx-btn", "Add a zoom here");
    add.addEventListener("click", () => {
      const at = ceClamp(v.currentTime, 0, Math.max(0, D() - 1));
      const Z = { at, len: Math.min(3, D() - at), scale: 1.8, x: 0.5, y: 0.5 };
      E.zooms.push(Z);
      E.zooms.sort((a, b) => a.at - b.at);
      chosenZoom = Z;
      drawSide(); drawZoomBlocks();
    });
    const zRows = [add];
    if (!E.zooms.length) zRows.push(html("small", "ce-hint", "Move the playhead to where you want to zoom in, then add a zoom."));
    for (const Z of E.zooms) {
      const box = html("div", "ce-zrow" + (Z === chosenZoom ? " on" : ""));
      const head = html("div", "ce-zhead");
      const pick = html("button", "ce-zname", `At ${ceTime(Z.at)}`);
      pick.addEventListener("click", () => { chosenZoom = Z; v.currentTime = Z.at + Z.len / 2; syncCam(); drawSide(); drawZoomBlocks(); });
      const del = html("button", "mx-icon-btn");
      setHTML(del, icon("trash"));
      del.title = "Remove this zoom";
      del.addEventListener("click", () => { E.zooms = E.zooms.filter(x => x !== Z); if (chosenZoom === Z) chosenZoom = null; drawSide(); drawZoomBlocks(); });
      head.append(pick, del);
      box.append(head);
      if (Z === chosenZoom) {
        box.append(range("Zoom", 1.2, 3, 0.1, Z.scale, "×", x => (Z.scale = x)),
          range("Length", 1, 10, 0.5, Z.len, " s", x => { Z.len = Math.min(x, D() - Z.at); drawZoomBlocks(); }),
          html("small", "ce-hint", "Click the picture to choose where it zooms to."));
      }
      zRows.push(box);
    }
    group("Zooms", ...zRows);
    // Export
    const foot = html("div", "ce-foot");
    const exp = html("button", "mx-btn primary", "Export video");
    exp.addEventListener("click", exportVideo);
    foot.append(exp, html("small", "ce-hint", "Makes a new video next to the recording. It plays through once, so it takes as long as the video."));
    side.append(foot);
  }

  // ----- Export -----
  async function exportVideo() {
    if (exporting) return;
    v.pause(); cam?.pause();
    const [W, H] = outSize();
    const out = document.createElement("canvas");
    out.width = W; out.height = H;
    const octx = out.getContext("2d");
    const vs = out.captureStream(30);
    let audio = [];
    try { audio = (v.mozCaptureStream ? v.mozCaptureStream() : v.captureStream()).getAudioTracks(); } catch {}
    const chunks = [];
    const recd = new MediaRecorder(new MediaStream([...vs.getVideoTracks(), ...audio]), { mimeType: audio.length ? "video/webm;codecs=vp8,opus" : "video/webm", videoBitsPerSecond: 8000000 });
    recd.ondataavailable = e => e.data.size && chunks.push(e.data);
    const busy = $p(".ce-busy");
    busy.hidden = false;
    busy.querySelector("b").textContent = "Exporting… 0%";
    exporting = { cancelled: false };
    busy.querySelector("button").onclick = () => { exporting.cancelled = true; };
    await ceSeek(v, E.start);
    if (cam) await ceSeek(cam, Math.min(E.start, cam.duration || E.start));
    paint(octx, W, H, v.currentTime);
    const stopped = new Promise(r => (recd.onstop = r));
    recd.start(500);
    v.play(); cam?.play();
    await new Promise(resolve => {
      const step = () => {
        if (exporting.cancelled || v.ended || v.currentTime >= E.end) return resolve();
        syncCam();
        paint(octx, W, H, v.currentTime);
        busy.querySelector("b").textContent = `Exporting… ${Math.round(((v.currentTime - E.start) / (E.end - E.start)) * 100)}%`;
        busy.querySelector("i").style.width = ((v.currentTime - E.start) / (E.end - E.start)) * 100 + "%";
        requestAnimationFrame(step);
      };
      step();
    });
    v.pause(); cam?.pause();
    recd.stop();
    await stopped;
    const cancelled = exporting.cancelled;
    exporting = null;
    busy.hidden = true;
    if (cancelled) return;
    const blob = new Blob(chunks, { type: "video/webm" });
    const dir = item.path ? PathUtils.parent(item.path) : capFolder();
    const baseName = item.name.replace(/\.[^.]+$/, "");
    let path = PathUtils.join(dir, baseName + " edited.webm");
    for (let n = 2; await IOUtils.exists(path); n++) path = PathUtils.join(dir, `${baseName} edited ${n}.webm`);
    await IOUtils.makeDirectory(dir, { ignoreExisting: true });
    await IOUtils.write(path, new Uint8Array(await blob.arrayBuffer()));
    addCapture({ kind: "video", name: PathUtils.filename(path), url: URL.createObjectURL(blob), path });
    notify({ app: "capture", title: "Video exported", body: PathUtils.filename(path), from: "capture" });
  }

  drawSide();
  drawZoomBlocks();
  requestAnimationFrame(frame);
  win.capEdit = { E, exportVideo, paint, get exporting() { return !!exporting; } };   // (for tests)
}
