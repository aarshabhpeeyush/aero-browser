// ======================================================================================
// ===================================== CLOCK ===========================================
// ======================================================================================
// The Clock is its own icon, big and ticking: a glossy gel rim, a white dial under a glass dome,
// navy hands and an orange seconds hand. At night the dial goes dark and the marks glow.
// Plus a stopwatch and a timer. The gear opens a few simple choices:
//   Colour   the rim's gel (Aqua like the icon, Lime, Bubblegum, Sunset, Grape, Graphite)
//   Look     Day, Night, or the same as Aquaris (light or dark)
//   Numbers  all twelve, just 12 · 3 · 6 · 9, or none
//   Seconds  ticking, smooth, or no seconds hand
// It's drawn once (SVG); after that only the hands turn, so it stays light.

const CLOCK_RIMS = {
  aqua:     { name: "Aqua",      l: "#d6f1ff", m: "#68c3ff", d: "#1f7fe0", edge: "#155fae" },
  lime:     { name: "Lime",      l: "#ecffd0", m: "#8fe34a", d: "#3f9f12", edge: "#2f7a0c" },
  bubblegum:{ name: "Bubblegum", l: "#ffe0ee", m: "#ff8fbe", d: "#d93a74", edge: "#a8245a" },
  sunset:   { name: "Sunset",    l: "#ffeccc", m: "#ffb45e", d: "#e8650c", edge: "#b04a05" },
  grape:    { name: "Grape",     l: "#ebe4ff", m: "#a990ff", d: "#5f40dc", edge: "#4630a8" },
  graphite: { name: "Graphite",  l: "#e6ebf1", m: "#8a97ab", d: "#2f3a4a", edge: "#1b2230" }
};
DEFAULTS.aquarisClock = {};
const clockPrefs = () => {
  const S = { rim: "aqua", look: "system", numbers: "all", seconds: "tick", date: true, ...(settings.aquarisClock || {}) };
  if (!CLOCK_RIMS[S.rim]) S.rim = "aqua";
  if (!["all", "four", "none"].includes(S.numbers)) S.numbers = "all";
  if (!["tick", "smooth", "off"].includes(S.seconds)) S.seconds = "tick";
  return S;
};
const clockNight = S => S.look === "night" || (S.look === "system" && document.body.dataset.mode === "dark");

