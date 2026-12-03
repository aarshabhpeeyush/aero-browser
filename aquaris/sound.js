// ================= Volume mixer =================
// Click the speaker in the top bar: the computer's volume and which speakers or headphones play it,
// a volume for each open app, and which microphone websites hear (and how loud it is).
// Each app's volume works inside its pages: a small script there turns every audio and video player
// down by the app's amount, while the page still sees the volume it chose itself (so a site's own
// volume slider keeps working). Speakers and microphones are Windows' (or Linux's) own settings,
// changed through Aquaris's system helper.

DEFAULTS.aquarisMixer = {};   // app id → { vol: 0–100, muted }
const mixOf = id => ({ vol: 100, muted: false, ...(settings.aquarisMixer || {})[id] });
const mixFactor = id => { const m = mixOf(id); return m.muted ? 0 : m.vol / 100; };

// ----- Inside the pages -----
const VOLUME_SCRIPT = "data:application/javascript," + encodeURIComponent(`(() => {
  let factor = 1;
  // The volume a player's page chose, kept on the player where only Aquaris can see it (on its
  // view of the page, so the page's own scripts never see it)
  const wanted = { has: el => typeof el.__aqWant === "number", get: el => el.__aqWant, set: (el, v) => { el.__aqWant = v; } };
  const players = [];               // the players seen so far (weakly held)
  const clamp = v => Math.max(0, Math.min(1, v));
  const apply = el => {
    try {
      if (!wanted.has(el)) wanted.set(el, el.volume);
      el.volume = clamp(wanted.get(el) * factor);   // through Aquaris's view of the page: the real volume
    } catch (e) {}
  };
  const track = el => {
    if (!players.some(r => r.deref() === el)) players.push(new WeakRef(el));
    apply(el);
  };
  const patched = new WeakSet();
  const patch = win => {
    try {
      // (by document: a tab's window object stays the same from page to page, its document doesn't)
      if (!win?.document || patched.has(win.document)) return;
      patched.add(win.document);
      const proto = Cu.waiveXrays(win.HTMLMediaElement.prototype);
      const play = proto.play;
      // What the page sees: the volume it chose, not the turned-down one
      Object.defineProperty(proto, "volume", {
        configurable: true, enumerable: true,
        // (Cu.unwaiveXrays: the same player always looks the same to Aquaris, however it's reached)
        get: Cu.exportFunction(function () { const el = Cu.unwaiveXrays(this); return wanted.has(el) ? wanted.get(el) : el.volume; }, win),
        set: Cu.exportFunction(function (v) {
          const el = Cu.unwaiveXrays(this);
          v = Number(v);
          if (!(v >= 0 && v <= 1)) { el.volume = v; return; }   // let the page get the usual error
          wanted.set(el, v);
          track(el);
        }, win)
      });
      // Players made in code (new Audio()) are seen when they start
      proto.play = Cu.exportFunction(function () { track(Cu.unwaiveXrays(this)); return play.call(Cu.waiveXrays(this)); }, win);
    } catch (e) {}
  };
  const everyPlayer = () => {
    const out = players.map(r => r.deref()).filter(Boolean);
    const walk = win => {
      try {
        for (const el of win.document.querySelectorAll("audio, video")) if (!out.includes(el)) out.push(el);
        for (let i = 0; i < win.frames.length; i++) walk(win.frames[i]);
      } catch (e) {}
    };
    if (content) walk(content);
    return out;
  };
  // Every page (and frame) as soon as its document appears, and again when it's loaded, in case
  for (const type of ["DOMWindowCreated", "DOMDocElementInserted", "DOMContentLoaded", "pageshow"]) {
    addEventListener(type, e => { const doc = e.target?.ownerDocument || e.target; patch(doc?.defaultView); }, true);
  }
  addEventListener("play", e => { if (e.target.localName === "audio" || e.target.localName === "video") track(e.target); }, true);
  if (content) patch(content);
  addMessageListener("Aquaris:Volume", m => { factor = m.data.factor; everyPlayer().forEach(apply); });
  try { const r = sendSyncMessage("Aquaris:VolumeAsk"); if (typeof r[0] === "number") factor = r[0]; } catch (e) {}
})()`);

