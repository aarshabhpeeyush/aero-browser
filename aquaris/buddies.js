// ======================================================================================
// ===================================== BUDDIES ==========================================
// ======================================================================================
// Desktop buddies: little pixel characters that live on your desktop. They walk along the bottom
// of the screen, jump onto windows and the dock, sit on title bars, play little idle animations,
// and (if they're cheeky and you let them) drag windows about. You can pick one up and drop it.
//
// A buddy is a .zip of pictures and nothing else, so it can't run anything:
//   buddy.json            name, about, mood, scale, speed, seat, fps, hold (all optional)
//   idle/01.png …         numbered frames, drawn facing RIGHT (Aquaris mirrors them for the left)
//   walk/  run/  jump/  sit/  idle-break-1/ … idle-break-4/
//   drag-right/  drag-up-right/  drag-down-right/   (the left ones are mirrored)
//   drag-up/  drag-down/                            (their own, never mirrored)
// Only idle and walk are needed; a buddy with no drag frames simply never drags.
// Get them in the Aqua Store (Buddies). The ones made by people come from the Aquaris-Buddies
// repository on GitHub, where each one is checked before it appears.

DEFAULTS.aquarisBuddies = [];         // ids of the buddies out on the desktop
DEFAULTS.aquarisBuddySets = {};       // id → { cheeky, sitOn, jumpOn, pickup, calm, busy }
DEFAULTS.aquarisBuddyMine = [];       // ids of buddies you added from a zip or got from people

const budMine = () => Array.isArray(settings.aquarisBuddyMine) ? settings.aquarisBuddyMine : [];
const budOutIds = () => Array.isArray(settings.aquarisBuddies) ? settings.aquarisBuddies : [];
const BUDDY_BUILTIN = ["pip", "onyx", "sunny", "moss", "glimmer"];
const BUDDY_COLOURS = { pip: "#f49ac1", onyx: "#5b5d72", sunny: "#f2b84b", moss: "#7fb24e", glimmer: "#8fbdf5" };
const BUDDY_REPO = "aarshabhpeeyush/Aquaris-Buddies";
const BUDDY_FEED = `https://raw.githubusercontent.com/${BUDDY_REPO}/main/`;
const BUDDY_ANIMS = ["idle", "walk", "run", "jump", "sit", "idle-break-1", "idle-break-2", "idle-break-3", "idle-break-4",
  "drag-right", "drag-up-right", "drag-down-right", "drag-up", "drag-down"];
