# Aquaris feature-gap design specs (P0/P1)

*ARC, Art & Design Lead. Written 5 December 2026 for the Aquaris next-round feature sprint, following Aqua's `RESEARCH-FEATUREGAPS.md`.*

Covers the P0 and P1 items from that research: window overview, embedded Aeris command parity, OS magnifier entry point, calendar events, hot corners, emoji/character picker. All six extend the existing gel system (`DESIGN.md`, `DESIGN-HIGH-CONTRAST.md`) — no new visual language, no new component primitives. Every new surface reuses `--glass`/`--shadow-2`/`--gel-rim` tokens, the 12px window / 8px control / 4px-step spacing scale, and must carry `--text-scale` and `[data-contrast="high"]` support from day one per `DESIGN-HIGH-CONTRAST.md` — these are not a follow-up pass.

P2 items (multi-monitor, persistent clipboard sync) are out of scope here per Aqua's recommended order; they need cross-platform QA before design work is useful.

---

## 1. Window overview (P0)

**Pattern it follows:** `#launcher`'s full-screen frosted layer, not a new overlay type.

**Trigger:** a dedicated hot corner or shortcut (see §5) opens it; same dismiss conventions as the launcher — `Esc`, click empty space, or re-trigger the shortcut.

**Layout:**
- Full-screen frosted scrim: `background: color-mix(in srgb, var(--glass), transparent 10%)`, same recipe as `#launcher .ln-panel`, not a flat dim.
- A horizontal row of Space "cards" across the top, each a scaled-down (≈180×110px at 1x) rounded-12px tile showing that Space's windows in miniature; the active Space's card gets `var(--gel-rim-accent)`. Space dots below each card match the existing Space-switcher dots already in the top bar — reuse that component, don't redraw it.
- Below the Space strip, the focused Space's windows laid out as live or static thumbnails (static-first: see Risks in Aqua's research re: locked/napped apps), each a 12px-radius card with the app's squircle icon badge bottom-left (24px, matching dock icon treatment) and the window title underneath in 13px `--muted`, `calc(13px * var(--text-scale))`.
- Thumbnail focus ring: `var(--gel-rim-accent)` on keyboard focus/hover, same visual weight as existing focus states — no bespoke ring style.
- Empty state (no open windows): the launcher's existing empty/placeholder treatment, not a new illustration.

**Interaction:**
- Arrow keys move focus across thumbnails (grid order, wraps at row ends); `Enter`/click raises that window and closes the overview; `Tab`/`Shift+Tab` cycle Space cards.
- Dragging a window thumbnail onto a different Space card moves that window to that Space (mirrors existing drag-to-Space behavior from the Space switcher, just exposed here too).
- `Delete`/middle-click on a thumbnail closes that window without leaving the overview — only new interaction in this spec, needs a brief (150–250ms) fade-out matching standard motion duration, skipped entirely under Reduce motion (thumbnail just disappears).

**Motion:** entry/exit is the same spring-in/fade used for `#launcher`; respects Reduce motion (cut to a plain fade, no scale).

**Accessibility:** overview container gets `role="application"` with a labelled region per Space; each thumbnail is a focusable button with an accessible name of "`{app name}`, `{window title}`"; high-contrast mode swaps the scrim to the opaque `--glass` (0.97 alpha) value already defined for `[data-contrast="high"]`, and thumbnail borders use `--gel-rim` (hard 2px outline) instead of the soft shadow.

---

## 2. Embedded Aeris command parity (P0)

**Problem:** the embedded Aeris surface inside Aquaris windows currently exposes less than the standalone Aeris window (Reader, Split view, bookmarks, history, downloads). Full Aeris stays the source of truth for all browser data — this is a UI exposure gap, not a new data store.

**Pattern it follows:** the existing Aeris toolbar inside Aquaris, extended, not replaced.

**Layout:**
- Add four icon buttons to the embedded toolbar's right cluster, same 24–28px bordered/plain button style as the rest of Aquaris chrome (per `DESIGN.md`'s "mostly plain/bordered" button rule): Reader, Split view, History, Downloads. Bookmarks star stays where it already is if present; if not, it joins this cluster in the same style.
- Reader and Split view toggle in place (no new window) — same behavior as standalone Aeris.
- History and Downloads open as a **side sheet**, not a popover: slides in from the right, full window height, 280px wide, `var(--glass)` background at the frosted-but-readable alpha (0.88–0.97 range already used for flyouts), hairline `--line` left border, matching the sidebar pattern in `DESIGN.md` §"Windows: a sidebar on the left" — this is the same idea mirrored to the right since it's a transient reveal, not primary navigation.
- Side sheet rows: 28px list rows with hairline separators, 13px text — identical spec to the sidebar row style already defined in `DESIGN.md`.

**Interaction:** side sheet dismisses via its own close button, `Esc`, or clicking outside it; opening History/Downloads while the other is open swaps the sheet content rather than stacking sheets.

