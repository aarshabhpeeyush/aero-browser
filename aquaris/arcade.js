// ======================================================================================
// ====================================== ARCADE ========================================
// ======================================================================================
// Six games made for Aquaris, all under the sea, inside the Games app (Arcade tab):
//   Bubble Pop   – pop rising bubbles. Same-colour bubbles that touch pop together; quick pops build
//                  a combo. Gold bubbles add time, bombs pop everything near them, frost slows the rest.
//   Drop Swap    – swap neighbouring drops to line up three or more. Four in a line makes a striped
//                  drop (clears its row or column), five makes a rainbow orb (clears a whole colour).
//   Memory Tides – find the pairs, in three sizes. You get a peek at the start.
//   Coral Break  – bounce a pearl off your paddle to break the coral; catch power-ups as they fall.
//   Sea Mines    – uncover the sea floor without touching a mine; the numbers say how many mines
//                  touch that square. Right-click (or hold) to put a buoy on a mine.
//   Drift        – hold to rise, let go to sink: steer a little submarine through a cave.
// Every game has a start card (how to play), sound you can turn off, and a finish card with
// 1 to 3 stars. Mouse, finger, trackpad, keyboard and the controller cursor all work.

DEFAULTS.aquarisArcade = {};            // best scores, and stars: { stars: { game: 0-3 } }
DEFAULTS.aquarisArcadeSound = true;
const arcadeBest = () => settings.aquarisArcade || {};
const setBest = (game, value, lowerIsBetter = false) => {
  const best = arcadeBest()[game];
  const better = best == null || (lowerIsBetter ? value < best : value > best);
  if (better) save({ aquarisArcade: { ...arcadeBest(), [game]: value } });
  return better;
};
const setStars = (game, n) => {
  const all = arcadeBest().stars || {};
  if (n > (all[game] || 0)) save({ aquarisArcade: { ...arcadeBest(), stars: { ...all, [game]: n } } });
};
const DROP_COLOURS = ["#1e9be8", "#3cc23c", "#ff5f6d", "#ffc233", "#a35cff", "#ff8a1f"];
const arcRand = (a, b) => a + Math.random() * (b - a);
const arcA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const arcSleep = ms => new Promise(r => setTimeout(r, ms));

// ----- Sound: tiny synthesised effects (nothing to download) -----
let arcAudio = null;
function arcSfx(kind, n = 0) {
  if (!settings.aquarisArcadeSound) return;
  try {
    arcAudio ??= new AudioContext();
    if (arcAudio.state === "suspended") arcAudio.resume();
    const A = arcAudio, t = A.currentTime, out = A.createGain();
    out.gain.value = 0.16;
    out.connect(A.destination);
    const tone = (f, at, len, type = "sine", vol = 1, to) => {
      const o = A.createOscillator(), g = A.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t + at);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + at + len);
      g.gain.setValueAtTime(0.0001, t + at);
      g.gain.exponentialRampToValueAtTime(vol, t + at + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
      o.connect(g).connect(out);
      o.start(t + at); o.stop(t + at + len + 0.03);
    };
    const noise = (at, len, freq, vol = 1, type = "lowpass") => {
      const b = A.createBuffer(1, Math.ceil(A.sampleRate * len), A.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain();
      s.buffer = b; f.type = type; f.frequency.value = freq;
      g.gain.setValueAtTime(vol, t + at); g.gain.exponentialRampToValueAtTime(0.0001, t + at + len);
      s.connect(f).connect(g).connect(out); s.start(t + at);
    };
    const note = semis => 523.25 * Math.pow(2, semis / 12);
    switch (kind) {
      case "pop": tone(420 * Math.pow(1.07, n), 0, 0.1, "sine", 0.9, 980 * Math.pow(1.07, n)); noise(0, 0.04, 3000, 0.25, "highpass"); break;
      case "match": [0, 4, 7].forEach((s, i) => tone(note(s + n), i * 0.045, 0.2, "triangle", 0.55)); break;
      case "big": [0, 4, 7, 12, 16].forEach((s, i) => tone(note(s), i * 0.06, 0.3, "triangle", 0.5)); break;
      case "win": [0, 4, 7, 12, 7, 12, 16, 19].forEach((s, i) => tone(note(s), i * 0.08, 0.32, "triangle", 0.45)); break;
      case "bad": tone(190, 0, 0.16, "square", 0.18, 110); break;
      case "flip": noise(0, 0.07, 2400, 0.5, "bandpass"); break;
      case "bounce": tone(330 + n * 20, 0, 0.06, "square", 0.16); break;
      case "brick": tone(note(n % 12), 0, 0.08, "triangle", 0.5); break;
      case "power": tone(500, 0, 0.28, "sine", 0.5, 1500); break;
      case "boom": noise(0, 0.6, 500, 1); tone(110, 0, 0.45, "sine", 0.9, 38); break;
      case "click": tone(1100, 0, 0.025, "square", 0.12); break;
      case "lose": [7, 4, 0, -5].forEach((s, i) => tone(note(s), i * 0.12, 0.3, "triangle", 0.4)); break;
    }
  } catch {}
}

// ----- Effects for the canvas games: sparks, rings, floating words and a shake -----
class ArcFx {
  constructor() { this.parts = []; this.rings = []; this.texts = []; this.shake = 0; }
  burst(x, y, colour, n = 12, speed = 170, size = 3.2) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = speed * arcRand(0.35, 1);
      this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 1, fade: arcRand(1.3, 2.4), colour, size: size * arcRand(0.6, 1.3) });
    }
  }
  ring(x, y, colour, from = 6, to = 46) { this.rings.push({ x, y, colour, from, to, life: 1 }); }
  text(x, y, str, colour = "#fff", size = 20) { this.texts.push({ x, y, str, colour, size, life: 1 }); }
  kick(n) { this.shake = Math.max(this.shake, n); }
  update(dt) {
    for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt; p.vx *= 1 - dt * 1.5; p.life -= dt * p.fade; }
    for (const r of this.rings) r.life -= dt * 2.6;
    for (const t of this.texts) { t.y -= 38 * dt; t.life -= dt * 0.9; }
    this.parts = this.parts.filter(p => p.life > 0);
    this.rings = this.rings.filter(r => r.life > 0);
    this.texts = this.texts.filter(t => t.life > 0);
    this.shake = Math.max(0, this.shake - dt * 30);
  }
  offset() { return this.shake ? [arcRand(-1, 1) * this.shake, arcRand(-1, 1) * this.shake] : [0, 0]; }
  draw(ctx) {
    for (const r of this.rings) {
      ctx.globalAlpha = Math.max(0, r.life);
      ctx.strokeStyle = r.colour; ctx.lineWidth = 3 * r.life + 0.5;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.to - (r.to - r.from) * r.life, 0, Math.PI * 2); ctx.stroke();
    }
    for (const p of this.parts) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.fillStyle = p.colour;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.5 + p.life * 0.5), 0, Math.PI * 2); ctx.fill();
    }
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const t of this.texts) {
      const pop = t.life > 0.85 ? 1 + (t.life - 0.85) * 3 : 1;
      ctx.globalAlpha = Math.max(0, Math.min(1, t.life * 1.6));
      ctx.font = `800 ${Math.round(t.size * pop)}px system-ui, "Segoe UI", sans-serif`;
      ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,20,50,0.55)"; ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.colour; ctx.fillText(t.str, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }
}

// ----- Drawing bits shared by the games and the cards -----
function glossyDrop(ctx, x, y, r, colour) {
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, r * 0.1, x, y, r);
  g.addColorStop(0, "#ffffff"); g.addColorStop(0.28, colour); g.addColorStop(1, colour);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath(); ctx.arc(x, y + r * 0.08, r, 0.15 * Math.PI, 0.85 * Math.PI); ctx.arc(x, y - r * 0.1, r * 0.92, 0.85 * Math.PI, 0.15 * Math.PI, true); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  ctx.beginPath(); ctx.ellipse(x - r * 0.28, y - r * 0.45, r * 0.4, r * 0.2, -0.45, 0, Math.PI * 2); ctx.fill();
}
function soapBubble(ctx, x, y, r, colour) {
  const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
  g.addColorStop(0, arcA(colour, 0.06)); g.addColorStop(0.72, arcA(colour, 0.3)); g.addColorStop(1, arcA(colour, 0.85));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(255,255,255,0.55)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,0.85)";
  ctx.beginPath(); ctx.ellipse(x - r * 0.35, y - r * 0.42, r * 0.28, r * 0.14, -0.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.45)";
  ctx.beginPath(); ctx.arc(x + r * 0.45, y + r * 0.4, r * 0.08, 0, Math.PI * 2); ctx.fill();
}
function roundRect(ctx, x, y, w, h, r) { w = Math.max(0, w); h = Math.max(0, h); ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }
function gelRect(ctx, x, y, w, h, r, colour, shine = 0.45) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = colour; ctx.fill();
  const lg = ctx.createLinearGradient(0, y, 0, y + h * 0.55);
  lg.addColorStop(0, `rgba(255,255,255,${shine})`); lg.addColorStop(1, "rgba(255,255,255,0.04)");
  roundRect(ctx, x + 2, y + 1.5, w - 4, h * 0.5, r * 0.8);
  ctx.fillStyle = lg; ctx.fill();
  roundRect(ctx, x, y, w, h, r);
  ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 1; ctx.stroke();
}
// The sea behind the games: deep water, slow light rays from the top and drifting specks
function seaBackdrop(ctx, W, H, t, top = "#0a6fb8", bottom = "#041a3a") {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 5; i++) {
    const x = ((i + 0.5) / 5) * W + Math.sin(t * 0.3 + i * 1.7) * W * 0.06, w = W * (0.05 + 0.03 * Math.sin(t * 0.5 + i));
    const rg = ctx.createLinearGradient(0, 0, 0, H * 0.85);
    rg.addColorStop(0, "rgba(160,220,255,0.10)"); rg.addColorStop(1, "rgba(160,220,255,0)");
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.moveTo(x - w * 0.4, 0); ctx.lineTo(x + w * 0.4, 0); ctx.lineTo(x + w * 1.8 + W * 0.05, H * 0.85); ctx.lineTo(x - w * 0.2 + W * 0.05, H * 0.85); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = "rgba(200,235,255,0.35)";
  for (let i = 0; i < 26; i++) {
    const x = (i * 97.3 + t * (6 + (i % 5))) % W, y = H - ((i * 53.7 + t * (10 + (i % 7) * 3)) % H);
    ctx.beginPath(); ctx.arc(x, y, 0.8 + (i % 3) * 0.6, 0, Math.PI * 2); ctx.fill();
  }
}
const starText = n => "★".repeat(n) + "☆".repeat(3 - n);