const BUDDY_DRAGS = BUDDY_ANIMS.filter(a => a.startsWith("drag-"));
const BUDDY_MOODS = ["helpful", "cheeky", "calm"];
const BUDDY_MAX_OUT = 6;
// the next frame, or a little later if the screen isn't drawing (Aquaris behind other windows): buddies
// keep moving either way, so they're where they should be when you look again
const budFrame = cb => { let done = false; const go = () => { if (!done) { done = true; cb(performance.now()); } }; requestAnimationFrame(go); setTimeout(go, 60); };
const budSleep = ms => new Promise(r => setTimeout(r, ms));
const budRnd = (a, b) => a + Math.random() * (b - a);
const budEsc = t => String(t).replace(/[&<>"']/g, ch => `&#${ch.charCodeAt(0)};`);
const budPick = a => a[Math.floor(Math.random() * a.length)];
const budClamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- loading a buddy: its settings file and every frame, once ----------
const buddyLib = {};   // id → { id, meta, art: { anim: [HTMLImageElement] }, mine }
async function loadBuddy(id) {
  if (buddyLib[id]) return buddyLib[id];
  let meta, art = {};
  if (BUDDY_BUILTIN.includes(id)) {
    meta = await fetch(`buddy-art/${id}/buddy.json`).then(r => r.json());
    for (const [a, n] of Object.entries(meta.frames))
      art[a] = Array.from({ length: n }, (_, i) => Object.assign(new Image(), { src: `buddy-art/${id}/${a}/${String(i + 1).padStart(2, "0")}.png` }));
  } else {
    const saved = await mediaDB.get(`buddy:${id}`).catch(() => null);
    if (!saved) return null;
    meta = saved.meta;
    for (const [a, blobs] of Object.entries(saved.frames)) art[a] = blobs.map(b => Object.assign(new Image(), { src: URL.createObjectURL(b) }));
    meta.frames = Object.fromEntries(Object.entries(art).map(([a, l]) => [a, l.length]));
  }
  return (buddyLib[id] = { id, meta, art, mine: !BUDDY_BUILTIN.includes(id) });
}
const buddySet = id => ({ cheeky: true, sitOn: true, jumpOn: true, pickup: true, calm: true, busy: 2, ...((settings.aquarisBuddySets || {})[id] || {}) });
const saveBuddySet = (id, change) => save({ aquarisBuddySets: { ...(settings.aquarisBuddySets || {}), [id]: { ...buddySet(id), ...change } } });

// ---------- sprites: one animation clock for every buddy and preview on screen ----------
const budSprites = new Set();
function budSprite(lib, el, anim = "idle") {
  const m = lib.meta, cv = document.createElement("canvas");
  cv.width = m.size; cv.height = m.size; el.append(cv);
  const g = cv.getContext("2d");
  const s = { lib, el, cv, anim: "idle", i: 0, acc: 0, loop: true, done: null };
  s.show = () => {
    const im = lib.art[s.anim]?.[s.i];
    if (!im) return;
    if (im.complete && im.naturalWidth) { g.clearRect(0, 0, m.size, m.size); g.drawImage(im, 0, 0); }
    else if (!im.dataset.wait) { im.dataset.wait = 1; im.addEventListener("load", () => { delete im.dataset.wait; budSprites.forEach(x => x.lib === lib && x.show()); }, { once: true }); }
  };
  s.frame = i => { s.i = i; s.acc = 0; s.show(); };
  s.play = (a, loop = true) => new Promise(res => {
    a = budAnim(lib, a);
    if (s.anim !== a || !loop) { s.anim = a; s.i = 0; s.acc = 0; }
    s.loop = loop; s.done = loop ? null : res; if (loop) res();
    s.show();
  });
  s.play(anim);
  budSprites.add(s); budTick.start();
  return s;
}
// a missing animation falls back to one it has
function budAnim(lib, a) {
  const f = lib.meta.frames;
  if (f[a]) return a;
  return { run: f.walk ? "walk" : "idle", sit: "idle", jump: "idle" }[a] || "idle";
}
const budTick = {
  on: false, last: 0,
  start() { if (!this.on) { this.on = true; this.last = performance.now(); budFrame(t => this.step(t)); } },
  step(t) {
    const dt = Math.min(100, t - this.last); this.last = t;
    for (const s of budSprites) {
      if (!s.el.isConnected) { budSprites.delete(s); continue; }
      s.acc += dt;
      const step = 1000 / budClamp(s.lib.meta.fps?.[s.anim] || 8, 1, 30), n = s.lib.meta.frames[s.anim] || 1;
      while (s.acc >= step) {
        s.acc -= step;
        if (s.i + 1 < n) s.i++;
        else if (s.loop) s.i = 0;
        else if (s.done) { const d = s.done; s.done = null; d(); }
        s.show();
      }
    }
    buddiesOut.forEach(b => b.tick(dt));
    if (budSprites.size || buddiesOut.length) budFrame(x => this.step(x));
    else this.on = false;
  }
};

// ---------- the desktop: what a buddy can stand on ----------
let budLayer = null;
const budOpenWins = () => [...document.querySelectorAll("#windows .win")].filter(w => {
  if (w.classList.contains("min") || w.classList.contains("off-space")) return false;
  const r = w.getBoundingClientRect(); return r.width > 80 && r.height > 40 && getComputedStyle(w).visibility !== "hidden";
});
// windows plus the dock (a buddy can sit on the dock too)
const budSurfaces = () => {
  const s = budOpenWins();
  const dock = document.getElementById("dock");
  if (dock && !document.body.classList.contains("dock-side") && dock.getBoundingClientRect().width > 40) s.push(dock);
  return s;
};
let budTypedAt = 0;
document.addEventListener("keydown", () => { budTypedAt = Date.now(); }, true);
const budQuiet = () => document.hidden || !!document.fullscreenElement || Date.now() - budTypedAt < 5000 ||
  !document.getElementById("lock")?.hidden || budOpenWins().some(w => w.classList.contains("max"));
// the window you're working in is never dragged
const budBusyWin = w => w.classList.contains("active") && (Date.now() - budTypedAt < 15000 || w.contains(document.activeElement) && /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName));

const buddiesOut = [];
function makeBuddy(lib, x) {
  const m = lib.meta, SC = budClamp(m.scale || 3, 1, 4), SZ = m.size * SC;
  const el = html("div", "buddy");
  el.setAttribute("aria-hidden", "true");
  el.style.width = el.style.height = SZ + "px";
  const say = html("span", "buddy-say"); say.hidden = true;
  const sp = budSprite(lib, el); el.append(say); budLayer.append(el);
  const groundY = () => innerHeight - SZ + SC;
  const standY = r => r.top - SZ + SC;
  const sitY = r => r.top - (m.seat ?? m.size * .75) * SC;
  const b = { id: lib.id, lib, m, el, sp, SC, SZ, x: x ?? budRnd(40, innerWidth - SZ - 40), y: groundY(), face: 1, on: null, rel: 0,
    sitting: false, busy: false, held: false, falling: false, tilt: 0, swing: 0 };
  const set = () => buddySet(lib.id);
  const draw = () => {
    el.style.transform = `translate(${Math.round(b.x)}px, ${Math.round(b.y)}px)` + (Math.abs(b.tilt) > .2 ? ` rotate(${b.tilt.toFixed(1)}deg)` : "");
    el.classList.toggle("flip", b.face < 0 && !/^drag-(up|down)$/.test(sp.anim));
  };
  b.speak = async (t, ms = 1500) => { say.textContent = t; say.hidden = false; await budSleep(ms); say.hidden = true; };
  b.tick = dt => {
    b.swing *= Math.pow(0.002, dt / 1000);                 // the tilt from being carried settles back
    b.tilt += (b.swing - b.tilt) * Math.min(1, dt / 90);
    if (b.held) return draw();
    if (b.on) {   // riding a window: stay on it as it moves, fall when it goes or you walk off the end
      const ok = b.on.isConnected && budSurfaces().includes(b.on);
      const r = ok && b.on.getBoundingClientRect();
      if (!ok || b.rel < -SZ * .5 || b.rel > r.width - SZ * .5) { b.on = null; b.sitting = false; if (!b.falling) b.fall(); }
      else { b.x = r.left + b.rel; b.y = b.sitting ? sitY(r) : standY(r); }
    } else if (!b.falling && !b.busy && b.y < groundY() - 2) b.fall();
    else if (!b.falling && b.y > groundY()) b.y = groundY();
    draw();
  };
  b.walk = (toX, speed, anim) => new Promise(done => {
    b.face = toX >= b.x ? 1 : -1; sp.play(anim);
    let t0 = performance.now();
    const step = t => {
      if (b.held || b.falling || !el.isConnected) return done();
      const d = Math.min(Math.abs(toX - b.x), speed * (m.speed || 1) * (t - t0) / 1000); t0 = t;
      const dir = toX >= b.x ? 1 : -1;
      if (b.on) b.rel += dir * d; else b.x += dir * d;
      if (Math.abs(toX - b.x) < 1) return done();
      budFrame(step);
    };
    budFrame(step);
  });
  b.jump = async (toX, toY, onto, sit) => {
    b.on = null; b.sitting = false; b.face = toX >= b.x ? 1 : -1;
    const jf = m.frames.jump || 0;
    sp.play("jump"); if (jf) sp.frame(0); await budSleep(110);
    const x0 = b.x, y0 = b.y, T = 520 + Math.min(500, Math.hypot(toX - x0, toY - y0) * .6), lift = 50 + Math.max(0, y0 - toY) * .35;
    await new Promise(done => {
      const t0 = performance.now();
      const step = t => {
        if (b.held || !el.isConnected) return done();
        const k = Math.min(1, (t - t0) / T);
        const r = onto?.isConnected ? onto.getBoundingClientRect() : null;     // aim at the window even if it moves
        const ty = r ? (sit ? sitY(r) : standY(r)) : toY;
        b.x = x0 + (toX - x0) * k; b.y = y0 + (ty - y0) * k - Math.sin(Math.PI * k) * lift;
        if (jf >= 5) sp.frame(k < .12 ? 1 : k < .5 ? 2 : 3);
        if (k < 1) return budFrame(step);
        done();
      };
      budFrame(step);
    });
    if (b.held) return;
    if (onto?.isConnected) { b.on = onto; b.rel = b.x - onto.getBoundingClientRect().left; b.sitting = !!sit; }
    if (jf >= 5) sp.frame(4);
    await budSleep(120);
  };
  // falling, or flying after being thrown (vx, vy in pixels a second): it bounces off the sides of the
  // screen and the top bar, and lands on a window or the floor (with a little bounce if it lands hard)
  b.fall = async (vx = 0, vy = 0) => {
    b.falling = true; if (vx || vy) { b.on = null; b.sitting = false; } let t0 = performance.now();
    const jf = m.frames.jump || 0, top = (document.getElementById("topbar")?.getBoundingClientRect().bottom || 0) + 2;
    sp.play("jump"); if (jf >= 5) sp.frame(vy < 0 ? 2 : 3);
    if (vx) b.face = vx > 0 ? 1 : -1;
    await new Promise(done => {
      // moves in small steps, as many as the time since the last frame needs (frames can be far apart
      // when Aquaris is behind other windows)
      const physics = dt => {
        vy += 1900 * dt; vx *= Math.pow(0.55, dt);   // gravity, and a little air to slow it sideways
        let nx = b.x + vx * dt, ny = b.y + vy * dt;
        if (nx < 0) { nx = 0; vx = Math.abs(vx) * .5; b.face = 1; }
        if (nx > innerWidth - SZ) { nx = innerWidth - SZ; vx = -Math.abs(vx) * .5; b.face = -1; }
        if (ny < top) { ny = top; vy = Math.abs(vy) * .4; }
        const mid = nx + SZ / 2;
        const land = vy > 0 && surfaces.find(([, r]) => mid > r.left + 6 && mid < r.right - 6 && b.y <= standY(r) && ny >= standY(r));
        const floor = land ? standY(land[1]) : ny >= groundY() ? groundY() : null;
        if (floor !== null) {
          if (vy > 1100) { b.x = nx; b.y = floor; vy = -vy * .28; vx *= .6; return false; }   // a hard landing bounces once
          b.x = nx;
          if (land) { b.on = land[0]; b.rel = nx - land[1].left; b.y = floor; } else b.y = groundY();
          return true;
        }
        b.x = nx; b.y = ny; return false;
      };
      let surfaces = [];
      const step = t => {
        if (b.held || !el.isConnected) return done();
        let left = Math.min(0.6, (t - t0) / 1000); t0 = t;
        surfaces = budSurfaces().map(w => [w, w.getBoundingClientRect()]);
        while (left > 0) { const d = Math.min(1 / 120, left); left -= d; if (physics(d)) return done(); }
        if (Math.abs(vx) > 60) b.swing = budClamp(vx * .012, -22, 22);
        if (jf >= 5) sp.frame(vy < 0 ? 2 : 3);
        budFrame(step);
      };
      budFrame(step);
    });
    b.falling = false;
    if (!b.held) { if (jf >= 5) sp.frame(4); await budSleep(140); sp.play("idle"); }
  };

  const reachable = () => budSurfaces().filter(w => { const r = w.getBoundingClientRect(); return r.top > 60 && r.top < innerHeight - 90; });
  b.acts = {
    async walk() {
      if (b.on) { const r = b.on.getBoundingClientRect(); await b.walk(r.left + budRnd(10, Math.max(12, r.width - SZ - 10)), 55, "walk"); }
      else await b.walk(budRnd(20, innerWidth - SZ - 20), 55, "walk");
    },
    async run() {
      if (b.on) return b.acts.walk();
      await b.walk(b.x < innerWidth / 2 ? budRnd(innerWidth * .6, innerWidth - SZ - 20) : budRnd(20, innerWidth * .4), 170, "run");
    },
    async jump() {
      if (!set().jumpOn) return b.acts.walk();
      const w = budPick(reachable().filter(x => x !== b.on)); if (!w) return b.acts.walk();
      const r = w.getBoundingClientRect();
      await b.jump(r.left + budRnd(10, Math.max(14, r.width - SZ - 10)), standY(r), w);
      sp.play("idle"); await budSleep(600);
    },
    async sit() {
      if (!set().sitOn) return b.acts.breaker();
      if (!b.on) await b.acts.jump();
      if (!b.on) return;
      b.sitting = true; b.face = Math.random() < .5 ? 1 : -1; sp.play("sit"); await budSleep(budRnd(3500, 8000));
      b.sitting = false;
    },
    async breaker() {
      const have = [1, 2, 3, 4].filter(k => m.frames["idle-break-" + k]);
      if (!have.length) { sp.play("idle"); return budSleep(1500); }
      const a = "idle-break-" + budPick(have);
      await sp.play(a, false);
      if ((m.frames[a] || 0) < 7) await sp.play(a, false);
    },
    async drag() {
      const drags = BUDDY_DRAGS.filter(a => m.frames[a]);
      if (!set().cheeky || !drags.length) return b.acts.walk();
      const all = budOpenWins().filter(w => !budBusyWin(w) && w.getBoundingClientRect().top > 50);
      const others = all.filter(x => x !== b.on), w = budPick(others.length ? others : all); if (!w) return b.acts.walk();
      const r = w.getBoundingClientRect();
      const room = { l: r.left - 20, r: innerWidth - r.right - 20, u: r.top - 70, d: innerHeight - r.bottom - 110 };
      const opts = [];
      if (room.r > 160) opts.push(["drag-right", 1, 0], ["drag-up-right", .7, -.7], ["drag-down-right", .7, .7]);
      if (room.l > 160) opts.push(["drag-right", -1, 0], ["drag-up-right", -.7, -.7], ["drag-down-right", -.7, .7]);
      if (room.u > 120) opts.push(["drag-up", 0, -1]);
      if (room.d > 120) opts.push(["drag-down", 0, 1]);
      const ok = opts.filter(([a, , dy]) => m.frames[a] && (dy >= 0 || room.u > 110) && (dy <= 0 || room.d > 110));
      if (!ok.length) return b.acts.walk();
      const [anim, dx, dy] = budPick(ok);
      const hold = budHold(m, anim), flip = dx < 0;
      // pullers (Pip bites the edge) stand beyond the window; pushers (Onyx, Sunny) stand behind it
      const holdX = (flip ? m.size - hold[0] : hold[0]) * SC, beyond = holdX < SZ / 2;
      const gx = anim === "drag-up" || anim === "drag-down" ? r.left + r.width / 2 : beyond ? (dx > 0 ? r.right : r.left) : (dx > 0 ? r.left : r.right);
      const gy = anim === "drag-up" ? r.top : anim === "drag-down" ? r.bottom : r.top + 18;
      const sx = gx - holdX, sy = gy - hold[1] * SC;
      if (!b.on && Math.abs(b.y - groundY()) < 2) await b.walk(budClamp(sx, 10, innerWidth - SZ - 10), 150, "run");
      if (b.held) return;
      await b.jump(sx, sy, null);
      if (b.held || !w.isConnected) return b.held ? null : b.fall();
      b.on = null; b.face = flip ? -1 : 1; sp.play(anim);
      const dist = budRnd(110, 180), T = dist / 70 * 1000;
      const left0 = parseFloat(w.style.left) || 0, top0 = parseFloat(w.style.top) || 0, x0 = b.x, y0 = b.y;
      await new Promise(done => {
        const t0 = performance.now();
        const step = t => {
          if (b.held || !w.isConnected || budBusyWin(w)) { b.lastDrag = b.held ? "held" : !w.isConnected ? "gone" : "in use"; return done(); }     // stops the moment you start using it
          const k = Math.min(1, (t - t0) / T), e = k * k * (3 - 2 * k);
          w.style.left = (left0 + dx * dist * e) + "px"; w.style.top = Math.max(0, top0 + dy * dist * e) + "px";
          b.x = x0 + dx * dist * e; b.y = y0 + dy * dist * e;
          if (k < 1) return budFrame(step);
          b.lastDrag = "done " + anim + " " + Math.round(dist);
          done();
        };
        budFrame(step);
      });
      if (typeof saveLayout === "function") saveLayout();
      if (b.held) return;
      if (anim === "drag-up" && w.isConnected) { b.on = w; b.rel = b.x - w.getBoundingClientRect().left; sp.play("idle"); await budSleep(700); }
      else await b.fall();
    },
  };
  b.do = async name => {
    if (b.busy || b.held || b.falling) return; b.busy = true;
    try { await b.acts[name](); } catch (e) { console.warn("Buddy:", e); }
    finally { b.busy = false; if (!b.held && !b.falling && el.isConnected) sp.play(b.sitting ? "sit" : "idle"); }
  };

  // pick it up and drop it: it swings from where you hold it, the opposite way to the mouse
  el.addEventListener("pointerdown", e => {
    if (e.button !== 0 || !set().pickup) return;
    e.preventDefault(); e.stopPropagation(); try { el.setPointerCapture(e.pointerId); } catch {}
    b.held = true; b.busy = true; b.on = null; b.sitting = false; el.classList.add("held");
    sp.play(m.frames["drag-down"] ? "drag-down" : "idle");
    const hp = m.frames["drag-down"] ? budHold(m, "drag-down") : [m.size / 2, m.size * .12];
    const hx = hp[0] * SC, hy = hp[1] * SC + 6;
    el.style.transformOrigin = `${hx}px ${hy}px`;
    let lx = e.clientX, lt = performance.now();
    const trail = [];   // where the pointer was over the last moment, to know how fast it was going when let go
    const mv = ev => {
      const t = performance.now(), vx = (ev.clientX - lx) / Math.max(8, t - lt) * 1000;
      lx = ev.clientX; lt = t;
      trail.push([ev.clientX, ev.clientY, t]); while (trail.length > 2 && t - trail[0][2] > 90) trail.shift();
      b.swing = budClamp(vx * .03, -22, 22);
      b.x = ev.clientX - hx; b.y = ev.clientY - hy;
    };
    mv(e);
    const up = () => {
      el.removeEventListener("pointermove", mv); el.removeEventListener("pointercancel", up);
      el.classList.remove("held"); b.held = false; b.busy = false;
      // still moving fast when let go → thrown that way (up, down, left, right or any way between)
      const now = performance.now(), a = trail[0], z = trail[trail.length - 1];
      let vx = 0, vy = 0;
      if (a && z && z !== a && now - z[2] < 60) { const dt = Math.max(16, z[2] - a[2]) / 1000; vx = (z[0] - a[0]) / dt; vy = (z[1] - a[1]) / dt; }
      const speed = Math.hypot(vx, vy);
      if (speed > 500) { const k = Math.min(1, 3200 / speed); b.fall(vx * k, vy * k); } else b.fall();
    };
    el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up, { once: true }); el.addEventListener("pointercancel", up, { once: true });
  });
  el.addEventListener("contextmenu", e => {
    e.preventDefault(); e.stopPropagation();
    showMenu(e, [[`${m.name}'s settings…`, () => openBuddies("settings", lib.id)], ["Sit down", () => b.do("sit")], ["Do something", () => b.do(budPick(["breaker", "jump", "drag", "run"]))],
      null, [`Put ${m.name} away`, () => putBuddyAway(lib.id)]]);
  });
  buddiesOut.push(b); draw(); budTick.start();
  return b;
}
// where a drag animation holds the window, in the buddy's own pixels
function budHold(m, anim) {
  const h = m.hold?.[anim];
  if (Array.isArray(h) && h.length === 2) return h;
  return { "drag-up": [m.size / 2, m.size - 1], "drag-down": [m.size / 2, 1], "drag-up-right": [m.size - 2, m.size * .9], "drag-down-right": [m.size - 2, m.size * .4] }[anim] || [m.size - 2, m.size * .6];
}