// The window a page belongs to, and every page an app window has
const winOfBrowser = b => wins.find(w => w.view === b || w.tabs?.includes(b));
const browsersOf = w => (w.tabs?.length ? w.tabs : w.view ? [w.view] : []).filter(b => b.isConnected);
function sendAppVolume(appId) {
  const factor = mixFactor(appId);
  for (const w of wins.filter(w => w.app.id === appId)) {
    for (const b of browsersOf(w)) { try { b.messageManager?.sendAsyncMessage("Aquaris:Volume", { factor }); } catch {} }
  }
}
async function setAppVolume(appId, changes) {
  const now = { ...mixOf(appId), ...changes };
  const all = { ...(settings.aquarisMixer || {}) };
  if (now.vol === 100 && !now.muted) delete all[appId]; else all[appId] = now;
  settings.aquarisMixer = all;   // straight away, so dragging the slider is heard at once…
  sendAppVolume(appId);
  clearTimeout(setAppVolume.wait);
  setAppVolume.wait = setTimeout(() => save({ aquarisMixer: all }), 400);   // …and kept a moment later
}
if (inChrome) {
  pageMessages().loadFrameScript(VOLUME_SCRIPT, true);
  pageMessages().addMessageListener("Aquaris:VolumeAsk", m => { const w = winOfBrowser(m.target); return w ? mixFactor(w.app.id) : 1; });
}

// ----- The mixer -----
const mixer = html("div", "flyout");
mixer.id = "mixer";
mixer.hidden = true;
document.body.append(mixer);
let mixDevices = null, mixMic = null;

function mixSlider(value, onInput, label) {
  const s = html("input", "mix-slider");
  s.type = "range";
  s.min = 0;
  s.max = 100;
  s.value = value;
  s.setAttribute("aria-label", label);
  const paint = () => s.style.setProperty("--fill", s.value + "%");
  paint();
  s.addEventListener("input", () => { paint(); onInput(+s.value); });
  return s;
}
function mixMute(muted, onClick, label) {
  const b = html("button", "mix-mute" + (muted ? " on" : ""));
  b.title = muted ? `Turn ${label} back on` : `Mute ${label}`;
  setHTML(b, icon(muted ? "mute" : "speaker"));
  b.addEventListener("click", onClick);
  return b;
}
function deviceSelect(list, title) {
  const sel = html("select", "mix-device");
  sel.title = title;
  for (const d of list) {
    const o = new Option(d.name || "Unnamed device", d.id);
    o.selected = d.on;
    sel.append(o);
  }
  sel.addEventListener("change", async () => {
    sel.disabled = true;
    try { await system("useSound", { id: sel.value }); } catch (err) { sysNote(err.message); }
    mixDevices = await system("soundDevices").catch(() => mixDevices);
    drawMixer();
  });
  return sel;
}

