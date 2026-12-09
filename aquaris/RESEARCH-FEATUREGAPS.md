# Aquaris feature-gap research

Research date: 5 December 2026  
Scope: Aquaris desktop shell and the Aeris browser surface in `aero-browser/aquaris/`.

## Executive Summary

Aquaris already covers more baseline desktop behavior than the old brief suggests: search-first launching, named Spaces, tiling and snapping, clipboard history, notifications, quick settings, Files views and Quick Look, app folders, iPad sync, screen capture, multiple windows, and full Aeris browser history, bookmarks, downloads, Reader view, Split view, and side panels. Those should not be re-planned as new features.

The highest-value missing work is a visual window overview, real multi-monitor behavior, and a small set of discoverability and parity improvements. The recommended order is: window overview, embedded Aeris command parity, OS magnifier entry point, calendar events, hot corners, emoji/character picker, then multi-monitor and persistent clipboard sync as larger follow-up work.

Design direction: preserve Aquaris's own identity and borrow conventions, not Apple or Windows branding. Use the existing gel tokens, 12px window geometry, 4px spacing scale, short meaningful motion, frosted surfaces only for transient overlays, and the existing high-contrast and reduced-motion paths.

## Detailed Analysis

### Current features checked and excluded from the gap list

| Area | Already present in the repository | Evidence |
|---|---|---|
| Search and launch | Spotlight searches apps, windows, tabs, files, settings, notes, captures, sums, and the web | `aquaris.js`, `desk.js`, `tour.js` |
| Desktops | Named Spaces, switching, moving windows between Spaces, keyboard shortcuts | `desk.js`, `addons.js` |
| Tiling | Tide Tiler, directional focus, swapping, fill, float, layouts | `addons.js` |
| Clipboard | 25-item in-memory text/link history, `Ctrl+Shift+V` | `desk.js` |
| Desktop shell | Dock, multiple windows, quick settings, notifications, Do Not Disturb, widgets | `aquaris.js`, `desk.js`, `live.js` |
| Files | Icons, List, Columns, Gallery, Recents, tags, Quick Look, path bar, file operations | `aquaris.js` |
| Browser baseline | Full Aeris exposes bookmarks, history, downloads, Reader view, Split view, side panel, extensions, and saved passwords | `aeris/addon/api/parent.js`, `aquaris/browser.js` |
| Accessibility | Text scaling, high contrast, ARIA retrofit, keyboard labels and roles | `a11y.js`, `DESIGN-HIGH-CONTRAST.md` |
| Device sync | Optional local Wi-Fi sync between computer and iPad for look, wallpaper, notes, apps and desktop state | `live.js` |

### Prioritized gaps

| Priority | Missing or incomplete feature | Reference convention | Rough effort | Design-language impact |
|---|---|---|---|---|
| P0 | **Window overview / task switcher** | macOS Mission Control shows all windows and Spaces; GNOME Activities shows live window thumbnails; Windows Task View provides an overview | Medium, 3 to 5 days | High. Add a frosted, keyboard-first overview layer with live or static thumbnails, app icons, Space dots, and a clear focus ring. Reuse gel surfaces, not a new card style. |
| P0 | **Embedded Aeris command parity** | Chrome and Firefox users expect Reader, Split view, bookmarks, history and downloads from the active browser window | Medium, 2 to 4 days | Medium. Add compact toolbar actions or an Aeris side sheet inside the Aquaris window. Keep full Aeris as the source of truth; do not duplicate browser storage. |
| P0 | **Accessibility entry point for the OS magnifier** | Windows Magnifier, GNOME Zoom and KDE accessibility zoom operate above every app, including Aquaris | Low, 1 to 2 days | Medium. Add an Accessibility section or quick action that explains and launches the native path where possible. Do not build an in-page magnifier that cannot cover the real Aeris window. |
| P1 | **Calendar events and agenda** | GNOME's top bar calendar includes appointments; macOS's date and notification surfaces connect users to schedule information | Medium, 2 to 4 days for a provider-backed first version | Medium. Keep the existing calendar flyout and add an agenda section with the same grouped rows and muted secondary text. Start with a web calendar app link or explicit provider integration, not silent account scraping. |
| P1 | **Hot corners** | GNOME's top-left hot corner opens Activities; macOS supports corner actions such as Mission Control and Desktop | Low to medium, 1 to 3 days | High. Add four corner targets in Settings with a short delay and visible preview. Respect Reduce motion and avoid accidental activation near resize handles. |
| P1 | **Emoji and character picker** | Windows Emoji and more, macOS Character Viewer, and KDE's emoji picker provide system-wide insertion | Low to medium, 2 to 3 days | Medium. Use a normal Aquaris utility window with search, categories, recent items, and keyboard navigation. Emoji are user content, so the no-emoji rule for Aquaris chrome remains intact. |
| P2 | **Real multi-monitor support** | Windows moves windows across displays; macOS supports display-specific Spaces; current KDE work is adding per-screen virtual desktops and session restore | High, 5 to 10 days plus Windows, Linux and Mac QA | High. The shell currently lays out windows in one desktop rectangle. Add display-aware bounds, per-display dock/Space policy, display reconnect handling, and persisted window placement. Never let the gel dock or overview span displays unexpectedly. |
| P2 | **Persistent, optional clipboard history and device sync** | Windows stores up to 25 items and can sync clipboard content; KDE Klipper stores history; Apple Universal Clipboard transfers copied content between nearby devices | Medium to high, 4 to 7 days | Medium. Keep the current ephemeral default for privacy. Add an explicit opt-in, per-account encrypted store, item expiry, clear-all, and a separate setting before allowing iPad sync. Never sync passwords or sensitive fields by default. |