// roaming: now and then each buddy picks something to do (how often depends on how busy you set it)
let budRoamTimer = 0;
function budRoam() {
  clearTimeout(budRoamTimer);
  if (!buddiesOut.length) return;
  if (!budQuiet() && !settings.aquarisLessMotion) for (const b of buddiesOut) {
    const s = buddySet(b.id);
    if (b.busy || b.held || b.falling || Math.random() > [.12, .3, .5, .7, .9][budClamp(s.busy ?? 2, 0, 4)]) continue;
    b.do(budPick(["walk", "walk", "walk", "breaker", "breaker", "breaker", "jump", "jump", "sit", "sit", "run", ...(b.m.frames["drag-right"] || b.m.frames["drag-up"] ? ["drag"] : [])]));
  } else for (const b of buddiesOut) if (!b.busy && !b.held && Math.random() < .15) b.do("breaker");
  budRoamTimer = setTimeout(budRoam, budRnd(1800, 3800));
}

async function putBuddyOut(id, opts = {}) {
  if (buddiesOut.some(b => b.id === id)) return;
  if (buddiesOut.length >= BUDDY_MAX_OUT) { toast({ title: "That's a lot of buddies", body: `Put one away first: up to ${BUDDY_MAX_OUT} can be out at once.` }); return; }
  const lib = await loadBuddy(id); if (!lib) return;
  const b = makeBuddy(lib, opts.x);
  if (opts.drop) { b.y = -b.SZ; b.fall(); }
  if (!budOutIds().includes(id)) save({ aquarisBuddies: [...budOutIds(), id] });
  clearTimeout(budRoamTimer); budRoamTimer = setTimeout(budRoam, 2500);   // a new buddy looks about for a moment first
  return b;
}
function putBuddyAway(id) {
  const i = buddiesOut.findIndex(b => b.id === id);
  if (i >= 0) { buddiesOut[i].el.remove(); buddiesOut.splice(i, 1); }
  save({ aquarisBuddies: budOutIds().filter(x => x !== id) });
  redrawBuddyStore();
}

