// ================= Island =================
// A pill at the top middle of the screen (an add-on, off until you turn it on). It stays small and
// shows what's going on: music or video playing, a timer counting down, a screen recording. Point at
// it (or click it) and it opens into a card with controls. Notifications and "Charging" grow out of
// it for a few seconds instead of popping up in the corner. Swipe sideways on it (or scroll
// sideways) to skip tracks.

ADDON_DEFAULTS.island = { on: false, look: "black", media: true, notifs: true, timers: true, rec: true, charging: true, idle: false, hover: true };
ADDON_INFO.push(["island", "Island", "A pill at the top middle that grows for music, timers, recordings and notifications.", "circle", "#111827", true]);

const island = html("div", "island");
island.id = "island";
island.hidden = true;
island.setAttribute("role", "status");
document.body.append(island);
const islandTimers = new Set();      // timers started from the island: same shape as Clock's
let islandOpen = false, islandBanner = null, islandBannerWait = 0, islandHoverWait = 0, islandSig = "";

const twoDigits = n => String(Math.floor(n)).padStart(2, "0");
const islandTime = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 3600 ? `${Math.floor(s / 3600)}:${twoDigits((s / 60) % 60)}:${twoDigits(s % 60)}` : `${Math.floor(s / 60)}:${twoDigits(s % 60)}`; };

// Timers from the island itself
function islandTimer(minutes) {
  let end = Date.now() + minutes * 60000, left = minutes * 60000, on = true;
  const t = {
    name: `${minutes} min timer`, held: false,
    get on() { return on; }, get left() { return on ? end - Date.now() : left; },
    pause() { if (on) { left = end - Date.now(); on = false; this.held = true; } else { end = Date.now() + left; on = true; this.held = false; } drawIsland(true); },
    stop() { islandTimers.delete(t); drawIsland(true); },
    own: true
  };
  islandTimers.add(t);
  drawIsland(true);
}
const allTimers = () => [...islandTimers, ...(typeof clockTimers !== "undefined" ? clockTimers : [])].filter(t => t.on || t.held);

// What's going on right now, most important first
function islandNow() {
  const I = addon("island"), out = [];
  if (I.rec && typeof rec !== "undefined" && rec.on) out.push({ kind: "rec", left: Date.now() - rec.started });
  if (I.timers) for (const t of allTimers()) out.push({ kind: "timer", t });
  const m = I.media && typeof media !== "undefined" ? media.get(mediaFront) : null;
  if (m) out.push({ kind: "media", m });   // playing or paused: whatever the top bar's Now Playing shows
  return out;
}

// Timers that ran out (the island's own; Clock's are rung by Clock)
setInterval(() => {
  for (const t of [...islandTimers]) {
    if (t.on && t.left <= 0) {
      islandTimers.delete(t);
      notify({ app: "clock", title: "Time's up", body: t.name, from: "island" });
    }
  }
  if (addon("island").on) drawIsland();
}, 500);

function islandCompact(a, small = false) {
  const box = html("span", "isl-act isl-" + a.kind + (small ? " isl-mini" : ""));
  if (a.kind === "media") {
    const art = html("span", "isl-art");
    art.append(a.m.art ? Object.assign(html("img"), { src: a.m.art, alt: "" }) : tile(a.m.app, "tiny"));
    box.append(art);
    if (!small) {
      box.append(html("span", "isl-title", a.m.title));
      const bars = html("span", "isl-bars" + (a.m.playing ? " on" : ""));
      for (let i = 0; i < 4; i++) bars.append(html("i"));
      box.append(bars);
    }
  }
  if (a.kind === "timer") {
    setHTML(box, icon("clock"));
    if (!small) box.append(html("span", "isl-gap"), html("b", "isl-num" + (a.t.on ? "" : " held"), islandTime(a.t.left)));
  }
  if (a.kind === "rec") {
    box.append(html("i", "isl-dot"));
    if (!small) box.append(html("span", "isl-gap"), html("b", "isl-num", islandTime(a.left)));
  }
  return box;
}

