// ======================================================================================
// ===================================== CRT SCREEN ======================================
// ======================================================================================
// Makes the whole Aquaris desktop look like an old tube screen. It isn't one flat stripe pattern:
// it's built in layers, like a real CRT:
//  - the phosphor mask: tiny red, green and blue stripes that every picture is made of
//  - scanlines: the dark gaps between the lines the electron beam draws
//  - the glass: a curved, darker edge with rounded corners, and a soft reflection
//  - the beam: a faint bright band rolling down the screen, and a gentle flicker
//  - colour fringes on Aquaris's own text, like a slightly misaligned tube
// It sits on top of everything and never catches clicks. "Less motion" stops the moving parts.

DEFAULTS.aquarisCrt = { on: false, level: "classic", flicker: true, bend: false };

const crt = html("div", "crt");
crt.id = "crt";
crt.setAttribute("aria-hidden", "true");
setHTML(crt, `<i class="crt-mask"></i><i class="crt-lines"></i><i class="crt-beam"></i><i class="crt-dim"></i><i class="crt-glass"></i>`);
crt.hidden = true;
// Outside <body>, so the glow filter on <body> doesn't blur the stripes themselves
document.documentElement.append(crt);

// The "shader": an SVG filter over the whole desktop, the same steps real CRT emulators use
//  1. curvature (only with "Curved picture"): the picture bends like the glass, from a barrel-shaped map
//  2. convergence: red and blue sit a little off green, like a real tube's three beams
//  3. beam softness: each line is drawn by a beam, so it's a little soft sideways
//  4. halation and bloom: bright parts glow and bleed light into the dark around them
// Two filters. #crtFx only uses steps Firefox draws on the graphics chip, so it stays smooth.
// #crtFxBend adds the curve: Firefox can only bend a picture on the processor, which means
// redrawing the whole screen there every frame, so it's a separate, opt-in switch.
const crtSteps = (from, n) => `
  <feColorMatrix in="${from}" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
  <feOffset data-crt="rgb" in="r" dx="0.8" result="r2"/>
  <feColorMatrix in="${from}" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
  <feColorMatrix in="${from}" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
  <feOffset data-crt="-rgb" in="b" dx="-0.8" result="b2"/>
  <feBlend in="r2" in2="g" mode="screen" result="rg"/>
  <feBlend in="rg" in2="b2" mode="screen" result="rgb"/>
  <feGaussianBlur data-crt="soft" in="rgb" stdDeviation="0.45 0" result="soft"/>
  <feColorMatrix in="soft" type="matrix" values="1.6 0 0 0 -0.45  0 1.6 0 0 -0.45  0 0 1.6 0 -0.45  0 0 0 1 0" result="bright"/>
  <feGaussianBlur data-crt="glowBlur" in="bright" stdDeviation="5" result="glow"/>
  <feComposite data-crt="glow" in="soft" in2="glow" operator="arithmetic" k1="0" k2="1" k3="0.4" k4="0"/>`;
const CRT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0" style="position:absolute" aria-hidden="true">
<filter id="crtFx" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">${crtSteps("SourceGraphic")}</filter>
<filter id="crtFxBend" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB">
  <feImage id="crtMap" preserveAspectRatio="none" x="0" y="0" width="100%" height="100%" result="map"/>
  <feDisplacementMap id="crtBendMap" in="SourceGraphic" in2="map" scale="30" xChannelSelector="R" yChannelSelector="G" result="bent"/>${crtSteps("bent")}