// ---------- reading a buddy zip (no libraries: the zip format, and the browser's own inflate) ----------
async function readZip(file) {
  const buf = new Uint8Array(await file.arrayBuffer()), dv = new DataView(buf.buffer);
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new Error("That isn't a .zip file.");
  const count = dv.getUint16(eocd + 10, true);
  let p = dv.getUint32(eocd + 16, true);
  const out = [];
  for (let k = 0; k < count; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error("The zip looks damaged.");
    const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), usize = dv.getUint32(p + 24, true);
    const nlen = dv.getUint16(p + 28, true), xlen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
    const name = new TextDecoder().decode(buf.subarray(p + 46, p + 46 + nlen));
    p += 46 + nlen + xlen + clen;
    if (name.endsWith("/")) continue;
    out.push({ name, method, csize, usize, read: async () => {
      const start = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true);
      const data = buf.subarray(start, start + csize);
      if (method === 0) return new Blob([data]);
      if (method === 8) return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).blob();
      throw new Error("Unsupported zip compression.");
    } });
  }
  return out;
}
// ---------- turning a .gif or a video into frames ----------
// A small GIF reader (GIFs are LZW-packed pictures with a colour table each): gives every frame as a
// full picture, with how long it shows. (Done here so it works the same in every browser.)
function readGif(buf) {
  const u = new Uint8Array(buf);
  if (String.fromCharCode(...u.subarray(0, 3)) !== "GIF") throw new Error("not a GIF");
  const W = u[6] | u[7] << 8, H = u[8] | u[9] << 8;
  if (!W || !H || W > 4096 || H > 4096) throw new Error("GIF too big");
  let p = 13, gct = null;
  const table = (at, n) => { const t = []; for (let i = 0; i < n; i++) t.push([u[at + i * 3], u[at + i * 3 + 1], u[at + i * 3 + 2]]); return t; };
  if (u[10] & 0x80) { const n = 2 << (u[10] & 7); gct = table(p, n); p += n * 3; }
  const canvas = new Uint8ClampedArray(W * H * 4), frames = [];
  let delay = 100, trans = -1, dispose = 0;
  const subBlocks = () => { const parts = []; let len = 0; while (p < u.length && u[p]) { parts.push(u.subarray(p + 1, p + 1 + u[p])); len += u[p]; p += u[p] + 1; } p++; const out = new Uint8Array(len); let o = 0; for (const x of parts) { out.set(x, o); o += x.length; } return out; };
  while (p < u.length) {
    const b = u[p++];
    if (b === 0x3b) break;
    if (b === 0x21) {
      const label = u[p++];
      if (label === 0xf9) { const pk = u[p + 1]; dispose = (pk >> 2) & 7; delay = (u[p + 2] | u[p + 3] << 8) * 10 || 100; trans = pk & 1 ? u[p + 4] : -1; }
      subBlocks(); continue;
    }
    if (b !== 0x2c) break;
    const fx = u[p] | u[p + 1] << 8, fy = u[p + 2] | u[p + 3] << 8, fw = u[p + 4] | u[p + 5] << 8, fh = u[p + 6] | u[p + 7] << 8, pk = u[p + 8]; p += 9;
    let ct = gct;
    if (pk & 0x80) { const n = 2 << (pk & 7); ct = table(p, n); p += n * 3; }
    const interlaced = pk & 0x40, minCode = u[p++], data = subBlocks();
    // LZW
    const pixels = new Uint8Array(fw * fh); let pi = 0;
    const clear = 1 << minCode, eoi = clear + 1;
    let size = minCode + 1, dict = [], prev = null, bits = 0, acc = 0, i = 0;
    const reset = () => { dict = []; for (let k = 0; k < clear; k++) dict[k] = [k]; dict[clear] = []; dict[eoi] = null; size = minCode + 1; prev = null; };
    reset();
    while (pi < pixels.length) {
      while (bits < size && i < data.length) { acc |= data[i++] << bits; bits += 8; }
      if (bits < size) break;
      const code = acc & ((1 << size) - 1); acc >>= size; bits -= size;
      if (code === clear) { reset(); continue; }
      if (code === eoi) break;
      let entry = dict[code];
      if (!entry) { if (code !== dict.length || !prev) break; entry = prev.concat(prev[0]); }
      for (const c of entry) if (pi < pixels.length) pixels[pi++] = c;
      if (prev && dict.length < 4096) { dict.push(prev.concat(entry[0])); if (dict.length === 1 << size && size < 12) size++; }
      prev = entry;
    }
    const before = dispose === 3 ? canvas.slice() : null;
    const rows = []; if (interlaced) { for (const [s, st] of [[0, 8], [4, 8], [2, 4], [1, 2]]) for (let y = s; y < fh; y += st) rows.push(y); } else for (let y = 0; y < fh; y++) rows.push(y);
    rows.forEach((y, r) => { for (let x = 0; x < fw; x++) {
      const c = pixels[r * fw + x]; if (c === trans || !ct?.[c]) continue;
      const X = fx + x, Y = fy + y; if (X >= W || Y >= H) continue;
      const o = (Y * W + X) * 4; canvas[o] = ct[c][0]; canvas[o + 1] = ct[c][1]; canvas[o + 2] = ct[c][2]; canvas[o + 3] = 255;
    } });
    frames.push({ data: canvas.slice(), delay });
    if (dispose === 2) for (let y = fy; y < Math.min(H, fy + fh); y++) canvas.fill(0, (y * W + fx) * 4, (y * W + Math.min(W, fx + fw)) * 4);
    else if (before) canvas.set(before);
    trans = -1; dispose = 0; delay = 100;
    if (frames.length >= 300) break;
  }
  if (!frames.length) throw new Error("no frames");
  return { W, H, frames };
}
const budCanvas = (w, h) => Object.assign(document.createElement("canvas"), { width: w, height: h });
// a .gif → { pics: [canvas], fps, pixelArt }
async function gifPics(blob) {
  const g = readGif(await blob.arrayBuffer());
  let list = g.frames;
  const avg = list.reduce((a, f) => a + f.delay, 0) / list.length;
  let fps = budClamp(Math.round(1000 / Math.max(20, avg)), 1, 30);
  if (list.length > 60) { const k = Math.ceil(list.length / 60); list = list.filter((_, i) => i % k === 0); fps = budClamp(Math.round(fps / k), 1, 30); }
  const pics = list.map(f => { const c = budCanvas(g.W, g.H); c.getContext("2d").putImageData(new ImageData(f.data, g.W, g.H), 0, 0); return c; });
  return { pics, fps, pixelArt: true };
}
// a video → frames taken at an even pace; the background colour (from the corners) is made see-through
async function videoPics(blob, fps) {
  const url = URL.createObjectURL(blob);
  const v = Object.assign(document.createElement("video"), { muted: true, preload: "auto", playsInline: true, src: url });
  try {
    await new Promise((res, rej) => { v.onloadeddata = res; v.onerror = () => rej(new Error("can't play")); setTimeout(() => rej(new Error("took too long to open")), 15000); });
    const dur = Math.min(isFinite(v.duration) ? v.duration : 0, 10);
    if (!dur || !v.videoWidth) throw new Error("has no picture");
    const n = budClamp(Math.round(dur * fps), 1, 60); fps = budClamp(Math.round(n / dur), 1, 30);
    const k = Math.min(1, 512 / Math.max(v.videoWidth, v.videoHeight));   // work at a sensible size
    const w = Math.max(1, Math.round(v.videoWidth * k)), h = Math.max(1, Math.round(v.videoHeight * k));
    const pics = [];
    for (let i = 0; i < n; i++) {
      await new Promise(res => { const t = setTimeout(res, 3000); v.onseeked = () => { clearTimeout(t); res(); }; v.currentTime = Math.min(dur - 0.001, (i + 0.5) * dur / n); });
      const c = budCanvas(w, h), g = c.getContext("2d", { willReadFrequently: true });
      g.drawImage(v, 0, 0, w, h); pics.push(c);
    }
    // the background: the four corners, if they're about the same colour
    const g0 = pics[0].getContext("2d"), cs = [[0, 0], [w - 1, 0], [0, h - 1], [w - 1, h - 1]].map(([x, y]) => g0.getImageData(x, y, 1, 1).data);
    const dist = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]);
    const key = cs.every(c => dist(c, cs[0]) < 60) ? cs[0] : null;
    if (key) for (const c of pics) {
      const g = c.getContext("2d"), im = g.getImageData(0, 0, w, h), d = im.data;
      for (let o = 0; o < d.length; o += 4) { const e = dist(d.subarray(o, o + 3), key); if (e < 70) d[o + 3] = 0; else if (e < 120) d[o + 3] = Math.round(255 * (e - 70) / 50); }
      g.putImageData(im, 0, 0);
    }
    return { pics, fps, pixelArt: false, keyed: !!key };
  } finally { v.removeAttribute("src"); v.load(); URL.revokeObjectURL(url); }
}
// the box around everything that isn't see-through, over all the frames
function budBounds(pics) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (const c of pics) {
    const d = c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, c.width, c.height).data;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

