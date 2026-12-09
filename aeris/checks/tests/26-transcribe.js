// Transcribe: Files' right-click menu offers it for a recording, it asks before the model download,
// reads the sound, cuts long recordings into pieces at quiet moments, and writes timed lines.
// (The speech model itself isn't downloaded here.)
await closeAll();
const dir = PathUtils.join(PathUtils.tempDir, "aquaris-transcribe-check");
await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
await IOUtils.makeDirectory(dir, { createAncestors: true });
// A 3-second WAV: a 440 Hz tone, 22,050 a second, stereo
const rate = 22050, n = rate * 3, wav = new DataView(new ArrayBuffer(44 + n * 4));
const str = (o, s) => { for (let i = 0; i < s.length; i++) wav.setUint8(o + i, s.charCodeAt(i)); };
str(0, "RIFF"); wav.setUint32(4, 36 + n * 4, true); str(8, "WAVEfmt "); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 2, true);
wav.setUint32(24, rate, true); wav.setUint32(28, rate * 4, true); wav.setUint16(32, 4, true); wav.setUint16(34, 16, true); str(36, "data"); wav.setUint32(40, n * 4, true);
for (let i = 0; i < n; i++) { const v = Math.round(Math.sin(i / rate * 2 * Math.PI * 440) * 8000); wav.setInt16(44 + i * 4, v, true); wav.setInt16(46 + i * 4, v, true); }
const file = PathUtils.join(dir, "voice memo.wav");
await IOUtils.write(file, new Uint8Array(wav.buffer));
await IOUtils.writeUTF8(PathUtils.join(dir, "notes.txt"), "not a recording");

// The sound comes out at 16 kHz, one channel
const audio = await W.txDecode(file);
check(Math.abs(audio.length - 48000) < 200, `The sound didn't come out at 16 kHz (${audio.length} samples for 3 seconds)`);

// 25 minutes → pieces of about 10 minutes, cut at the quiet spot
const long = new W.Float32Array(25 * 60 * 16000).fill(0.3);
long.fill(0, 600 * 16000 - 3 * 16000, 600 * 16000 - 3 * 16000 + 1600);
const pieces = W.txPieces(long);
check(pieces.length === 3, `25 minutes was cut into ${pieces.length} pieces, not 3`);
check(Math.abs(pieces[0][1] / 16000 - 597.05) < 0.2, `The first cut wasn't at the quiet moment (${(pieces[0][1] / 16000).toFixed(2)} s)`);
check(pieces.at(-1)[1] === long.length && pieces.every((p, i) => !i || p[0] === pieces[i - 1][1]), "The pieces leave gaps");

// Timed lines, and the model's "[BLANK_AUDIO]" left out
const lines = W.txLines(C([{ at: 600, res: { chunks: [{ t: [3.2, 5], text: " Hello there." }, { t: [6, 7], text: "[BLANK_AUDIO]" }] } }, { at: 3700, res: { text: "Later.", chunks: [] } }]));
check(lines.join("|") === "[10:03] Hello there.|[1:01:40] Later.", "The transcript lines are wrong: " + lines.join("|"));

// Files: Transcribe… on the recording only, and it asks about the download first
await W.save(C({ aquarisTranscribeOk: false }));
openApp("files"); await wait(1500);
const w = T.wins.find(x => x.app.id === "files");
if (!check(w?.fx, "Files didn't open")) return;
w.fx.go(dir); await wait(900);
w.el.querySelector('.fx-views [data-v="details"]')?.click(); await wait(500);
const rowOf = name => [...w.el.querySelectorAll(".fx-list .fx-item")].find(r => r.textContent.includes(name));
const menuFor = async name => {
  const r = rowOf(name);
  r?.click(); await wait(200);
  r?.dispatchEvent(new d.MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 300, clientY: 300 })); await wait(400);
  const items = [...doc.querySelectorAll("#menu:not([hidden]) button")];
  doc.dispatchEvent(new d.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await wait(200);
  return items;
};
check(!(await menuFor("notes.txt")).some(b => b.textContent.includes("Transcribe")), "A text file was offered Transcribe");
const items = await menuFor("voice memo.wav");
const tx = items.find(b => b.textContent.includes("Transcribe"));
if (!check(tx, "The recording's right-click menu has no Transcribe")) return;
rowOf("voice memo.wav")?.dispatchEvent(new d.MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 300, clientY: 300 })); await wait(400);
[...doc.querySelectorAll("#menu:not([hidden]) button")].find(b => b.textContent.includes("Transcribe"))?.click(); await wait(500);
const sheet = w.el.querySelector(".mx-sheet");
check(sheet && /100 MB/.test(sheet.textContent) && /never leaves/.test(sheet.textContent), "Transcribe didn't ask before downloading the speech model");
await shot("26-transcribe");
[...(sheet?.querySelectorAll("button") || [])].find(b => b.textContent === "Cancel")?.click(); await wait(300);
check(!w.el.querySelector(".mx-sheet"), "Cancel didn't close the Transcribe sheet");
check(!W.document.querySelector(".tx-bar") && !doc.querySelector('browser[src*="transformers"]'), "Something started downloading after Cancel");
await IOUtils.remove(dir, { recursive: true, ignoreAbsent: true });
