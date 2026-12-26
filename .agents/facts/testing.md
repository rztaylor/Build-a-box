# Testing facts

One automatic check covers the scripts and the box geometry. The pages themselves are checked by opening them.

## Checks to run before handing off

1. Run the check. It needs Node, no packages and no browser, and takes about fifteen seconds:

   ```bash
   node scripts/check.mjs
   ```

   - It confirms that every script parses, then builds the ready-made boxes and the sample boxes and reports each part. It exits with 1 if anything fails.
   - A part fails if it has an open edge or a forced fill, or if its volume is not above zero and within the space it fills. The fit test reports its forced fills as open edges.
   - It also checks the list of parts: names, printed sizes, what is shown together, taken apart and alone, and which parts are too big for the printer or must be turned to fit (`scripts/check-parts.mjs`).
   - It checks the rules for what can be made: that each gives its reason beside the right controls, and that the size a wall style or a lid is said to need is just enough (`scripts/check-rules.mjs`).
   - It does not check that a part prints without supports, or that parts fit each other.

2. Open each page, straight from the folder or from a local server:

   ```bash
   python3 -m http.server 8123 --bind 127.0.0.1
   ```

   - `/maker/` opens on the start screen. Picking a box reports "Ready to print" and lists its parts under the preview with their downloads enabled.
   - `/converter/` reports "Ready" with its number of filament changes.

   `.claude/launch.json` holds the same server as the `pages` configuration, for previewing in the Claude desktop app.

3. For a geometry change, add a sample to `scripts/check.mjs` for each new part, style or join, at its limits. Then try the settings it touches at their limits and in combination on the page: with and without a lid, each wall style, one section and many, 12 mm high and tall. A part with gaps disables its download and the page says so.

## Boundaries

- The engine and the box geometry are plain functions with no page code, so they can be loaded and tested in Node.
- The samples use a made-up bitmap for lid text and a made-up picture for faceplates, since the page draws the real ones on a canvas.
- The converter's own page settings, magnet pockets included, are not covered by the check.
- `gallery/flat.mjs` needs Playwright and network access for Google Fonts. It is not part of the routine checks.
- Saved settings can hide a fault. Pick a ready-made box or use a private window when checking defaults.
- `scripts/presets.mjs` needs Playwright but no network. Run it when a ready-made box or the look of the preview changes.