</filter></svg>`;
const crtDefs = html("div");
crtDefs.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
setHTML(crtDefs, CRT_SVG);
document.documentElement.append(crtDefs);
const CRT_LEVELS = {
  subtle: { bend: 20, rgb: 0.5, soft: 0.35, glow: 0.25, glowBlur: 4 },
  classic: { bend: 26, rgb: 0.8, soft: 0.45, glow: 0.4, glowBlur: 5 },
  strong: { bend: 34, rgb: 1.2, soft: 0.6, glow: 0.6, glowBlur: 7 }
};
// The barrel map: every point is pulled toward the middle a bit more the further out it is
let crtMapFor = "";
function crtMap() {
  const key = innerWidth + "x" + innerHeight;
  if (crtMapFor === key) return;
  crtMapFor = key;
  const w = 192, h = Math.max(2, Math.round(192 * innerHeight / innerWidth));
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const g = cv.getContext("2d"), img = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x / (w - 1)) * 2 - 1, v = (y / (h - 1)) * 2 - 1, r2 = u * u + v * v, i = (y * w + x) * 4;
    img.data[i] = Math.round(255 * (0.5 - 0.5 * u * r2 * 0.5));
    img.data[i + 1] = Math.round(255 * (0.5 - 0.5 * v * r2 * 0.5));
    img.data[i + 2] = 128; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  document.getElementById("crtMap").setAttribute("href", cv.toDataURL());
}
// Stripes are sized in the screen's real pixels (on a scaled-up screen, 1 page pixel isn't 1 real one,
// and stripes that fall between real pixels blur into flat grey)
const crtPixels = () => document.body.style.setProperty("--crt-px", (1 / (devicePixelRatio || 1)) + "px");
addEventListener("resize", () => { if (!crt.hidden) { crtPixels(); if (document.body.classList.contains("crt-bend")) crtMap(); } });

function applyCrt() {
  const C = { ...DEFAULTS.aquarisCrt, ...settings.aquarisCrt };
  crt.hidden = !C.on;
  document.body.classList.toggle("crt-on", !!C.on);
  document.body.classList.toggle("crt-bend", !!(C.on && C.bend));
  crt.dataset.level = C.level;
  crt.classList.toggle("flicker", !!C.flicker);
  if (!C.on) return;
  crtPixels();
  const L = CRT_LEVELS[C.level] || CRT_LEVELS.classic, all = k => crtDefs.querySelectorAll(`[data-crt="${k}"]`);
  if (C.bend) { crtMap(); document.getElementById("crtBendMap").setAttribute("scale", String(L.bend)); }
  all("rgb").forEach(e => e.setAttribute("dx", String(L.rgb)));
  all("-rgb").forEach(e => e.setAttribute("dx", String(-L.rgb)));
  all("soft").forEach(e => e.setAttribute("stdDeviation", `${L.soft} 0`));
  all("glow").forEach(e => e.setAttribute("k3", String(L.glow)));
  all("glowBlur").forEach(e => e.setAttribute("stdDeviation", String(L.glowBlur)));
}
lookHooks.push(applyCrt);
readyHooks.push(applyCrt);

// Real CRT over everything (Windows): if ShaderGlass is installed, Aquaris hands the whole screen to it.
// ShaderGlass runs real CRT shaders on the graphics chip, so programs like Spotify get the same glow,
// scanlines and curve as Aquaris. While it runs, Aquaris leaves out its own stripes, lines and glass
// (or they'd be doubled) but keeps its own glow, colour fringes, beam and flicker,
// and it only runs while Aquaris fills the screen. It's never started during checks (aqOwnsScreen).
// The glow shader's own settings are turned up so programs glow like Aquaris does
// (pass 5 makes the bloom, pass 6 draws the lines and spreads light into the dark: "DIFFUSION")
// The stripes and lines darken the picture, so it's brightened back up: brightBoost, lighter dark
// stripes (maskDark) and softer gaps between lines (hardScan nearer 0), or programs look dull
const crtGlowSet = (bloom, diffusion, boost, maskDark, scan) => ({
  "5-bloomAmount": bloom, "6-bloomAmount": bloom, "6-DIFFUSION": diffusion,
  "6-brightBoost": boost, "6-maskDark": maskDark, "6-maskLight": 1.2, "6-hardScan": scan
});
const CRT_REAL = {
  subtle: { shader: "crt-lottes-multipass-glow", pixel: "2", params: crtGlowSet(0.45, 0.15, 1.35, 0.9, -5) },
  classic: { shader: "crt-lottes-multipass-glow", pixel: "2", params: crtGlowSet(0.6, 0.3, 1.4, 0.8, -6) },
  strong: { shader: "crt-lottes-multipass-glow", pixel: "3", params: crtGlowSet(0.8, 0.45, 1.45, 0.7, -8) }
};
let crtRealKey = "", crtRealFound = null, crtRealLooked = 0;
function crtReal() {
  if (!onWindows) return;
  // Look for ShaderGlass now and then (it can be installed while Aquaris is open)
  if (crtRealFound === null || (!crtRealFound && Date.now() - crtRealLooked > 30000)) {
    crtRealLooked = Date.now();
    if (crtRealFound === null) crtRealFound = false;
    system("sgFind").then(p => { const was = crtRealFound; crtRealFound = !!p; if (crtRealFound !== was) crtReal(); }).catch(() => {});
  }
  const C = { ...DEFAULTS.aquarisCrt, ...settings.aquarisCrt };
  const want = crtRealFound && !!C.on && C.real !== false && aqOwnsScreen();
  const L = CRT_REAL[C.level] || CRT_REAL.classic, r = aqScreenRect();
  const key = want ? [L.shader, L.pixel, r.x, r.y, JSON.stringify(L.params)].join(",") : "off";
  if (key === crtRealKey) return;
  const was = crtRealKey;
  crtRealKey = key;
  if (!want) { document.body.classList.remove("crt-real"); if (was && was !== "off") system("sgStop").catch(() => {}); return; }
  system("sgStart", { shader: L.shader, pixel: L.pixel, params: L.params, x: Math.round(r.x + r.w / 2), y: Math.round(r.y + r.h / 2) })
    .then(ok => document.body.classList.toggle("crt-real", !!ok && crtRealKey === key))
    .catch(() => { document.body.classList.remove("crt-real"); crtRealKey = ""; });
}
if (onWindows) {
  lookHooks.push(crtReal);
  readyHooks.push(crtReal);
  setInterval(crtReal, 2000);
  addEventListener("resize", () => setTimeout(crtReal, 300));
  document.addEventListener("visibilitychange", crtReal);
  addEventListener("unload", () => { if (crtRealKey && crtRealKey !== "off") system("sgStop").catch(() => {}); });
}

// Settings → Appearance
function crtSettings(page) {
  const C = () => ({ ...DEFAULTS.aquarisCrt, ...settings.aquarisCrt });
  const set = changes => save({ aquarisCrt: { ...C(), ...changes } }).then(draw);
  const on = page.querySelector("#setCrt"), more = page.querySelector("#crtMore");
  const segPick = (id, key) => page.querySelectorAll(`#${id} button`).forEach(b => b.addEventListener("click", () => set({ [key]: b.dataset.v })));
  function draw() {
    const c = C();
    on.checked = !!c.on;
    more.hidden = !c.on;
    page.querySelectorAll("#crtLevel button").forEach(b => b.classList.toggle("on", b.dataset.v === c.level));
    page.querySelector("#crtFlicker").checked = !!c.flicker;
    page.querySelector("#crtBend").checked = !!c.bend;
  }
  on.addEventListener("change", () => set({ on: on.checked }));
  segPick("crtLevel", "level");
  page.querySelector("#crtFlicker").addEventListener("change", e => set({ flicker: e.target.checked }));
  page.querySelector("#crtBend").addEventListener("change", e => set({ bend: e.target.checked }));
  draw();
}