// ----- The Arcade's home -----
function buildArcade(page, win) {
  let artLoop = 0;
  const home = () => {
    page.dispatchEvent(new Event("arcade-stop"));
    cancelAnimationFrame(artLoop);
    const stars = Object.values(arcadeBest().stars || {}).reduce((a, b) => a + b, 0);
    setHTML(page, `<div class="ar-home">
      <header class="ar-hero"><div><h2>Arcade</h2></div>
        <div class="ar-starcount" title="Stars you've earned"><b>★ ${stars}</b><small>of ${ARC_GAMES.length * 3}</small></div></header>
      <div class="ar-cards"></div></div>`);
    const cards = page.querySelector(".ar-cards");
    for (const g of ARC_GAMES) {
      const b = html("button", "ar-card");
      b.dataset.g = g.id;
      const cv = html("canvas", "ar-art");
      const st = (arcadeBest().stars || {})[g.id] || 0;
      b.append(cv, html("b", "", g.name), html("span", "", g.blurb));
      const foot = html("small", "ar-card-foot");
      foot.append(html("i", "ar-card-stars" + (st ? " got" : ""), starText(st)), html("em", "", g.bestText()));
      b.append(foot);
      b.addEventListener("click", () => { cancelAnimationFrame(artLoop); arcSfx("click"); g.play(page, home); });
      cards.append(b);
      requestAnimationFrame(() => drawArt(cv, g, 0));
      // The picture moves while you point at it
      b.addEventListener("pointerenter", () => {
        cancelAnimationFrame(artLoop);
        const t0 = performance.now();
        const run = now => { drawArt(cv, g, (now - t0) / 1000); artLoop = requestAnimationFrame(run); };
        artLoop = requestAnimationFrame(run);
      });
      b.addEventListener("pointerleave", () => cancelAnimationFrame(artLoop));
    }
  };
  const drawArt = (cv, g, t) => {
    const r = cv.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    if (!r.width) return;
    if (cv.width !== Math.round(r.width * dpr)) { cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, r.width, r.height);
    g.art(ctx, r.width, r.height, t + 2);
  };
  win.stopGame = () => { cancelAnimationFrame(artLoop); page.dispatchEvent(new Event("arcade-stop")); };
  // The Start menu's Games corner opens one game straight away
  win.playArcade = id => { const g = ARC_GAMES.find(x => x.id === id); if (!g) return home(); cancelAnimationFrame(artLoop); g.play(page, home); };
  const wanted = typeof arcadeWanted !== "undefined" ? arcadeWanted : null;
  if (wanted) { arcadeWanted = null; win.playArcade(wanted); } else home();
}

// ----- The frame every game sits in -----
// A bar (Back, the name, the score chips, sound, restart) and the play area. It also gives each game
// a start card and a finish card, and a way to stop everything (timers, keys) when you leave.
function arcFrame(page, home, game, restart) {
  page.dispatchEvent(new Event("arcade-stop"));
  setHTML(page, `<div class="ar-game ar-g-${game.id}"><header class="ar-bar">
      <button class="ar-back" data-a="back">${icon("left")}<span>Arcade</span></button>
      <b class="ar-title">${game.name}</b><span class="ar-chips"></span>
      <button class="ar-ibtn" data-a="sound" title="Sound on or off">${icon(settings.aquarisArcadeSound ? "speaker" : "mute")}</button>
      <button class="ar-ibtn" data-a="again" title="Start again">${icon("reload")}</button></header>
    <div class="ar-area"></div></div>`);
  const ac = new AbortController();
  const f = { area: page.querySelector(".ar-area"), signal: ac.signal, alive: true };
  page.addEventListener("arcade-stop", () => { f.alive = false; ac.abort(); }, { once: true });
  page.querySelector('[data-a="back"]').addEventListener("click", home);
  page.querySelector('[data-a="again"]').addEventListener("click", () => restart(page, home));
  page.querySelector('[data-a="sound"]').addEventListener("click", e => {
    save({ aquarisArcadeSound: !settings.aquarisArcadeSound });
    setHTML(e.currentTarget, icon(settings.aquarisArcadeSound ? "speaker" : "mute"));
  });
  const chipBox = page.querySelector(".ar-chips");
  f.chips = list => {
    const key = list.map(x => x.join(":")).join("|");
    if (key === f.lastChips) return;
    f.lastChips = key;
    setHTML(chipBox, list.map(([label, value]) => `<span class="ar-chip"><small>${label}</small><b>${value}</b></span>`).join(""));
  };
  // The start card: how to play, an optional choice (like a size), and Play
  f.intro = (choices, start) => {
    const box = html("div", "ar-over ar-intro");
    const card = html("div", "ar-card-big");
    const art = html("canvas", "ar-art big");
    card.append(art, html("h3", "", game.name));
    const ul = html("ul", "ar-how");
    for (const line of game.how) ul.append(html("li", "", line));
    card.append(ul);
    let pick = choices?.value;
    if (choices) {
      const s = html("div", "seg ar-seg");
      for (const [v, label] of choices.list) {
        const b = html("button", v === pick ? "on" : "", label);
        b.addEventListener("click", () => { pick = v; s.querySelectorAll("button").forEach(x => x.classList.toggle("on", x === b)); arcSfx("click"); });
        s.append(b);
      }
      card.append(s);
    }
    const play = html("button", "ar-play", "Play");
    const go = () => { box.remove(); arcSfx("click"); start(pick); };
    play.addEventListener("click", go);
    addEventListener("keydown", e => { if (box.isConnected && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); go(); } }, { signal: f.signal });
    card.append(play);
    box.append(card);
    f.area.append(box);
    requestAnimationFrame(() => {
      const r = art.getBoundingClientRect(), dpr = devicePixelRatio || 1;
      art.width = r.width * dpr; art.height = r.height * dpr;
      const ctx = art.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      game.art(ctx, r.width, r.height, 3);
    });
    setTimeout(() => play.focus(), 50);
  };
  // The finish card
  f.over = ({ title, big, unit, newBest, best, stars = 0, note }) => {
    setStars(game.id, stars);
    arcSfx(stars ? "win" : "lose");
    const box = html("div", "ar-over ar-finish");
    const card = html("div", "ar-card-big");
    card.append(html("h3", "", title));
    const st = html("div", "ar-stars-big");
    for (let i = 0; i < 3; i++) { const s = html("i", i < stars ? "on" : "", "★"); s.style.animationDelay = (0.25 + i * 0.22) + "s"; st.append(s); }
    card.append(st);
    const num = html("div", "ar-big");
    num.append(html("b", "", String(big)), html("small", "", unit || ""));
    card.append(num);
    if (newBest) card.append(html("p", "ar-newbest", "New best!"));
    else if (best) card.append(html("p", "ar-bestline", best));
    if (note) card.append(html("p", "ar-bestline", note));
    const row = html("div", "ar-row");
    const again = html("button", "ar-play", "Play again"), back = html("button", "ar-ghost", "Arcade");
    again.addEventListener("click", () => restart(page, home));
    back.addEventListener("click", home);
    row.append(back, again);
    card.append(row);
    box.append(card);
    f.area.append(box);
    setTimeout(() => again.focus(), 50);
  };
  f.until = cond => new Promise(res => { const chk = () => { if (!f.alive) return; if (cond()) res(); else requestAnimationFrame(chk); }; chk(); });
  return f;
}
// A canvas that fills the play area (and keeps its size right)
function arcCanvas(f, onFit) {
  const canvas = html("canvas", "ar-canvas");
  f.area.prepend(canvas);
  const ctx = canvas.getContext("2d");
  const v = { canvas, ctx, W: 0, H: 0 };
  let ready = false;
  const fit = () => {
    const r = f.area.getBoundingClientRect(), dpr = devicePixelRatio || 1;
    v.W = r.width; v.H = r.height;
    canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (ready) onFit?.();
  };
  fit();
  // The game's own layout runs once the game has its canvas (straight after this), then on every resize
  queueMicrotask(() => { ready = true; onFit?.(); });
  const ro = new ResizeObserver(fit);
  ro.observe(f.area);
  f.signal.addEventListener("abort", () => ro.disconnect());
  v.pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  return v;
}
function arcLoop(f, step) {
  let last = performance.now();
  const run = now => {
    if (!f.alive) return;
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    step(dt, now / 1000);
    requestAnimationFrame(run);
  };
  requestAnimationFrame(run);
}

