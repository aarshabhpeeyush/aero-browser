// The Aquaris and Minimal styles, light and dark, switch without errors
const keep = { aquarisTheme: T.settings.aquarisTheme, aquarisMode: T.settings.aquarisMode };
openApp("calculator"); await wait(800);
for (const theme of ["gel", "minimal"]) for (const mode of ["light", "dark"]) {
  await W.save(C({ aquarisTheme: theme, aquarisMode: mode })); await wait(500);
  check(doc.body.classList.contains("gel") === (theme === "gel"), `The ${theme} style didn't switch on`);
  await shot(`08-looks-${theme}-${mode}`);
}
await W.save(C(keep));