let clockSvgId = 0;
function clockDial(S, opts = {}) {
  const R = CLOCK_RIMS[S.rim], night = opts.night ?? clockNight(S), id = "ck" + ++clockSvgId;
  const mark = night ? "#8fd8ff" : "#0b4fae", ink = night ? "#e6f6ff" : "#0a2a5c";
  const glow = night ? `filter="url(#${id}g)"` : "";
  const P = (a, r) => [Math.sin(a * Math.PI / 180) * r, -Math.cos(a * Math.PI / 180) * r];
  let s = `<svg class="ck-svg" viewBox="-110 -110 220 220" preserveAspectRatio="xMidYMid meet"><defs>
    <radialGradient id="${id}r" cx=".5" cy=".62" r=".72"><stop offset="0" stop-color="${R.l}"/><stop offset=".55" stop-color="${R.m}"/><stop offset="1" stop-color="${R.d}"/></radialGradient>
    <radialGradient id="${id}f" cx=".5" cy=".4" r=".65"><stop offset="0" stop-color="${night ? "#1a2c48" : "#ffffff"}"/><stop offset=".8" stop-color="${night ? "#0e1a2e" : "#f3f8fd"}"/><stop offset="1" stop-color="${night ? "#08111f" : "#dde9f5"}"/></radialGradient>
    <linearGradient id="${id}h" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${night ? 0.35 : 0.85}"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
    <linearGradient id="${id}n" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${night ? "#cfe8ff" : "#0a2a5c"}"/><stop offset=".5" stop-color="${night ? "#ffffff" : "#2d5a96"}"/><stop offset="1" stop-color="${night ? "#a8cdec" : "#06203f"}"/></linearGradient>
    <filter id="${id}s" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#00163a" flood-opacity=".35"/></filter>
    <filter id="${id}k" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="1" dy="2" stdDeviation="1.2" flood-color="#00163a" flood-opacity=".35"/></filter>
    <filter id="${id}g" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    <clipPath id="${id}c"><circle r="100"/></clipPath>
  </defs>`;
  // the gel rim and the dial inside it
  s += `<circle r="100" fill="url(#${id}r)" filter="url(#${id}s)"/><circle r="100" fill="none" stroke="${R.edge}" stroke-width="2.2"/>`;
  s += `<circle r="79" fill="url(#${id}f)"/><circle r="79" fill="none" stroke="${R.edge}" stroke-opacity=".45" stroke-width="1.2"/>`;
  // minute and hour marks
  let ticks = "";
  for (let m = 0; m < 60; m++) {
    const hour = m % 5 === 0;
    const [x1, y1] = P(m * 6, hour ? 64 : 70), [x2, y2] = P(m * 6, 74);
    ticks += `<line x1="${x1.toFixed(2)}" y1="${y1.toFixed(2)}" x2="${x2.toFixed(2)}" y2="${y2.toFixed(2)}" stroke-width="${hour ? (m % 15 === 0 ? 4.2 : 2.8) : 1}" opacity="${hour ? 1 : 0.55}"/>`;
  }
  s += `<g stroke="${mark}" stroke-linecap="round" ${glow}>${ticks}</g>`;
  // numbers
  if (S.numbers !== "none") {
    let nums = "";
    for (let h = 1; h <= 12; h++) {
      if (S.numbers === "four" && h % 3) continue;
      const [x, y] = P(h * 30, 51);
      nums += `<text x="${x.toFixed(1)}" y="${(y + 5.6).toFixed(1)}" text-anchor="middle">${h}</text>`;
    }
    s += `<g font-family="'Segoe UI Variable Display','Segoe UI',system-ui,sans-serif" font-size="${S.numbers === "four" ? 19 : 15.5}" font-weight="600" fill="${ink}" ${glow}>${nums}</g>`;
  }
  if (S.date && !opts.mini) s += `<g class="ck-datebox"><rect x="-17" y="24" width="34" height="13" rx="6.5" fill="${night ? "#0b1626" : "#eaf3fb"}" stroke="${R.edge}" stroke-opacity=".5" stroke-width=".8"/><text class="ck-date" x="0" y="33.6" text-anchor="middle" font-family="'Segoe UI',system-ui,sans-serif" font-size="7.4" font-weight="700" letter-spacing=".6" fill="${ink}"></text></g>`;
  // hands: navy (light blue at night), rounded; the seconds hand orange, like the icon
  s += `<g class="ck-h" filter="url(#${id}k)"><rect x="-3.4" y="-40" width="6.8" height="48" rx="3.4" fill="url(#${id}n)"/></g>`;
  s += `<g class="ck-m" filter="url(#${id}k)"><rect x="-2.5" y="-62" width="5" height="70" rx="2.5" fill="url(#${id}n)"/></g>`;
  if (S.seconds !== "off") s += `<g class="ck-s" filter="url(#${id}k)"><rect x="-.8" y="-70" width="1.6" height="86" rx=".8" fill="#ff8a00"/><circle cy="12" r="2.6" fill="#ff8a00"/></g>`;
  s += `<circle r="4.6" fill="#ff8a00" stroke="#c25e00" stroke-width=".8"/><circle r="1.6" fill="#fff" opacity=".8"/>`;
  // the glass dome's shine over the top
  s += `<ellipse cx="0" cy="-58" rx="92" ry="46" fill="url(#${id}h)" clip-path="url(#${id}c)" pointer-events="none"/></svg>`;
  return s;
}
function clockSetHands(svg, t, S) {
  const sec = t.getSeconds() + (S.seconds === "smooth" ? t.getMilliseconds() / 1000 : 0), min = t.getMinutes() + sec / 60, hr = (t.getHours() % 12) + min / 60;
  svg.querySelector(".ck-h")?.setAttribute("transform", `rotate(${(hr * 30).toFixed(3)})`);
  svg.querySelector(".ck-m")?.setAttribute("transform", `rotate(${(min * 6).toFixed(3)})`);
  svg.querySelector(".ck-s")?.setAttribute("transform", `rotate(${(sec * 6).toFixed(3)})`);
}