// Checks a buddy zip and turns it into { meta, frames: { anim: [Blob] } }, or says what's wrong.
// Each animation is a folder of numbered pictures (walk/01.png …), or one .gif or .mp4 (walk.gif, walk/walk.mp4).
async function checkBuddyZip(file) {
  const problems = [], notes = [];
  if (file.size > 16 * 1024 * 1024) throw new Error("That zip is over 16 MB. Try shorter or smaller videos, or pictures.");
  let entries = (await readZip(file)).filter(e => !/(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db)/i.test(e.name));
  if (entries.length > 700) throw new Error("That zip has too many files (700 at most).");
  if (entries.reduce((a, e) => a + e.usize, 0) > 40 * 1024 * 1024) throw new Error("That zip unpacks to more than 40 MB.");
  // allow everything to be inside one top folder
  const tops = new Set(entries.map(e => e.name.split("/")[0]));
  if (tops.size === 1 && entries.every(e => e.name.includes("/")) && !BUDDY_ANIMS.includes([...tops][0])) entries = entries.map(e => ({ ...e, name: e.name.slice(e.name.indexOf("/") + 1) }));
  let meta = {};
  const js = entries.find(e => e.name.toLowerCase() === "buddy.json");
  if (js) {
    try { meta = JSON.parse(await (await js.read()).text()); } catch { problems.push("buddy.json isn't valid JSON."); }
  } else notes.push("No buddy.json, so it uses the zip's name and the usual settings.");
  const stills = {}, moving = {};
  for (const e of entries) {
    if (e === js) continue;
    const n = e.name.toLowerCase();
    let m = n.match(/^([a-z0-9-]+)\/(\d{1,3})\.(png|webp|gif)$/);
    if (m && BUDDY_ANIMS.includes(m[1])) { (stills[m[1]] ??= []).push([+m[2], e]); continue; }
    m = n.match(/^([a-z0-9-]+)(?:\/[^/]+)?\.(gif|mp4|webm|mov)$/);
    if (m && BUDDY_ANIMS.includes(m[1])) {
      if (moving[m[1]]) problems.push(`${m[1]} has more than one .gif or video: use one.`);
      moving[m[1]] = { e, kind: m[2] === "gif" ? "gif" : "video", type: { mp4: "video/mp4", webm: "video/webm", mov: "video/quicktime" }[m[2]] };
      continue;
    }
    notes.push(`Left out ${e.name} (not a frame Aquaris knows).`);
  }
  for (const a of Object.keys(moving)) if (stills[a]) { problems.push(`${a} has both pictures and a .${moving[a].kind === "gif" ? "gif" : "video"}: use one or the other.`); delete stills[a]; }
  for (const a of ["idle", "walk"]) if (!stills[a] && !moving[a]) problems.push(`It needs ${a}: a ${a}/ folder of pictures, or ${a}.gif or ${a}.mp4.`);
  const num = (v, a, b, d) => typeof v === "number" && isFinite(v) ? budClamp(v, a, b) : d;

  // every animation as pictures first
  const got = {}, fps = {};
  for (const [a, list] of Object.entries(stills)) {
    if (list.length > 60) problems.push(`${a}/ has ${list.length} frames (60 at most).`);
    list.sort((x, y) => x[0] - y[0]);
    got[a] = { pics: [], pixelArt: true, crop: false };
    for (const [, e] of list.slice(0, 60)) {
      const type = e.name.toLowerCase().endsWith(".webp") ? "image/webp" : e.name.toLowerCase().endsWith(".gif") ? "image/gif" : "image/png";
      let bmp;
      try { bmp = await createImageBitmap(new Blob([await e.read()], { type })); } catch { problems.push(`${e.name} isn't a picture Aquaris can open.`); continue; }
      if (bmp.width > 512 || bmp.height > 512) { problems.push(`${e.name} is ${bmp.width}×${bmp.height}: pictures can be 512×512 at most.`); bmp.close?.(); continue; }
      const c = budCanvas(bmp.width, bmp.height); c.getContext("2d").drawImage(bmp, 0, 0); bmp.close?.();
      got[a].pics.push(c);
    }
  }
  for (const [a, src] of Object.entries(moving)) {
    try {
      const blob = new Blob([await src.e.read()], { type: src.type || "image/gif" });
      const r = src.kind === "gif" ? await gifPics(blob) : await videoPics(blob, num(meta.fps?.[a] ?? meta.fps, 1, 30, 12));
      got[a] = { ...r, crop: true };
      fps[a] = r.fps;
      notes.push(`${a}: made ${r.pics.length} frames from ${src.e.name}${r.keyed === false ? " (its background wasn't one plain colour, so it stays)" : r.keyed ? " (its background colour was taken out)" : ""}.`);
    } catch (err) { problems.push(`Couldn't read ${src.e.name}: ${err.message}.`); }
  }

  // one size for all: GIFs and videos are trimmed to what's in them, then everything is scaled down to
  // fit 128 pixels (the same amount for all, so the buddy keeps one size) and stood on the bottom middle
  const boxes = {};
  for (const [a, g] of Object.entries(got)) boxes[a] = g.crop ? budBounds(g.pics) || { x: 0, y: 0, w: g.pics[0]?.width || 1, h: g.pics[0]?.height || 1 } : { x: 0, y: 0, w: Math.max(...g.pics.map(c => c.width), 1), h: Math.max(...g.pics.map(c => c.height), 1) };
  const biggest = Math.max(1, ...Object.values(boxes).map(b => Math.max(b.w, b.h)));
  const f = Math.min(1, 128 / biggest), size = Math.max(8, Math.ceil(biggest * f));
  const blobs = {};
  for (const [a, g] of Object.entries(got)) {
    const b = boxes[a];
    blobs[a] = [];
    for (const c of g.pics) {
      const out = budCanvas(size, size), o = out.getContext("2d");
      o.imageSmoothingEnabled = !g.pixelArt || f < 1 && !Number.isInteger(1 / f);
      const w = Math.round(b.w * f), h = Math.round(b.h * f);
      o.drawImage(c, b.x, b.y, b.w, b.h, Math.round((size - w) / 2), size - h, w, h);
      blobs[a].push(await new Promise(res => out.toBlob(res, "image/png")));
    }
    if (!blobs[a].length) delete blobs[a];
  }
  if (biggest > 128) notes.push(`Made smaller to fit 128×128 (it was ${biggest} pixels).`);

  const fname = (file.name || "buddy").replace(/\.zip$/i, "");
  const clean = {
    name: String(meta.name || fname).replace(/[<>]/g, "").slice(0, 24) || "Buddy",
    about: String(meta.about || "").replace(/[<>]/g, "").slice(0, 160),
    by: String(meta.by || "").replace(/[<>]/g, "").slice(0, 32),
    mood: BUDDY_MOODS.includes(meta.mood) ? meta.mood : (Object.keys(blobs).some(a => a.startsWith("drag-")) ? "cheeky" : "calm"),
    size,
    scale: Math.round(num(meta.scale, 1, 4, size <= 40 ? 3 : size <= 64 ? 2 : 1)),
    speed: num(meta.speed, .3, 2, 1),
    seat: num(meta.seat, 0, size, Math.round(size * .75)),
    fps: Object.fromEntries(Object.keys(blobs).map(a => [a, fps[a] ?? Math.round(num(meta.fps?.[a] ?? meta.fps, 1, 30, 8))])),
    hold: f === 1 ? Object.fromEntries(Object.keys(blobs).filter(a => a.startsWith("drag-") && Array.isArray(meta.hold?.[a])).map(a => [a, meta.hold[a].slice(0, 2).map(v => num(v, 0, size, 0))])) : {},
  };
  return { meta: clean, frames: blobs, problems, notes };
}
// keep a checked buddy on this device
async function keepBuddy(checked, id) {
  id = id || "mine-" + checked.meta.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") + "-" + Date.now().toString(36).slice(-4);
  await mediaDB.put(`buddy:${id}`, { meta: checked.meta, frames: checked.frames });
  delete buddyLib[id];
  if (!budMine().includes(id)) await save({ aquarisBuddyMine: [...budMine(), id] });
  return id;
}
async function forgetBuddy(id) {
  putBuddyAway(id);
  await mediaDB.put(`buddy:${id}`, null).catch(() => {});
  delete buddyLib[id];
  await save({ aquarisBuddyMine: budMine().filter(x => x !== id) });
  redrawBuddyStore();
}

