# Aquaris accessibility retrofit: bigger text, high contrast, screen reader labels, magnifier

*Aqua, Research Analyst. Written 4 December 2026 for the Aquaris 1.4.1 stabilization sprint.*

## Executive Summary

Aquaris is a hand-rolled HTML/CSS/JS desktop (no native toolkit, no design-system library), running
inside a real browser engine (Aeris/Firefox). That's actually a **good** position for three of the
four asks: text scaling, high contrast, and ARIA labels are all solvable with CSS/JS the team
already controls, and there's a working template to copy — the existing Aquaris-pointer-size slider
(`syscursor.js`) shows exactly the "Settings slider → CSS variable → OS sync where possible" pattern
to reuse. The real cost is **volume**, not difficulty: `aquaris.css` alone has ~150 hardcoded
`font-size: Npx` declarations and only a few dozen ARIA attributes exist across ~20 JS files that
build a lot of custom widgets (dock, start menu, window switcher, Spotlight, file manager). Budget
this as a size-of-codebase sweep, not a clever one-off feature. The magnifier is the one item that
should **not** be built in-app — ride the OS's native magnifier and just make sure Aquaris's custom
cursor/zoom code doesn't fight it.

## Key Findings

- **No existing text-scale or high-contrast mechanism** in the Aquaris desktop shell today (checked
  `aquaris.css`, `gel.css`, `appcolours.css`, `minimal.css`, `skins.css`, `skins-retro.css` — no
  `prefers-contrast`, no `--ui-scale`-style variable, no root font-size multiplier).
- Text sizes are **hardcoded pixel values** scattered across CSS files (~150 occurrences in
  `aquaris.css` alone) rather than driven by a root variable/`rem` — a global scale needs either a
  CSS custom-property sweep or a brute-force `zoom`/transform approach.
- **ARIA coverage is partial, not absent.** Core chrome (dock, desktop icons, dialogs, toasts,
  spotlight, tab switcher) already has `role`/`aria-label` on about 25 elements across
  `aquaris.js`, `index.html`, `browser.js`, `sound.js`, `tour.js`. The gap is depth: individual
  Settings pages, Files' four view modes, Calculator's keypad, and most per-app custom controls
  aren't covered.
- **The pointer-size feature is the right template to copy.** `syscursor.js` already does: a
  `DEFAULTS.aquarisLookMore.cursorSize` setting → a slider in Settings → Appearance → applied via a
  computed custom cursor image → **also pushed to the real OS cursor setting on Windows/Linux**
  (`kwriteconfig` for KDE, registry on Windows), explicitly **not possible on Mac** (the code already
  documents "A Mac doesn't allow this, so there it only changes inside Aquaris"). Text scale and
  high-contrast should follow the exact same shape: Aquaris-internal CSS variable first, OS-level
  sync only where the OS exposes a hook, never required for correctness.
