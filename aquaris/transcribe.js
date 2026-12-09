// ======================================================================================
// ===================================== TRANSCRIBE =======================================
// ======================================================================================
// Right-click a voice recording or a video in Files → Transcribe: the words that are spoken come out
// as a text file next to it, with the time each part was said ("[01:23] and then we…").
//
// It runs on this computer: Whisper (a speech-to-text model by OpenAI, free to use) inside a hidden
// web page, the same way Python does. The first time, it downloads the model (about 100 MB, from
// Hugging Face) and keeps it, so after that it works without the internet. Nothing you transcribe
// leaves the computer.
//
// How it runs: Aquaris turns the file's sound into plain numbers (16,000 a second, one channel),
// cuts long recordings into 10-minute pieces at quiet moments (so the bar can show how far it's got),
// and hands each piece to the hidden page.

const TX_LIB = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js";
const TX_MODEL = "onnx-community/whisper-base";
const TX_RATE = 16000, TX_PIECE = 600, TX_MAX_BYTES = 600 * 1048576;
DEFAULTS.aquarisTranscribeOk = false;   // they said yes to the model download

// The part that runs inside the hidden page
const TX_PAGE = `(async () => {
  const send = o => dispatchEvent(new CustomEvent("aqtx-out", { detail: JSON.stringify(o) }));
  let asr = null;
  addEventListener("aqtx-in", async e => {
    const m = e.detail;
    if (m.type !== "run" || !asr) return;
    try {
      const out = await asr(m.audio, { chunk_length_s: 30, stride_length_s: 5, return_timestamps: true });
      send({ type: "done", id: m.id, text: out.text || "", chunks: (out.chunks || []).map(c => ({ t: c.timestamp, text: c.text })) });
    } catch (err) { send({ type: "done", id: m.id, error: String(err.message || err) }); }
  });
  try {
    const T = await import(${JSON.stringify(TX_LIB)});
    T.env.allowLocalModels = false;
    const files = {};
    asr = await T.pipeline("automatic-speech-recognition", ${JSON.stringify(TX_MODEL)}, {
      dtype: "q8", device: "wasm",
      progress_callback: p => {
        if (p.status !== "progress" || !p.total) return;
        files[p.file] = [p.loaded, p.total];
        let a = 0, b = 0;
        for (const k in files) { a += files[k][0]; b += files[k][1]; }
        send({ type: "load", pct: Math.round(a / b * 100) });
      }
    });
    send({ type: "ready" });
  } catch (err) { send({ type: "fail", text: String(err.message || err) }); }
})();`;

const TX_FRAME = `
addEventListener("aqtx-out", e => { try { sendAsyncMessage("AqTx:out", JSON.parse(e.detail)); } catch (err) {} }, true, true);
addMessageListener("AqTx:in", m => { try { content.dispatchEvent(new content.CustomEvent("aqtx-in", { detail: Cu.cloneInto(m.data, content) })); } catch (err) {} });
addMessageListener("AqTx:boot", m => { const d = content.document, s = d.createElement("script"); s.textContent = m.data.code; (d.head || d.documentElement).append(s); });
`;

