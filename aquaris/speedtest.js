// ======================================================================================
// ================================ INTERNET SPEED =======================================
// ======================================================================================
// In the Wi-Fi menu, like fast.com: press "Test my speed" and the download speed climbs live, then
// upload speed and ping (how long the internet takes to answer) show underneath.
// It uses Cloudflare's free speed test servers (speed.cloudflare.com), made for exactly this.
//   download: a few big downloads at once for about 8 seconds, counting the bytes as they arrive
//   upload:   sends chunks of nothing-in-particular for about 6 seconds
//   ping:     asks for an empty answer 8 times and keeps the middle time

const SPEED_HOST = "https://speed.cloudflare.com";
const speed = { running: false, stop: null, last: null };

async function speedPing(n = 8) {
  const times = [];
  for (let i = 0; i < n; i++) {
    const t0 = performance.now();
    try { await fetch(`${SPEED_HOST}/__down?bytes=0&r=${Math.random()}`, { cache: "no-store", credentials: "omit" }); } catch { continue; }
    times.push(performance.now() - t0);
  }
  times.sort((a, b) => a - b);
  return times.length ? Math.round(times[Math.floor(times.length / 2)]) : null;
}
// Download for `secs` seconds with a few streams at once; onSpeed(Mbps) as it goes
async function speedDown(secs, onSpeed, signal) {
  let bytes = 0;
  const t0 = performance.now(), end = t0 + secs * 1000;
  const stream = async () => {
    while (performance.now() < end && !signal.aborted) {
      const r = await fetch(`${SPEED_HOST}/__down?bytes=25000000&r=${Math.random()}`, { cache: "no-store", credentials: "omit", signal });
      const reader = r.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.length;
        if (performance.now() > end || signal.aborted) { reader.cancel().catch(() => {}); break; }
      }
    }
  };
  const tick = setInterval(() => onSpeed((bytes * 8) / ((performance.now() - t0) / 1000) / 1e6), 250);
  await Promise.allSettled([stream(), stream(), stream(), stream()]);
  clearInterval(tick);
  return (bytes * 8) / ((performance.now() - t0) / 1000) / 1e6;
}
async function speedUp(secs, onSpeed, signal) {
  let bytes = 0;
  const t0 = performance.now(), end = t0 + secs * 1000;
  const chunk = new Uint8Array(2 * 1024 * 1024);
  const stream = async () => {
    while (performance.now() < end && !signal.aborted) {
      await fetch(`${SPEED_HOST}/__up?r=${Math.random()}`, { method: "POST", body: chunk, cache: "no-store", credentials: "omit", signal });
      bytes += chunk.length;
      onSpeed((bytes * 8) / ((performance.now() - t0) / 1000) / 1e6);
    }
  };
  await Promise.allSettled([stream(), stream(), stream()]);
  return (bytes * 8) / ((performance.now() - t0) / 1000) / 1e6;
}
const mbps = v => (v == null ? "–" : v >= 100 ? Math.round(v) : v >= 10 ? v.toFixed(1) : v.toFixed(2));
// What the number means, in plain words
const speedWords = d => d == null ? "" : d >= 100 ? "Very fast: anything works, even 4K videos on several devices." : d >= 25 ? "Fast: HD videos, video calls and games are fine." : d >= 8 ? "OK: videos and calls work; big downloads take a while." : d >= 3 ? "Slow: videos may stop to load. Try moving nearer the router." : "Very slow: pages will take a while.";

function drawSpeed() {
  const box = $("#qsSpeed");
  if (!box) return;
  const L = speed.last;
  setHTML(box, `<div class="spd-top"><b>Internet speed</b><span class="tb-space"></span><button class="btn spd-go"></button></div>
    <div class="spd-main"><span class="spd-num">${L ? mbps(L.down) : "–"}</span><span class="spd-unit">Mbps</span></div>
    <div class="spd-more"><span><small>Upload</small><b class="spd-upv">${L ? mbps(L.up) : "–"}</b> Mbps</span><span><small>Ping</small><b class="spd-pingv">${L?.ping ?? "–"}</b> ms</span></div>
    <p class="hint spd-words"></p>`);
  box.querySelector(".spd-words").textContent = L ? speedWords(L.down) : "How fast is your internet right now?";
  const go = box.querySelector(".spd-go");
  go.textContent = speed.running ? "Stop" : L ? "Test again" : "Test my speed";
  go.addEventListener("click", e => { e.stopPropagation(); speed.running ? speed.stop?.() : runSpeedTest(); });
}
async function runSpeedTest() {
  const ctrl = new AbortController();
  speed.running = true;
  speed.stop = () => ctrl.abort();
  speed.last = { down: null, up: null, ping: null };
  drawSpeed();
  const $s = sel => $("#qsSpeed")?.querySelector(sel);
  const say = t => { const w = $s(".spd-words"); if (w) w.textContent = t; };
  $("#qsSpeed")?.classList.add("testing");
  try {
    say("Checking ping…");
    speed.last.ping = await speedPing();
    $s(".spd-pingv") && ($s(".spd-pingv").textContent = speed.last.ping ?? "–");
    say("Measuring download speed…");
    speed.last.down = await speedDown(8, v => { const n = $s(".spd-num"); if (n) n.textContent = mbps(v); }, ctrl.signal);
    $s(".spd-num") && ($s(".spd-num").textContent = mbps(speed.last.down));
    if (!ctrl.signal.aborted) {
      say("Measuring upload speed…");
      speed.last.up = await speedUp(6, v => { const n = $s(".spd-upv"); if (n) n.textContent = mbps(v); }, ctrl.signal);
    }
  } catch (e) {
    if (!ctrl.signal.aborted) { speed.running = false; drawSpeed(); say("Couldn't test: " + (e.message || "no internet?")); return; }
  }
  speed.running = false;
  $("#qsSpeed")?.classList.remove("testing");
  drawSpeed();
}
// Draw it whenever the Wi-Fi page opens
{
  const old = drawWifi;
  drawWifi = async function (...a) { drawSpeed(); return old.apply(this, a); };
}
drawSpeed();