function buildClock(page, win) {
  setHTML(page, `<div class="ck"><div class="ck-face"></div>
    <div class="ck-top"><div class="seg ck-tabs"><button data-t="clock" class="on">Clock</button><button data-t="stop">Stopwatch</button><button data-t="timer">Timer</button></div>
    <button class="ck-gear" title="Clock settings">${icon("gear")}</button></div>
    <div class="ck-count" hidden><b class="ck-big"></b><small class="ck-small"></small><div class="ck-ctl"></div></div>
    <div class="ck-sheet" hidden></div></div>`);
  let mode = "clock", swStart = 0, swRun = 0, swOn = false, tEnd = 0, tLeft = 5 * 60000, tOn = false;
  const ck = page.querySelector(".ck"), face = page.querySelector(".ck-face"), sheet = page.querySelector(".ck-sheet");
  const big = page.querySelector(".ck-big"), small = page.querySelector(".ck-small"), ctl = page.querySelector(".ck-ctl");
  let drawnAs = "";
  const draw = () => {
    const S = clockPrefs(), night = clockNight(S), key = JSON.stringify(S) + night;
    if (key === drawnAs) return;
    drawnAs = key;
    setHTML(face, clockDial(S, { night }));
    ck.classList.toggle("night", night);
    const R = CLOCK_RIMS[S.rim];
    ck.style.setProperty("--ck-l", R.l);
    ck.style.setProperty("--ck-m", R.m);
    ck.style.setProperty("--ck-d", R.d);
  };
  const keep = ch => { settings.aquarisClock = { ...clockPrefs(), ...ch }; store.set({ aquarisClock: settings.aquarisClock }); draw(); drawSheet(); tick(); };

  // ----- Settings: a small gel sheet -----
  function drawSheet() {
    const S = clockPrefs();
    sheet.textContent = "";
    sheet.append(html("b", "ck-sheet-h", "Clock"));
    const row = (label, node) => { const r = html("div", "ck-opt"); r.append(html("span", "", label), node); sheet.append(r); };
    const beads = html("div", "ck-beads");
    for (const [id, R] of Object.entries(CLOCK_RIMS)) {
      const b = html("button", "ck-bead" + (S.rim === id ? " on" : ""));
      b.title = R.name;
      b.style.setProperty("--l", R.l); b.style.setProperty("--m", R.m); b.style.setProperty("--d", R.d);
      b.addEventListener("click", () => keep({ rim: id }));
      beads.append(b);
    }
    row("Colour", beads);
    const seg = (key, opts) => {
      const g = html("div", "seg");
      for (const [v, l] of opts) { const b = html("button", S[key] === v ? "on" : "", l); b.addEventListener("click", () => keep({ [key]: v })); g.append(b); }
      return g;
    };
    row("Look", seg("look", [["day", "Day"], ["night", "Night"], ["system", "Like Aquaris"]]));
    row("Numbers", seg("numbers", [["all", "All"], ["four", "12 · 3 · 6 · 9"], ["none", "None"]]));
    row("Seconds", seg("seconds", [["tick", "Tick"], ["smooth", "Smooth"], ["off", "Off"]]));
    const cb = Object.assign(html("input", "mx-switch"), { type: "checkbox", checked: S.date });
    cb.addEventListener("change", () => keep({ date: cb.checked }));
    row("Show the date", cb);
    const done = html("button", "mx-btn primary ck-done", "Done");
    done.addEventListener("click", () => (sheet.hidden = true));
    sheet.append(done);
  }
  page.querySelector(".ck-gear").addEventListener("click", () => { drawSheet(); sheet.hidden = !sheet.hidden; });

  // ----- Stopwatch and timer -----
  const two = n => String(Math.floor(n)).padStart(2, "0");
  const dur = ms => `${two(ms / 60000)}:${two((ms / 1000) % 60)}${mode === "stop" ? "." + two((ms / 10) % 100) : ""}`;
  const button = (label, fn, primary) => { const b = html("button", "mx-btn" + (primary ? " primary" : ""), label); b.addEventListener("click", fn); ctl.append(b); };
  const controls = () => {
    ctl.textContent = "";
    if (mode === "stop") {
      button(swOn ? "Pause" : "Start", () => { if (swOn) { swRun += Date.now() - swStart; swOn = false; } else { swStart = Date.now(); swOn = true; } controls(); }, true);
      button("Reset", () => { swOn = false; swRun = 0; controls(); });
    }
    if (mode === "timer") {
      for (const m of [1, 5, 10, 25]) button(`${m} min`, () => { tOn = false; tLeft = m * 60000; controls(); });
      button(tOn ? "Pause" : "Start", () => { if (tOn) { tLeft = tEnd - Date.now(); tOn = false; } else { tEnd = Date.now() + tLeft; tOn = true; } controls(); }, true);
    }
  };
  const live = {
    name: "Timer", win,
    get on() { return tOn; }, get left() { return tOn ? tEnd - Date.now() : tLeft; },
    held: false,   // paused from the island (so it stays there)
    pause() { if (tOn) { tLeft = tEnd - Date.now(); tOn = false; this.held = true; } else if (tLeft > 0) { tEnd = Date.now() + tLeft; tOn = true; this.held = false; } controls(); },
    stop() { tOn = false; tLeft = 5 * 60000; this.held = false; controls(); }
  };
  clockTimers.add(live);

  const count = page.querySelector(".ck-count");
  const tick = () => {
    if (!wins.includes(win)) { clockTimers.delete(live); return clearInterval(timer); }
    const now = new Date(), S = clockPrefs();
    draw();   // (only redraws when a setting, or light/dark, changed)
    const svg = face.querySelector("svg");
    if (svg) {
      clockSetHands(svg, now, S);
      const d = svg.querySelector(".ck-date");
      if (d) d.textContent = now.toLocaleDateString([], { weekday: "short", day: "numeric" }).toUpperCase();
    }
    count.hidden = mode === "clock";
    ck.classList.toggle("counting", mode !== "clock");
    if (mode === "stop") { big.textContent = dur(swRun + (swOn ? Date.now() - swStart : 0)); small.textContent = ""; }
    if (mode === "timer") {
      let left = tOn ? tEnd - Date.now() : tLeft;
      if (tOn && left <= 0) { tOn = false; tLeft = 0; left = 0; controls(); restore(win); small.textContent = "Time's up!"; }
      big.textContent = dur(Math.max(0, left));
      if (left > 0) small.textContent = tOn ? "Counting down" : "";
    }
  };
  page.querySelector(".ck-tabs").addEventListener("click", e => {
    if (!e.target.dataset.t) return;
    mode = e.target.dataset.t;
    page.querySelectorAll(".ck-tabs button").forEach(b => b.classList.toggle("on", b === e.target));
    controls();
    tick();
  });
  // (smooth seconds need many frames a second)
  const timer = setInterval(tick, 40);
  tick();
}