function islandCard(acts) {
  const card = html("div", "isl-card");
  for (const a of acts) {
    if (a.kind === "media") {
      const m = a.m, row = html("div", "isl-media");
      const art = html("span", "isl-big-art");
      art.append(m.art ? Object.assign(html("img"), { src: m.art, alt: "" }) : tile(m.app, "big"));
      const words = html("span", "isl-words");
      words.append(html("b", "", m.title), html("small", "", m.artist ? `${m.artist} · ${m.app.name}` : m.app.name));
      const ctl = html("span", "isl-ctl");
      for (const [act, ic, tip] of [["prev", "prev", "Previous"], ["play", m.playing ? "pause" : "play", m.playing ? "Pause" : "Play"], ["next", "next", "Next"]]) {
        const b = html("button", "isl-btn" + (act === "play" ? " big" : ""));
        setHTML(b, icon(ic));
        b.title = tip;
        b.addEventListener("click", e => { e.stopPropagation(); mediaAction(act); setTimeout(() => drawIsland(true), 300); });
        ctl.append(b);
      }
      art.title = "Show the app";
      art.addEventListener("click", e => { e.stopPropagation(); closeIsland(); mediaAction("show"); });
      row.append(art, words, ctl);
      card.append(row);
    }
    if (a.kind === "timer" || a.kind === "rec") {
      const row = html("div", "isl-line");
      const words = html("span", "isl-words");
      if (a.kind === "timer") words.append(html("b", "", a.t.name), html("small", "", a.t.on ? "Counting down" : "Paused"));
      else words.append(html("b", "", "Recording the screen"), html("small", "", "Saved in Captures when you stop"));
      row.append(html("span", "isl-icon " + a.kind, ""), words, html("b", "isl-time", islandTime(a.kind === "rec" ? a.left : a.t.left)));
      setHTML(row.firstChild, a.kind === "rec" ? '<i class="isl-dot"></i>' : icon("clock"));
      const buttons = a.kind === "rec" ? [["Stop", () => { stopRecording(); }]] : [[a.t.on ? "Pause" : "Go on", () => a.t.pause()], ["Cancel", () => a.t.stop()]];
      for (const [label, fn] of buttons) {
        const b = html("button", "isl-pill", label);
        b.addEventListener("click", e => { e.stopPropagation(); fn(); drawIsland(true); });
        row.append(b);
      }
      card.append(row);
    }
  }
  // Always there: quick timers (and the date when nothing else is going on)
  if (!acts.length) {
    const now = new Date();
    const row = html("div", "isl-line isl-idle");
    row.append(html("b", "", now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })), html("small", "", now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" })));
    card.append(row);
  }
  const quick = html("div", "isl-quick");
  quick.append(html("small", "", "Timer"));
  for (const m of [1, 5, 10, 25]) {
    const b = html("button", "isl-pill", m + " min");
    b.addEventListener("click", e => { e.stopPropagation(); islandTimer(m); });
    quick.append(b);
  }
  card.append(quick);
  return card;
}

function drawIsland(force = false) {
  const I = addon("island");
  document.body.classList.toggle("has-island", !!I.on);
  document.body.classList.toggle("island-rec", !!(I.on && I.rec));
  document.body.classList.toggle("island-media", !!(I.on && I.media));   // then the top bar leaves Now Playing to the Island
  if (!I.on) { island.hidden = true; return; }
  const acts = islandNow();
  const state = islandBanner ? "banner" : islandOpen ? "open" : acts.length ? "compact" : "idle";
  island.hidden = state === "idle" && !I.idle;
  island.className = `island isl-${state} isl-look-${I.look}`;
  // Only rebuild when what's shown changes; otherwise just update the numbers
  const sig = state + "|" + (islandBanner?.id || "") + "|" + acts.map(a => a.kind + (a.m ? a.m.key + a.m.playing + a.m.title : "") + (a.t ? a.t.on + a.t.name : "")).join(",");
  if (!force && sig === islandSig) {
    const nums = island.querySelectorAll(".isl-num, .isl-time");
    const times = acts.filter(a => a.kind !== "media").map(a => islandTime(a.kind === "rec" ? a.left : a.t.left));
    if (state === "compact") { if (nums[0] && times[0]) nums[0].textContent = times[0]; }
    else if (state === "idle") { const c = island.querySelector(".isl-clock"); if (c) c.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }); }
    else if (state === "open") nums.forEach((n, i) => { if (times[i]) n.textContent = times[i]; });
    return placeIsland(state);
  }
  islandSig = sig;
  island.textContent = "";
  if (state === "banner") {
    const b = islandBanner, row = html("div", "isl-banner");
    const pic = b.pic || html("span", "isl-icon");
    row.append(pic);
    const words = html("span", "isl-words");
    words.append(html("b", "", b.title), html("small", "", b.body || ""));
    row.append(words);
    island.append(row);
  } else if (state === "open") {
    island.append(islandCard(acts));
  } else if (state === "idle") {
    island.append(html("b", "isl-clock", new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })));
  } else if (state === "compact") {
    island.append(islandCompact(acts[0]));
    if (acts[1]) island.append(islandCompact(acts[1], true));
  }
  placeIsland(state);
}

