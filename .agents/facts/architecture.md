# Architecture facts

Plain HTML, CSS and JavaScript. No build step, package manager or runtime dependency.

## Units

| Path | Owns | Must not |
|---|---|---|
| `shared/engine.js` | `makeEngine`: image to filament levels, outlines, triangles, the mesh builder, and `solid`, which turns rectangles into a part | Touch the page or the network |
| `shared/viewer.js` | `makeViewer`: draws meshes with WebGL 2 as they would look printed | Know about boxes or settings |
| `maker/box.js` | `makeBoxParts`: the box, lid, caps and fit test, as rectangles handed to `solid` | Touch the page |
| `maker/patterns.js` | `makePatterns`: the raised wall patterns, as distance functions | Touch the page |
| `maker/settings.js` | Every setting described once, its limits, when each applies, and `boxFrom`, which turns settings into the box `makeBoxParts` takes | Touch the page |
| `maker/checks.js` | `makeChecks`: every rule for whether a box can be made, with its reason and the controls concerned, and what a wall style or a lid would need | Touch the page, or work out the sizes of the box, which are `sizes` in `maker/box.js` |
| `maker/presets.js` | The ready-made boxes on the start screen | Touch the page |
| `maker/parts.js` | `describeParts`: every part of a design described once, with its printed size, weight, file and place in the box. `partsToDraw`: what each view shows. `viewFor`: which view to show as parts and sections change. `fitOnBed`: whether and how a part fits on the printer's bed, and `wordsForFit` to say so | Touch the page, or hold geometry |
| `maker/bed.js` | `BED`: the fields for the size of the printer's bed. `soundBed`: which sizes make sense. `makeBed`: looking after the fields | Know about parts or designs |
| `maker/preview.js` | `makePreview`: the view chosen, and the list of parts it is chosen and downloaded from, with those too big for the printer marked | Know what the parts are, or decide which view suits a section |
| `maker/app.js` | The maker's page: start screen, sections, showing what is wrong or cannot be chosen, saved settings and designs, the worker, turning the view to suit a section, and STL files | Hold geometry, describe a setting or a part, or decide what can be made |
| `converter/app.js` | The converter's page | Hold geometry |
| `gallery/designs.mjs` | The sixteen designs as SVG art. Neither page loads it | |
| `gallery/flat.mjs` | Script that renders the designs as sample pictures, with Playwright | Run as part of a page |
| `scripts/presets.mjs` | Script that draws the pictures of the ready-made boxes, with Playwright | Run as part of a page |
| `scripts/check.mjs` | The automatic check: ready-made and sample boxes, and whether each part is a closed solid | Hold geometry, or need a package |
| `scripts/check-parts.mjs` | The check of the list of parts, run by `check.mjs` | Load the maker's files itself |
| `scripts/check-rules.mjs` | The check of the rules in `maker/checks.js`, run by `check.mjs` | Load the maker's files itself |

Dependencies point one way: pages use `shared/`, and `shared/` uses nothing.
Each source file opens with a comment that states its purpose. That comment is its boundary document.

## How parts are made

- A part is a height map: one height at each point, seen from its printing position. `solid` takes rectangles `[x0, y0, x1, y1, height]`, later ones replacing earlier ones; a height of 0 cuts right through.
- Curves and slopes come from `bend`, which moves finished corners, with `pins` and `levels` adding corners to move.
- A raised wall pattern is a `relief` that replaces one flat outside wall.
- Lid text is `art`: a bitmap stamped onto a top face, raised or sunk.
- Round pockets in the underside exist in the mesh builder. Only the converter uses them, for magnets.
- The mesh builder returns `open` and `forced`. Both are zero for a closed solid.

## Adding a printed part

1. Make its mesh in `makeParts` in `maker/box.js`.
2. Add it to `describeParts` in `maker/parts.js`. The list, the views, the download and its size and weight follow from that. Several of the same kind are one entry with several places in `at`.
3. Add a sample to `scripts/check.mjs`. The check fails if a part is made but not listed.

## The worker

Each page builds a Web Worker from the text of `makeEngine` (and, in the maker, `makePatterns` and `makeBoxParts`). These functions must be self-contained.

## Storage

- Settings are kept in `localStorage`: `pen-holder-maker` for the maker's current box, `image-to-faceplate` for the converter.
- `box-maker-designs` holds the maker's saved designs. `box-maker-before` holds the last box that was worked on and then replaced.
- `box-maker-bed` holds the size of the printer's bed, as width, depth and height in mm, with `null` for a direction that is not checked. It is not part of the current box or of a saved design.
- Pictures are not stored. They are lost when the page is closed.

## Generated files

- `images/*.png` are written by `gallery/flat.mjs`. Eight of the sixteen designs are kept there.
- Edit `gallery/designs.mjs` and run the script again; do not edit the pictures.
- `images/presets/*.png` are written by `scripts/presets.mjs` from `maker/presets.js`.