// ---------- buddies people made: the Aquaris-Buddies repository ----------
let budFeed = null, budFeedAt = 0;
async function buddyFeed() {
  if (budFeed && Date.now() - budFeedAt < 30 * 60 * 1000) return budFeed;
  try {
    const r = await fetch(BUDDY_FEED + "index.json", { cache: "no-store", credentials: "omit" });
    const j = r.ok ? await r.json() : { buddies: [] };
    budFeed = (Array.isArray(j.buddies) ? j.buddies : []).filter(x => x && /^[a-z0-9-]{2,40}$/.test(x.id) && typeof x.zip === "string" && /^buddies\/[a-z0-9-]+\.zip$/.test(x.zip));
  } catch { budFeed = budFeed || null; }
  budFeedAt = Date.now();
  return budFeed;
}
async function getFeedBuddy(entry) {
  const res = await fetch(BUDDY_FEED + entry.zip, { cache: "no-store", credentials: "omit" });
  if (!res.ok) throw new Error("Couldn't download it. Check your internet.");
  const blob = await res.blob();
  if (entry.sha256) {
    const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", await blob.arrayBuffer()))].map(x => x.toString(16).padStart(2, "0")).join("");
    if (hash !== entry.sha256) throw new Error("The download didn't match what the store expected, so it wasn't kept.");
  }
  const checked = await checkBuddyZip(new File([blob], entry.id + ".zip"));
  if (checked.problems.length) throw new Error(checked.problems[0]);
  if (entry.by) checked.meta.by = String(entry.by).slice(0, 32);
  return keepBuddy(checked, "feed-" + entry.id);
}

