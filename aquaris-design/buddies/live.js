// Aquaris buddies mockup, running inside the real Aquaris web build (../buddies.html loads it).
// A buddy is a folder of frames (the zip, unpacked) plus buddy.json. Everything is drawn facing
// right; Aquaris mirrors it for the left. drag-up and drag-down are their own, never mirrored.
(async () => {
  const D = document;
  const ROOT = "../aquaris-design/buddies/";
  const IDS = ["pip", "onyx", "moss", "glimmer", "sunny"];
  const M = Object.fromEntries(await Promise.all(IDS.map(async id => [id, await fetch(ROOT + id + "/buddy.json").then(r => r.json())])));
  const meta = M.pip;
  const SC = meta.scale, SZ = meta.size * SC;
  const folder = who => ROOT + who + "/";
  const frame = (who, anim, i) => `${folder(who)}${anim}/${String(i + 1).padStart(2, "0")}.png`;
  // every frame is loaded once and kept, then drawn onto a small canvas (never a blank frame)
  const cache = {};
  const preload = who => cache[who] || (cache[who] = Object.fromEntries(Object.entries(M[who].frames).map(([a, n]) =>
    [a, Array.from({ length: n }, (_, i) => { const im = new Image(); im.src = frame(who, a, i); return im; })])));
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];

  const css = D.createElement("style");
  css.textContent = `
    .bud { position: fixed; left: 0; top: 0; width: ${SZ}px; height: ${SZ}px; z-index: 900; cursor: grab; touch-action: none; will-change: transform; }
    .bud.held { cursor: grabbing; }
    .bud canvas, .bud-mini canvas { display: block; width: 100%; height: 100%; image-rendering: pixelated; pointer-events: none; }
    .bud.flip canvas, .bud-mini.flip canvas { transform: scaleX(-1); }
    .bud-say { position: absolute; left: 50%; bottom: calc(100% - 6px); transform: translateX(-50%); padding: 3px 9px; border-radius: 10px; white-space: nowrap;
      font: 600 12px/1.3 var(--font, system-ui); background: #fff; color: #4a1f33; box-shadow: 0 0 0 1px rgba(74,31,51,.25), 0 4px 10px rgba(0,0,0,.2); pointer-events: none; }
    .bud-say[hidden] { display: none; }
    .bud-mini { position: relative; width: 64px; height: 64px; flex: none; }
    .bud-stage { position: relative; display: grid; place-items: end center; border-radius: 14px; overflow: hidden;
      background: linear-gradient(180deg, color-mix(in srgb, var(--c, #f49ac1) 16%, transparent), color-mix(in srgb, var(--c, #f49ac1) 4%, transparent) 78%, color-mix(in srgb, var(--c, #f49ac1) 22%, transparent) 78%); }
    .store-card .bud-stage { width: 64px; height: 64px; }
    .store-card .bud-stage .bud-mini { width: 64px; height: 64px; margin-bottom: -4px; }
    .store-hero .bud-stage { width: 132px; height: 132px; }
    .store-hero .bud-stage .bud-mini { width: 96px; height: 96px; margin-bottom: 4px; }
    .bud-anims { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 10px; margin: 4px 0 14px; }
    .bud-anim { display: flex; flex-direction: column; gap: 6px; padding: 8px; border-radius: 14px; background: color-mix(in srgb, currentColor 5%, transparent); }
    .bud-anim .bud-stage { height: 84px; }
    .bud-anim .bud-mini { width: 72px; height: 72px; }
    .bud-anim b { font-size: 12px; font-family: ui-monospace, Consolas, monospace; font-weight: 600; }
    .bud-anim small { display: block; font-size: 11px; opacity: .65; }
    .bud-anim .ok { float: right; font-size: 11px; font-weight: 700; color: #1f9d4c; }
    .bud-anim.miss { opacity: .55; }
    .bud-anim.miss .ok { color: inherit; }
    .bud-sheet { display: flex; flex-direction: column; gap: 6px; grid-column: 1 / -1; }
    .bud-back { align-self: flex-start; display: inline-flex; align-items: center; gap: 4px; padding: 4px 10px 4px 6px; border-radius: 99px; }
    .bud-file { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 14px; border: 1.5px dashed color-mix(in srgb, currentColor 30%, transparent); }
    .bud-file b { display: block; } .bud-file small { color: #1f9d4c; font-weight: 600; }
    .bud-send { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 4px; }
    .bud-send input, .bud-send select { padding: 5px 9px; border-radius: 8px; border: 1px solid color-mix(in srgb, currentColor 25%, transparent); background: transparent; color: inherit; font: inherit; }
    .bud-send .hint { flex-basis: 100%; margin: 0; }
    .bud-sets { display: flex; flex-direction: column; grid-column: 1 / -1; }
    .bud-sets .row { padding: 9px 0; border-bottom: 1px solid color-mix(in srgb, currentColor 10%, transparent); gap: 14px; }
    .bud-sets .row > span { flex: 1; }
    .bud-sets .row small { display: block; opacity: .65; font-size: 12px; }
    .bud-cheeky { margin-left: 6px; font-size: 10px; font-weight: 700; padding: 1px 7px; border-radius: 99px; background: #ffe7c7; color: #8a4b00; vertical-align: 1px; }
    .bud-busy { display: flex; align-items: center; gap: 10px; } .bud-busy input { flex: 1; }
  `;
  D.head.append(css);

  // ---------- one animation clock for every sprite on screen ----------
  const sprites = new Set();
  const sprite = (who, el, anim = "idle") => {
    const set = preload(who);
    const cv = D.createElement("canvas"); cv.width = cv.height = M[who].size; el.append(cv);
    const g = cv.getContext("2d");
    const s = { who, el, cv, anim, i: 0, acc: 0, loop: true, done: null };
    s.show = () => { const im = set[s.anim]?.[s.i]; if (im && im.complete && im.naturalWidth) { g.clearRect(0, 0, M[who].size, M[who].size); g.drawImage(im, 0, 0); } else if (im && !im.dataset.wait) { im.dataset.wait = 1; im.addEventListener("load", () => { delete im.dataset.wait; sprites.forEach(x => x.show()); }, { once: true }); } };
    s.img = { set src(_) { s.show(); } };     // older code sets img.src after changing the frame
    s.play = (a, loop = true) => new Promise(res => {
      if (!M[who].frames[a]) a = "idle";
      if (s.anim !== a || !loop) { s.anim = a; s.i = 0; s.acc = 0; }
      s.loop = loop; s.done = loop ? null : res; if (loop) res();
      s.show();
    });
    s.show();
    sprites.add(s); return s;
  };
  let last = performance.now();
  const clock = t => {
    const dt = Math.min(100, t - last); last = t;
    for (const s of sprites) {
      if (!s.el.isConnected) { sprites.delete(s); continue; }
      s.acc += dt;
      const step = 1000 / (M[s.who].fps[s.anim] || 8), n = M[s.who].frames[s.anim];
      while (s.acc >= step) {
        s.acc -= step;
        if (s.i + 1 < n) s.i++;
        else if (s.loop) s.i = 0;
        else if (s.done) { const d = s.done; s.done = null; d(); }
        s.img.src = frame(s.who, s.anim, s.i);
      }
    }
    buddies.forEach(b => b.tick(dt));
    requestAnimationFrame(clock);
  };

  // ---------- the desktop ----------
  const wins = () => [...D.querySelectorAll("#windows .win")].filter(w => {
    const r = w.getBoundingClientRect(); return r.width > 80 && getComputedStyle(w).visibility !== "hidden" && getComputedStyle(w).display !== "none" && !w.classList.contains("min");
  });
  const groundY = () => innerHeight - SZ + SC;             // feet on the bottom of the screen
  const standY = r => r.top - SZ + SC;                      // feet on a window's top edge
  const sitY = (r, m = meta) => r.top - m.seat * SC;                 // bottom on the edge, legs hanging over it
  const buddies = [];

  const makeBuddy = (who, name, x) => {
    const m = M[who];
    preload(who);
    const el = D.createElement("div"); el.className = "bud"; el.title = name;
    const say = D.createElement("span"); say.className = "bud-say"; say.hidden = true;
    const sp = sprite(who, el); el.append(say); D.body.append(el);
    const b = { who, m, tilt: 0, swing: 0, name, el, sp, x, y: groundY(), face: 1, on: null, rel: 0, sitting: false, busy: false, held: false, cheeky: true, roam: true };
    const draw = () => { el.style.transform = `translate(${Math.round(b.x)}px, ${Math.round(b.y)}px)` + (Math.abs(b.tilt) > .2 ? ` rotate(${b.tilt.toFixed(1)}deg)` : ""); el.classList.toggle("flip", b.face < 0 && !/^drag-(up|down)$/.test(sp.anim)); };
    b.speak = async (t, ms = 1500) => { say.textContent = t; say.hidden = false; await sleep(ms); say.hidden = true; };

    // riding a window: stay on it when it moves, fall when it goes away or you walk off the end
    b.tick = dt => {
      // the tilt eases toward the swing (set while carried) and the swing settles back to 0
      b.swing *= Math.pow(0.002, dt / 1000);
      b.tilt += (b.swing - b.tilt) * Math.min(1, dt / 90);
      if (b.held) return draw();
      if (b.on) {
        const ok = b.on.isConnected && wins().includes(b.on);
        const r = ok && b.on.getBoundingClientRect();
        if (!ok || b.rel < -SZ * 0.5 || b.rel > r.width - SZ * 0.5) { b.on = null; b.sitting = false; if (!b.falling) b.fall(); }
        else { b.x = r.left + b.rel; b.y = b.sitting ? sitY(r, m) : standY(r); }
      }
      draw();
    };
    // walk along whatever it's standing on
    b.walk = (toX, speed, anim) => new Promise(done => {
      b.face = toX >= b.x ? 1 : -1; sp.play(anim);
      let t0 = performance.now();
      const step = t => {
        if (b.held || b.falling) return done();
        const d = Math.min(Math.abs(toX - b.x), speed * (t - t0) / 1000 * m.speed); t0 = t;
        const dir = toX >= b.x ? 1 : -1;
        if (b.on) { b.rel += dir * d; } else b.x += dir * d;
        if (Math.abs(toX - b.x) < 1 || (!b.on && b.y < groundY() - 2)) return done();
        requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
    // a jump arc to a point (sprite top-left), landing on a window or the floor
    b.jump = async (toX, toY, onto, sit) => {
      b.on = null; b.sitting = false; b.face = toX >= b.x ? 1 : -1;
      sp.play("jump", true); sp.i = 0; await sleep(110);    // crouch
      const x0 = b.x, y0 = b.y, T = 520 + Math.min(500, Math.hypot(toX - x0, toY - y0) * 0.6), lift = 50 + Math.max(0, y0 - toY) * 0.35;
      await new Promise(done => {
        const t0 = performance.now();
        const step = t => {
          if (b.held) return done();
          const k = Math.min(1, (t - t0) / T);
          const tx = onto ? onto.getBoundingClientRect() : null;            // aim at the window even if it moves
          const ty = onto ? (sit ? sitY(tx, m) : standY(tx)) : toY;
          b.x = x0 + (toX - x0) * k; b.y = y0 + (ty - y0) * k - Math.sin(Math.PI * k) * lift;
          sp.i = k < 0.12 ? 1 : k < 0.5 ? 2 : 3; sp.acc = 0; sp.img.src = frame(who, "jump", sp.i);
          if (k < 1) return requestAnimationFrame(step);
          done();
        };
        requestAnimationFrame(step);
      });
      if (b.held) return;
      if (onto) { b.on = onto; b.rel = b.x - onto.getBoundingClientRect().left; b.sitting = !!sit; }
      sp.i = 4; sp.img.src = frame(who, "jump", 4); await sleep(120);
    };
    // gravity: drop until the floor, or a window's top edge underneath
    b.fall = async () => {
      b.falling = true; let vy = 0, t0 = performance.now();
      sp.play("jump"); sp.i = 3;
      await new Promise(done => {
        const step = t => {
          if (b.held) return done();
          const dt = (t - t0) / 1000; t0 = t; vy += 1900 * dt;
          const ny = b.y + vy * dt, mid = b.x + SZ / 2;
          const land = wins().map(w => [w, w.getBoundingClientRect()]).find(([, r]) => mid > r.left + 6 && mid < r.right - 6 && b.y <= standY(r) && ny >= standY(r));
          sp.i = 3; sp.img.src = frame(who, "jump", 3);
          if (land) { b.on = land[0]; b.rel = b.x - land[1].left; return done(); }
          if (ny >= groundY()) { b.y = groundY(); return done(); }
          b.y = ny; requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      b.falling = false;
      if (!b.held) { sp.i = 4; sp.img.src = frame(who, "jump", 4); await sleep(140); sp.play("idle"); }
    };

    const visibleWins = () => wins().filter(w => { const r = w.getBoundingClientRect(); return r.top > 60 && r.top < innerHeight - 140; });
    b.acts = {
      async walk() {
        if (b.on) { const r = b.on.getBoundingClientRect(); await b.walk(r.left + rnd(10, r.width - SZ - 10), 55, "walk"); }
        else await b.walk(rnd(20, innerWidth - SZ - 20), 55, "walk");
      },
      async run() {
        if (b.on) return b.acts.walk();
        await b.walk(b.x < innerWidth / 2 ? rnd(innerWidth * .6, innerWidth - SZ - 20) : rnd(20, innerWidth * .4), 170, "run");
      },
      async jump() {
        const w = pick(visibleWins().filter(x => x !== b.on)); if (!w) return b.acts.walk();
        const r = w.getBoundingClientRect();
        await b.jump(r.left + rnd(20, Math.max(24, r.width - SZ - 20)), standY(r), w);
        b.sp.play("idle"); await sleep(600);
      },
      async sit() {
        if (!b.on) await b.acts.jump();
        if (!b.on) return;
        b.sitting = true; b.face = Math.random() < .5 ? 1 : -1; sp.play("sit"); await sleep(rnd(3500, 7000));
        b.sitting = false;
      },
      async breaker() {
        const n = pick([1, 2, 3, 4].filter(k => m.frames["idle-break-" + k]));
        await sp.play("idle-break-" + n, false);
        if (who === "pip" && n === 2 && Math.random() < .6) b.speak(pick(["hi!", "hello!", "o/"]));
        if (n !== 3) await sp.play("idle-break-" + n, false);
      },
      async drag() {
        if (!b.cheeky || !Object.keys(m.hold).length) return b.acts.walk();
        const others = visibleWins().filter(x => x !== b.on), w = pick(others.length ? others : visibleWins()); if (!w) return b.acts.walk();
        const r = w.getBoundingClientRect();
        const room = { l: r.left - 20, r: innerWidth - r.right - 20, u: r.top - 70, d: innerHeight - r.bottom - 100 };
        const opts = [];
        if (room.r > 160) opts.push(["drag-right", 1, 0], ["drag-up-right", .7, -.7], ["drag-down-right", .7, .7]);
        if (room.l > 160) opts.push(["drag-right", -1, 0], ["drag-up-right", -.7, -.7], ["drag-down-right", -.7, .7]);
        if (room.u > 120) opts.push(["drag-up", 0, -1]);
        if (room.d > 120) opts.push(["drag-down", 0, 1]);
        const ok = opts.filter(([a, dx, dy]) => m.frames[a] && m.hold[a] && (dy >= 0 || room.u > 110) && (dy <= 0 || room.d > 110));
        if (!ok.length) return b.acts.walk();
        const [anim, dx, dy] = pick(ok);
        const hold = m.hold[anim];
        const flip = dx < 0;
        // where it grabs: the title bar's side, or the middle of the top or bottom edge
        // pullers (Pip bites the edge) stand beyond the window; pushers (Onyx, Sunny) stand behind it
        const holdX = flip ? SZ - hold[0] * SC : hold[0] * SC, beyond = holdX < SZ / 2;
        const gx = anim === "drag-up" || anim === "drag-down" ? r.left + r.width / 2 : beyond ? (dx > 0 ? r.right : r.left) : (dx > 0 ? r.left : r.right);
        const gy = anim === "drag-up" ? r.top : anim === "drag-down" ? r.bottom : r.top + 18;
        const sx = gx - holdX, sy = gy - hold[1] * SC;
        if (!b.on && Math.abs(b.y - groundY()) < 2) await b.walk(Math.max(10, Math.min(innerWidth - SZ - 10, sx)), 150, "run");
        await b.jump(sx, sy, null);
        b.on = null; b.face = flip ? -1 : 1; sp.play(anim);
        const dist = rnd(120, 190), T = dist / 70 * 1000;
        const left0 = parseFloat(w.style.left) || 0, top0 = parseFloat(w.style.top) || 0, x0 = b.x, y0 = b.y;
        await new Promise(done => {
          const t0 = performance.now();
          const step = t => {
            if (b.held) return done();
            const k = Math.min(1, (t - t0) / T), e = k * k * (3 - 2 * k);
            w.style.left = (left0 + dx * dist * e) + "px"; w.style.top = (top0 + dy * dist * e) + "px";
            b.x = x0 + dx * dist * e; b.y = y0 + dy * dist * e;
            if (k < 1) return requestAnimationFrame(step);
            done();
          };
          requestAnimationFrame(step);
        });
        if (b.held) return;
        if (Math.random() < .5) b.speak(pick(["there.", "much better.", "hehe", "oops"]));
        if (anim === "drag-up") { const nr = w.getBoundingClientRect(); b.on = w; b.rel = b.x - nr.left; sp.play("idle"); await sleep(700); }
        else await b.fall();
      },
    };
    b.do = async name => {
      if (b.busy || b.held) return; b.busy = true;
      try { await b.acts[name](); } catch (e) { console.warn(e); }
      finally { b.busy = false; if (!b.held && !b.falling) sp.play(b.sitting ? "sit" : "idle"); }
    };

    // pick it up and drop it
    el.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      e.preventDefault(); el.setPointerCapture(e.pointerId);
      b.held = true; b.on = null; b.sitting = false; el.classList.add("held"); sp.play(m.frames["drag-down"] ? "drag-down" : "idle");
      const hp = m.hold["drag-down"] || [16, 3];
      const hx = hp[0] * SC, hy = hp[1] * SC + 6;
      el.style.transformOrigin = `${hx}px ${hy}px`;          // it swings from where you hold it
      let lx = e.clientX, lt = performance.now();
      const mv = ev => {
        const t = performance.now(), vx = (ev.clientX - lx) / Math.max(8, t - lt) * 1000;
        lx = ev.clientX; lt = t;
        b.swing = Math.max(-22, Math.min(22, vx * 0.03));      // it hangs from your pointer, so its body lags behind: moving right swings it left
        b.x = ev.clientX - hx; b.y = ev.clientY - hy;
      };
      mv(e);
      const up = () => { el.removeEventListener("pointermove", mv); el.classList.remove("held"); b.held = false; b.busy = false; b.fall(); if (Math.random() < .4) b.speak(pick(["wheee", "hey!", "again!"])); };
      el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up, { once: true });
    });
    el.addEventListener("contextmenu", e => {
      e.preventDefault(); e.stopPropagation();
      showMenu(e, [[`${name}'s settings…`, () => openBuddies("settings", b)], ["Sit down", () => b.do("sit")], ["Do something", () => b.do(pick(["breaker", "jump", "drag", "run"]))],
        [`Put ${name} away`, () => { el.remove(); buddies.splice(buddies.indexOf(b), 1); }]]);
    });
    buddies.push(b); draw(); sp.play("idle");
    return b;
  };

  // roaming: now and then each buddy picks something to do
  const roam = () => {
    for (const b of buddies) if (b.roam && !b.busy && !b.held && !b.falling && window.__budRoam !== false && Math.random() < .55)
      b.do(pick(["walk", "walk", "walk", "breaker", "breaker", "breaker", "jump", "jump", "sit", "sit", "run", "drag"]));
    setTimeout(roam, rnd(1800, 3600));
  };

  // ---------- the Aqua Store: a Buddies corner ----------
  const STORE = [["pip", "#f49ac1"], ["onyx", "#5b5d72"], ["sunny", "#f2b84b"], ["moss", "#7fb24e"], ["glimmer", "#8fbdf5"]];
  const mini = (who, anim = "idle", flip = false) => { const s = D.createElement("span"); s.className = "bud-mini" + (flip ? " flip" : ""); sprite(who, s, anim).play(anim); return s; };
  const stage = (who, anim, c, flip) => { const st = D.createElement("span"); st.className = "bud-stage"; st.style.setProperty("--c", c); st.append(mini(who, anim, flip)); return st; };
  const has = who => buddies.some(b => b.who === who);

  let storeWin = null;
  const page = (grid, head) => {
    grid.textContent = "";
    head.querySelector("h2").textContent = "Buddies";
    const hint = head.querySelector(".hint"); hint.hidden = false;
    hint.textContent = "Little characters that live on your desktop. They walk around, sit on your windows and sometimes get up to mischief. Made by people who use Aquaris.";
    const you = buddies[0];
    if (you) {
      const hero = html("div", "store-hero"); hero.style.setProperty("--c", "#f49ac1");
      const words = html("div", "store-hero-words");
      words.append(html("span", "store-hero-kicker", "On your desktop"), html("div", "store-hero-name", you.name), html("div", "store-hero-about", you.m.about));
      const btns = html("div", "store-btns");
      const set = html("button", "btn primary store-pill", "Settings"); set.onclick = () => openBuddies("settings", you);
      const away = html("button", "btn store-pill", "Put away"); away.onclick = () => { you.el.remove(); buddies.splice(0, 1); draw(); };
      btns.append(set, away); words.append(btns);
      hero.append(words, stage(you.who, "idle-break-2", "#f49ac1"));
      grid.append(hero);
    }
    grid.append(html("div", "store-cat", "Popular buddies"));
    for (const [who, c] of STORE) {
      const { name, by, mood, about } = M[who];
      if (you && who === you.who) continue;
      const card = html("div", "store-card");
      const words = html("div", "store-words");
      words.append(html("b", "", name), html("small", "", about), html("span", "store-tag", mood[0].toUpperCase() + mood.slice(1) + " · by " + by));
      const btns = html("div", "store-btns");
      const get = html("button", "btn store-pill" + (has(who) ? "" : " primary"), has(who) ? "Open" : "Get");
      get.onclick = async () => { if (has(who)) return; get.textContent = "Getting…"; get.disabled = true; await sleep(500); const b = makeBuddy(who, name, rnd(40, innerWidth - 140)); b.y = -SZ; b.fall(); draw(); };
      btns.append(get);
      card.append(stage(who, "idle", c), words, btns);
      grid.append(card);
    }
    grid.append(html("div", "store-cat", "Make your own"));
    const card = html("div", "store-card");
    const words = html("div", "store-words");
    words.append(html("b", "", "Upload a buddy"), html("small", "", "A .zip of pictures: walking, running, jumping, sitting, dragging and up to 4 idle breakers. Aquaris checks it and shows you every animation first."));
    const btns = html("div", "store-btns"); const up = html("button", "btn primary store-pill", "Upload…"); up.onclick = () => openBuddies("upload"); btns.append(up);
    const ic = html("span", "tile big art"); ic.style.setProperty("--c", "#1aa3e8"); ic.innerHTML = icon("up");
    card.append(ic, words, btns); grid.append(card);
  };

  const ANIMS = [
    ["idle", "idle", "Standing about", "pip"], ["walk", "walk", "Left is mirrored"], ["walk", "walk", "Walking left (mirrored)", "flip"], ["run", "run", "Left is mirrored"],
    ["jump", "jump", "Crouch, up, down, land"], ["sit", "sit", "On a window's edge"],
    ["idle-break-1", "idle-break-1", "Yawn"], ["idle-break-2", "idle-break-2", "Wave"], ["idle-break-3", "idle-break-3", "Look around"], ["idle-break-4", "idle-break-4", "Blow a bubble"],
    ["drag-right", "drag-right", "Pulling a window right"], ["drag-right", "drag-left", "Mirrored from drag-right", "flip"],
    ["drag-up-right", "drag-up-right", "Up-left is mirrored"], ["drag-down-right", "drag-down-right", "Down-left is mirrored"],
    ["drag-up", "drag-up", "Its own, not mirrored"], ["drag-down", "drag-down", "Its own, not mirrored"],
  ];
  const upload = (grid, head) => {
    grid.textContent = "";
    head.querySelector("h2").textContent = "Upload a buddy";
    const hint = head.querySelector(".hint"); hint.hidden = false;
    hint.textContent = "Draw everything facing right: Aquaris mirrors it for the left. Each folder holds numbered frames (01.png, 02.png…) or one animated .png, .webp or .gif.";
    const sh = html("div", "bud-sheet");
    const back = html("button", "btn bud-back"); back.innerHTML = icon("left") + "<span>Buddies</span>"; back.onclick = () => openBuddies();
    const file = html("div", "bud-file");
    file.append(stage("pip", "idle", "#f49ac1"));
    const fw = html("div"); fw.innerHTML = `<b>pip.zip</b><small>Checked · ${Object.keys(meta.frames).length} animations · ${Object.values(meta.frames).reduce((a, n) => a + n, 0)} frames · 64 KB</small>`;
    const again = html("button", "btn store-pill", "Choose another…"); again.style.marginLeft = "auto";
    file.append(fw, again);
    const cat = html("div", "store-cat", "Every animation in it");
    const list = html("div", "bud-anims");
    for (const [anim, label, note, flip] of ANIMS) {
      const a = html("div", "bud-anim");
      a.append(stage("pip", anim, "#f49ac1", flip === "flip"));
      const w = html("div"); w.innerHTML = `<span class="ok">${flip === "flip" ? "auto" : "✓"}</span><b>${label}</b><small>${note}</small>`;
      a.append(w); list.append(a);
    }
    const send = html("div", "bud-send");
    send.innerHTML = `<label>Name <input value="Pip" size="10"></label><label>Mood <select><option>Helpful</option><option selected>Cheeky</option><option>Calm</option></select></label>`;
    const go = html("button", "btn primary store-pill", "Send to the Aqua Store");
    go.onclick = () => { go.textContent = "Opening GitHub…"; setTimeout(() => go.textContent = "Sent: waiting to be approved", 900); };
    send.append(go, html("p", "hint", "Opens GitHub so you can sign in. Your buddy shows up in the store for everyone once it's been checked and approved. Buddies are only pictures and a settings file, so they can't run anything on anyone's PC."));
    sh.append(back, file, cat, list, html("div", "store-cat", "Send it"), send);
    grid.append(sh);
  };

  const settings = (grid, head, b) => {
    grid.textContent = "";
    head.querySelector("h2").textContent = b.name;
    const hint = head.querySelector(".hint"); hint.hidden = false; hint.textContent = "What " + b.name + " is allowed to do on your desktop.";
    const sh = html("div", "bud-sets");
    const back = html("button", "btn bud-back"); back.innerHTML = icon("left") + "<span>Buddies</span>"; back.onclick = () => openBuddies(); back.style.marginBottom = "6px";
    sh.append(back);
    const row = (t, s, on, cheeky, fn) => {
      const l = html("label", "row between switch");
      l.innerHTML = `<span><b>${t}${cheeky ? '<span class="bud-cheeky">cheeky</span>' : ""}</b><small>${s}</small></span><input type="checkbox"${on ? " checked" : ""}>`;
      if (fn) l.querySelector("input").onchange = e => fn(e.target.checked);
      sh.append(l);
    };
    row("Walk and run around", "Along the bottom of the screen, and along the top of windows.", true);
    row("Sit on windows", "Hops onto a title bar and sits with its legs hanging over.", true);
    row("Jump between windows", "", true);
    row("Drag windows around", "Grabs a window by its side, top or bottom and pulls it a little way. Never the window you're typing in.", b.cheeky, true, v => b.cheeky = v);
    row("Stay still while I type, watch something or play full screen", "", true);
    row("Let me pick it up", "Drag it with the mouse and drop it anywhere. Right-click it for more.", true);
    const busy = html("div", "row bud-busy");
    busy.innerHTML = `<span>Mostly resting</span><input type="range" min="0" max="4" value="2"><span>Always up to something</span>`;
    sh.append(html("div", "store-cat", "How busy"), busy);
    grid.append(sh);
  };

  const navBtn = nav => {
    if (nav.querySelector('[data-tab="buddies"]')) return;
    const btn = D.createElement("button"); btn.dataset.tab = "buddies"; btn.innerHTML = icon("heart") + "<span>Buddies</span>";
    const ext = nav.querySelector('[data-tab="extensions"]'); ext.after(btn);
    btn.addEventListener("click", () => openBuddies());
    nav.addEventListener("click", e => { const t = e.target.closest("button[data-tab]"); if (t && t !== btn) btn.classList.remove("on"); }, true);
  };
  const openBuddies = async (view, b) => {
    if (!D.querySelector('.win[data-art="aquaapps"]')) { openApp(appById("aquaapps")); await sleep(400); }
    const w = D.querySelector('.win[data-art="aquaapps"]'); storeWin = w;
    const nav = w.querySelector(".store-nav"); navBtn(nav);
    nav.querySelectorAll("button[data-tab]").forEach(x => x.classList.toggle("on", x.dataset.tab === "buddies"));
    const grid = w.querySelector(".store-grid"), head = w.querySelector(".store-head");
    w.querySelector(".store-ext").hidden = true; grid.hidden = false;
    (view === "upload" ? upload : view === "settings" ? (g, h) => settings(g, h, b || buddies[0]) : page)(grid, head);
    w.querySelector(".store-main").scrollTop = 0;
  };
  const draw = () => { const w = D.querySelector('.win[data-art="aquaapps"]'); if (w && w.querySelector('.store-nav [data-tab="buddies"].on')) page(w.querySelector(".store-grid"), w.querySelector(".store-head")); };
  new MutationObserver(() => D.querySelectorAll(".store-nav").forEach(navBtn)).observe(D.body, { childList: true, subtree: true });

  // ---------- start ----------
  const pip = makeBuddy("pip", "Pip", innerWidth * 0.3);
  requestAnimationFrame(clock);
  setTimeout(roam, 1500);
  window.__buddies = { do: n => (buddies[0] || pip).do(n), open: openBuddies, all: buddies };
})();
