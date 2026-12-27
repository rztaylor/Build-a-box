# Testing facts

One automatic check covers the scripts and the box geometry. The pages themselves are checked by opening them.

## Checks to run before handing off

1. Run the check. It needs Node, no packages and no browser, and takes about half a minute:

   ```bash
   node scripts/check.mjs
   ```

   - It confirms that every script parses, then builds the ready-made boxes, those of every item in every number, and the sample boxes and reports each part. It exits with 1 if anything fails.
   - The samples are spread over threads, two less than the computer can run at once and at most 6 (`scripts/check-threads.mjs`). The output is the same, in the order of the list. `node scripts/check.mjs --threads=1` does everything in one thread, which is easier for finding a mistake. If a thread stops, or is at one sample for 2 minutes, the sample it had and the reason are reported as failed.
   - A sample is added to the list in `scripts/check-samples.mjs`. It must not count on another sample having been made. Whatever `checkSample` needs goes above the call of `shareOut` in `scripts/check.mjs`, or in a `function` or an import, as a thread gets no further than that call.
   - A part fails if it has an open edge or a forced fill, or if its volume is not above zero and within the space it fills. A stand-in for the engine that cannot cut anything properly checks that every kind of part passes its forced fills on, and that the page names it with what may help. A box with plain walls and no lid also fails if its volume is not what its sections, dividers and walls come to, less its cutouts, holes and recesses, unless it has removable dividers. Any box with holes in its floor also fails if one is missing, out of place, not round or not right through. One with recesses under its base fails if the floor above them is anywhere lower than the floor is thick.
   - It also checks the list of parts: names, printed sizes, what is shown together, taken apart and alone, and which parts are too big for the printer or must be turned to fit (`scripts/check-parts.mjs`).
   - It checks the pulls of the lid: that nothing on them faces down, that there is something steep to pull on, that enough lid is left, and that each stays within its area, clear of text. It checks patterns on the lid: that they add nothing to its edges, underside, springs or pull, are clear of the box in every position, and leave the text as it is on a plain lid, with 3 mm round it. It checks pictures of two to five filaments on the lid: that each stands at its height, that the edges, underside, springs and pull stay as they are, and that the engine gets every level divided into tiles (`scripts/check-lids.mjs`).
   - It checks stamping a map with several heights onto a part: levels side by side, where three meet, at the edge of the map and in random maps. It also checks that outlines that are hard to cut into triangles are cut without force (`scripts/check-stamps.mjs`).
   - It checks finger cutouts: their shape in walls and dividers, that ribs and patterns stop at them, that nothing on them faces down, and that nothing else about the box changes (`scripts/check-cutouts.mjs`).
   - It checks holes in the floor: where they are said to lie, that a raised section has none, that nothing else about the box changes, and that a wrong one would be noticed (`scripts/check-holes.mjs`).
   - It checks removable dividers: each plate is put into the mesh of its box, in all its places and every extra one, and must go in from above with the gap all round, stand on the floor and be held, with enough wall behind it. That is done for each sample too. It also checks that a plate is what the fixed divider would have been, and that nothing else about the box changes (`scripts/check-dividers.mjs`).
   - It checks lifting floors: each is put into the mesh of its box and must lie on the floor and come straight up with the gap all round. Its tabs must stop below the lowest tray, the lid or the rim, and a finger must get at each, through what is open in the mesh or behind it. That is done for each sample too. It also checks which sides the tabs are on, and that nothing else about the box changes (`scripts/check-lifts.mjs`).
   - It checks the lift-out trays: each is put into the mesh of its box, on the tray below it, and must come straight up with the gap all round and stay below the lid. It must not tip with a load near any corner, in the middle of its gap or pushed right over, with the one below pushed the other way. Removable dividers and lifting floors must end below the lowest. Both finger holds must have room for a finger, something to press on and a floor. That is done for each sample too. It also checks that `trayHeld` says of the dividers what the meshes show (`scripts/check-tray.mjs`).
   - It checks the recesses under the base: that they are where the box says and as big, whatever else the box has, and change no other part (`scripts/check-recesses.mjs`).
   - It checks how an inside is divided: where sections, dividers and stretches of wall lie, that their ids stay, what each is called, and what merging and splitting do (`scripts/check-layout.mjs`).
   - It checks the three ways to measure a box: that switching between them keeps it the same, and that by section its outside follows from the sections (`scripts/check-sizes.mjs`).
   - It checks the rules for what can be made: that each gives its reason beside the right controls, and that the size a wall style or a lid is said to need is just enough (`scripts/check-rules.mjs`, with those on one feature in `scripts/rules/`).
   - It checks the boxes that start from an item: that each section has the size worked out by hand, that a lid can be added, that the box stands and fits a bed of 220 mm, and that its words give the sizes it uses (`scripts/check-items.mjs`).
   - It checks text on faceplates: that it has the filaments and the order chosen for it, even if they look alike, and that no small piece of it is lost. It also checks filaments and orders chosen by hand for a picture (`scripts/check-engine.mjs`).
   - It checks the format of saved designs: that everything comes back, that older ones open, that bad values and pictures lose only themselves, that a newer version's settings and choices are named, and that filaments are found again (`scripts/check-designs.mjs`).
   - It checks the pictures of the gallery: that each has a name and a size and needs nothing from outside, that the script files match them, and which shape is offered for a wall (`scripts/gallery.mjs`).
   - Apart from the pulls and cutouts, it does not check that a part prints without supports. Apart from removable dividers, lifting floors, and patterns and pictures on the lid, it does not check that parts fit each other.