// ---------- the Aqua Store: Buddies ----------
const budStage = (lib, anim, colour, flip) => {
  const st = html("span", "bud-stage"); st.style.setProperty("--c", colour || "#8fbdf5");
  const mini = html("span", "bud-mini" + (flip ? " flip" : ""));
  budSprite(lib, mini, anim); st.append(mini); return st;
};
const budColour = id => BUDDY_COLOURS[id] || "#8fbdf5";
const budMood = m => (m.mood || "calm")[0].toUpperCase() + (m.mood || "calm").slice(1);
let budView = { view: "list", id: null, checked: null, file: null };
let budStoreGrid = null;
function redrawBuddyStore() { if (budStoreGrid?.isConnected) drawBuddiesPage(budStoreGrid); }
function openBuddies(view = "list", id = null) {
  budView = { ...budView, view, id };
  let w = wins.find(x => x.app.id === "aquaapps");
  if (!w) w = openApp(appById("aquaapps"));
  if (w) { restore?.(w); setTimeout(() => w.storeTab?.("buddies"), 30); }
}
async function drawBuddiesPage(grid) {
  budStoreGrid = grid;
  const page = grid.closest(".store");
  const head = page?.querySelector(".store-head"), h2 = head?.querySelector("h2"), hint = head?.querySelector(".hint");
  const setHead = (t, s) => { if (h2) h2.textContent = t; if (hint) { hint.textContent = s; hint.hidden = !s; } };
  grid.textContent = "";
  grid.classList.remove("discover");
  const back = () => { const bt = html("button", "btn bud-back"); setHTML(bt, icon("left") + "<span>Buddies</span>"); bt.addEventListener("click", () => { budView.view = "list"; drawBuddiesPage(grid); }); return bt; };

  if (budView.view === "settings") {
    const lib = await loadBuddy(budView.id); if (!lib) { budView.view = "list"; return drawBuddiesPage(grid); }
    const m = lib.meta, s = buddySet(lib.id);
    setHead(m.name, `What ${m.name} is allowed to do on your desktop.`);
    const sh = html("div", "bud-sets");
    sh.append(back());
    const row = (key, t, sub, cheeky) => {
      const l = html("label", "row between switch");
      setHTML(l, `<span><b>${t}${cheeky ? '<span class="bud-cheeky">cheeky</span>' : ""}</b>${sub ? `<small>${sub}</small>` : ""}</span><input type="checkbox">`);
      const inp = l.querySelector("input"); inp.checked = !!s[key];
      inp.addEventListener("change", () => saveBuddySet(lib.id, { [key]: inp.checked }));
      sh.append(l);
    };
    row("sitOn", "Sit on windows", "Hops onto a title bar, or the dock, and sits there.");
    row("jumpOn", "Jump between windows", "");
    if (BUDDY_DRAGS.some(a => m.frames[a])) row("cheeky", "Drag windows around", "Grabs a window by its side, top or bottom and moves it a little way. Never the window you're using.", true);
    row("pickup", "Let me pick it up", "Drag it with the mouse and drop it anywhere. Right-click it for more.");
    const busy = html("div", "row bud-busy");
    setHTML(busy, `<span>Mostly resting</span><input type="range" min="0" max="4" step="1" aria-label="How busy"><span>Always up to something</span>`);
    const r = busy.querySelector("input"); r.value = s.busy ?? 2; r.addEventListener("change", () => saveBuddySet(lib.id, { busy: +r.value }));
    sh.append(html("div", "store-cat", "How busy"), busy,
      html("p", "hint", "Buddies keep still while you type, while something is full screen or a window is maximised, and when Less motion is on."));
    const btns = html("div", "store-btns bud-end");
    const out = buddiesOut.some(b => b.id === lib.id);
    const tog = html("button", "btn store-pill" + (out ? "" : " primary"), out ? `Put ${m.name} away` : `Put ${m.name} on the desktop`);
    tog.addEventListener("click", async () => { out ? putBuddyAway(lib.id) : await putBuddyOut(lib.id, { drop: true }); drawBuddiesPage(grid); });
    btns.append(tog);
    if (lib.mine) { const rm = html("button", "btn store-pill store-rm", "Remove"); rm.addEventListener("click", async () => { await forgetBuddy(lib.id); budView.view = "list"; drawBuddiesPage(grid); }); btns.append(rm); }
    sh.append(btns);
    grid.append(sh);
    return;
  }

  if (budView.view === "upload") {
    setHead("Add a buddy", "Pick a .zip of pictures. Aquaris checks it and plays every animation for you before anything else happens.");
    const sh = html("div", "bud-sheet");
    sh.append(back());
    const pickRow = html("label", "bud-file");
    const input = html("input"); input.type = "file"; input.accept = ".zip,application/zip"; input.hidden = true;
    pickRow.append(input);
    const words = html("div");
    const c = budView.checked;
    setHTML(words, c ? `<b>${budEsc(budView.file?.name || "buddy.zip")}</b><small class="${c.problems.length ? "bad" : ""}">${c.problems.length ? "Not quite right yet" : `Checked · ${Object.keys(c.frames).length} animations · ${Object.values(c.frames).reduce((a, l) => a + l.length, 0)} frames`}</small>`
      : `<b>Choose a .zip…</b><small>Or drop one here.</small>`);
    const choose = html("span", "btn store-pill" + (c ? "" : " primary"), c ? "Choose another…" : "Choose…");
    pickRow.append(words, choose);
    const take = async file => {
      if (!file) return;
      try { budView = { ...budView, checked: await checkBuddyZip(file), file }; }
      catch (e) { budView = { ...budView, checked: null, file: null }; toast({ title: "Couldn't use that zip", body: e.message }); }
      drawBuddiesPage(grid);
    };
    input.addEventListener("change", () => take(input.files[0]));
    pickRow.addEventListener("dragover", e => { e.preventDefault(); pickRow.classList.add("over"); });
    pickRow.addEventListener("dragleave", () => pickRow.classList.remove("over"));
    pickRow.addEventListener("drop", e => { e.preventDefault(); pickRow.classList.remove("over"); take(e.dataTransfer.files[0]); });
    sh.append(pickRow);
    if (c) {
      for (const p of c.problems) sh.append(html("p", "bud-problem", p));
      const lib = { id: "preview", meta: { ...c.meta, frames: Object.fromEntries(Object.entries(c.frames).map(([a, l]) => [a, l.length])) },
        art: Object.fromEntries(Object.entries(c.frames).map(([a, l]) => [a, l.map(bl => Object.assign(new Image(), { src: URL.createObjectURL(bl) }))])) };
      sh.append(html("div", "store-cat", "Every animation in it"));
      const list = html("div", "bud-anims");
      const NOTES = { walk: "Left is mirrored", run: "Left is mirrored", jump: "Crouch, up, down, land", sit: "On a window's edge", "drag-right": "Left is mirrored", "drag-up-right": "Up-left is mirrored", "drag-down-right": "Down-left is mirrored", "drag-up": "Its own, not mirrored", "drag-down": "Its own, not mirrored" };
      for (const a of BUDDY_ANIMS) {
        const has = !!c.frames[a];
        const tileA = html("div", "bud-anim" + (has ? "" : " miss"));
        tileA.append(budStage(lib, has ? a : "idle", "#8fbdf5"));
        const t = html("div"); setHTML(t, `<span class="ok">${has ? "✓" : "–"}</span><b>${a}</b><small>${has ? `${c.frames[a].length} frames${NOTES[a] ? " · " + NOTES[a] : ""}` : (a === "idle" || a === "walk" ? "Needed" : "Optional")}</small>`);
        tileA.append(t); list.append(tileA);
        if (has && (a === "walk" || a === "drag-right")) {
          const fl = html("div", "bud-anim auto"); fl.append(budStage(lib, a, "#8fbdf5", true));
          const t2 = html("div"); setHTML(t2, `<span class="ok">auto</span><b>${a === "walk" ? "walk (left)" : "drag-left"}</b><small>Mirrored by Aquaris</small>`);
          fl.append(t2); list.append(fl);
        }
      }
      sh.append(list);
      if (c.notes.length) { const d = html("details", "bud-notes"); setHTML(d, `<summary>${c.notes.length} note${c.notes.length > 1 ? "s" : ""}</summary>`); for (const n of c.notes.slice(0, 30)) d.append(html("p", "hint", n)); sh.append(d); }
      if (!c.problems.length) {
        const send = html("div", "bud-send");
        const keep = html("button", "btn primary store-pill", `Put ${c.meta.name} on my desktop`);
        keep.addEventListener("click", async () => { const id = await keepBuddy(c); await putBuddyOut(id, { drop: true }); budView = { view: "settings", id }; drawBuddiesPage(grid); });
        const share = html("button", "btn store-pill", "Send to the Aqua Store…");
        share.addEventListener("click", () => {
          const url = `https://github.com/${BUDDY_REPO}/issues/new?template=new-buddy.yml&title=${encodeURIComponent("Buddy: " + c.meta.name)}`;
          openInAeris([url]);
          toast({ title: "Attach your zip on GitHub", body: `Sign in, drop ${budView.file?.name || "the zip"} into the box, and send it. It shows up in the store once it's been checked.` });
        });
        send.append(keep, share, html("p", "hint", "Sending it opens GitHub, where you attach the zip yourself. Every buddy is checked before anyone else can get it, and buddies are only pictures, so they can't run anything."));
        sh.append(html("div", "store-cat", "What next"), send);
      }
    } else {
      const how = html("div", "bud-how");
      setHTML(how, `<p>Draw your buddy facing <b>right</b>. Each animation is a folder of numbered pictures (01.png, 02.png…), <b>or</b> one .gif or .mp4 of it (walk.gif, jump.mp4). Videos can't be see-through, so film your buddy on one plain colour: Aquaris takes that colour out.</p>
<pre>my-buddy.zip
├─ buddy.json        name, about, mood, scale, speed (optional)
├─ idle/  walk/      needed (or idle.gif, walk.mp4…)
├─ run/  jump/  sit/
├─ idle-break-1/ … idle-break-4/
├─ drag-right/  drag-up-right/  drag-down-right/   left is mirrored
└─ drag-up/  drag-down/                            not mirrored</pre>`);
      sh.append(how);
    }
    grid.append(sh);
    return;
  }

  // the list
  setHead("Buddies", "Little characters that live on your desktop. They walk about, sit on your windows and sometimes get up to mischief. Pick one up with the mouse, or right-click it.");
  const outIds = buddiesOut.map(b => b.id);
  const card = async (id, extra) => {
    const lib = await loadBuddy(id); if (!lib) return null;
    const m = lib.meta, out = outIds.includes(id);
    const c = html("div", "store-card bud-card");
    const words = html("div", "store-words");
    words.append(html("b", "", m.name), html("small", "", m.about || ""), html("span", "store-tag", budMood(m) + (m.by ? " · by " + m.by : "")));
    const btns = html("div", "store-btns");
    const go = html("button", "btn store-pill" + (out ? "" : " primary"), out ? "Settings" : "Get");
    go.addEventListener("click", async () => {
      if (out) { budView = { view: "settings", id }; return drawBuddiesPage(grid); }
      go.disabled = true; await putBuddyOut(id, { drop: true }); drawBuddiesPage(grid);
    });
    btns.append(go);
    c.append(budStage(lib, out ? "idle" : "walk", budColour(id)), words, btns);
    c.addEventListener("contextmenu", e => { e.preventDefault(); e.stopPropagation(); showMenu(e, [["Settings…", () => { budView = { view: "settings", id }; drawBuddiesPage(grid); }], out ? ["Put away", () => putBuddyAway(id)] : ["Put on the desktop", async () => { await putBuddyOut(id, { drop: true }); drawBuddiesPage(grid); }], ...(lib.mine ? [null, ["Remove", () => forgetBuddy(id)]] : [])]); });
    return c;
  };
  if (outIds.length) {
    const lib = await loadBuddy(outIds[0]);
    if (lib) {
      const hero = html("div", "store-hero"); hero.style.setProperty("--c", budColour(lib.id));
      const words = html("div", "store-hero-words");
      words.append(html("span", "store-hero-kicker", outIds.length > 1 ? `On your desktop · ${outIds.length} buddies` : "On your desktop"), html("div", "store-hero-name", lib.meta.name), html("div", "store-hero-about", lib.meta.about || ""));
      const btns = html("div", "store-btns");
      const st = html("button", "btn primary store-pill", "Settings"); st.addEventListener("click", () => { budView = { view: "settings", id: lib.id }; drawBuddiesPage(grid); });
      const away = html("button", "btn store-pill", "Put away"); away.addEventListener("click", () => putBuddyAway(lib.id));
      btns.append(st, away); words.append(btns);
      hero.append(words, budStage(lib, lib.meta.frames["idle-break-2"] ? "idle-break-2" : "idle", budColour(lib.id)));
      grid.append(hero);
    }
  }
  grid.append(html("div", "store-cat", "Made by Aquaris"));
  for (const id of BUDDY_BUILTIN) { const c = await card(id); if (c && grid.isConnected) grid.append(c); }
  const mine = budMine().filter(id => id.startsWith("mine-"));
  const got = budMine().filter(id => id.startsWith("feed-"));
  if (mine.length || got.length) {
    grid.append(html("div", "store-cat", "Yours"));
    for (const id of [...mine, ...got]) { const c = await card(id); if (c) grid.append(c); }
  }
  // made by people
  const cat = html("div", "store-cat", "Made by people");
  grid.append(cat);
  const people = html("div", "bud-people"); grid.append(people);
  people.append(html("p", "hint", "Looking…"));
  buddyFeed().then(feed => {
    people.textContent = "";
    if (feed === null) { people.append(html("p", "hint", "Couldn't reach the store just now. Buddies made by people show up here when you're online.")); return; }
    const fresh = feed.filter(x => !budMine().includes("feed-" + x.id));
    if (!fresh.length) people.append(html("p", "hint", feed.length ? "You've got all of them." : "None yet. Make one and send it in: yours could be the first."));
    for (const x of fresh) {
      const c = html("div", "store-card bud-card");
      const pic = html("span", "bud-stage"); pic.style.setProperty("--c", "#8fbdf5");
      if (typeof x.preview === "string" && /^previews\/[a-z0-9-]+\.png$/.test(x.preview)) { const im = html("img", "bud-preview"); im.src = BUDDY_FEED + x.preview; im.alt = ""; pic.append(im); }
      const words = html("div", "store-words");
      words.append(html("b", "", String(x.name || x.id).slice(0, 24)), html("small", "", String(x.about || "").slice(0, 160)), html("span", "store-tag", budMood({ mood: BUDDY_MOODS.includes(x.mood) ? x.mood : "calm" }) + (x.by ? " · by " + String(x.by).slice(0, 32) : "")));
      const btns = html("div", "store-btns");
      const get = html("button", "btn primary store-pill", "Get");
      get.addEventListener("click", async () => {
        get.disabled = true; get.textContent = "Getting…";
        try { const id = await getFeedBuddy(x); await putBuddyOut(id, { drop: true }); drawBuddiesPage(grid); }
        catch (e) { get.disabled = false; get.textContent = "Get"; toast({ title: "Couldn't get that buddy", body: e.message }); }
      });
      btns.append(get); c.append(pic, words, btns); people.append(c);
    }
  });
  grid.append(html("div", "store-cat", "Make your own"));
  const add = html("div", "store-card bud-card");
  const ic = html("span", "tile big art"); ic.style.setProperty("--c", "#1aa3e8"); setHTML(ic, icon("up"));
  const words = html("div", "store-words");
  words.append(html("b", "", "Add a buddy from a zip"), html("small", "", "Pictures, GIFs or videos of it walking, running, jumping, sitting, dragging and up to 4 idle breakers. Aquaris checks it and shows you every animation first."));
  const btns = html("div", "store-btns"); const up = html("button", "btn primary store-pill", "Add…");
  up.addEventListener("click", () => { budView = { view: "upload" }; drawBuddiesPage(grid); });
  btns.append(up); add.append(ic, words, btns); grid.append(add);
}