const txEngine = {
  view: null, ready: null, waiting: new Map(), seq: 0, onLoad: null, sleepTimer: 0,
  start() {
    if (this.ready) return this.ready;
    if (!inChrome) return Promise.reject(new Error("Transcribe works in Aquaris on a computer"));
    clearTimeout(this.sleepTimer);
    this.ready = new Promise((ok, bad) => {
      this.boot = { ok, bad };
      const holder = html("div");
      holder.style.cssText = "position:fixed;left:-4000px;top:0;width:8px;height:8px;overflow:hidden;visibility:hidden;pointer-events:none";
      document.body.append(holder);
      const v = makeView(TX_LIB, { ctx: 0, store: "" });
      this.view = v; this.holder = holder;
      holder.append(v);
      loadView(v, TX_LIB);
      let tries = 0;
      const wait = setInterval(() => {
        if (!this.view) return clearInterval(wait);
        if (!viewLoading(v) && String(viewUrl(v)).startsWith(TX_LIB)) {
          clearInterval(wait);
          try {
            v.messageManager.loadFrameScript("data:application/javascript," + encodeURIComponent(TX_FRAME), false);
            v.messageManager.sendAsyncMessage("AqTx:boot", { code: TX_PAGE });
          } catch (e) { bad(e); this.stop(); }
        } else if (++tries > 120) { clearInterval(wait); bad(new Error("Transcribe couldn't download what it needs. Are you online?")); this.stop(); }
      }, 250);
    });
    this.ready.catch(() => { this.ready = null; });
    return this.ready;
  },
  got(m) {
    if (m.type === "ready") this.boot?.ok();
    else if (m.type === "fail") { this.boot?.bad(new Error(m.text)); this.stop(); }
    else if (m.type === "load") this.onLoad?.(m.pct);
    else if (m.type === "done") { const w = this.waiting.get(m.id); this.waiting.delete(m.id); w?.(m); }
  },
  async run(audio) {
    await this.start();
    clearTimeout(this.sleepTimer);
    const id = ++this.seq;
    const done = new Promise(r => this.waiting.set(id, r));
    this.view.messageManager.sendAsyncMessage("AqTx:in", { type: "run", id, audio });
    const res = await done;
    if (res.error) throw new Error(res.error);
    return res;
  },
  // The model uses a lot of memory, so it goes away 3 minutes after the last transcript
  sleepSoon() { clearTimeout(this.sleepTimer); this.sleepTimer = setTimeout(() => { if (!this.waiting.size) this.stop(); }, 3 * 60000); },
  stop() {
    clearTimeout(this.sleepTimer);
    this.holder?.remove();
    this.view = this.holder = this.ready = null;
    for (const [, w] of this.waiting) w({ error: "Transcribe was stopped." });
    this.waiting.clear();
  }
};
if (inChrome) {
  (window.getGroupMessageManager?.("browsers") || window.messageManager).addMessageListener("AqTx:out", m => {
    if (txEngine.view && m.target === txEngine.view) txEngine.got(m.data);
  });
}

