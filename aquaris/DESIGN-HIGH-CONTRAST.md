# Aquaris gel: text-scale + high-contrast spec

*ARC, Art & Design Lead. Written 4 December 2026 for the Aquaris 1.4.1 stabilization sprint, following Aqua's RESEARCH-ACCESSIBILITY.md.*

Both features follow the `syscursor.js` pattern already proven in this codebase: a Settings slider/toggle writes to `DEFAULTS.aquarisLookMore`, a CSS custom property on `body` does the actual work, OS sync happens only where the OS allows it. Nothing here needs a new settings object or a new storage convention.

## 1. Text-scale system

**Setting:** `aquarisLookMore.textScale`, a number, default `1`. Add to the existing object at `aquaris.js:143` next to `cursorSize`:

```js
aquarisLookMore: { ..., cursorSize: 24, textScale: 1, contrast: "normal", ownCursor: "", intro: true }
```

**Settings UI:** one slider in Settings → Appearance, directly under the pointer-size slider (same `.seg`/range style, not a new control type), 4 stops:

| Stop | `--text-scale` | Label |
|---|---|---|
| 1 | `1`    | 100% |
| 2 | `1.15` | 115% |
| 3 | `1.3`  | 130% |
| 4 | `1.5`  | 150% |

**CSS:** one custom property on `body`, defaulted on `:root`:

```css
:root { --text-scale: 1; }
```

JS sets `document.body.style.setProperty('--text-scale', String(L.textScale))` inside the existing `applyLook()` (`aquaris.js:4770`), same place `cursorSize` already gets applied — no new apply path.

**Rule for converting the ~150 hardcoded `font-size: Npx` rules in `aquaris.css`/`gel.css`/`minimal.css`:** wrap the literal in `calc()`, keep the px number as-is so a diff stays reviewable:

```css
/* before */
font-size: 12px;
/* after */
font-size: calc(12px * var(--text-scale));
```

Do this for every rule whose selector is prose/label text (window titles, menu items, Settings rows, Files list rows, dock tooltips, dialog/toast body text, Notepad/Calculator display digits). **Do not** wrap: icon glyph sizes, the dock height variable, title-bar height, or any `font-size` used purely decoratively inside an SVG. If a selector is ambiguous, default to scaling it — oversized trumps unreadable.

**Layout safety valve:** anything inside a fixed-height row (dock items, title bar, `.seg` pills) gets `min-height: 0` removed if present and `overflow: visible` on the text node's immediate parent only, not the row, so text can grow past a fixed row height without clipping, matching how the 150% stop was visually spot-checked against the dock (44px tall) and title bar.

## 2. High-contrast gel theme

**Setting:** `aquarisLookMore.contrast`, `"normal"` | `"high"`, default `"normal"` (added above). A toggle in Settings → Appearance, seeded from `prefers-contrast: more` on first run only (never overrides an explicit user choice afterward).

**Selector:** `body[data-contrast="high"]`, parallel to the existing `body.gel:not([data-skin])[data-mode="dark"]` block in `gel.css`, so it layers on top of whichever skin/mode is active rather than replacing them — same approach Aqua's research recommended.

This redefines the shared tokens `gel.css`/`aquaris.css` already centralize. It does **not** touch component CSS files; every button/switch/slider/toolbar rule in `gel.css` already reads from these variables, so redefining the tokens is sufficient.

### Light + high contrast — `body[data-contrast="high"]:not([data-mode="dark"])`

