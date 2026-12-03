// ======================================================================================
// =================================== AQUA PLAYER =======================================
// ======================================================================================
// One app for videos, music and photos, in the spirit of VLC: open anything, it plays.
//   - a playlist (drop files in, or Open…), next / previous, repeat (off / all / one), shuffle
//   - videos: seek bar, speed, volume, subtitles (.srt / .vtt, found by themselves next to the
//     video too), snapshots (saved in Pictures → Aquaris Captures), full screen, and it carries on
//     where you stopped last time
//   - music: a moving visualiser
//   - photos: zoom (wheel or + / −), drag to move, rotate, and a slideshow
// Keys: Space play/pause · ←/→ 5 s back/forward (photos: previous/next) · ↑/↓ volume · M mute ·
// F full screen · N/P next/previous · [ ] speed · S snapshot · L repeat · R rotate · , . one frame

OWN_APPS.push({ id: "player", name: "Aqua Player", about: "Watch videos, play music and look at photos", color: "#f97316", ui: "play", own: true, pre: true, size: [980, 640] });
APP_ART.add("player");

DEFAULTS.aquarisPlayer = {};   // volume, repeat, shuffle, speed, playlist shown, where videos stopped
const PL_EXTS = {
  image: ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "ico", "avif"],
  video: ["mp4", "webm", "mkv", "mov", "m4v", "ogv", "avi", "3gp"],
  audio: ["mp3", "wav", "ogg", "oga", "flac", "m4a", "aac", "opus", "weba"]
};
const plExt = name => (String(name).split(".").pop() || "").toLowerCase();
const plKind = name => Object.keys(PL_EXTS).find(k => PL_EXTS[k].includes(plExt(name))) || "";
const plFromPath = path => ({ name: PathUtils.filename(path), path, url: PathUtils.toFileURI(path), kind: plKind(path) });
const plTime = s => {
  if (!isFinite(s)) return "0:00";
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};
const plSettings = () => ({ volume: 1, muted: false, loop: "off", shuffle: false, speed: 1, list: true, resume: {}, ...(settings.aquarisPlayer || {}) });
function plKeep(changes) {
  settings.aquarisPlayer = { ...plSettings(), ...changes };
  clearTimeout(plKeep.t);
  plKeep.t = setTimeout(() => store.set({ aquarisPlayer: settings.aquarisPlayer }), 400);
}

// Open files in Aqua Player (one window, like VLC: new files go into its playlist)
function openMedia(items, start = 0) {
  const win = openOwnApp(anyApp("player"));
  if (items?.length) win.player?.load(items, start);
  return win;
}