### Recommended first slice

1. Window overview, because it makes the existing multi-window and Spaces work discoverable without adding a new data model.
2. Embedded Aeris parity, because the full browser already owns most of the behavior and the shell only needs to expose it.
3. Magnifier entry point and keyboard help, because the native OS tools are safer and more capable than an Aquaris-only implementation.
4. Calendar events, hot corners, and emoji picker as small independent additions.
5. Multi-monitor and persistent clipboard sync only after cross-platform test coverage is available.

## Risks & Edge Cases

- Do not describe existing features as missing. A new overview should index current windows and Spaces rather than create a second task model.
- The browser has two surfaces: embedded Aeris inside Aquaris and the full Aeris window. Feature parity work must preserve the distinction and avoid duplicating bookmarks, history, downloads or passwords.
- Multi-monitor behavior needs real Windows, Linux and Mac testing. Virtual display emulation is insufficient for dock placement, DPI, monitor removal, and fullscreen transitions.
- Clipboard data can contain passwords, payment details and private text. The current in-memory behavior is the safer default. Any persistence or sync must be opt-in, encrypted, expiring, and easy to clear.
- Hot corners conflict with resize and drag zones. Require a dwell delay, cancel on pointer movement, and provide a disable switch.
- Window overview thumbnails may contain private content. Do not write thumbnails to disk, and hide or blur them when an app is napped or locked.
- Calendar integration needs an explicit account/provider decision. A local static agenda is safe for the first UI pass; account access should be a separate, consented integration.
- Every new control needs ARIA naming, keyboard focus order, visible focus rings, text-scale support, high-contrast tokens, and reduced-motion behavior.

## Sources

- Microsoft, [Windows keyboard shortcuts](https://support.microsoft.com/en-us/accessibility/windows/keyboard-shortcuts-in-windows), including Task View, Clipboard History and Magnifier shortcuts.
- Microsoft, [Using the clipboard](https://support.microsoft.com/en-us/windows/apps/using-the-clipboard), including 25-entry history, pinning, clearing and optional sync.
- Microsoft, [Setting up and using Magnifier](https://support.microsoft.com/en-us/windows/apps/phonelink/setting-up-and-using-magnifier), including full-screen, lens and docked views.
- GNOME Help, [Visual overview](https://help.gnome.org/gnome-help/shell-introduction.html), including window overview, search, workspaces and the hot corner.
- GNOME Help, [Accessibility and magnification](https://help.gnome.org/gnome-help/a11y-mag.html).
- KDE, [Klipper handbook](https://docs.kde.org/stable_kf6/en/plasma-workspace/klipper/klipper.pdf), for clipboard history behavior.
- Apple Support, [Mission Control](https://support.apple.com/guide/mac-help/view-open-windows-spaces-mission-control-mh35798/mac) and [multiple Spaces](https://support.apple.com/en-ie/guide/mac-help/mh14112/27/mac/27).
- Apple Support, [Universal Clipboard](https://support.apple.com/guide/mac-help/copy-and-paste-between-devices-mchl70368996/mac).
- Chrome Help, [Reading mode](https://support.google.com/chrome/answer/14218344?hl=en) and [split view](https://support.google.com/chrome/answer/16971124?hl=en-GBanswer).