// ======================================================================================
// Bubble Pop
// ======================================================================================
function bubblePop(page, home) {
  const f = arcFrame(page, home, arcGame("bubble"), bubblePop);
  const v = arcCanvas(f);
  let t = 0;
  arcLoop(f, dt => { if (!f.started) { t += dt; seaBackdrop(v.ctx, v.W, v.H, t); } });
  f.intro(null, () => {
    f.started = true;
    const fx = new ArcFx(), K = () => Math.max(0.7, Math.min(1.4, Math.min(v.W, v.H) / 560));
    let bubbles = [], points = 0, left = 60, spawn = 0, combo = 0, comboT = 0, frost = 0, running = true, best = 0;
    const make = () => {
      const r = arcRand(17, 34) * K(), roll = Math.random();
      const kind = roll < 0.035 ? "gold" : roll < 0.065 ? "bomb" : roll < 0.09 ? "frost" : "plain";
      return { x: arcRand(r, v.W - r), y: v.H + r, r, vy: arcRand(70, 120) * K() + (60 - left) * 1.6, colour: DROP_COLOURS[Math.floor(Math.random() * 4)], kind, wob: Math.random() * 6, born: t };
    };
    const pop = b => {
      const chain = new Set([b]);
      if (b.kind === "bomb") { for (const o of bubbles) if (Math.hypot(o.x - b.x, o.y - b.y) < 140 * K()) chain.add(o); fx.kick(10); arcSfx("boom"); fx.ring(b.x, b.y, "#ffb340", 10, 140 * K()); }
      else if (b.kind === "plain") {
        const queue = [b];
        while (queue.length) {
          const c = queue.pop();
          for (const o of bubbles) if (!chain.has(o) && o.kind === "plain" && o.colour === c.colour && Math.hypot(o.x - c.x, o.y - c.y) < o.r + c.r + 8) { chain.add(o); queue.push(o); }
        }
      }
      if (b.kind === "gold") { left += 5; fx.text(b.x, b.y - b.r - 10, "+5 s", "#ffd84a", 22); arcSfx("power"); }
      if (b.kind === "frost") { frost = 4; fx.text(b.x, b.y - b.r - 10, "Slow!", "#bff1ff", 22); arcSfx("power"); }
      combo = comboT > 0 ? Math.min(8, combo + 1) : 1;
      comboT = 1.3;
      const gained = chain.size * chain.size * 10 * combo;
      points += gained;
      for (const c of chain) {
        const col = c.kind === "gold" ? "#ffd84a" : c.kind === "frost" ? "#bff1ff" : c.kind === "bomb" ? "#ffb340" : c.colour;
        fx.ring(c.x, c.y, col, c.r * 0.6, c.r * 1.6);
        fx.burst(c.x, c.y, col, 9, 150 * K());
      }
      fx.text(b.x, b.y, `+${gained}`, "#fff", 18 + Math.min(14, chain.size * 2));
      if (combo > 1) fx.text(b.x, b.y + 24, `Combo ×${combo}`, "#ffd84a", 15);
      if (b.kind !== "bomb") arcSfx("pop", combo + chain.size);
      bubbles = bubbles.filter(o => !chain.has(o));
    };
    // A few bubbles already on the way up when it starts
    for (let i = 0; i < 9; i++) { const b = make(); b.y = v.H * arcRand(0.35, 1.05); b.born = -1; if (b.kind !== "plain") b.kind = "plain"; bubbles.push(b); }
    v.canvas.addEventListener("pointerdown", e => {
      if (!running) return;
      const [x, y] = v.pos(e);
      const hit = [...bubbles].reverse().find(b => Math.hypot(b.x + Math.sin(b.wob) * 4 - x, b.y - y) < b.r + 6);
      if (hit) pop(hit);
      else if (combo) { combo = 0; comboT = 0; fx.text(x, y, "miss", "rgba(255,255,255,0.7)", 14); }
    }, { signal: f.signal });
    arcLoop(f, dt => {
      t += dt;
      const ctx = v.ctx, slow = frost > 0 ? 0.35 : 1;
      if (running) {
        left -= dt; spawn -= dt * slow; comboT -= dt; frost -= dt;
        if (comboT <= 0) combo = 0;
        if (spawn <= 0) { bubbles.push(make()); spawn = Math.max(0.14, 0.4 - (60 - left) * 0.0045); }
        for (const b of bubbles) { b.y -= b.vy * dt * slow; b.wob += dt * 2; }
        if (bubbles.some(b => b.y < -b.r && b.kind === "plain")) combo = 0;
        bubbles = bubbles.filter(b => b.y > -b.r);
        if (left <= 0) {
          running = false;
          const stars = points >= 6000 ? 3 : points >= 3000 ? 2 : points >= 1200 ? 1 : 0;
          best = arcadeBest().bubble;
          const isBest = setBest("bubble", points);
          setTimeout(() => f.over({ title: "Time's up!", big: points, unit: "points", newBest: isBest, best: best != null ? `Best: ${best}` : "", stars }), 400);
        }
      }
      fx.update(dt);
      const [sx, sy] = fx.offset();
      ctx.save(); ctx.translate(sx, sy);
      seaBackdrop(ctx, v.W, v.H, t);
      for (const b of bubbles) {
        const x = b.x + Math.sin(b.wob) * 4, grow = Math.min(1, (t - b.born) * 4);
        if (b.kind === "plain") soapBubble(ctx, x, b.y, b.r * grow, b.colour);
        else if (b.kind === "gold") { soapBubble(ctx, x, b.y, b.r, "#ffc233"); ctx.fillStyle = "#fff6c8"; ctx.font = `800 ${Math.round(b.r * 0.7)}px system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("+5", x, b.y + 1); }
        else if (b.kind === "frost") {
          soapBubble(ctx, x, b.y, b.r, "#7fdcff");
          ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 2;
          for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + t; ctx.beginPath(); ctx.moveTo(x - Math.cos(a) * b.r * 0.5, b.y - Math.sin(a) * b.r * 0.5); ctx.lineTo(x + Math.cos(a) * b.r * 0.5, b.y + Math.sin(a) * b.r * 0.5); ctx.stroke(); }
        } else {
          glossyDrop(ctx, x, b.y, b.r * 0.85, "#2b2f3a");
          ctx.strokeStyle = "#c98a3a"; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.moveTo(x + b.r * 0.4, b.y - b.r * 0.6); ctx.quadraticCurveTo(x + b.r * 0.8, b.y - b.r * 1.1, x + b.r * 0.55, b.y - b.r * 1.25); ctx.stroke();
          ctx.fillStyle = Math.sin(t * 30) > 0 ? "#ffde59" : "#ff7a1a";
          ctx.beginPath(); ctx.arc(x + b.r * 0.55, b.y - b.r * 1.25, 3.5, 0, Math.PI * 2); ctx.fill();
        }
      }
      fx.draw(ctx);
      ctx.restore();
      if (frost > 0) { ctx.fillStyle = `rgba(190,240,255,${Math.min(0.18, frost * 0.08)})`; ctx.fillRect(0, 0, v.W, v.H); }
      // Time left, as a bar along the top
      ctx.fillStyle = "rgba(255,255,255,0.15)"; ctx.fillRect(0, 0, v.W, 5);
      ctx.fillStyle = left < 10 ? "#ff5f6d" : "#7fe3ff"; ctx.fillRect(0, 0, v.W * Math.max(0, Math.min(1, left / 60)), 5);
      f.chips([["Points", points], ["Time", Math.max(0, Math.ceil(left)) + " s"], ["Combo", combo > 1 ? "×" + combo : "—"]]);
    });
  });
}

// ======================================================================================
// Drop Swap
// ======================================================================================
function dropSwap(page, home) {
  const f = arcFrame(page, home, arcGame("swap"), dropSwap);
  f.intro(null, () => {
    const N = 8, KINDS = 6, fx = new ArcFx();
    let S = 40, ox = 0, oy = 0, t = 0;
    const v = arcCanvas(f, () => { S = Math.floor(Math.min(v.W - 24, v.H - 24) / N); ox = Math.round((v.W - S * N) / 2); oy = Math.round((v.H - S * N) / 2); });
    let grid = [], points = 0, moves = 25, busy = false, pick = null, idle = 0, hint = null, over = false;
    const rnd = () => Math.floor(Math.random() * KINDS);
    const tile = (k, r, c, fromY) => ({ k, sp: null, x: c, y: fromY ?? r, vy: 0, s: 1, die: 0, squash: 0 });
    for (let r = 0; r < N; r++) {
      grid[r] = [];
      for (let c = 0; c < N; c++) {
        let k;
        do k = rnd(); while ((c >= 2 && grid[r][c - 1].k === k && grid[r][c - 2].k === k) || (r >= 2 && grid[r - 1][c].k === k && grid[r - 2][c].k === k));
        grid[r][c] = tile(k, r, c, r - N - 1 - Math.random());
      }
    }
    busy = true;
    const kindAt = (r, c) => grid[r]?.[c]?.k;
    // Lines of three or more, each with its cells and its direction
    const runs = () => {
      const out = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N;) {
        const k = kindAt(r, c); let e = c + 1;
        while (e < N && k >= 0 && kindAt(r, e) === k) e++;
        if (k >= 0 && e - c >= 3) out.push({ dir: "row", cells: Array.from({ length: e - c }, (_, i) => [r, c + i]) });
        c = e;
      }
      for (let c = 0; c < N; c++) for (let r = 0; r < N;) {
        const k = kindAt(r, c); let e = r + 1;
        while (e < N && k >= 0 && kindAt(e, c) === k) e++;
        if (k >= 0 && e - r >= 3) out.push({ dir: "col", cells: Array.from({ length: e - r }, (_, i) => [r + i, c]) });
        r = e;
      }
      return out;
    };
    const swapCells = (a, b) => { const x = grid[a[0]][a[1]]; grid[a[0]][a[1]] = grid[b[0]][b[1]]; grid[b[0]][b[1]] = x; };
    // A swap that does something (for hints, and to know when to shuffle)
    const findMove = () => {
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of [[0, 1], [1, 0]]) {
        const b = [r + dr, c + dc];
        if (b[0] >= N || b[1] >= N) continue;
        if (grid[r][c].sp === "orb" || grid[b[0]][b[1]].sp === "orb") return [[r, c], b];
        swapCells([r, c], b);
        const ok = runs().length > 0;
        swapCells([r, c], b);
        if (ok) return [[r, c], b];
      }
      return null;
    };
    const settled = () => grid.every((row, r) => row.every((tl, c) => !tl || (Math.abs(tl.x - c) < 0.02 && Math.abs(tl.y - r) < 0.02 && !tl.dying)));
    // Specials inside what's being cleared go off too (stripes clear their line, orbs a colour)
    const expand = clear => {
      const done = new Set();
      let grew = true;
      while (grew) {
        grew = false;
        for (const i of [...clear]) {
          if (done.has(i)) continue;
          done.add(i);
          const r = Math.floor(i / N), c = i % N, tl = grid[r][c];
          if (!tl?.sp) continue;
          const add = j => { if (!clear.has(j)) { clear.add(j); grew = true; } };
          if (tl.sp === "row") { for (let cc = 0; cc < N; cc++) add(r * N + cc); fx.ring(ox + (c + 0.5) * S, oy + (r + 0.5) * S, "#fff", 4, S * N * 0.6); }
          if (tl.sp === "col") { for (let rr = 0; rr < N; rr++) add(rr * N + c); fx.ring(ox + (c + 0.5) * S, oy + (r + 0.5) * S, "#fff", 4, S * N * 0.6); }
          if (tl.sp === "orb") { const k = rnd(); for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) if (grid[rr][cc]?.k === k) add(rr * N + cc); }
        }
      }
    };
    let cascade = 0;
    const burst = async clear => {
      const gained = clear.size * 10 * Math.max(1, cascade);
      points += gained;
      let cx = 0, cy = 0;
      for (const i of clear) {
        const r = Math.floor(i / N), c = i % N, tl = grid[r][c];
        if (!tl) continue;
        tl.die = 1; tl.dying = true;
        const x = ox + (c + 0.5) * S, y = oy + (r + 0.5) * S;
        cx += x; cy += y;
        fx.burst(x, y, tl.k >= 0 ? DROP_COLOURS[tl.k] : "#fff", 7, S * 3);
      }
      fx.text(cx / clear.size, cy / clear.size, `+${gained}`, "#fff", 20 + Math.min(16, clear.size));
      if (clear.size >= 10) fx.kick(6);
      arcSfx("match", (cascade - 1) * 2);
      await f.until(() => [...clear].every(i => { const tl = grid[Math.floor(i / N)][i % N]; return !tl || tl.die <= 0.05; }));
      // (the cells are emptied straight after)
      for (const i of clear) grid[Math.floor(i / N)][i % N] = null;
    };
    const fall = async () => {
      for (let c = 0; c < N; c++) {
        const col = [];
        for (let r = N - 1; r >= 0; r--) if (grid[r][c]) col.push(grid[r][c]);
        let fresh = 0;
        for (let r = N - 1, i = 0; r >= 0; r--, i++) {
          if (i < col.length) grid[r][c] = col[i];
          else { fresh++; grid[r][c] = tile(rnd(), r, c, -fresh - 0.3); }
        }
      }
      await f.until(settled);
    };
    const resolve = async swapAt => {
      cascade = 0;
      for (let rs = runs(); rs.length; rs = runs()) {
        cascade++;
        const clear = new Set(), make = [];
        for (const run of rs) {
          for (const [r, c] of run.cells) clear.add(r * N + c);
          if (run.cells.length >= 4) {
            const at = run.cells.find(([r, c]) => swapAt?.some(([a, b]) => a === r && b === c)) || run.cells[Math.floor(run.cells.length / 2)];
            if (!make.some(m => m.at[0] === at[0] && m.at[1] === at[1])) make.push({ at, sp: run.cells.length >= 5 ? "orb" : run.dir === "row" ? "row" : "col" });
          }
        }
        for (const m of make) clear.delete(m.at[0] * N + m.at[1]);
        expand(clear);
        for (const m of make) clear.delete(m.at[0] * N + m.at[1]);
        await burst(clear);
        for (const m of make) {
          const tl = grid[m.at[0]][m.at[1]];
          if (!tl) continue;
          tl.sp = m.sp; if (m.sp === "orb") tl.k = -1;
          tl.s = 1.5;
          fx.ring(ox + (m.at[1] + 0.5) * S, oy + (m.at[0] + 0.5) * S, "#fff", 4, S);
          arcSfx("power");
        }
        await fall();
        swapAt = null;
      }
      if (cascade >= 3) { fx.text(v.W / 2, oy + S * N / 2, cascade >= 5 ? "Tidal wave!" : "Splash!", "#ffd84a", 34); arcSfx("big"); fx.kick(5); }
    };
    const shuffle = async () => {
      fx.text(v.W / 2, v.H / 2, "No moves: shuffling", "#fff", 22);
      do {
        const all = grid.flat();
        for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) grid[r][c] = all[r * N + c];
      } while (runs().length || !findMove());
      await f.until(settled);
    };
    const finish = () => {
      over = true;
      const stars = points >= 9000 ? 3 : points >= 5000 ? 2 : points >= 2500 ? 1 : 0;
      const best = arcadeBest().swap, isBest = setBest("swap", points);
      setTimeout(() => f.over({ title: "Out of moves", big: points, unit: "points", newBest: isBest, best: best != null ? `Best: ${best}` : "", stars }), 500);
    };
    const swap = async (a, b) => {
      busy = true; hint = null; idle = 0;
      const A = grid[a[0]][a[1]], B = grid[b[0]][b[1]];
      swapCells(a, b);
      arcSfx("flip");
      await f.until(settled);
      if (A.sp === "orb" || B.sp === "orb") {
        moves--; cascade = 1;
        const clear = new Set([a[0] * N + a[1], b[0] * N + b[1]]);
        const other = A.sp === "orb" ? B : A, both = A.sp === "orb" && B.sp === "orb";
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (both || grid[r][c].k === other.k) clear.add(r * N + c);
        fx.ring(ox + (b[1] + 0.5) * S, oy + (b[0] + 0.5) * S, "#fff", 6, S * N); fx.kick(8); arcSfx("big");
        expand(clear);
        await burst(clear);
        await fall();
        await resolve(null);
      } else if (!runs().length) {
        arcSfx("bad");
        swapCells(a, b);
        await f.until(settled);
        busy = false;
        return;
      } else {
        moves--;
        await resolve([a, b]);
      }
      if (!findMove()) await shuffle();
      busy = false;
      if (moves <= 0) finish();
    };
    f.until(() => settled()).then(() => { busy = false; });
    let downAt = null;
    const cellAt = e => { const [x, y] = v.pos(e); const c = Math.floor((x - ox) / S), r = Math.floor((y - oy) / S); return r >= 0 && r < N && c >= 0 && c < N ? [r, c] : null; };
    v.canvas.addEventListener("pointerdown", e => {
      if (busy || over) return;
      const at = cellAt(e);
      if (!at) return;
      idle = 0; hint = null;
      if (pick && Math.abs(pick[0] - at[0]) + Math.abs(pick[1] - at[1]) === 1) { const a = pick; pick = null; swap(a, at); return; }
      pick = at;
      downAt = { at, x: e.clientX, y: e.clientY };
      arcSfx("click");
    }, { signal: f.signal });
    v.canvas.addEventListener("pointermove", e => {
      if (!downAt || busy) return;
      const dx = e.clientX - downAt.x, dy = e.clientY - downAt.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < S * 0.4) return;
      const from = downAt.at, to = Math.abs(dx) > Math.abs(dy) ? [from[0], from[1] + Math.sign(dx)] : [from[0] + Math.sign(dy), from[1]];
      downAt = null; pick = null;
      if (to[0] >= 0 && to[0] < N && to[1] >= 0 && to[1] < N) swap(from, to);
    }, { signal: f.signal });
    addEventListener("pointerup", () => (downAt = null), { signal: f.signal });
    const drawTile = (ctx, tl, x, y, r) => {
      if (tl.sp === "orb") {
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.5);
        const g = ctx.createConicGradient(0, 0, 0);
        DROP_COLOURS.forEach((c, i) => g.addColorStop(i / DROP_COLOURS.length, c)); g.addColorStop(1, DROP_COLOURS[0]);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        ctx.fillStyle = "rgba(255,255,255,0.65)"; ctx.beginPath(); ctx.ellipse(x - r * 0.28, y - r * 0.42, r * 0.4, r * 0.2, -0.45, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.8)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
        return;
      }
      glossyDrop(ctx, x, y, r, DROP_COLOURS[tl.k]);
      if (tl.sp === "row" || tl.sp === "col") {
        ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.clip();
        ctx.fillStyle = "rgba(255,255,255,0.75)";
        for (let i = -1; i <= 1; i++) tl.sp === "row" ? ctx.fillRect(x - r, y + i * r * 0.5 - r * 0.09, r * 2, r * 0.18) : ctx.fillRect(x + i * r * 0.5 - r * 0.09, y - r, r * 0.18, r * 2);
        ctx.restore();
      }
    };
    arcLoop(f, dt => {
      t += dt;
      if (!busy && !over) { idle += dt; if (idle > 6 && !hint) hint = findMove(); }
      // Tiles move to where they belong: falling ones with gravity, swapped ones gliding
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const tl = grid[r][c];
        if (!tl) continue;
        if (tl.dying) tl.die = Math.max(0, tl.die - dt * 5.5);
        if (tl.y < r - 0.01) { tl.vy += 42 * dt; tl.y = Math.min(r, tl.y + tl.vy * dt); if (tl.y >= r) { tl.vy = 0; tl.squash = 1; } }
        else { tl.y += (r - tl.y) * Math.min(1, dt * 16); tl.vy = 0; }
        tl.x += (c - tl.x) * Math.min(1, dt * 16);
        if (Math.abs(tl.x - c) < 0.02) tl.x = c;
        if (Math.abs(tl.y - r) < 0.02) tl.y = r;
        tl.s += (1 - tl.s) * Math.min(1, dt * 8);
        tl.squash = Math.max(0, tl.squash - dt * 6);
      }
      fx.update(dt);
      const ctx = v.ctx, [sx, sy] = fx.offset();
      seaBackdrop(ctx, v.W, v.H, t, "#0d4f8a", "#071a33");
      ctx.save(); ctx.translate(sx, sy);
      // The board: a glass tray with a checked floor
      roundRect(ctx, ox - 8, oy - 8, S * N + 16, S * N + 16, 16);
      ctx.fillStyle = "rgba(255,255,255,0.10)"; ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.25)"; ctx.lineWidth = 1.5; ctx.stroke();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if ((r + c) % 2) { ctx.fillStyle = "rgba(255,255,255,0.05)"; ctx.fillRect(ox + c * S, oy + r * S, S, S); }
      ctx.save();
      ctx.beginPath(); ctx.rect(ox - 8, oy - 8, S * N + 16, S * N + 16); ctx.clip();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const tl = grid[r][c];
        if (!tl) continue;
        let x = ox + (tl.x + 0.5) * S, y = oy + (tl.y + 0.5) * S, rad = S * 0.39 * tl.s * (tl.dying ? tl.die : 1);
        if (hint && hint.some(([a, b]) => a === r && b === c)) x += Math.sin(t * 18) * 3;
        if (pick && pick[0] === r && pick[1] === c) {
          ctx.fillStyle = `rgba(255,255,255,${0.22 + Math.sin(t * 6) * 0.08})`;
          roundRect(ctx, ox + c * S + 3, oy + r * S + 3, S - 6, S - 6, 10); ctx.fill();
          rad *= 1.08;
        }
        if (rad <= 0.5) continue;
        ctx.save();
        ctx.translate(x, y); ctx.scale(1 + tl.squash * 0.12, 1 - tl.squash * 0.12); ctx.translate(-x, -y);
        drawTile(ctx, tl, x, y, rad);
        ctx.restore();
      }
      ctx.restore();
      fx.draw(ctx);
      ctx.restore();
      const stars = points >= 9000 ? 3 : points >= 5000 ? 2 : points >= 2500 ? 1 : 0;
      f.chips([["Points", points], ["Moves", moves], ["Stars", starText(stars)]]);
    });
  });
}

// ======================================================================================
// Memory Tides
// ======================================================================================
const MEM_LEVELS = { easy: { pairs: 6, cols: 4, name: "Easy" }, normal: { pairs: 8, cols: 4, name: "Normal" }, hard: { pairs: 12, cols: 6, name: "Hard" } };
const MEM_SYMBOLS = ["star", "heart", "music", "game", "camera", "cloud", "globe", "moon", "sun", "plane", "book", "brush"];
const MEM_COLOURS = ["#1e9be8", "#3cc23c", "#ff5f6d", "#ffc233", "#a35cff", "#ff8a1f", "#14b8a6", "#ec4899", "#6366f1", "#84cc16", "#0ea5e9", "#f43f5e"];
function memoryTides(page, home) {
  const f = arcFrame(page, home, arcGame("memory"), memoryTides);
  f.intro({ value: settings.aquarisArcade?.memLevel || "normal", list: Object.entries(MEM_LEVELS).map(([id, l]) => [id, `${l.name} · ${l.pairs} pairs`]) }, level => {
    save({ aquarisArcade: { ...arcadeBest(), memLevel: level } });
    const L = MEM_LEVELS[level], key = level === "normal" ? "memory" : "memory-" + level;
    const picks = MEM_SYMBOLS.slice(0, L.pairs);
    const deck = [...picks, ...picks].map(s => ({ s, colour: MEM_COLOURS[MEM_SYMBOLS.indexOf(s)] })).sort(() => Math.random() - 0.5);
    const board = html("div", "mem-board");
    board.style.setProperty("--cols", L.cols);
    board.style.setProperty("--rows", Math.ceil(deck.length / L.cols));
    f.area.append(board);
    const say = html("div", "mem-say");
    f.area.append(say);
    let open = [], found = 0, moves = 0, busy = true, streak = 0, t0 = 0, timer = 0;
    const show = () => f.chips([["Moves", moves], ["Pairs", `${found} of ${L.pairs}`], ["Time", t0 ? Math.round((Date.now() - t0) / 1000) + " s" : "0 s"]]);
    timer = setInterval(() => { if (f.alive) show(); else clearInterval(timer); }, 500);
    const shout = (text, colour) => { say.textContent = text; say.style.color = colour || ""; say.classList.remove("go"); void say.offsetWidth; say.classList.add("go"); };
    const buttons = deck.map((card, i) => {
      const b = html("button", "mem-card up");
      b.style.setProperty("--c", card.colour);
      b.style.animationDelay = (i * 0.025) + "s";
      setHTML(b, `<span class="mem-back"><i></i></span><span class="mem-face"><span class="mem-gem">${icon(card.s)}</span></span>`);
      b.addEventListener("click", () => {
        if (busy || b.classList.contains("up") || b.classList.contains("done")) return;
        if (!t0) t0 = Date.now();
        b.classList.add("up");
        arcSfx("flip");
        open.push([b, card]);
        if (open.length < 2) return;
        moves++;
        const [[b1, c1], [b2, c2]] = open;
        open = [];
        if (c1.s === c2.s) {
          streak++;
          setTimeout(() => { b1.classList.add("done"); b2.classList.add("done"); arcSfx("match", streak * 2); }, 220);
          found++;
          if (streak >= 2) shout(`Streak ×${streak}!`, "#ffd84a");
          if (found === L.pairs) {
            busy = true;
            clearInterval(timer);
            const secs = Math.round((Date.now() - t0) / 1000);
            const stars = moves <= L.pairs + 2 ? 3 : moves <= Math.round(L.pairs * 1.7) ? 2 : 1;
            const best = arcadeBest()[key], isBest = setBest(key, moves, true);
            setTimeout(() => f.over({ title: "All pairs found!", big: moves, unit: "moves", newBest: isBest, best: best != null ? `Best: ${best} moves` : "", stars, note: `${L.name} · ${secs} s` }), 900);
          }
        } else {
          streak = 0;
          busy = true;
          setTimeout(() => { b1.classList.add("shake"); b2.classList.add("shake"); arcSfx("bad"); }, 380);
          setTimeout(() => { b1.classList.remove("up", "shake"); b2.classList.remove("up", "shake"); busy = false; }, 900);
        }
        show();
      });
      board.append(b);
      return b;
    });
    show();
    // A quick peek at every card, then they turn over
    shout("Remember them!");
    setTimeout(() => {
      if (!f.alive) return;
      buttons.forEach((b, i) => setTimeout(() => b.classList.remove("up"), i * 18));
      arcSfx("flip");
      setTimeout(() => { busy = false; }, buttons.length * 18 + 300);
    }, 900 + L.pairs * 120);
  });
}

// ======================================================================================
// Coral Break
// ======================================================================================
const CORAL_LEVELS = [
  ["............", "111111111111", "111111111111", "222222222222", "111111111111"],
  [".....11.....", "....1221....", "...123321...", "..12333321..", ".1222222221.", "111111111111"],
  ["3.3.3.3.3.3.", ".2.2.2.2.2.2", "1.1.1.1.1.1.", ".1.1.1.1.1.1", "222222222222", "111111111111"],
  ["..11....11..", ".1221..1221.", "122221122221", "122222222221", ".1222222221.", "..12222221..", "...122221...", "....1221...."],
  ["333333333333", "3..........3", "3.22222222.3", "3.21111112.3", "3.22222222.3", "3..........3", "111111111111"]
];
const CORAL_COLOURS = ["#ff7a8a", "#ff9f43", "#ffd166", "#5ee0a0", "#4cc9f0"];
function coralBreak(page, home) {
  const f = arcFrame(page, home, arcGame("coral"), coralBreak);
  f.intro(null, () => {
    const fx = new ArcFx();
    let t = 0, level = 0, lives = 3, points = 0, bricks = [], balls = [], drops = [], wide = 0, slow = 0, keys = {}, aim = null, held = true, running = true, BW = 0, BH = 0, top = 0;
    const P = { w: 110, h: 16, x: 0, y: 0 };
    const v = arcCanvas(f, () => layout());
    const K = () => Math.max(0.75, Math.min(1.5, v.H / 560));
    const baseSpeed = () => (330 + level * 25) * K();
    function layout() {
      const cols = 12, pad = 6;
      BW = (Math.min(v.W, 900) - 40 - pad * (cols - 1)) / cols; BH = Math.max(14, Math.min(26, v.H * 0.04));
      top = Math.max(40, v.H * 0.1);
      const left = (v.W - (BW * cols + pad * (cols - 1))) / 2;
      for (const b of bricks) { b.x = left + b.c * (BW + pad); b.y = top + b.r * (BH + pad); b.w = BW; b.h = BH; }
      P.y = v.H - 34; P.h = 14 * K();
      if (!P.x) P.x = v.W / 2;
    }
    const loadLevel = () => {
      const map = CORAL_LEVELS[level % CORAL_LEVELS.length], extra = Math.floor(level / CORAL_LEVELS.length);
      bricks = [];
      map.forEach((row, r) => [...row].forEach((ch, c) => { if (ch !== ".") { const hp = Math.min(3, +ch + extra); bricks.push({ r, c, hp, max: hp, hue: CORAL_COLOURS[(r + c) % CORAL_COLOURS.length], hit: 0 }); } }));
      layout();
      resetBall();
    };
    const resetBall = () => { held = true; balls = [{ x: P.x, y: P.y - 12, vx: 0, vy: 0, r: 7 * K(), trail: [] }]; };
    const launch = () => {
      if (!held || !running) return;
      held = false;
      const a = arcRand(-0.5, 0.5) - Math.PI / 2, s = baseSpeed();
      balls[0].vx = Math.cos(a) * s; balls[0].vy = Math.sin(a) * s;
      arcSfx("bounce", 4);
    };
    v.canvas.addEventListener("pointermove", e => { aim = v.pos(e)[0]; }, { signal: f.signal });
    v.canvas.addEventListener("pointerdown", e => { aim = v.pos(e)[0]; launch(); }, { signal: f.signal });
    addEventListener("keydown", e => { keys[e.key] = true; if (e.key === " " || e.key === "ArrowUp") { e.preventDefault(); launch(); } }, { signal: f.signal });
    addEventListener("keyup", e => { keys[e.key] = false; }, { signal: f.signal });
    loadLevel();
    const POWERS = { wide: ["#3cc23c", "↔"], multi: ["#a35cff", "×3"], slow: ["#1e9be8", "≈"], life: ["#ff5f6d", "♥"] };
    const end = () => {
      running = false;
      const stars = points >= 8000 ? 3 : points >= 4000 ? 2 : points >= 1500 ? 1 : 0;
      const best = arcadeBest().coral, isBest = setBest("coral", points);
      setTimeout(() => f.over({ title: "Out of pearls", big: points, unit: "points", newBest: isBest, best: best != null ? `Best: ${best}` : "", stars, note: `Reached level ${level + 1}` }), 500);
    };
    arcLoop(f, dt => {
      t += dt; wide -= dt; slow -= dt;
      const pw = P.w * K() * (wide > 0 ? 1.55 : 1);
      if (keys.ArrowLeft || keys.a) aim = (aim ?? P.x) - 700 * dt;
      if (keys.ArrowRight || keys.d) aim = (aim ?? P.x) + 700 * dt;
      if (aim != null) { aim = Math.max(pw / 2, Math.min(v.W - pw / 2, aim)); P.x += (aim - P.x) * Math.min(1, dt * 22); }
      if (running) {
        if (held) { balls[0].x = P.x; balls[0].y = P.y - balls[0].r - P.h / 2; }
        const speedK = slow > 0 ? 0.65 : 1;
        for (const b of balls) {
          if (held) break;
          const steps = 3;
          for (let s = 0; s < steps; s++) {
            b.x += b.vx * dt * speedK / steps; b.y += b.vy * dt * speedK / steps;
            if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); arcSfx("bounce"); }
            if (b.x > v.W - b.r) { b.x = v.W - b.r; b.vx = -Math.abs(b.vx); arcSfx("bounce"); }
            if (b.y < b.r) { b.y = b.r; b.vy = Math.abs(b.vy); arcSfx("bounce"); }
            // The paddle: where it hits sets the angle
            if (b.vy > 0 && b.y + b.r >= P.y - P.h / 2 && b.y - b.r <= P.y + P.h / 2 && Math.abs(b.x - P.x) <= pw / 2 + b.r) {
              const hitAt = (b.x - P.x) / (pw / 2), sp = Math.min(Math.hypot(b.vx, b.vy) * 1.015, baseSpeed() * 1.6), a = -Math.PI / 2 + hitAt * 1.05;
              b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.y = P.y - P.h / 2 - b.r;
              arcSfx("bounce", 8); fx.burst(b.x, b.y, "#bff1ff", 5, 90);
            }
            for (const br of bricks) {
              if (br.hp <= 0) continue;
              const nx = Math.max(br.x, Math.min(b.x, br.x + br.w)), ny = Math.max(br.y, Math.min(b.y, br.y + br.h));
              if (Math.hypot(b.x - nx, b.y - ny) > b.r) continue;
              const ox = Math.min(b.x + b.r - br.x, br.x + br.w - (b.x - b.r)), oy = Math.min(b.y + b.r - br.y, br.y + br.h - (b.y - b.r));
              if (ox < oy) b.vx = b.x < br.x + br.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx); else b.vy = b.y < br.y + br.h / 2 ? -Math.abs(b.vy) : Math.abs(b.vy);
              br.hp--; br.hit = 1;
              points += 10 * br.max;
              arcSfx("brick", br.r * 2 + br.c);
              if (br.hp <= 0) {
                fx.burst(br.x + br.w / 2, br.y + br.h / 2, br.hue, 12, 200);
                fx.text(br.x + br.w / 2, br.y, `+${10 * br.max}`, "#fff", 15);
                if (Math.random() < 0.12) { const kinds = Object.keys(POWERS).filter(k => k !== "life" || Math.random() < 0.3); drops.push({ kind: kinds[Math.floor(Math.random() * kinds.length)], x: br.x + br.w / 2, y: br.y + br.h / 2 }); }
              }
              break;
            }
          }
          b.trail.push([b.x, b.y]); if (b.trail.length > 8) b.trail.shift();
        }
        balls = balls.filter(b => b.y < v.H + 30);
        if (!balls.length) {
          lives--; fx.kick(8); arcSfx("bad");
          if (lives <= 0) end(); else resetBall();
        }
        for (const d of drops) {
          d.y += 140 * dt * K();
          if (d.y > P.y - P.h && d.y < P.y + P.h && Math.abs(d.x - P.x) < pw / 2 + 12) {
            d.got = true; arcSfx("power"); fx.ring(d.x, d.y, POWERS[d.kind][0], 6, 50);
            if (d.kind === "wide") { wide = 12; fx.text(d.x, d.y - 20, "Wide paddle", "#5ee0a0", 16); }
            if (d.kind === "slow") { slow = 9; fx.text(d.x, d.y - 20, "Slow pearls", "#7fe3ff", 16); }
            if (d.kind === "life") { lives++; fx.text(d.x, d.y - 20, "Extra life", "#ff8a9a", 16); }
            if (d.kind === "multi" && balls.length && !held) {
              const src = balls[0];
              for (const a of [-0.5, 0.5]) { const sp = Math.hypot(src.vx, src.vy), ang = Math.atan2(src.vy, src.vx) + a; balls.push({ x: src.x, y: src.y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r: src.r, trail: [] }); }
              fx.text(d.x, d.y - 20, "Three pearls", "#c9a7ff", 16);
            }
          }
        }
        drops = drops.filter(d => !d.got && d.y < v.H + 20);
        if (!bricks.some(b => b.hp > 0)) {
          fx.text(v.W / 2, v.H / 2, `Level ${level + 2}!`, "#ffd84a", 36); arcSfx("big");
          points += 250; level++; drops = []; loadLevel();
        }
      }
      for (const br of bricks) br.hit = Math.max(0, br.hit - dt * 5);
      fx.update(dt);
      const ctx = v.ctx, [sx, sy] = fx.offset();
      seaBackdrop(ctx, v.W, v.H, t, "#0b5f9e", "#03142e");
      ctx.save(); ctx.translate(sx, sy);
      // Sand at the bottom
      ctx.fillStyle = "rgba(255,220,160,0.12)"; ctx.beginPath(); ctx.moveTo(0, v.H);
      for (let x = 0; x <= v.W; x += 20) ctx.lineTo(x, v.H - 10 - Math.sin(x * 0.02) * 5);
      ctx.lineTo(v.W, v.H); ctx.fill();
      for (const br of bricks) {
        if (br.hp <= 0) continue;
        const colour = br.hp >= 3 ? "#5b3fd6" : br.hp === 2 ? "#a35cff" : br.hue;
        ctx.save();
        if (br.hit) { ctx.translate(br.x + br.w / 2, br.y + br.h / 2); ctx.scale(1 + br.hit * 0.08, 1 + br.hit * 0.08); ctx.translate(-br.x - br.w / 2, -br.y - br.h / 2); }
        gelRect(ctx, br.x, br.y, br.w, br.h, br.h * 0.45, colour);
        if (br.hp >= 2) { ctx.fillStyle = "rgba(255,255,255,0.55)"; for (let i = 0; i < br.hp; i++) { ctx.beginPath(); ctx.arc(br.x + br.w / 2 + (i - (br.hp - 1) / 2) * 8, br.y + br.h * 0.62, 2, 0, Math.PI * 2); ctx.fill(); } }
        ctx.restore();
      }
      for (const d of drops) {
        const [col, label] = POWERS[d.kind];
        gelRect(ctx, d.x - 18, d.y - 10, 36, 20, 10, col, 0.5);
        ctx.fillStyle = "#fff"; ctx.font = "800 12px system-ui"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(label, d.x, d.y + 1);
      }
      // The paddle
      gelRect(ctx, P.x - pw / 2, P.y - P.h / 2, pw, P.h, P.h / 2, wide > 0 ? "#2fbf71" : "#ffb020", 0.55);
      for (const b of balls) {
        b.trail.forEach(([x, y], i) => { ctx.fillStyle = `rgba(220,245,255,${(i / b.trail.length) * 0.35})`; ctx.beginPath(); ctx.arc(x, y, b.r * (i / b.trail.length), 0, Math.PI * 2); ctx.fill(); });
        const g = ctx.createRadialGradient(b.x - b.r * 0.35, b.y - b.r * 0.35, 1, b.x, b.y, b.r);
        g.addColorStop(0, "#ffffff"); g.addColorStop(0.6, "#e6f4ff"); g.addColorStop(1, "#9fc6e8");
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill();
      }
      fx.draw(ctx);
      ctx.restore();
      if (held && running) {
        ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.font = "600 14px system-ui"; ctx.textAlign = "center";
        ctx.fillText("Click or press Space to launch", v.W / 2, P.y - 48);
      }
      f.chips([["Points", points], ["Level", level + 1], ["Lives", "♥".repeat(Math.max(0, lives)) || "—"]]);
    });
  });
}

// ======================================================================================
// Sea Mines
// ======================================================================================
const MINE_SIZES = { small: { w: 9, h: 9, mines: 10, name: "Small", times: [70, 35] }, medium: { w: 14, h: 10, mines: 22, name: "Medium", times: [180, 100] }, large: { w: 20, h: 13, mines: 46, name: "Large", times: [420, 250] } };
function seaMines(page, home) {
  const f = arcFrame(page, home, arcGame("mines"), seaMines);
  f.intro({ value: settings.aquarisArcade?.minesSize || "small", list: Object.entries(MINE_SIZES).map(([id, s]) => [id, `${s.name} · ${s.mines} mines`]) }, size => {
    save({ aquarisArcade: { ...arcadeBest(), minesSize: size } });
    const Z = MINE_SIZES[size], W = Z.w, H = Z.h, key = "mines-" + size;
    const cells = [], board = html("div", "mine-board");
    board.style.setProperty("--w", W); board.style.setProperty("--h", H);
    f.area.append(board);
    let placed = false, over = false, flags = 0, opened = 0, t0 = 0, timer = 0;
    const around = i => { const x = i % W, y = Math.floor(i / W), out = []; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if ((dx || dy) && xx >= 0 && yy >= 0 && xx < W && yy < H) out.push(yy * W + xx); } return out; };
    const fitBoard = () => { const r = f.area.getBoundingClientRect(); board.style.setProperty("--s", Math.floor(Math.min((r.width - 30) / W, (r.height - 30) / H, 46)) + "px"); };
    const ro = new ResizeObserver(fitBoard); ro.observe(f.area); f.signal.addEventListener("abort", () => ro.disconnect());
    fitBoard();
    const show = () => f.chips([["Mines", Z.mines - flags], ["Time", t0 ? Math.floor((Date.now() - t0) / 1000) + " s" : "0 s"], ["Size", Z.name]]);
    for (let i = 0; i < W * H; i++) {
      const b = html("button", "mine-cell");
      b.style.setProperty("--d", ((i % W) + Math.floor(i / W)) * 0.012 + "s");
      cells.push({ b, mine: false, n: 0, open: false, flag: false });
      board.append(b);
    }
    const place = first => {
      const safe = new Set([first, ...around(first)]);
      const spots = cells.map((_, i) => i).filter(i => !safe.has(i)).sort(() => Math.random() - 0.5).slice(0, Z.mines);
      for (const i of spots) cells[i].mine = true;
      cells.forEach((c, i) => (c.n = around(i).filter(j => cells[j].mine).length));
      placed = true; t0 = Date.now();
      timer = setInterval(() => { if (f.alive && !over) show(); else clearInterval(timer); }, 500);
    };
    const reveal = i => {
      const queue = [i];
      let count = 0;
      while (queue.length) {
        const j = queue.pop(), c = cells[j];
        if (c.open || c.flag) continue;
        c.open = true; opened++; count++;
        c.b.classList.add("open");
        c.b.style.setProperty("--d", (count * 0.006) + "s");
        if (c.n) { c.b.textContent = c.n; c.b.dataset.n = c.n; }
        else queue.push(...around(j).filter(k => !cells[k].open && !cells[k].mine));
      }
      return count;
    };
    const lose = i => {
      over = true; clearInterval(timer);
      cells[i].b.classList.add("hit");
      arcSfx("boom");
      board.classList.add("quake");
      let k = 0;
      cells.forEach((c, j) => { if (c.mine && j !== i) setTimeout(() => { c.b.classList.add("mine", "open"); if (k++ % 3 === 0) arcSfx("pop", -6); }, 120 + k * 45); else if (c.flag && !c.mine) c.b.classList.add("wrong"); });
      cells[i].b.classList.add("mine", "open");
      setTimeout(() => f.over({ title: "Boom!", big: Math.round((opened / (W * H - Z.mines)) * 100), unit: "% cleared", stars: 0, best: arcadeBest()[key] != null ? `Best time: ${arcadeBest()[key]} s` : "" }), 1300 + Z.mines * 20);
    };
    const checkWin = () => {
      if (opened !== W * H - Z.mines) return;
      over = true; clearInterval(timer);
      const secs = Math.round((Date.now() - t0) / 1000);
      cells.forEach(c => { if (c.mine && !c.flag) { c.flag = true; c.b.classList.add("flag"); } });
      board.classList.add("won");
      const stars = secs <= Z.times[1] ? 3 : secs <= Z.times[0] ? 2 : 1;
      const best = arcadeBest()[key], isBest = setBest(key, secs, true);
      setTimeout(() => f.over({ title: "Sea floor cleared!", big: secs, unit: "seconds", newBest: isBest, best: best != null ? `Best: ${best} s` : "", stars, note: Z.name }), 700);
    };
    const flagCell = i => {
      const c = cells[i];
      if (over || c.open) return;
      c.flag = !c.flag; flags += c.flag ? 1 : -1;
      c.b.classList.toggle("flag", c.flag);
      arcSfx("click"); show();
    };
    const openCell = i => {
      if (over) return;
      const c = cells[i];
      if (c.flag) return;
      if (!placed) place(i);
      if (c.open) {
        // A number with that many buoys around it opens the rest of its neighbours
        const nb = around(i);
        if (c.n && nb.filter(j => cells[j].flag).length === c.n) {
          for (const j of nb) if (!cells[j].open && !cells[j].flag) { if (cells[j].mine) return lose(j); reveal(j); }
          arcSfx("flip"); checkWin();
        }
        return;
      }
      if (c.mine) return lose(i);
      const n = reveal(i);
      arcSfx(n > 8 ? "match" : "flip", n > 8 ? 4 : 0);
      checkWin(); show();
    };
    cells.forEach((c, i) => {
      let press = 0, longPressed = false;
      c.b.addEventListener("click", () => { if (longPressed) { longPressed = false; return; } openCell(i); });
      c.b.addEventListener("contextmenu", e => { e.preventDefault(); flagCell(i); });
      c.b.addEventListener("pointerdown", e => { if (e.pointerType !== "mouse") press = setTimeout(() => { longPressed = true; flagCell(i); }, 380); });
      c.b.addEventListener("pointerup", () => clearTimeout(press));
      c.b.addEventListener("pointerleave", () => clearTimeout(press));
    });
    show();
  });
}

// ======================================================================================
// Drift
// ======================================================================================
function drift(page, home) {
  const f = arcFrame(page, home, arcGame("drift"), drift);
  f.intro(null, () => {
    const fx = new ArcFx();
    const v = arcCanvas(f);
    let t = 0, dist = 0, pearls = 0, speed = 190, sub = { y: 0, vy: 0 }, hold = false, running = true, cave = [], things = [], step = 18, scroll = 0, seed = Math.random() * 100, bubbles = [];
    const K = () => Math.max(0.7, Math.min(1.5, v.H / 560));
    const noise = x => Math.sin(x * 0.0045 + seed) * 0.55 + Math.sin(x * 0.0105 + seed * 2) * 0.3 + Math.sin(x * 0.023 + seed * 3) * 0.15;
    const rough = (x, o) => Math.sin(x * 0.05 + o) * 0.012 + Math.sin(x * 0.13 + o * 2) * 0.006;
    const gapAt = d => Math.max(0.34, 0.72 - d / 9000);
    const sliceAt = d => { const mid = v.H * (0.5 + noise(d) * 0.2), gap = v.H * gapAt(d); return { top: mid - gap / 2 + v.H * rough(d, 1), bottom: mid + gap / 2 + v.H * rough(d, 5) }; };
    const subX = () => v.W * 0.24;
    sub.y = v.H / 2;
    for (let x = 0; x <= v.W + step * 2; x += step) cave.push(sliceAt(x));
    const down = () => { hold = true; };
    const up = () => { hold = false; };
    v.canvas.addEventListener("pointerdown", down, { signal: f.signal });
    addEventListener("pointerup", up, { signal: f.signal });
    addEventListener("keydown", e => { if (e.key === " " || e.key === "ArrowUp" || e.key === "w") { e.preventDefault(); down(); } }, { signal: f.signal });
    addEventListener("keyup", e => { if (e.key === " " || e.key === "ArrowUp" || e.key === "w") up(); }, { signal: f.signal });
    const crash = () => {
      running = false;
      fx.burst(subX(), sub.y, "#ffd166", 30, 260, 4); fx.burst(subX(), sub.y, "#ff7a1a", 20, 200, 3); fx.kick(14); arcSfx("boom");
      const score = Math.floor(dist / 10) + pearls * 25;
      const stars = score >= 1500 ? 3 : score >= 800 ? 2 : score >= 300 ? 1 : 0;
      const best = arcadeBest().drift, isBest = setBest("drift", score);
      setTimeout(() => f.over({ title: "Crash!", big: score, unit: "points", newBest: isBest, best: best != null ? `Best: ${best}` : "", stars, note: `${Math.floor(dist / 10)} m · ${pearls} pearls` }), 900);
    };
    arcLoop(f, dt => {
      t += dt;
      const k = K();
      if (running) {
        speed = Math.min(430, 190 + dist / 60) * k;
        dist += speed * dt;
        scroll += speed * dt;
        while (scroll >= step) {
          scroll -= step; cave.shift();
          const d = dist + v.W + step;
          cave.push(sliceAt(d));
          // Now and then: a pearl to collect, or a jellyfish or rock to dodge
          if (Math.random() < 0.06) {
            const s = cave[cave.length - 1], y = arcRand(s.top + 30, s.bottom - 30);
            const kind = dist > 1200 && Math.random() < 0.45 ? (Math.random() < 0.5 ? "jelly" : "rock") : "pearl";
            things.push({ kind, x: v.W + step * 2, y, base: y, ph: Math.random() * 6, r: kind === "pearl" ? 8 : kind === "jelly" ? 16 * k : 20 * k });
          }
        }
        sub.vy += (hold ? -980 : 760) * k * dt;
        sub.vy = Math.max(-420 * k, Math.min(460 * k, sub.vy));
        sub.y += sub.vy * dt;
        for (const th of things) { th.x -= speed * dt; if (th.kind === "jelly") th.y = th.base + Math.sin(t * 2 + th.ph) * 26; }
        things = things.filter(th => th.x > -40 && !th.got);
        if (Math.random() < 0.5) bubbles.push({ x: subX() - 26 * k, y: sub.y + arcRand(-4, 4), r: arcRand(1.5, 3.5), life: 1 });
        // Hitting things
        const sx = subX(), hw = 24 * k, hh = 11 * k;
        const ci = Math.floor((sx + scroll) / step);
        for (const off of [-1, 0, 1]) { const s = cave[ci + off]; if (s && (sub.y - hh < s.top || sub.y + hh > s.bottom)) { crash(); break; } }
        for (const th of things) {
          if (Math.abs(th.x - sx) > hw + th.r || Math.abs(th.y - sub.y) > hh + th.r) continue;
          if (th.kind === "pearl") { th.got = true; pearls++; arcSfx("pop", pearls % 10); fx.burst(th.x, th.y, "#fff4d6", 10, 120); fx.text(th.x, th.y - 16, "+25", "#fff4d6", 16); }
          else if (running) crash();
        }
      }
      for (const b of bubbles) { b.x -= (running ? speed * 0.6 : 20) * dt; b.y -= 30 * dt; b.life -= dt * 1.4; }
      bubbles = bubbles.filter(b => b.life > 0);
      fx.update(dt);
      const ctx = v.ctx, [ox, oy] = fx.offset();
      seaBackdrop(ctx, v.W, v.H, t, "#0a4a7e", "#020c1e");
      ctx.save(); ctx.translate(ox, oy);
      // Far-away rocks, moving slowly
      ctx.fillStyle = "rgba(20,60,100,0.5)";
      ctx.beginPath(); ctx.moveTo(0, v.H);
      for (let x = 0; x <= v.W + 20; x += 20) ctx.lineTo(x, v.H * 0.78 + Math.sin((x + dist * 0.2) * 0.008) * 30 + Math.sin((x + dist * 0.2) * 0.021) * 14);
      ctx.lineTo(v.W, v.H); ctx.fill();
      // The cave
      const rock = ctx.createLinearGradient(0, 0, 0, v.H);
      rock.addColorStop(0, "#1b3b52"); rock.addColorStop(0.5, "#0f2638"); rock.addColorStop(1, "#1b3b52");
      ctx.fillStyle = rock;
      ctx.beginPath(); ctx.moveTo(-step, 0);
      cave.forEach((s, i) => ctx.lineTo(i * step - scroll, s.top));
      ctx.lineTo(v.W + step, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-step, v.H);
      cave.forEach((s, i) => ctx.lineTo(i * step - scroll, s.bottom));
      ctx.lineTo(v.W + step, v.H); ctx.fill();
      ctx.strokeStyle = "rgba(120,230,220,0.45)"; ctx.lineWidth = 2;
      for (const edge of ["top", "bottom"]) { ctx.beginPath(); cave.forEach((s, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, i * step - scroll, s[edge])); ctx.stroke(); }
      for (const th of things) {
        if (th.kind === "pearl") {
          ctx.fillStyle = `rgba(255,244,214,${0.25 + Math.sin(t * 5 + th.ph) * 0.1})`; ctx.beginPath(); ctx.arc(th.x, th.y, th.r * 2, 0, Math.PI * 2); ctx.fill();
          const g = ctx.createRadialGradient(th.x - 3, th.y - 3, 1, th.x, th.y, th.r); g.addColorStop(0, "#fff"); g.addColorStop(1, "#f2d9b0");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(th.x, th.y, th.r, 0, Math.PI * 2); ctx.fill();
        } else if (th.kind === "jelly") {
          ctx.fillStyle = "rgba(255,120,200,0.75)";
          ctx.beginPath(); ctx.arc(th.x, th.y, th.r, Math.PI, 0); ctx.quadraticCurveTo(th.x + th.r, th.y + th.r * 0.4, th.x, th.y + th.r * 0.25); ctx.quadraticCurveTo(th.x - th.r, th.y + th.r * 0.4, th.x - th.r, th.y); ctx.fill();
          ctx.strokeStyle = "rgba(255,150,220,0.7)"; ctx.lineWidth = 2;
          for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(th.x + i * th.r * 0.35, th.y + th.r * 0.2); ctx.quadraticCurveTo(th.x + i * th.r * 0.35 + Math.sin(t * 6 + i) * 5, th.y + th.r, th.x + i * th.r * 0.3, th.y + th.r * 1.6); ctx.stroke(); }
        } else {
          gelRect(ctx, th.x - th.r, th.y - th.r, th.r * 2, th.r * 2, th.r * 0.6, "#4a5a6a", 0.25);
        }
      }
      for (const b of bubbles) { ctx.strokeStyle = `rgba(220,245,255,${b.life * 0.7})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke(); }
      if (running) {
        // The submarine, tilting with how it moves
        const sx = subX(), sk = k;
        ctx.save(); ctx.translate(sx, sub.y); ctx.rotate(Math.max(-0.4, Math.min(0.4, sub.vy / 900)));
        gelRect(ctx, -26 * sk, -12 * sk, 52 * sk, 24 * sk, 12 * sk, "#ffc233", 0.55);
        gelRect(ctx, -6 * sk, -20 * sk, 16 * sk, 10 * sk, 4 * sk, "#ffa51f", 0.4);
        ctx.fillStyle = "#bff1ff"; ctx.beginPath(); ctx.arc(10 * sk, -1 * sk, 6 * sk, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#a86b00"; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = "#a86b00"; ctx.fillRect(-32 * sk, (-6 + Math.sin(t * 40) * 4) * sk, 5 * sk, 4 * sk); ctx.fillRect(-32 * sk, (2 - Math.sin(t * 40) * 4) * sk, 5 * sk, 4 * sk);
        // a little light beam
        const beam = ctx.createLinearGradient(16 * sk, 0, 140 * sk, 0); beam.addColorStop(0, "rgba(255,250,200,0.28)"); beam.addColorStop(1, "rgba(255,250,200,0)");
        ctx.fillStyle = beam; ctx.beginPath(); ctx.moveTo(16 * sk, -3 * sk); ctx.lineTo(140 * sk, -30 * sk); ctx.lineTo(140 * sk, 30 * sk); ctx.lineTo(16 * sk, 3 * sk); ctx.fill();
        ctx.restore();
      }
      fx.draw(ctx);
      ctx.restore();
      if (running && t < 2.5) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, 2.5 - t)})`; ctx.font = "600 15px system-ui"; ctx.textAlign = "center"; ctx.fillText("Hold to rise · let go to sink", v.W / 2, v.H - 30); }
      f.chips([["Points", Math.floor(dist / 10) + pearls * 25], ["Distance", Math.floor(dist / 10) + " m"], ["Pearls", pearls]]);
    });
  });
}

// ======================================================================================
// The list of games, with each one's picture for its card
// ======================================================================================
const ARC_GAMES = [
  { id: "bubble", name: "Bubble Pop", play: bubblePop, blurb: "Pop rising bubbles. Quick pops build a combo.", bestText: () => arcadeBest().bubble != null ? `Best ${arcadeBest().bubble}` : "Not played yet",
    how: ["Click bubbles before they float away.", "Bubbles of the same colour that touch pop together.", "Pop quickly to build a combo (up to ×8).", "Gold: +5 seconds. Bomb: pops everything near it. Frost: slows the rest."],
    art(ctx, w, h, t) {
      seaBackdrop(ctx, w, h, t);
      [[0.2, 0.62, 0.13, 0], [0.42, 0.38, 0.1, 2], [0.62, 0.66, 0.16, 1], [0.8, 0.34, 0.09, 3], [0.33, 0.85, 0.07, 2]].forEach(([x, y, r, c], i) => soapBubble(ctx, x * w + Math.sin(t * 1.5 + i) * 4, ((y - t * 0.05 * (i + 1)) % 1.2 + 1.2) % 1.2 * h, r * h * 1.1, DROP_COLOURS[c]));
      soapBubble(ctx, 0.88 * w, 0.75 * h, 0.12 * h, "#ffc233");
    } },
  { id: "swap", name: "Drop Swap", play: dropSwap, blurb: "Line up drops. Make stripes and rainbow orbs.", bestText: () => arcadeBest().swap != null ? `Best ${arcadeBest().swap}` : "Not played yet",
    how: ["Swap two drops next to each other (click both, or drag one).", "Three or more in a line pop. Chains score more.", "Four in a line makes a striped drop: it clears its row or column.", "Five makes a rainbow orb: swap it to clear a whole colour.", "You have 25 moves."],
    art(ctx, w, h, t) {
      seaBackdrop(ctx, w, h, t, "#0d4f8a", "#071a33");
      const s = h / 4, ox = (w - s * 7) / 2, oy = (h - s * 3) / 2;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 7; c++) {
        const x = ox + (c + 0.5) * s, y = oy + (r + 0.5) * s, k = (r * 3 + c * 2) % 6;
        if (r === 1 && c === 3) {
          ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.5);
          const g = ctx.createConicGradient(0, 0, 0); DROP_COLOURS.forEach((cl, i) => g.addColorStop(i / 6, cl)); g.addColorStop(1, DROP_COLOURS[0]);
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, s * 0.4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
        } else glossyDrop(ctx, x, y + (r === 0 ? Math.sin(t * 3 + c) * 2 : 0), s * 0.38, DROP_COLOURS[k]);
      }
    } },
  { id: "memory", name: "Memory Tides", play: memoryTides, blurb: "Find every pair, in three sizes.", bestText: () => arcadeBest().memory != null ? `Best ${arcadeBest().memory} moves` : "Not played yet",
    how: ["Pick a size, then look closely: you get a quick peek at every card.", "Turn over two cards at a time to find the pairs.", "Matches in a row make a streak.", "Fewer moves means more stars."],
    art(ctx, w, h, t) {
      seaBackdrop(ctx, w, h, t, "#127fb5", "#06325c");
      const cw = h * 0.5, ch = h * 0.66;
      [[-1.2, -0.18, "#1e9be8"], [0, 0, "#ff5f6d"], [1.2, 0.18, "#3cc23c"]].forEach(([dx, rot, col], i) => {
        ctx.save(); ctx.translate(w / 2 + dx * cw * 0.8, h / 2 + Math.abs(dx) * 6); ctx.rotate(rot + Math.sin(t + i) * 0.03);
        if (i === 1) {
          gelRect(ctx, -cw / 2, -ch / 2, cw, ch, 10, "#f4f9ff", 0.5);
          glossyDrop(ctx, 0, 0, cw * 0.28, col);
          ctx.fillStyle = "#fff"; ctx.beginPath(); const s = cw * 0.11; ctx.moveTo(0, s * 1.1); ctx.bezierCurveTo(-s * 2, -s * 0.3, -s * 0.9, -s * 1.7, 0, -s * 0.5); ctx.bezierCurveTo(s * 0.9, -s * 1.7, s * 2, -s * 0.3, 0, s * 1.1); ctx.fill();
        } else {
          gelRect(ctx, -cw / 2, -ch / 2, cw, ch, 10, col, 0.45);
          ctx.strokeStyle = "rgba(255,255,255,0.45)"; ctx.lineWidth = 2;
          for (let k = -1; k <= 1; k++) { ctx.beginPath(); for (let x = -cw / 2 + 6; x <= cw / 2 - 6; x += 2) ctx.lineTo(x, k * ch * 0.2 + Math.sin(x * 0.25 + t * 2) * 3); ctx.stroke(); }
        }
        ctx.restore();
      });
    } },
  { id: "coral", name: "Coral Break", play: coralBreak, blurb: "Bounce a pearl to break the coral.", bestText: () => arcadeBest().coral != null ? `Best ${arcadeBest().coral}` : "Not played yet",
    how: ["Move the paddle with the mouse (or ← →). Click or press Space to launch.", "Where the pearl hits the paddle sets its angle.", "Purple coral takes more hits. Clear it all for the next level.", "Catch power-ups: wide paddle, three pearls, slow pearls, extra life."],
    art(ctx, w, h, t) {
      seaBackdrop(ctx, w, h, t, "#0b5f9e", "#03142e");
      const bw = w / 9, bh = h * 0.09;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 8; c++) if ((r + c) % 5 !== 2) gelRect(ctx, bw * 0.5 + c * bw + 2, h * 0.14 + r * (bh + 4), bw - 4, bh, bh * 0.45, r === 0 ? "#a35cff" : CORAL_COLOURS[(r + c) % 5]);
      const px = w / 2 + Math.sin(t * 1.4) * w * 0.2;
      gelRect(ctx, px - w * 0.11, h * 0.84, w * 0.22, h * 0.07, h * 0.035, "#ffb020", 0.55);
      const bx = w / 2 + Math.sin(t * 1.4 + 0.6) * w * 0.25, by = h * 0.6 - Math.abs(Math.sin(t * 2)) * h * 0.18;
      ctx.fillStyle = "#eef8ff"; ctx.beginPath(); ctx.arc(bx, by, h * 0.045, 0, Math.PI * 2); ctx.fill();
    } },
  { id: "mines", name: "Sea Mines", play: seaMines, blurb: "Clear the sea floor without touching a mine.", bestText: () => { const b = arcadeBest(); const s = ["mines-small", "mines-medium", "mines-large"].map(k => b[k]).find(x => x != null); return s != null ? `Best ${s} s` : "Not played yet"; },
    how: ["Click a square to look under it. Your first click is always safe.", "A number tells you how many mines touch that square.", "Right-click (or press and hold) to put a buoy on a mine.", "Click a number whose mines all have buoys to open the rest around it."],
    art(ctx, w, h, t) {
      const s = h / 4.4, cols = Math.ceil(w / s);
      ctx.fillStyle = "#0b3b66"; ctx.fillRect(0, 0, w, h);
      const map = ["..12x1....", "..1x21.12.", "..1121.1x.", "......11.."];
      for (let r = 0; r < 4; r++) for (let c = 0; c < cols; c++) {
        const x = c * s + 1, y = r * s + h * 0.05 + 1, ch = map[r][c] || "";
        if (ch === "" || (ch !== "." && ch !== "x" && (c + r) % 4 === 0)) gelRect(ctx, x, y, s - 2, s - 2, 5, "#3fb4e8", 0.5);
        else if (ch === "x") { gelRect(ctx, x, y, s - 2, s - 2, 5, "#3fb4e8", 0.5); ctx.fillStyle = "#ff5f6d"; ctx.beginPath(); ctx.moveTo(x + s * 0.35, y + s * 0.75); ctx.lineTo(x + s * 0.35, y + s * 0.2); ctx.lineTo(x + s * 0.72, y + s * 0.36); ctx.lineTo(x + s * 0.35, y + s * 0.5); ctx.fill(); }
        else { roundRect(ctx, x, y, s - 2, s - 2, 4); ctx.fillStyle = "#e9dcc0"; ctx.fill(); if (ch !== ".") { ctx.fillStyle = ["", "#1e6fd9", "#2f9e44", "#e03131"][+ch]; ctx.font = `800 ${Math.round(s * 0.55)}px system-ui`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(ch, x + s / 2 - 1, y + s / 2); } }
      }
      const mx = w * 0.8, my = h * 0.55 + Math.sin(t * 2) * 3;
      ctx.strokeStyle = "#1b1f27"; ctx.lineWidth = 3;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 0.3; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + Math.cos(a) * s * 0.62, my + Math.sin(a) * s * 0.62); ctx.stroke(); }
      glossyDrop(ctx, mx, my, s * 0.42, "#2b2f3a");
    } },
  { id: "drift", name: "Drift", play: drift, blurb: "Steer a submarine through a winding cave.", bestText: () => arcadeBest().drift != null ? `Best ${arcadeBest().drift}` : "Not played yet",
    how: ["Hold the mouse button (or Space) to rise. Let go to sink.", "Don't touch the cave walls, jellyfish or rocks.", "Collect pearls for 25 points each.", "The cave gets narrower and faster the further you go."],
    art(ctx, w, h, t) {
      seaBackdrop(ctx, w, h, t, "#0a4a7e", "#020c1e");
      ctx.fillStyle = "#16344a";
      for (const top of [true, false]) {
        ctx.beginPath(); ctx.moveTo(0, top ? 0 : h);
        for (let x = 0; x <= w; x += 8) ctx.lineTo(x, (top ? h * 0.2 : h * 0.8) + Math.sin(x * 0.03 + t * 1.2) * h * 0.08 * (top ? 1 : -1));
        ctx.lineTo(w, top ? 0 : h); ctx.fill();
      }
      const sy = h / 2 + Math.sin(t * 1.6) * h * 0.1, sx = w * 0.32, k = h / 200;
      gelRect(ctx, sx - 26 * k, sy - 12 * k, 52 * k, 24 * k, 12 * k, "#ffc233", 0.55);
      gelRect(ctx, sx - 6 * k, sy - 20 * k, 16 * k, 10 * k, 4 * k, "#ffa51f", 0.4);
      ctx.fillStyle = "#bff1ff"; ctx.beginPath(); ctx.arc(sx + 10 * k, sy - k, 6 * k, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < 3; i++) { ctx.fillStyle = "#fff4d6"; ctx.beginPath(); ctx.arc(w * (0.6 + i * 0.12) - (t * 30) % (w * 0.12), h / 2 + Math.sin(i * 2) * h * 0.12, 5 * k, 0, Math.PI * 2); ctx.fill(); }
    } }
];
const arcGame = id => ARC_GAMES.find(g => g.id === id);
ownBuilders.arcade = buildArcade;