function buildPlayer(page, win) {
  setHTML(page, `<div class="pl">
    <div class="pl-main">
      <div class="pl-stage">
        <video class="pl-video" preload="metadata" playsinline></video>
        <img class="pl-img" alt="" hidden draggable="false">
        <div class="pl-audio"><canvas class="pl-viz"></canvas><div class="pl-art">${icon("music")}</div><b class="pl-song"></b></div>
        <div class="pl-empty"><div class="pl-empty-art">${icon("play")}</div><b>Drop videos, music or photos here</b><button class="mx-btn primary pl-open">Open files…</button></div>
        <div class="pl-osd" hidden></div>
      </div>
      <div class="pl-bar">
        <div class="pl-seekrow"><span class="pl-t0">0:00</span><input type="range" class="pl-seek" min="0" max="1000" value="0" step="1"><span class="pl-t1">0:00</span></div>
        <div class="pl-ctrls">
          <button class="pl-b" data-a="prev" title="Previous (P)">${icon("prev")}</button>
          <button class="pl-b pl-play" data-a="play" title="Play / pause (Space)">${icon("play")}</button>
          <button class="pl-b" data-a="next" title="Next (N)">${icon("next")}</button>
          <span class="pl-sep"></span>
          <button class="pl-b pl-txt" data-a="loop" title="Repeat (L)"></button>
          <button class="pl-b pl-txt" data-a="shuffle" title="Shuffle">Shuffle</button>
          <span class="pl-media-only pl-sep"></span>
          <select class="pl-speed pl-media-only" title="Speed ([ and ])">${[0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 3].map(s => `<option value="${s}">${s}×</option>`).join("")}</select>
          <button class="pl-b pl-txt pl-video-only" data-a="subs" title="Add subtitles (.srt or .vtt)">CC</button>
          <button class="pl-b pl-video-only" data-a="snap" title="Snapshot (S)">${icon("camera")}</button>
          <span class="pl-image-only pl-sep"></span>
          <button class="pl-b pl-txt pl-image-only" data-a="zoomout" title="Zoom out (−)">−</button>
          <button class="pl-b pl-txt pl-image-only" data-a="fit" title="Fit">Fit</button>
          <button class="pl-b pl-txt pl-image-only" data-a="zoomin" title="Zoom in (+)">+</button>
          <button class="pl-b pl-image-only" data-a="rotate" title="Rotate (R)">${icon("reload")}</button>
          <button class="pl-b pl-txt pl-image-only" data-a="show" title="Slideshow">Slideshow</button>
          <span class="mx-flex"></span>
          <button class="pl-b pl-media-only" data-a="mute" title="Mute (M)">${icon("speaker")}</button>
          <input type="range" class="pl-vol pl-media-only" min="0" max="100" title="Volume (↑ and ↓)">
          <button class="pl-b" data-a="list" title="Playlist">${icon("view")}</button>
          <button class="pl-b" data-a="full" title="Full screen (F)">${icon("expand")}</button>
        </div>
      </div>
    </div>
    <aside class="pl-list"><div class="pl-list-h"><b>Playlist</b><span class="mx-flex"></span><button class="mx-icon-btn" data-a="add" title="Add files">${icon("plus")}</button><button class="mx-icon-btn" data-a="clear" title="Clear the list">${icon("trash")}</button></div><ol class="pl-items"></ol></aside>
  </div>`);
  const $p = s => page.querySelector(s);
  const root = $p(".pl"), stage = $p(".pl-stage"), video = $p(".pl-video"), img = $p(".pl-img"), seek = $p(".pl-seek");
  let list = [], at = -1, seeking = false, viz = null, pic = { z: 1, x: 0, y: 0, rot: 0 }, slideTimer = 0, osdTimer = 0, idleTimer = 0;
  const S = plSettings();
  video.volume = S.volume;
  video.muted = S.muted;
  $p(".pl-vol").value = Math.round(S.volume * 100);
  root.classList.toggle("no-list", !S.list);
  const cur = () => list[at];

  // ----- the on-screen message, like VLC's corner text -----
  function osd(text) {
    const o = $p(".pl-osd");
    o.textContent = text;
    o.hidden = false;
    clearTimeout(osdTimer);
    osdTimer = setTimeout(() => (o.hidden = true), 1300);
  }

  // ----- the playlist -----
  function drawList() {
    const ol = $p(".pl-items");
    ol.textContent = "";
    list.forEach((it, i) => {
      const li = html("li", "pl-item" + (i === at ? " on" : ""));
      setHTML(li, `${icon(it.kind === "image" ? "camera" : it.kind === "audio" ? "music" : "film")}<span></span>`);
      li.querySelector("span").textContent = it.name;
      li.title = it.path || it.name;
      li.addEventListener("click", () => play(i));
      li.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); showMenu(e, [["Play", () => play(i)], ["Remove from the list", () => removeAt(i)], null, ["Clear the list", clearList]]); });
      ol.append(li);
    });
    $p('[data-a="loop"]').textContent = { off: "Repeat: off", all: "Repeat: all", one: "Repeat: one" }[plSettings().loop];
    $p('[data-a="shuffle"]').classList.toggle("on", plSettings().shuffle);
    $p('[data-a="loop"]').classList.toggle("on", plSettings().loop !== "off");
  }
  function add(items) {
    items = items.filter(it => it.kind);
    list.push(...items);
    drawList();
    return items.length;
  }
  function load(items, start = 0) {
    const first = list.length;
    const n = add(items);
    if (n) play(first + Math.min(start, n - 1));
    else if (items.length) osd("Aqua Player can't open that kind of file");
  }
  function removeAt(i) {
    const was = i === at;
    list.splice(i, 1);
    if (i < at) at--;
    if (was) { at = Math.min(at, list.length - 1); at >= 0 ? play(at) : stop(); }
    drawList();
  }
  function clearList() { list = []; stop(); drawList(); }
  function stop() {
    at = -1;
    video.pause();
    video.removeAttribute("src");
    video.load();
    root.classList.remove("is-video", "is-audio", "is-image");
    $p(".pl-empty").hidden = false;
    win.name && (win.name.textContent = "Aqua Player");
  }

  // ----- playing one item -----
  function play(i) {
    const it = list[i];
    if (!it) return;
    rememberSpot();
    at = i;
    clearTimeout(slideTimer.t);
    $p(".pl-empty").hidden = true;
    root.classList.remove("is-video", "is-audio", "is-image");
    root.classList.add("is-" + it.kind);
    if (win.name) win.name.textContent = it.name;
    for (const t of [...video.querySelectorAll("track")]) t.remove();
    if (it.kind === "image") {
      video.pause();
      video.removeAttribute("src");
      img.hidden = false;
      img.src = it.url;
      pic = { z: 1, x: 0, y: 0, rot: 0 };
      drawPic();
      if (slideTimer) slideTimer.t = setTimeout(() => step(1, true), 4000);
    } else {
      img.hidden = true;
      img.removeAttribute("src");
      video.src = it.url;
      video.playbackRate = plSettings().speed;
      video.loop = plSettings().loop === "one";
      $p(".pl-song").textContent = it.name.replace(/\.[^.]+$/, "");
      if (it.kind === "audio") startViz();
      if (it.kind === "video" && it.path) findSubs(it.path);
      video.play().catch(() => {});
    }
    drawList();
    $p(".pl-items .on")?.scrollIntoView({ block: "nearest" });
  }
  function step(dir, auto = false) {
    if (!list.length) return;
    const S = plSettings();
    let i;
    if (S.shuffle && list.length > 1) { do i = Math.floor(Math.random() * list.length); while (i === at); }
    else i = at + dir;
    if (i >= list.length || i < 0) {
      if (auto && S.loop !== "all" && !slideTimer) { video.pause(); return; }
      i = (i + list.length) % list.length;
    }
    play(i);
  }

  // ----- carry on where you stopped -----
  function rememberSpot() {
    const it = cur();
    if (!it?.path || it.kind === "image" || !isFinite(video.duration)) return;
    const resume = { ...plSettings().resume };
    const t = video.currentTime;
    if (t > 10 && t < video.duration - 15) resume[it.path] = Math.floor(t);
    else delete resume[it.path];
    const keys = Object.keys(resume);
    for (const k of keys.slice(0, Math.max(0, keys.length - 40))) delete resume[k];
    plKeep({ resume });
  }
  video.addEventListener("loadedmetadata", async () => {
    // Recordings made in the browser (.webm) don't say how long they are: find out by jumping to the end
    if (!isFinite(video.duration)) {
      await new Promise(resolve => {
        const done = () => { video.removeEventListener("durationchange", check); clearTimeout(t); resolve(); };
        const check = () => isFinite(video.duration) && done();
        const t = setTimeout(done, 4000);
        video.addEventListener("durationchange", check);
        video.currentTime = 1e9;
      });
      video.currentTime = 0;
    }
    const back = cur()?.path && plSettings().resume[cur().path];
    if (back && back < video.duration - 5) { video.currentTime = back; osd("Carrying on from " + plTime(back)); }
    showTime();
  });
  video.addEventListener("ended", () => step(1, true));
  video.addEventListener("error", () => {
    if (!cur() || cur().kind === "image") return;
    osd(`This ${cur().kind === "audio" ? "song" : "video"} can't be played here (.${plExt(cur().name)}). MP4, WebM, MP3, OGG, FLAC and WAV work best.`);
    clearTimeout(osdTimer);
    osdTimer = setTimeout(() => ($p(".pl-osd").hidden = true), 5000);
  });
  const showPlay = () => setHTML($p(".pl-play"), icon(video.paused ? "play" : "pause"));
  video.addEventListener("play", showPlay);
  video.addEventListener("pause", () => { showPlay(); rememberSpot(); });
  function showTime() {
    const d = video.duration;
    $p(".pl-t0").textContent = plTime(video.currentTime);
    $p(".pl-t1").textContent = plTime(d);
    if (!seeking) seek.value = isFinite(d) && d ? Math.round((video.currentTime / d) * 1000) : 0;
  }
  video.addEventListener("timeupdate", showTime);
  seek.addEventListener("input", () => {
    seeking = true;
    if (isFinite(video.duration)) { video.currentTime = (seek.value / 1000) * video.duration; $p(".pl-t0").textContent = plTime(video.currentTime); }
  });
  seek.addEventListener("change", () => (seeking = false));

  // ----- subtitles -----
  async function addSubs(text, name) {
    let vtt = text.replace(/^﻿/, "").replace(/\r/g, "");
    if (!/^WEBVTT/.test(vtt)) vtt = "WEBVTT\n\n" + vtt.replace(/(\d+:\d+:\d+),(\d+)/g, "$1.$2");
    for (const t of [...video.querySelectorAll("track")]) t.remove();
    const tr = Object.assign(document.createElement("track"), { kind: "subtitles", label: name, srclang: "en", default: true, src: URL.createObjectURL(new Blob([vtt], { type: "text/vtt" })) });
    video.append(tr);
    tr.track.mode = "showing";
    osd("Subtitles: " + name);
  }
  async function findSubs(path) {
    if (!inChrome) return;
    const stem = path.replace(/\.[^.\\/]+$/, "");
    for (const ext of ["srt", "vtt"]) {
      try { if (await IOUtils.exists(stem + "." + ext)) return addSubs(await IOUtils.readUTF8(stem + "." + ext), PathUtils.filename(stem + "." + ext)); } catch {}
    }
  }
  async function pickSubs() {
    if (inChrome) {
      const p = (await aquarisPick({ title: "Choose subtitles", start: cur()?.path ? PathUtils.parent(cur().path) : "", filters: [{ title: "Subtitles", exts: ["srt", "vtt"] }] }))?.[0];
      if (p) addSubs(await IOUtils.readUTF8(p), PathUtils.filename(p));
    } else {
      const f = await pickWebFiles(".srt,.vtt", false);
      if (f[0]) addSubs(await f[0].text(), f[0].name);
    }
  }

  // ----- snapshot -----
  async function snapshot() {
    if (!video.videoWidth) return;
    const cv = document.createElement("canvas");
    cv.width = video.videoWidth;
    cv.height = video.videoHeight;
    cv.getContext("2d").drawImage(video, 0, 0);
    const blob = await new Promise(r => cv.toBlob(r, "image/png"));
    const name = `Snapshot ${cur().name.replace(/\.[^.]+$/, "")} ${plTime(video.currentTime).replace(/:/g, "-")}.png`;
    if (inChrome) {
      const dir = PathUtils.join(Services.dirsvc.get("Home", Ci.nsIFile).path, "Pictures", "Aquaris Captures");
      await IOUtils.makeDirectory(dir, { ignoreExisting: true });
      await IOUtils.write(PathUtils.join(dir, name), new Uint8Array(await blob.arrayBuffer()));
      osd("Snapshot saved in Pictures → Aquaris Captures");
    } else {
      const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(blob), download: name });
      a.click();
      osd("Snapshot saved");
    }
  }

  // ----- the music visualiser -----
  function startViz() {
    try {
      if (!viz) {
        const ac = new AudioContext();
        const an = ac.createAnalyser();
        an.fftSize = 128;
        ac.createMediaElementSource(video).connect(an);
        an.connect(ac.destination);
        viz = { ac, an, data: new Uint8Array(an.frequencyBinCount) };
      }
      if (viz.ac.state === "suspended") viz.ac.resume();
    } catch { return; }
    const cv = $p(".pl-viz"), ctx = cv.getContext("2d");
    cancelAnimationFrame(viz.raf);
    const draw = () => {
      if (!page.isConnected) { viz.ac.close(); return; }
      if (!root.classList.contains("is-audio")) return;
      viz.raf = requestAnimationFrame(draw);
      const w = (cv.width = cv.clientWidth * devicePixelRatio), h = (cv.height = cv.clientHeight * devicePixelRatio);
      viz.an.getByteFrequencyData(viz.data);
      const n = 48, bw = w / n;
      for (let i = 0; i < n; i++) {
        const v = viz.data[Math.floor((i / n) * viz.data.length * 0.8)] / 255;
        const bh = Math.max(3 * devicePixelRatio, v * h * 0.85);
        const g = ctx.createLinearGradient(0, h, 0, h - bh);
        g.addColorStop(0, "#f97316"); g.addColorStop(0.6, "#facc15"); g.addColorStop(1, "#7dd3fc");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(i * bw + bw * 0.18, h - bh, bw * 0.64, bh, bw * 0.3);
        ctx.fill();
      }
    };
    draw();
  }

  // ----- photos: zoom, move, rotate, slideshow -----
  function drawPic() { img.style.transform = `translate(${pic.x}px, ${pic.y}px) scale(${pic.z}) rotate(${pic.rot}deg)`; }
  const zoom = f => { pic.z = Math.min(12, Math.max(0.1, pic.z * f)); if (pic.z <= 1.001 && f < 1) pic.x = pic.y = 0; drawPic(); osd(Math.round(pic.z * 100) + "%"); };
  stage.addEventListener("wheel", e => { if (cur()?.kind !== "image") return; e.preventDefault(); zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
  img.addEventListener("pointerdown", e => {
    if (e.button !== 0) return;
    const sx = e.clientX - pic.x, sy = e.clientY - pic.y;
    img.setPointerCapture(e.pointerId);
    const move = ev => { pic.x = ev.clientX - sx; pic.y = ev.clientY - sy; drawPic(); };
    img.addEventListener("pointermove", move);
    img.addEventListener("pointerup", () => img.removeEventListener("pointermove", move), { once: true });
  });
  function slideshow() {
    if (slideTimer) { clearTimeout(slideTimer.t); slideTimer = 0; osd("Slideshow off"); }
    else { slideTimer = { t: setTimeout(() => step(1, true), 4000) }; osd("Slideshow: a new photo every 4 seconds"); }
    $p('[data-a="show"]').classList.toggle("on", !!slideTimer);
  }

  // ----- buttons -----
  const setVol = v => {
    video.volume = Math.min(1, Math.max(0, v));
    video.muted = false;
    $p(".pl-vol").value = Math.round(video.volume * 100);
    plKeep({ volume: video.volume, muted: false });
    drawMute();
    osd("Volume " + Math.round(video.volume * 100) + "%");
  };
  const drawMute = () => setHTML($p('[data-a="mute"]'), icon(video.muted || !video.volume ? "mute" : "speaker"));
  drawMute();
  const setSpeed = s => { s = Math.min(4, Math.max(0.25, s)); video.playbackRate = s; $p(".pl-speed").value = String(s); plKeep({ speed: s }); osd("Speed " + s + "×"); };
  $p(".pl-speed").value = String(S.speed);
  $p(".pl-speed").addEventListener("change", e => setSpeed(+e.target.value));
  $p(".pl-vol").addEventListener("input", e => setVol(e.target.value / 100));
  const full = () => (document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen?.().catch(() => maximise(win)));
  const acts = {
    play: () => { if (!cur()) return openFiles(); if (cur().kind === "image") return slideshow(); video.paused ? video.play() : video.pause(); },
    prev: () => (cur()?.kind !== "image" && video.currentTime > 3 ? (video.currentTime = 0) : step(-1)),
    next: () => step(1),
    loop: () => { const l = { off: "all", all: "one", one: "off" }[plSettings().loop]; plKeep({ loop: l }); video.loop = l === "one"; drawList(); osd({ off: "Repeat off", all: "Repeat the whole list", one: "Repeat this one" }[l]); },
    shuffle: () => { plKeep({ shuffle: !plSettings().shuffle }); drawList(); osd(plSettings().shuffle ? "Shuffle on" : "Shuffle off"); },
    subs: pickSubs,
    snap: snapshot,
    zoomin: () => zoom(1.25), zoomout: () => zoom(0.8),
    fit: () => { pic = { ...pic, z: 1, x: 0, y: 0 }; drawPic(); },
    rotate: () => { pic.rot = (pic.rot + 90) % 360; drawPic(); },
    show: slideshow,
    mute: () => { video.muted = !video.muted; plKeep({ muted: video.muted }); drawMute(); osd(video.muted ? "Muted" : "Sound on"); },
    list: () => { root.classList.toggle("no-list"); plKeep({ list: !root.classList.contains("no-list") }); },
    full,
    add: openFiles,
    clear: clearList
  };
  page.addEventListener("click", e => { const b = e.target.closest("[data-a]"); if (b && acts[b.dataset.a]) acts[b.dataset.a](); });
  $p(".pl-open").addEventListener("click", openFiles);
  stage.addEventListener("click", e => { if (e.target === video && cur()?.kind === "video") acts.play(); });
  stage.addEventListener("dblclick", e => { if (e.target === video || e.target === img || e.target === stage) full(); });

  // In full screen the controls hide when the mouse rests
  root.addEventListener("pointermove", () => {
    root.classList.remove("idle");
    clearTimeout(idleTimer);
    if (document.fullscreenElement === root) idleTimer = setTimeout(() => root.classList.add("idle"), 2500);
  });

  // ----- opening files -----
  function pickWebFiles(accept, multiple = true) {
    return new Promise(resolve => {
      const inp = Object.assign(document.createElement("input"), { type: "file", accept, multiple });
      inp.addEventListener("change", () => resolve([...inp.files]));
      inp.click();
    });
  }
  const fromFile = f => (inChrome && f.mozFullPath ? plFromPath(f.mozFullPath) : { name: f.name, url: URL.createObjectURL(f), kind: plKind(f.name) });
  async function openFiles() {
    const all = Object.values(PL_EXTS).flat();
    if (inChrome) {
      const paths = await aquarisPick({ title: "Open in Aqua Player", multiple: true, filters: [{ title: "Videos, music and photos", exts: all }, { title: "Videos", exts: PL_EXTS.video }, { title: "Music", exts: PL_EXTS.audio }, { title: "Photos", exts: PL_EXTS.image }] });
      if (paths?.length) load(paths.map(plFromPath));
    } else {
      const files = await pickWebFiles("video/*,audio/*,image/*");
      if (files.length) load(files.map(fromFile));
    }
  }
  root.addEventListener("dragover", e => { if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); root.classList.add("drop"); } });
  root.addEventListener("dragleave", e => { if (!root.contains(e.relatedTarget)) root.classList.remove("drop"); });
  root.addEventListener("drop", e => {
    root.classList.remove("drop");
    if (!e.dataTransfer.files.length) return;
    e.preventDefault();
    load([...e.dataTransfer.files].map(fromFile));
  });

  // ----- keys, while this window is in front -----
  const onKey = e => {
    if (!page.isConnected) return document.removeEventListener("keydown", onKey);
    if (!isFront(win) || e.ctrlKey || e.altKey || e.metaKey || e.target.closest?.("input:not([type=range]), textarea, select")) return;
    const k = e.key, image = cur()?.kind === "image";
    const map = {
      " ": acts.play, k: acts.play, K: acts.play,
      ArrowLeft: () => (image ? step(-1) : (video.currentTime -= e.shiftKey ? 30 : 5)),
      ArrowRight: () => (image ? step(1) : (video.currentTime += e.shiftKey ? 30 : 5)),
      ArrowUp: () => setVol(video.volume + 0.05), ArrowDown: () => setVol(video.volume - 0.05),
      m: acts.mute, M: acts.mute, f: full, F: full, n: acts.next, N: acts.next, p: acts.prev, P: acts.prev,
      "[": () => setSpeed(video.playbackRate - 0.25), "]": () => setSpeed(video.playbackRate + 0.25),
      s: acts.snap, S: acts.snap, l: acts.loop, L: acts.loop, r: acts.rotate, R: acts.rotate,
      "+": acts.zoomin, "=": acts.zoomin, "-": acts.zoomout,
      ",": () => { video.pause(); video.currentTime -= 1 / 30; }, ".": () => { video.pause(); video.currentTime += 1 / 30; }
    };
    if (!map[k]) return;
    e.preventDefault();
    map[k]();
  };
  document.addEventListener("keydown", onKey);

  win.player = { load, add, play, get list() { return list; }, get at() { return at; }, video, img };
  drawList();
}
ownBuilders.player = buildPlayer;
