// Runs inside the Aquaris web build to act like Aquaris Lite (the extension).
// In the real extension, these would be small changes in Aquaris itself.
(() => {
  // A site that refuses windows opens as a real tab of the browser (here: a tab of the mockup)
  window.open = (u) => {
    let host = String(u); try { host = new URL(u, location.href).host; } catch {}
    top.postMessage({ lite: "tab", name: host, host, color: "#5b6b80" }, "*");
    return null;
  };
  const card = q => "../aquaris-design/lite/outside.html?" + new URLSearchParams(q);
  const at = (x, y, w, h) => ({ rect: { x, y, w, h } });
  const acts = {
    notepad: () => openApp(window.Aquaris.app("notepad")),
    fits: () => openApp({ id: "lite-excalidraw", name: "Excalidraw", url: "https://excalidraw.com", color: "#6965db", letter: "E", frame: true }, at(120, 50, 760, 480)),
    spotify: () => openApp({ id: "lite-spotify", name: "Spotify", url: card({ kind: "site", site: "Spotify", host: "open.spotify.com", c: "#1db954" }), color: "#1db954", letter: "S", frame: true }, at(260, 80, 540, 440)),
    pc: () => openApp({ id: "lite-pc", name: "PC Apps", url: card({ kind: "pc", site: "PC Apps", c: "#0ea5e9" }), color: "#0ea5e9", letter: "P", frame: true }, at(300, 70, 560, 500)),
  };
  window.__lite = { do: k => acts[k]?.() };
})();
