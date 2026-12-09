// Websites in windows: the title bar has Back, Forward and Copy the link
await closeAll();
const page = n => "data:text/html," + encodeURIComponent(`<title>Page ${n}</title><h1>Page ${n}</h1>`);
W.openApp(C({ id: "checkweb", name: "Check site", url: page(1), color: "#3366cc", symbol: "globe" })); await wait(2500);
const w = T.wins.find(x => x.app.id === "checkweb");
if (check(w, "The test website didn't open in a window")) {
  const bar = s => w.el.querySelector(".titlebar " + s);
  check(bar(".t-back") && bar(".t-fwd") && bar(".t-copy"), "The title bar has no Back, Forward or Copy link button");
  check(bar(".t-back").disabled && bar(".t-fwd").disabled, "Back or Forward is on before there's anywhere to go");
  W.loadView(w.view, page(2)); await wait(2000);
  check(!bar(".t-back").disabled, "Back didn't light up after going to another page");
  bar(".t-back").click(); await wait(2000);
  check(/Page%201|Page 1/.test((w.view.currentURI?.spec || "")), "Back didn't go back: " + (w.view.currentURI?.spec || ""));
  check(!bar(".t-fwd").disabled, "Forward didn't light up after going back");
  bar(".t-fwd").click(); await wait(2000);
  check(/Page%202|Page 2/.test((w.view.currentURI?.spec || "")), "Forward didn't go forward: " + (w.view.currentURI?.spec || ""));
  // (the real clipboard isn't touched: the check swaps in a stand-in copier)
  let copied = "";
  const realCopy = W.copyLink;
  W.copyLink = Cu.exportFunction(u => { copied = u; }, W);
  try { bar(".t-copy").click(); await wait(300); } finally { W.copyLink = realCopy; }
  check(/Page/.test(copied), "Copy the link didn't copy the page's link");
  await shot("31-webapp-bar");
}
await closeAll();