async function drawMixer(fresh = false) {
  if (fresh && hasSystem) {
    [mixDevices, mixMic] = await Promise.all([system("soundDevices").catch(() => null), system("getMic").catch(() => null)]);
  }
  const vol = hasSystem ? await system("getVolume").catch(() => null) : null;
  mixer.textContent = "";
  // The computer's sound
  const head = html("div", "mix-head");
  head.append(html("b", "", "Sound"));
  mixer.append(head);
  if (vol) {
    const row = html("div", "mix-row mix-main");
    let wait = 0;
    row.append(
      mixMute(vol.muted, async () => { await system("setMute", { muted: !vol.muted }).catch(err => sysNote(err.message)); drawMixer(); }, "the sound"),
      mixSlider(vol.level, v => { num.textContent = v; clearTimeout(wait); wait = setTimeout(() => system("setVolume", { level: v }).catch(err => sysNote(err.message)), 80); }, "Volume"));
    const num = html("span", "mix-num", String(vol.level));
    row.append(num);
    mixer.append(row);
  }
  if (mixDevices?.out?.length) {
    const row = html("label", "mix-row mix-dev");
    row.append(html("span", "mix-label", "Plays on"), deviceSelect(mixDevices.out, "Speakers or headphones"));
    mixer.append(row);
  }
  // Each app
  mixer.append(html("small", "mix-h", "Apps"));
  const apps = [];
  for (const w of wins) {
    if (w.kind === "native" || !w.view || apps.some(a => a.id === w.app.id)) continue;
    apps.push(w.app);
  }
  if (!apps.length) mixer.append(html("p", "mix-empty", "Apps you open show up here."));
  const playing = new Set([...(typeof media !== "undefined" ? media.values() : [])].filter(m => m.playing).map(m => m.app?.id));
  apps.sort((a, b) => playing.has(b.id) - playing.has(a.id));
  for (const app of apps) {
    const m = mixOf(app.id);
    const row = html("div", "mix-row mix-app" + (m.muted ? " muted" : ""));
    const name = html("span", "mix-name");
    name.append(html("b", "", app.name), html("small", "", playing.has(app.id) ? "Playing" : m.muted ? "Muted" : m.vol + "%"));
    row.append(tile(app, "small"), name,
      mixMute(m.muted, () => { setAppVolume(app.id, { muted: !m.muted }); drawMixer(); }, app.name),
      mixSlider(m.vol, v => { setAppVolume(app.id, { vol: v, muted: false }); name.querySelector("small").textContent = v + "%"; row.classList.remove("muted"); }, `${app.name} volume`));
    mixer.append(row);
  }
  // The microphone
  if (mixDevices?.in?.length || mixMic) {
    mixer.append(html("small", "mix-h", "Microphone"));
    if (mixDevices?.in?.length) {
      const row = html("label", "mix-row mix-dev");
      row.append(html("span", "mix-label", "Listens with"), deviceSelect(mixDevices.in, "Microphone"));
      mixer.append(row);
    }
    if (mixMic) {
      const row = html("div", "mix-row mix-main");
      let wait = 0;
      const b = html("button", "mix-mute" + (mixMic.muted ? " on" : ""));
      b.title = mixMic.muted ? "Turn the microphone back on" : "Mute the microphone";
      setHTML(b, icon(mixMic.muted ? "mute" : "chat"));
      b.addEventListener("click", async () => { await system("setMic", { muted: !mixMic.muted }).catch(err => sysNote(err.message)); mixMic = await system("getMic").catch(() => mixMic); drawMixer(); });
      const num = html("span", "mix-num", String(mixMic.level));
      row.append(b, mixSlider(mixMic.level, v => { num.textContent = v; mixMic.level = v; clearTimeout(wait); wait = setTimeout(() => system("setMic", { level: v }).catch(err => sysNote(err.message)), 80); }, "Microphone level"), num);
      mixer.append(row);
    }
  }
}
function openMixer() {
  const open = mixer.hidden;
  toggleOverlay("#mixer", open);
  if (!open) return;
  copyDockGlass?.();
  // Under the speaker button
  const r = $("#tbVol").getBoundingClientRect();
  mixer.style.left = Math.max(8, Math.min(r.left + r.width / 2 - 170, innerWidth - 348)) + "px";
  drawMixer(true);
}
// The speaker in the top bar opens the mixer (instead of quick settings)
$("#tbVol").addEventListener("click", e => { e.stopImmediatePropagation(); openMixer(); }, true);
document.addEventListener("pointerdown", e => { if (!e.target.closest("#mixer, #tbVol, #menu")) mixer.hidden = true; });
// Quick settings' sound row gets a way in too
if ($("#qsVol")) {
  const more = html("button", "qs-mixer");
  more.title = "Each app's volume, speakers and microphone";
  setHTML(more, icon("sliders"));
  more.addEventListener("click", () => openMixer());
  $("#qsVol").append(more);
}
// New windows get their app's volume (the page asks for it itself when it starts; this covers tabs
// that already existed when the volume was changed)
windowHooks.push(w => { if (mixFactor(w.app.id) !== 1) setTimeout(() => sendAppVolume(w.app.id), 1500); });
