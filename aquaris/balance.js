// ======================================================================================
// ================================ BALANCED MODE =======================================
// ======================================================================================
// Keeps Aquaris quick with lots of apps open, and its memory in check, without losing anything.
//
//  * Apps you can't see rest: minimised, on another desktop, or completely behind another window.
//    A resting app keeps everything (your drawing, the video and where you were in it) but stops
//    drawing itself and runs its timers slowly, like a background tab. It's back the moment you
//    can see it. Music keeps playing.
//  * Memory is kept under a budget (30% of the computer's memory, or the RAM limiter's number):
//    first every page drops what it can rebuild, then Aeris tabs you haven't looked at in a while
//    unload, and only then does a hidden app nap, and never one with unsaved work (aquaris.js,
//    freeMemory and safeToNap).
//  * Lighter glass (a smaller blur), and the memory meter measures less often.

DEFAULTS.aquarisBalanced = true;

// Where the window really is right now (snapped and tiled ones included)
const deskBox = w => ({ x: w.el.offsetLeft, y: w.el.offsetTop, w: w.el.offsetWidth, h: w.el.offsetHeight });
const winHidden = w => w.state.startsWith("min") || w.el.classList.contains("off-space") || !w.el.isConnected;

// Can any part of this window be seen? (Only a window that covers it completely hides it.)
function winShowing(w) {
  if (winHidden(w)) return false;
  if (w.el.classList.contains("mini")) return true;
  const r = deskBox(w), z = +w.el.style.zIndex || 0;
  if (!r.w || !r.h) return true;
  return !wins.some(o => {
    if (o === w || winHidden(o) || o.el.classList.contains("mini") || (+o.el.style.zIndex || 0) <= z) return false;
    const q = deskBox(o);
    return q && q.x <= r.x && q.y <= r.y && q.x + q.w >= r.x + r.w && q.y + q.h >= r.y + r.h;
  });
}

function balanceRest() {
  if (!inChrome) return;
  const on = !!settings.aquarisBalanced;
  for (const w of wins) {
    if (!w.view || w.napped) continue;
    const rest = on && !w.app.music && !winShowing(w);
    if (rest === !!w.rested) continue;
    w.rested = rest;
    setActive(w);
    w.el.classList.toggle("resting", rest);
  }
}

// Check again straight away whenever a window moves, opens, closes, minimises or changes desktop,
// so an app is drawing again before you see it
let restQueued = false;
const restSoon = () => { if (restQueued) return; restQueued = true; queueMicrotask(() => { restQueued = false; balanceRest(); }); };
if (inChrome) {
  const watch = new MutationObserver(restSoon);
  watch.observe($("#windows"), { childList: true });
  // Only the windows themselves, not what's inside them (a ticking clock would wake this up)
  windowHooks.push(win => { watch.observe(win.el, { attributes: true, attributeFilter: ["class", "style"] }); restSoon(); });
  setInterval(balanceRest, 2000);
}

function applyBalanced() {
  document.body.classList.toggle("balanced", !!settings.aquarisBalanced);
  balanceRest();
}
lookHooks.push(applyBalanced);