// ---------- start ----------
function startBuddies() {
  if (budLayer) return;
  // (on the web, settings can be read before this file adds its defaults: take ours from what was saved)
  for (const k of ["aquarisBuddies", "aquarisBuddySets", "aquarisBuddyMine"]) if (!(k in settings)) settings[k] = k in store.data ? store.data[k] : DEFAULTS[k];
  budLayer = html("div", "buddy-layer"); budLayer.setAttribute("aria-hidden", "true");
  document.body.append(budLayer);
  (async () => {
    await budSleep(1500);   // after the desktop has settled
    for (const id of budOutIds().slice(0, BUDDY_MAX_OUT)) await putBuddyOut(id).catch(e => console.warn("Buddy:", e));
  })();
  addEventListener("resize", () => buddiesOut.forEach(b => { if (!b.on && !b.held) b.y = Math.min(b.y, innerHeight - b.SZ + b.SC); b.x = budClamp(b.x, 0, innerWidth - b.SZ); }));
}
if (window.aquarisIsReady) startBuddies(); else readyHooks.push(startBuddies);
// a look inside, for Aquaris's own checks
window.Aquaris.buddies = () => ({ out: buddiesOut, putBuddyOut, putBuddyAway, checkBuddyZip, keepBuddy, forgetBuddy, loadBuddy, openBuddies, quiet: budQuiet, setFeed: f => { budFeed = f; budFeedAt = Date.now(); }, stopRoam: () => clearTimeout(budRoamTimer) });