// A file's sound → 16 kHz, one channel
async function txDecode(path) {
  const st = await IOUtils.stat(path);
  if (st.size > TX_MAX_BYTES) throw new Error(`It's too big to transcribe (${Math.round(st.size / 1048576)} MB; up to ${TX_MAX_BYTES / 1048576} MB works).`);
  const bytes = await IOUtils.read(path);
  const ctx = new OfflineAudioContext(1, 1, TX_RATE);
  let buf;
  try { buf = await ctx.decodeAudioData(bytes.buffer); }
  catch { throw new Error("Aquaris can't read the sound in this file (it may have no sound, or use a type it can't play)."); }
  if (buf.numberOfChannels === 1) return buf.getChannelData(0);
  const out = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < d.length; i++) out[i] += d[i] / buf.numberOfChannels; }
  return out;
}
// Long sound → pieces of about 10 minutes, each cut at the quietest moment of its last 5 seconds
function txPieces(audio) {
  const out = [], step = TX_PIECE * TX_RATE, win = TX_RATE / 10;
  let start = 0;
  while (audio.length - start > step + 30 * TX_RATE) {
    const end = start + step;
    let best = end, quiet = Infinity;
    for (let p = end - 5 * TX_RATE; p + win <= end; p += win) {
      let e = 0;
      for (let i = p; i < p + win; i++) e += audio[i] * audio[i];
      if (e < quiet) { quiet = e; best = p + win / 2; }
    }
    out.push([start, best]);
    start = best;
  }
  out.push([start, audio.length]);
  return out;
}
const txClock = s => {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, sec = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${String(m).padStart(2, "0")}:${sec}`;
};
// What the model heard → the text file's lines
function txLines(parts) {
  const lines = [];
  for (const { at, res } of parts) {
    const chunks = res.chunks?.length ? res.chunks : [{ t: [0], text: res.text }];
    for (const c of chunks) {
      const text = String(c.text || "").trim();
      if (text && !/^\[?(BLANK_AUDIO|Music|MUSIC|silence)\]?$/.test(text)) lines.push(`[${txClock(at + (c.t?.[0] || 0))}] ${text}`);
    }
  }
  return lines;
}

// The sheet over Files: asks about the download once, then shows how far it's got
function transcribeFile(fx, item) {
  filesSheet(fx, `Transcribe "${item.name}"`, (sheet, close) => {
    const msg = html("p", "tx-msg"), bar = html("div", "tx-bar"), fill = html("i");
    bar.append(fill);
    const setBar = (pct, text) => { bar.hidden = pct == null; fill.style.width = (pct || 0) + "%"; msg.textContent = text; };
    sheet.append(msg, bar);
    const foot = html("div", "mx-sheet-foot");
    sheet.append(foot);
    const button = (text, primary, on) => { const b = html("button", "mx-btn" + (primary ? " primary" : ""), text); b.addEventListener("click", on); foot.append(b); return b; };
    async function go() {
      foot.textContent = "";
      button("Hide", false, close);
      try {
        setBar(0, "Getting the speech model ready…");
        txEngine.onLoad = pct => setBar(pct, `Downloading the speech model (only this once)… ${pct}%`);
        const loading = txEngine.start();
        const audio = await txDecode(item.path);
        await loading;
        const pieces = txPieces(audio), parts = [];
        const secs = audio.length / TX_RATE;
        for (let i = 0; i < pieces.length; i++) {
          const [a, b] = pieces[i];
          setBar(Math.round(a / audio.length * 100), `Listening… ${txClock(a / TX_RATE)} of ${txClock(secs)}`);
          parts.push({ at: a / TX_RATE, res: await txEngine.run(audio.slice(a, b)) });
        }
        const lines = txLines(parts);
        const dest = await fx.freeName(PathUtils.parent(item.path), `${stemOf(item.name)} transcript.txt`);
        await IOUtils.writeUTF8(dest, `Transcript of ${item.name} (${txClock(secs)})\n\n` + (lines.length ? lines.join("\n") : "(No speech was heard.)") + "\n");
        fx.refresh();
        setBar(null, lines.length ? `Done: saved as "${PathUtils.filename(dest)}".` : "Done, but no speech was heard in it.");
        foot.textContent = "";
        button("Close", false, close);
        button("Open it", true, () => { close(); try { const f = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile); f.initWithPath(dest); f.launch(); } catch {} });
        if (!sheet.isConnected) toast({ title: "Transcribe", body: `${item.name} is done: ${PathUtils.filename(dest)}` });
      } catch (err) {
        setBar(null, err.message || String(err));
        foot.textContent = "";
        button("Close", true, close);
        if (!sheet.isConnected) toast({ title: "Transcribe", body: `${item.name}: ${err.message || err}` });
      } finally {
        txEngine.onLoad = null;
        txEngine.sleepSoon();
      }
    }
    if (settings.aquarisTranscribeOk) return void go();
    msg.textContent = "Transcribe writes down what's said in a recording or video, on this computer. The first time, it downloads a speech model (Whisper, about 100 MB, from Hugging Face) and keeps it. What you transcribe never leaves your computer.";
    button("Cancel", false, close);
    button("Download and transcribe", true, async () => { await save({ aquarisTranscribeOk: true }); go(); });
  });
}

filesMenuHooks.push((fx, kind) => {
  if (kind !== "item" || !inChrome || typeof plKind !== "function") return [];
  const items = fx.chosen().filter(i => !i.drive && !i.dir);
  if (items.length !== 1 || !["audio", "video"].includes(plKind(items[0].name))) return [];
  return [["Transcribe…", () => transcribeFile(fx, items[0])]];
});
