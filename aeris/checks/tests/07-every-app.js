// Every app made for Aquaris opens, draws something and closes without errors
const ids = ["files", "notepad", "calculator", "clock", "paint", "weather", "arcade", "capture", "aquadrop", "studio", "terminal", "pcgames", "aquaapps", "player"];
const broken = [];
for (const id of ids) {
  await closeAll();
  if (!app(id)) { broken.push(id + " (missing)"); continue; }
  try { openApp(id); } catch (e) { broken.push(`${id} (${e.message})`); continue; }
  await wait(1200);
  const w = T.wins.find(x => x.app.id === id);
  const body = w?.el.querySelector(".body, .page");
  if (!w || !body || body.getBoundingClientRect().width < 50 || !body.children.length) broken.push(id + " (empty)");
}
check(!broken.length, "Apps that didn't open properly: " + broken.join(", "));
