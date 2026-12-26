# Testing facts

There are no automated tests yet. An automatic check that every part is a closed solid is planned (ticket BAB-2).

## Checks to run before handing off

1. Every script parses:

   ```bash
   for f in maker/*.js shared/*.js converter/*.js gallery/*.mjs; do node --check "$f" || echo "FAILED $f"; done
   ```

2. Open each page, straight from the folder or from a local server:

   ```bash
   python3 -m http.server 8123 --bind 127.0.0.1
   ```

   - `/maker/` reports "Ready to print" and lists its parts with their downloads enabled.
   - `/converter/` reports "Ready" with its number of filament changes.

   `.claude/launch.json` holds the same server as the `pages` configuration, for previewing in the Claude desktop app.

3. For a geometry change, try the settings it touches at their limits and in combination: with and without a lid, each wall style, one section and many. A part with gaps disables its download and the page says so.

## Boundaries

- The engine and the box geometry are plain functions with no page code, so they can be loaded and tested in Node.
- `gallery/flat.mjs` needs Playwright and network access for Google Fonts. It is not part of the routine checks.
- Saved settings can hide a fault. Use "Reset all settings" or a private window when checking defaults.