**Accessibility:** side sheet is a labelled `dialog`-pattern region (non-modal, doesn't trap focus from the page) with a visible close button; buttons get accessible names ("Reader view", "Split view", "History", "Downloads"), not icon-only with no label.

---

## 3. OS magnifier entry point (P0)

**Decision per Aqua's research:** do not build an in-Aquaris magnifier — it can't cover the real Aeris/OS surface. This is a discoverability affordance only.

**Layout:** one row in Settings → Accessibility (new section if one doesn't exist yet, otherwise appended to the existing a11y section from the text-scale/high-contrast work): label "Screen magnifier", muted 11px helper line below it ("Opens your system's built-in magnifier"), a plain/bordered button on the right reading "Open" — same grouped-row pattern as every other Settings row in `DESIGN.md` ("Lists and forms: grouped rows... label on the left, control on the right").

**Also add:** the same action surfaced as a Quick Settings tile (the existing light/dark, glass-level, wallpaper, nap-hidden-apps row) — a small icon tile, same size/style as neighboring tiles, so it's reachable without opening Settings.

**Interaction:** button/tile triggers the OS-native magnifier launch path per platform (Windows Magnifier, macOS Zoom, GNOME/KDE zoom) — engineering's call on the exact launch mechanism per `RESEARCH-FEATUREGAPS.md`; if a platform has no scriptable launch path, the row still shows but opens that OS's accessibility settings page instead of silently failing.

**No new icon family needed** — reuse an existing magnifier/zoom glyph if one already exists in the icon set; if not, one new squircle icon following `DESIGN.md`'s icon rule (lit object on its own background, light from top, soft shadow) — a simple magnifying glass, not a generic gear.

---

## 4. Calendar events / agenda (P1)

**Pattern it follows:** the existing calendar flyout in the top bar, extended with a new section — not a new flyout.

**Layout:** below the existing date grid, add an "Agenda" section: small muted uppercase section header (matches `DESIGN.md`'s "Section headers small and muted"), then grouped rows — each event a row with a small coloured dot (event source colour, not a new palette) + time (13px) + title (13px, truncates) + muted secondary line for location/calendar name (11px) if present. Same hairline-separator grouped-row look as Settings.

**Empty/unconfigured state:** if no calendar provider is connected, show one muted line ("No calendar connected") plus a plain/bordered "Connect calendar" button — opens Settings → Accounts (or wherever provider linking lives), never silent account scraping per Aqua's research.

**Scope for v1:** read-only agenda display. No event creation/editing UI in this pass — that's a larger follow-up once a provider integration exists.

**Accessibility:** agenda rows are in the flyout's existing focus order (arrow-key navigable list, matching how the date grid already works); each row's accessible name reads as "`{time}`, `{title}`".

---

## 5. Hot corners (P1)

**Settings UI:** new "Hot corners" row group in Settings → Desktop (or wherever Space/tiling settings live): a 2×2 mini diagram of the four screen corners (simple rounded-square outline representing the screen, 4 small dots at the corners), each corner tappable/clickable to assign an action from a dropdown (None / Window overview / Launcher / Show desktop / Lock). Matches the grouped-rows-with-control-on-right pattern; the corner diagram is the one exception that's a small custom visual, kept minimal (outline + dots, no gloss, no icons inside it).

**Default:** all four corners "None" — opt-in only, per Aqua's research risk note about accidental activation.

**Activation feedback:** on reaching a corner with an assigned action, a small radial dwell indicator appears at that corner (a thin arc filling clockwise over the dwell delay, ~400–600ms, using `--accent`) so the user sees it's about to fire and can back off; cancels instantly on pointer movement away from the corner. Under Reduce motion, skip the arc animation and use a simple delayed trigger instead (no progress visual, same delay).

**Accessibility:** hot corners are a pointer-only convenience feature; every action they trigger must already have a keyboard shortcut (window overview and launcher already do) so keyboard-only users aren't blocked from the same functionality.

---

## 6. Emoji / character picker (P1)

**Pattern it follows:** a normal Aquaris utility window (like Calculator or Notepad), not a popover.

**Layout:** small fixed-size utility window (≈340×420px), 12px window radius per the standard. Top: a search field (same `.seg`-style input as elsewhere) with placeholder "Search emoji". Below: horizontal category tab strip (Smileys, People, Animals & Nature, Food, Activities, Travel, Objects, Symbols, Flags, Recent — "Recent" first if non-empty) using the existing tab/segment visual style. Grid below: emoji in a dense grid, 32px touch targets, hover/focus state = subtle `--line`-coloured rounded-8px highlight behind the glyph (not a gel pill — emoji are user content per `DESIGN.md`'s existing emoji exception, the chrome around them stays neutral).

**Interaction:** arrow keys navigate the grid, `Enter` inserts at cursor/copies to clipboard (context-dependent, same as OS pickers), typing in search filters live by name/keyword, clicking a category tab jumps the grid scroll position.

**Reinforces existing rule:** `DESIGN.md`'s "no emoji anywhere in the system's interface" is about Aquaris's own chrome (labels, icons, system messages) — this picker's *content* is emoji by definition and is exempt, same as it would be for any text input field. Nothing about this feature changes that rule elsewhere.

**Accessibility:** each emoji cell has an accessible name (its Unicode short name, e.g. "grinning face"); search field has a visible label even if placeholder-only visually (aria-label); grid is a proper `listbox`/`grid` role so screen readers announce position.

---

## Shared implementation notes for R.P.I

- Every new surface above must read `--text-scale` and respond to `[data-contrast="high"]` the same way existing gel surfaces do — wrap new `font-size` rules in `calc(Npx * var(--text-scale))` per the convention in `DESIGN-HIGH-CONTRAST.md`, and don't hardcode colors that bypass `--glass`/`--surface`/`--line`/`--accent` tokens.
- All new overlays (window overview, side sheet, hot-corner diagram, picker window) must respect Reduce motion with instant/simple fallbacks as noted per feature above.
- No new icon family or button shape — reuse `.seg` inputs, plain/bordered buttons, squircle icon badges, and the sidebar/grouped-row patterns already in `DESIGN.md` throughout.

**Status:** Complete
**Deliverable / Path:** `G:\Claude Projects\aero-browser\aquaris\DESIGN-FEATUREGAPS.md`
**Next Action:** `@R.P.I` — build the P0 items first (window overview, embedded Aeris parity, magnifier entry point), then P1, against this spec and `RESEARCH-FEATUREGAPS.md`.