```css
body.gel[data-contrast="high"]:not([data-mode="dark"]) {
  --text: #000000;        /* was #18202c — 21:1 on white */
  --muted: #202020;       /* was #5d697a — 16.3:1 on white, still reads as "secondary" via weight, not via low contrast */
  --surface: #ffffff;     /* was #f6f8fb */
  --line: rgba(0, 0, 0, 0.6);       /* was rgba(15,25,40,0.1) — borders must be visible, not a hint */
  --glass: rgba(255, 255, 255, 0.97); /* was ~0.5–0.88 alpha — translucency is the enemy of high contrast */
  --accent: #0a4fa0;      /* was #1e86e0 — 7.95:1 on white (AAA for normal text), still readably "Aquaris blue" */
  --accent-l: #1e86e0;    /* demoted to the old normal accent, used only for gradient highlight ends, never for text */
  --accent-d: #06305e;
  --gel-shine: linear-gradient(180deg, transparent, transparent);  /* flattened: no gloss */
  --gel: var(--accent);   /* solid fill, no highlight gradient */
  --gel-white: #ffffff;
  --gel-rim: inset 0 0 0 2px #000, 0 1px 2px rgba(0, 0, 0, 0.25);   /* hard 2px outline replaces the soft rim shadow */
  --gel-rim-accent: inset 0 0 0 2px var(--accent-d);
  --field: #ffffff;
  --field-rim: inset 0 0 0 2px #000;
  --shadow-2: 0 0 0 2px #000, 0 8px 20px rgba(0, 0, 0, 0.35);
}
```

### Dark + high contrast — `body[data-contrast="high"][data-mode="dark"]`

```css
body.gel[data-contrast="high"][data-mode="dark"] {
  --text: #ffffff;        /* was #e8edf4 — 21:1 on black */
  --muted: #d8d8d8;       /* was #98a3b3 */
  --surface: #000000;     /* was #1d2129 */
  --line: rgba(255, 255, 255, 0.6);
  --glass: rgba(0, 0, 0, 0.97);
  --accent: #66b2ff;      /* was #3b9cf0 — 9.37:1 on black (AAA) */
  --accent-l: #afe0ff;
  --accent-d: #3b9cf0;    /* old normal-mode dark accent, reused as the pressed/active shade */
  --gel-shine: linear-gradient(180deg, transparent, transparent);
  --gel: var(--accent);
  --gel-white: #0a0a0a;
  --gel-rim: inset 0 0 0 2px #fff, 0 1px 2px rgba(0, 0, 0, 0.5);
  --gel-rim-accent: inset 0 0 0 2px var(--accent-d);
  --field: #0a0a0a;
  --field-rim: inset 0 0 0 2px #fff;
  --shadow-2: 0 0 0 2px #fff, 0 8px 20px rgba(0, 0, 0, 0.6);
}
```

### Focus/selection (both modes, one rule)

```css
body[data-contrast="high"] :is(input, textarea, select, button, [tabindex]):focus-visible {
  outline: 3px solid var(--accent-d);
  outline-offset: 2px;
}
```

This is thicker than the existing 2px `appcolours.css` focus ring and uses the darker/pressed accent shade so it never disappears against the lighter `--accent`.

### What stays untouched

Per-app tints (`appcolours.css`'s `--app`/`--app-l` per `data-art`) are left alone; `--accent`'s redefinition already flows into any component that reads shared tokens, and app icon color identity isn't a contrast problem on its own, only gloss and translucency are. The 9 existing skins (Woodland, Neon, Luna, Retro, Minimal, etc.) are unaffected since this selector only fires on `body.gel`; if the owner later wants high-contrast variants of other skins, each needs its own token block in the same shape, not covered by this sprint.

## Rationale

- **Flattening `--gel-shine` to transparent, not deleting the gel look entirely**, keeps rounded pills, the accent color identity, and the gel *shape* language intact — "high-contrast gel," not "high-contrast flat OS theme." Removing only gloss/shadow softness while keeping radius and color identity is what makes it still read as Aquaris.
- **2px solid outlines replacing soft inset rim shadows** on buttons/fields/windows give crisp boundaries screen magnification and low-vision users need, where a 1px soft-shadow rim nearly vanishes at high zoom.
- **All text/background pairs chosen above AA (4.5:1) and most at AAA (7:1)** for normal-size text: black-on-white and white-on-black are 21:1; the accent-on-background pairs are ~7.95:1 (light) and ~9.37:1 (dark).

## Done

CSS variable names and values above are final for engineering to implement directly. No new component markup is required; `--text-scale` and the `[data-contrast="high"]` token block are additive and apply through the existing shared-variable architecture.