// Where the island sits: always just under the top bar, in the middle, so it never covers anything
// in the bar (when it opens or shows a notification it grows downwards from there)
function placeIsland() {
  if (island.hidden) return;
  const bar = $("#topbar").getBoundingClientRect();
  island.style.left = innerWidth / 2 + "px";
  island.style.top = bar.bottom + 6 + "px";
}
addEventListener("resize", () => drawIsland(true));

function showIslandBanner(b, ms = 4500) {
  islandBanner = { id: Math.random(), ...b };
  clearTimeout(islandBannerWait);
  islandBannerWait = setTimeout(() => { islandBanner = null; drawIsland(true); }, ms);
  drawIsland(true);
}
function openIsland() { if (islandBanner) return; islandOpen = true; drawIsland(true); }
function closeIsland() { islandOpen = false; drawIsland(true); }

island.addEventListener("click", e => {
  if (islandBanner) {
    const b = islandBanner;
    islandBanner = null;
    clearTimeout(islandBannerWait);
    if (b.item) openNotif(b.item);
    return drawIsland(true);
  }
  if (e.target.closest("button")) return;
  islandOpen ? closeIsland() : openIsland();
});
island.addEventListener("pointerenter", () => {
  if (!addon("island").hover) return;
  clearTimeout(islandHoverWait);
  islandHoverWait = setTimeout(openIsland, 180);
});
island.addEventListener("pointerleave", () => {
  clearTimeout(islandHoverWait);
  if (islandOpen) islandHoverWait = setTimeout(closeIsland, 350);
});
document.addEventListener("pointerdown", e => { if (islandOpen && !e.target.closest("#island")) closeIsland(); });
// Swipe or scroll sideways on it: next or previous track
{
  let swipe = 0, wait = 0;
  island.addEventListener("wheel", e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    swipe += e.deltaX;
    clearTimeout(wait);
    wait = setTimeout(() => { swipe = 0; }, 250);
    if (Math.abs(swipe) > 60 && media.get(mediaFront)) { mediaAction(swipe > 0 ? "next" : "prev"); swipe = 0; setTimeout(() => drawIsland(true), 400); }
  }, { passive: false });
  let startX = null;
  island.addEventListener("pointerdown", e => { startX = e.clientX; });
  island.addEventListener("pointerup", e => {
    if (startX == null) return;
    const dx = e.clientX - startX;
    startX = null;
    if (Math.abs(dx) > 50 && media.get(mediaFront)) mediaAction(dx < 0 ? "next" : "prev");
  });
}

// Notifications grow out of the island instead of popping up in the corner
const _toastIsland = toast;
toast = function (item) {
  const I = addon("island");
  if (!I.on || !I.notifs) return _toastIsland(item);
  chime();
  const app = appById(item.app) || { name: item.title, color: "#5b6b82" };
  const pic = item.icon ? Object.assign(html("img", "isl-pic"), { src: item.icon, alt: "" }) : tile(app, "small");
  showIslandBanner({ title: item.title || app.name, body: item.body || "", pic, item });
};

// Plugged in: "Charging" for a moment
{
  let was = null;
  new MutationObserver(() => {
    const now = $("#tbBattery").classList.contains("charging");
    if (was === false && now && addon("island").on && addon("island").charging) {
      const pic = html("span", "isl-icon charge");
      setHTML(pic, icon("battery"));
      showIslandBanner({ title: "Charging", body: $("#batteryText").textContent || "", pic }, 3000);
    }
    was = now;
  }).observe($("#tbBattery"), { attributes: true, attributeFilter: ["class"] });
}

const _applyAddonsIsland = applyAddons;
applyAddons = function (...a) { const r = _applyAddonsIsland.apply(this, a); drawIsland(true); return r; };
setTimeout(() => drawIsland(true), 0);

ADDON_SETTINGS.island = redraw => {
  const I = addon("island"), box = html("div", "ao-set");
  box.append(row("Look", seg([["black", "Black"], ["glass", "Glass"]], I.look, v => setAddon("island", { look: v }).then(redraw))));
  const sw = (label, key) => {
    const r = html("label", "ao-row switch");
    const cb = Object.assign(html("input"), { type: "checkbox", checked: !!I[key] });
    cb.addEventListener("change", () => setAddon("island", { [key]: cb.checked }));
    r.append(html("span", "", label), cb);
    box.append(r);
  };
  sw("Music and video that's playing", "media");
  sw("Notifications (instead of the corner)", "notifs");
  sw("Timers", "timers");
  sw("Screen recordings", "rec");
  sw("Charging", "charging");
  sw("Stay on screen when nothing's going on", "idle");
  sw("Open when the pointer is over it", "hover");
  const tryIt = html("button", "btn", "Try a notification");
  tryIt.addEventListener("click", () => toast({ app: "settings", title: "Island", body: "Notifications grow out of here." }));
  box.append(tryIt);
  return box;
};
