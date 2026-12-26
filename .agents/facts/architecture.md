# Architecture facts

Plain HTML, CSS and JavaScript. No build step, package manager or runtime dependency.

## Units

| Path | Owns | Must not |
|---|---|---|
| `shared/engine.js` | `makeEngine`: image to filament levels, outlines, triangles, the mesh builder, and `solid`, which turns rectangles into a part | Touch the page or the network |
| `shared/viewer.js` | `makeViewer`: draws meshes with WebGL 2 as they would look printed | Know about boxes or settings |
| `maker/box.js` | `makeBoxParts`: the box, lid, caps and fit test, as rectangles handed to `solid` | Touch the page |
| `maker/patterns.js` | `makePatterns`: the raised wall patterns, as distance functions | Touch the page |
| `maker/settings.js` | Every setting described once, when each applies, and `boxFrom`, which turns settings into the box `makeBoxParts` takes | Touch the page |
| `maker/presets.js` | The ready-made boxes on the start screen | Touch the page |
| `maker/app.js` | The maker's page: start screen, sections, checks, saved settings and designs, the worker, the preview and downloads | Hold geometry, or describe a setting |
| `converter/app.js` | The converter's page | Hold geometry |
| `gallery/designs.mjs` | The sixteen designs as SVG art. Neither page loads it | |
| `gallery/flat.mjs` | Script that renders the designs as sample pictures, with Playwright | Run as part of a page |
| `scripts/presets.mjs` | Script that draws the pictures of the ready-made boxes, with Playwright | Run as part of a page |
| `scripts/check.mjs` | The automatic check: ready-made and sample boxes, and whether each part is a closed solid | Hold geometry, or need a package |

Dependencies point one way: pages use `shared/`, and `shared/` uses nothing.
Each source file opens with a comment that states its purpose. That comment is its boundary document.

## How parts are made

- A part is a height map: one height at each point, seen from its printing position. `solid` takes rectangles `[x0, y0, x1, y1, height]`, later ones replacing earlier ones; a height of 0 cuts right through.
- Curves and slopes come from `bend`, which moves finished corners, with `pins` and `levels` adding corners to move.
- A raised wall pattern is a `relief` that replaces one flat outside wall.
- Lid text is `art`: a bitmap stamped onto a top face, raised or sunk.
- Round pockets in the underside exist in the mesh builder. Only the converter uses them, for magnets.
- The mesh builder returns `open` and `forced`. Both are zero for a closed solid.

## The worker

Each page builds a Web Worker from the text of `makeEngine` (and, in the maker, `makePatterns` and `makeBoxParts`). These functions must be self-contained.

## Storage

- Settings are kept in `localStorage`: `pen-holder-maker` for the maker's current box, `image-to-faceplate` for the converter.
- `box-maker-designs` holds the maker's saved designs. `box-maker-before` holds the last box that was worked on and then replaced.
- Pictures are not stored. They are lost when the page is closed.

## Generated files

- `images/*.png` are written by `gallery/flat.mjs`. Eight of the sixteen designs are kept there.
- Edit `gallery/designs.mjs` and run the script again; do not edit the pictures.
- `images/presets/*.png` are written by `scripts/presets.mjs` from `maker/presets.js`.