2. Open each page, straight from the folder or from a local server:

   ```bash
   python3 -m http.server 8123 --bind 127.0.0.1
   ```

   - `/maker/` opens on the start screen. Picking a box reports "Ready to print" and lists its parts under the preview with their downloads enabled.
   - `/converter/` reports "Ready" with its number of filament changes.

   `.claude/launch.json` holds the same server as the `pages` configuration, for previewing in the Claude desktop app.

3. For a geometry change, add a sample to `scripts/check-samples.mjs` for each new part, style or join, at its limits. Then try the settings it touches at their limits and in combination on the page: with and without a lid, each wall style, one section and many, 12 mm high and tall. A part with gaps disables its download and the page says so.

4. After a change to how designs are kept, saved or opened, to text on faceplates, or to the engine's colour matching, run the check of the page itself in Chromium. It needs Playwright and its browsers but no network, and takes about six minutes. On a busy computer a step can take longer than the 30 seconds it is given, so run a check that fails that way again by itself. Words from the names of the checks, after the browser, run only those. They do not depend on each other, so parts of the list can run side by side:

   ```bash
   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/check-saving.mjs chromium
   ```

   It opens the page from disk, saves, reloads and opens designs, and compares every downloaded part. It also checks starting from an item, an interrupted move of old designs, two windows, each with a box of its own, also when one takes a picture that the other still needs, a slow picture, boxes and settings from a newer version, a browser that keeps nothing, never answers, answers late or cannot read pictures, what was chosen for the sample picture, one that is full, one that stops halfway, how long filaments chosen by hand last, faceplates of text, how big their letters are and where, and switching them to a picture and back, bad files, and that nothing goes over the network.

5. After a change to how pictures are opened, run the check of that, on both pages. It is run in the same way, also side by side, and takes about a minute and a half:

   ```bash
   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/check-pictures.mjs chromium
   ```

   It opens SVG files that state a size, only a `viewBox`, nothing or something enormous, and compares the picture and the plate with the drawing. It also checks files that are damaged, empty, without a type or in another encoding, that a PNG or JPEG is opened as it is, and that nothing in an SVG runs or is fetched.

6. After a change to the gallery, its pictures or the mesh engine, run the check of that. It is run in the same way and takes about five minutes, or two to three side by side:

   ```bash
   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/check-gallery.mjs chromium
   ```

   It opens every picture, and makes a faceplate of each for a wall at its lowest, a usual one and the largest, and puts each on the largest lid. All must be closed solids. It is not part of `check.mjs` because Node cannot draw an SVG. It also checks which shape is offered first, that a picture goes to the right wall, or to the lid, and leaves the others alone, colours matched by hand in saved designs, faceplates that show text, the keyboard, names for a screen reader, narrow and low pages, and that nothing is loaded before the gallery is opened. The four checks of the solids use most of the processor, so start them last, and the one of the largest lid after all others. By itself that takes most of a minute.

7. After a change to the print order, to how parts are offered or to the words for one that is not, run the check of that, on both pages. It is run in the same way and takes less than a minute:

   ```bash
   PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node scripts/check-making.mjs chromium
   ```

   It matches the background of the converter with another filament after the print order was set by hand. It also changes what comes back from the worker, so that a part has forced fills or open edges, and looks whether each page refuses it and names it.

## Browsers

- Each ticket is checked in Chromium.
- Firefox and WebKit are checked before a release: open each page in both, and run `scripts/check-saving.mjs`, `scripts/check-pictures.mjs`, `scripts/check-gallery.mjs` and `scripts/check-making.mjs` with `firefox webkit`.

## Boundaries

- The engine and the box geometry are plain functions with no page code, so they can be loaded and tested in Node. `scripts/load-maker.mjs` loads every script that `maker/index.html` lists, but for `app.js` and `page/`. So a new file is checked once the page has it.
- The samples use a made-up bitmap for text and a made-up picture for faceplates, since the page draws the real ones on a canvas.
- The converter's own page settings, magnet pockets included, are not covered by the check.
- `gallery/flat.mjs` needs Playwright and network access for Google Fonts. It is not part of the routine checks.
- Saved settings can hide a fault. Pick a ready-made box or use a private window when checking defaults.
- `scripts/presets.mjs` needs Playwright but no network. Run it when a ready-made box or the look of the preview changes.