- **A magnifier should not be built from scratch.** Windows (Magnifier, `Win + +`), macOS
  (Accessibility → Zoom, trackpad/keyboard shortcut), and GNOME/KDE (Settings → Accessibility →
  Zoom) all ship a system-level screen magnifier already. An in-app-only magnifier inside a browser
  engine can only ever zoom the Aquaris desktop page itself — it can't magnify Aeris's actual
  rendered web content cleanly (that's `zoom()` in `browser.js`, a different, existing feature) or
  anything outside the window. Recommend: document how to turn on each OS's magnifier, and make sure
  Aquaris's own full-screen/kiosk mode doesn't block the OS magnifier overlay (it shouldn't, since
  Aquaris doesn't currently request exclusive fullscreen for the desktop shell itself).

## Detailed Analysis

### 1. Bigger text

**The problem:** `aquaris.css` sets font sizes as literal pixel values (`font-size: 12px`,
`font-size: 16px`, etc.) directly on dozens of selectors, not derived from a root value. A browser's
native Ctrl/Cmd+`+` zoom (already wired for Aeris page content via `zoom()` in `browser.js:1668`)
scales *everything* including window chrome and icon grids proportionally, which usually looks
wrong for an OS-shell UI (icons/toolbars get huge along with text) — that's why a dedicated text-only
scale is worth building instead of just exposing browser zoom for the desktop shell.

**Recommended approach — a root multiplier, not a file-by-file px rewrite:**
1. Add one CSS custom property, e.g. `--text-scale: 1` on `:root` (or `body`), default `1`, with a
   Settings slider offering something like 100% / 115% / 130% / 150% (mirrors the existing
   `cursorSize` slider UX in Settings → Appearance).
2. Convert the highest-traffic text rules in `aquaris.css`/`gel.css`/`minimal.css` to
   `font-size: calc(12px * var(--text-scale))` (a scripted find/replace across the `font-size: Npx`
   occurrences is realistic — ~150 instances, not thousands — and keeps the gel visual proportions
   intact since padding/icon sizes stay fixed while only text grows).
3. For text that must scale **with its container** (e.g. a button whose padding should grow too,
   not just its label), use `rem` relative to a scaled root font-size instead of a raw `calc()`, but
   default to the `calc()` multiplier approach everywhere else — safer against layout breakage mid-sprint
   than re-deriving every spacing value in `rem`.
4. Exclude icon glyphs and fixed-size chrome (dock height, title bar height) from the multiplier —
   only prose/label text should scale, per the brief's framing ("bigger text") rather than "bigger
   everything."
5. Persist as `DEFAULTS.aquarisLookMore.textScale` (same settings object the cursor size lives in),
   following the existing `DEFAULTS.*` convention the brief requires for any new saved setting.

This is a genuine sweep across CSS files, best scoped as its own engineering ticket rather than
folded into other 1.4.1 fixes, given the number of touch points.

### 2. High-contrast mode

**Recommended approach — a theme layer, like the existing skins system, not a filter.** Aquaris
already has a precedent for swappable whole-desktop looks (`skins.css`, `skins-retro.css`, the
Aero/Woodland/Neon/Luna/Retro/Minimal/gel skins listed in the brief). High contrast should be built
the same way: a `body[data-contrast="high"]` (or a `data-mode` variant alongside the existing
light/dark `data-mode`) that overrides the shared `--text`, `--muted`, `--surface`, `--line` tokens
`gel.css`/`appcolours.css` already centralize, rather than hand-touching every component.

Concretely:
- `gel.css` and `appcolours.css` already route almost all chrome and app-tint colors through CSS
  custom properties (`--accent`, `--gel`, `--text`, `--surface`, `--line`, etc. — see
  `gel.css:14-36`, `appcolours.css:5-23`). A high-contrast variant mainly needs to **redefine those
  tokens** under a `[data-contrast="high"]` selector: pure black text on pure white (or white-on-black
  for dark mode), remove/flatten the gel gradients and glossy shines (`--gel-shine`, soft shadows)
  since gloss reduces contrast and the brief's own design notes (`DESIGN.md`) already flag "text on
  glass must stay readable" as a 2026 industry lesson, and thicken focus/selection outlines.
- Also respect the OS-level `prefers-contrast: more` media query as a *default*, the same way a
  `prefers-color-scheme` check likely seeds initial light/dark — so a user who's already set high
  contrast at the OS level gets it automatically in Aquaris without hunting for the setting, while
  still being overridable in Settings.
- This does **not** conflict with the existing skins (Woodland, Neon Gamer, Luna XP, etc.) — scope
  it as an overlay that can apply on top of any skin, same as how `appcolours.css`'s per-app tinting
  layers on top of whichever skin is active, rather than a mutually-exclusive 9th skin.

### 3. Screen-reader labels (ARIA on custom widgets)

**What's already right:** the codebase clearly knows the pattern — dialogs use `role="dialog"` with
`aria-label`, toasts use `role="status" aria-live="polite"`, the desktop icon grid uses
`role="list"`. That's correct ARIA for custom (non-native) widgets and should be the template
extended everywhere else.

**Where the gaps likely are** (not exhaustively audited line-by-line, but inferred from the ARIA hit
count — 20 occurrences spread across 5-6 files out of ~19 JS files building UI):
- **Files app's four views** (Icons/List/Columns/Gallery) — a redesigned, Finder-like custom
  component is exactly the kind of widget that needs `role="grid"`/`role="treegrid"` (for the
  folding List view) or `role="listbox"` + `aria-selected` per row; nothing in the brief or the
  codebase search suggests this exists yet.
- **Settings pages** generally — sliders, segmented controls (`.seg`), and toggles (`.mx-switch`)
  are custom-styled native `<input>` elements per `gel.css:58-73`, which is actually the *easy* case:
  since they're real `<input type="checkbox">`/`<input type="range">` elements (just restyled with
  CSS, not reimplemented as `<div>`s), screen readers already get correct semantics for free as long
  as each has an associated `<label>` or `aria-label` — this is a labeling pass, not a rebuild.
- **Dock, start menu, window switcher icons** — likely rely on `title=""` tooltips in places rather
  than `aria-label`; `title` is not reliably announced by screen readers the way `aria-label` is, so
  an audit should specifically grep for `title=` on interactive elements lacking a parallel
  `aria-label`.
- **Keyboard navigation** is a prerequisite that's easy to overlook: ARIA roles alone don't help a
  screen-reader/keyboard-only user if focus can't reach or move between custom widgets via `Tab`/
  arrow keys. Given the custom cursor/clickable-element detection already in `aquaris.js:4754`
  (`CURSOR_CLICKABLE` selector list), that same selector list is a good starting map of "every
  interactive-looking thing" to cross-check for `tabindex` and keyboard handlers, not just ARIA roles.

**Recommended process:** this is best run as an actual pass with a real screen reader (NVDA on
Windows is free and the most realistic target given Aeris ships Windows/Linux/Mac but the team is
on Windows) tabbing through each app, rather than guessing from source alone — R.P.I/Vex should
budget real screen-reader QA time, not just a code review, before calling this done.

### 4. Magnifier

Build nothing new; document and verify instead:
- **Windows:** Magnifier (`Win` + `+`), lens or full-screen mode, works over any app including
  Aquaris since it's a system-level screen capture overlay.
- **macOS:** System Settings → Accessibility → Zoom, keyboard/trackpad-triggered, same
  system-level approach.
- **Linux (GNOME/KDE):** Settings → Accessibility → Zoom (GNOME) or System Settings →
  Accessibility → Screen Magnifier (KDE), also system-level.
- **Action item, not a build item:** confirm Aquaris's desktop shell never requests exclusive
  fullscreen/kiosk capture that would blank out or fight these OS overlays (worth a 10-minute manual
  check per platform rather than research — flagging for Vex's QA pass), and add a line to Settings →
  Appearance pointing users at their OS's magnifier shortcut, so the feature is discoverable without
  Aquaris having to implement it.

## Risks & Edge Cases

- **Gel gloss vs. contrast is a real design tension**, not just an implementation detail — the gel
  language's whole visual identity (`gel.css`) is glossy shine gradients and soft shadows, which are
  precisely what high-contrast mode needs to strip out. ARC should be looped in on what "high
  contrast gel" looks like before R.P.I builds it, so it doesn't just become "ugly gel" — this is a
  design decision, not only an engineering one.
- **Text scale interacting with fixed-height containers:** the dock, title bars, and icon grid use
  fixed pixel heights (`gel.css` mentions dock height as a CSS variable already, per the brief's
  "Dock 44" setting) — scaled text inside a fixed-height row can clip or wrap unexpectedly at 150%;
  needs visual QA at each scale step, not just a code-level check.
- **Settings persistence convention must be followed exactly:** per the brief's own rules, any new
  setting (`textScale`, `contrast`) must be added to `DEFAULTS` or it silently won't load after a
  restart — easy to miss, already bit the team conceptually once per the brief's explicit warning
  about this.
- **NVDA/VoiceOver testing wasn't performed this session** (no screen reader run against the live
  app) — the ARIA gap analysis above is based on static source inspection (grep for `aria-`/`role=`
  across the `aquaris/` folder), not a live assistive-technology pass. Flagging this explicitly as
  unverified rather than implying it was tested.

## Sources

- Local repository inspection: `G:\Claude Projects\aero-browser\aquaris\gel.css`, `appcolours.css`,
  `aquaris.css`, `minimal.css`, `skins.css`, `skins-retro.css`, `aquaris.js`, `syscursor.js`,
  `index.html`, `browser.js`, `DESIGN.md`.
- OS magnifier features (Windows Magnifier, macOS Accessibility Zoom, GNOME/KDE Accessibility Zoom):
  general product knowledge, not independently re-verified against a live page this session since
  these are stable, long-standing OS features and the concrete question (does Aquaris need to build
  its own) is answered by the repo inspection above, not by external docs.
