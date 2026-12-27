# Architecture facts

Plain HTML, CSS and JavaScript. No build step, package manager or runtime dependency.

## Units

| Path | Owns | Must not |
|---|---|---|
| `shared/engine.js` | `makeEngine`: puts the engine together from `shared/engine/`, and `convert`, image to filament levels and a mesh. `engineText`: all of it as text, for the worker. `pocketFor`: how big the round pocket for a magnet or a foot is, and `isSound`: whether a mesh may be downloaded, for both pages | Touch the page or the network |
| `shared/engine/` | One step each: `colours.js` (telling colours apart, reducing a picture to a few, matching filaments), `bitmaps.js` (tidying the map of them), `outlines.js` (following its edges), `triangles.js` (filling an outline), `mesh.js` (the closed mesh) and `solids.js` (`solid`, which turns rectangles into a part) | Use anything that it is not given |
| `shared/viewer.js` | `makeViewer`: draws meshes with WebGL 2 as they would look printed | Know about boxes or settings |
| `shared/picturefile.js` | `makePictureFiles`: a picture file, or the text of an SVG, to a canvas, or the reason in words why it cannot be used. `MOST_SIDE`: the most pixels a picture may have along a side, on both pages and in a design | Put an SVG on the page, keep a picture, or decide where a reason is shown |
| `shared/picturegallery.js` | `makePictureGallery`: the dialog to choose a picture from, given the shape that is wanted, which gives back a picture and its name. `GALLERY_SHAPES`, `GALLERY_THEMES` and `galleryShape`: the shapes and themes there are, and which shape suits a space. How it looks is in `shared/picturegallery.css` | Know what the picture is for, or turn it into a canvas |
| `maker/box.js` | `makeBoxParts`: puts the parts of a box together from `maker/geometry/`, as rectangles handed to `solid`, and says what the page and the rules may use of it. `boxPartsText`: all of it as text, for the worker | Touch the page, or hold the shape of a part |
| `maker/geometry/` | One kind of thing each: `inside.js` (how an inside is divided, and how high everything in it reaches), `sizes.js` (the sizes that parts which join must share), `openings.js` (cutouts, holes and recesses), `dividers.js`, `lifts.js`, `trays.js`, `pulls.js` (what the lid is pulled by), `lid.js`, `shell.js` (the box itself, and the caps), `fittest.js` and `shapes.js` (curves, slopes and turning, which know nothing of a box) | Touch the page, or use anything that it is not given |
| `maker/patterns.js` | `makePatterns`: the raised patterns for walls and the lid, as distance functions | Touch the page |
| `maker/settings.js` | Every setting described once, its limits, when each applies, `boxFrom`, which turns settings into the box `makeBoxParts` takes, `remeasured`, which measures the same box another way, and `conversionOf`, which says how the engine is to convert the picture or text of a faceplate, or the picture on the lid | Touch the page |
| `maker/sections.js` | What setting a size, merging, splitting and another number of columns or rows do to the three lists that say how an inside is divided, the lists of edges and sections that have something, checking all of these lists when they come from a file, and what a column, row, edge or section is called | Touch the page, know the settings, or work out where a section lies, which is `layOut` in `maker/geometry/inside.js` |
| `maker/checks.js` | `makeChecks`: puts every rule for whether a box can be made in order, with its reason and the controls concerned, and says what a wall style or a lid would need. The rules on the walls, the faceplates, the text on the lid and the sizes of the box are here | Touch the page, or work out the sizes of the box, which are `sizes` in `maker/geometry/sizes.js` |
| `maker/checks/` | The rules on one feature each: `lines.js` (the sizes of columns and rows), `openings.js` (cutouts and holes), `recesses.js`, `dividers.js`, `lifts.js`, `trays.js` and `lid.js` (the pattern or picture on it). `wording.js`: the numbers and words they share | Touch the page, or decide in which order faults come |
| `maker/letters.js` | `makeLetters`: which fonts this computer has, and drawing and measuring text with them, for the lid and for faceplates | Know where the text goes, or whether it fits |
| `maker/presets.js` | The ready-made boxes on the start screen | Touch the page |
| `maker/items.js` | `ITEMS`: the items a box can be started from, with their size, the room they get, how several are arranged and which aids they have. `itemSettings`: an item and how many of it to settings. `itemNote`: what to know about a lid | Touch the page, or need a setting of its own |
| `maker/itemform.js` | `makeItemForm`: the form on the start screen to choose an item and how many | Know what an item comes to, or open a design |
| `maker/parts.js` | `describeParts`: every part of a design described once, with its printed size, weight, file and place in the box. `partsToDraw`: what each view shows. `viewFor`: which view to show as parts and sections change. `fitOnBed`: whether and how a part fits on the printer's bed, and `wordsForFit` to say so. `wordsForGaps`: what to say of parts with gaps | Touch the page, or hold geometry |
| `maker/bed.js` | `BED`: the fields for the size of the printer's bed. `soundBed`: which sizes make sense. `makeBed`: looking after the fields | Know about parts or designs |
| `maker/preview.js` | `makePreview`: the view chosen, and the list of parts it is chosen and downloaded from, with those too big for the printer marked | Know what the parts are, or decide which view suits a section |
| `maker/plan.js` | `makePlan`: the plan of an inside, picking a section, wall or divider from it, and the controls for what is picked: size, merging and splitting, and a switch for each thing that `app.js` says it can have | Know the settings, or decide which sizes will do or why an edge cannot have something |
| `maker/sectionsizes.js` | `makeSectionSizes`: the fields for the size of each column and row of a box measured by section | Know the settings, or decide which sizes will do |
| `maker/designs.js` | `makeDesigns`: the format of a design, bringing older ones up to date, checking one that came from anywhere else, finding its filaments again, and design files | Touch the page, or know where designs are kept |
| `maker/shelf.js` | `makeShelf`: designs and pictures in IndexedDB, and moving in the designs that are still in `localStorage` | Touch the page, or read a design |
| `maker/pictures.js` | `makePictures`: canvases to bytes and back without loss | Open a picture file itself, or decide which pictures may be used |
| `maker/shelflist.js` | `makeShelfList`: the rows of the list of saved designs, with their buttons and the form for a new name | Decide which rows there are, or keep, open or delete a design |
| `maker/unsaved.js` | `makeUnsaved`: the records and pictures of the last box, the one before it and those of other windows, and putting one aside if it would lose a picture that cannot be read | Touch the page, or say anything |
| `maker/library.js` | `makeLibrary`: the Load design and Save design sections, and asking before anything is lost | Know the format of a design, or put one on the page |
| `maker/app.js` | Starts the maker's page: runs the pieces in `maker/page/` in order, and opens the last box | Do any of their jobs itself |
| `maker/page/` | One job of the page each. `state.js`: the design being worked on, and which section, wall, face and tray. `controls.js`: makes and fills in the controls. `changes.js`: what happens when one is used. `notes.js`: the words that follow from the settings, what cannot be chosen, and the summaries. `faults.js`: shows what is wrong. `making.js`: the worker. `results.js`: the list of parts, their weight, and STL files. `framing.js`, `crop.js`, `pictures.js`, `sample.js` and `colours.js`: the picture or text of a face. `walls.js`, `trays.js` and `plans.js`: those sections. `choosing.js`, `view.js` and `tabs.js`: what is worked on and shown. `start.js`: the start screen. `keeping.js`: connects `library.js`, and puts a design on the page | Hold geometry, describe a setting or a part, decide what can be made, or keep designs |
| `converter/app.js` | The converter's page | Hold geometry |
| `gallery/designs.mjs` | The sixteen designs as SVG art. Neither page loads it | |
| `gallery/flat.mjs` | Script that renders the designs as sample pictures, with Playwright | Run as part of a page |
| `scripts/presets.mjs` | Script that draws the pictures of the ready-made boxes, with Playwright | Run as part of a page |
| `scripts/gallery.mjs` | Script that writes the pictures of the gallery into the script files the pages read, and `checkGallery`, run by `check.mjs`, which says what is wrong with them | Run as part of a page, or need a package |
| `scripts/check.mjs` | The automatic check: whether each part of every sample is a closed solid, and running the checks below | Hold geometry, or need a package |
| `scripts/load-maker.mjs` | Loads the maker's own functions for the checks, from the files that `maker/index.html` lists | Load the page itself |
| `scripts/check-samples.mjs` | The sample boxes, and the pictures and text on them | Decide what is wrong with a part |
| `scripts/check-engine.mjs` | The check of filaments and orders chosen by hand, and of text on faceplates, run by `check.mjs` | Need a browser |
| `scripts/check-recesses.mjs` | The check of the recesses under the base, run by `check.mjs` | Need a browser |
| `scripts/check-threads.mjs` | `shareOut`: spreads the samples of `check.mjs` over threads and gives back what came of each | Know what a sample is, or report anything |
| `scripts/check-parts.mjs` | The check of the list of parts, run by `check.mjs` | Load the maker's files itself |
| `scripts/check-lids.mjs` | The check of the pulls of the sliding lid, and of the patterns and pictures on it, run by `check.mjs` | Load the maker's files itself |
| `scripts/check-stamps.mjs` | The check of stamping a map with several heights onto a part, run by `check.mjs` | Load the maker's files itself |
| `scripts/check-cutouts.mjs` | The check of the shape of finger cutouts, run by `check.mjs` | Load the maker's files itself |
| `scripts/check-holes.mjs` | The check of the holes in the floor, run by `check.mjs`. `wrongHoles`: what is wrong with the holes of one box, from its mesh | Load the maker's files itself |
| `scripts/check-dividers.mjs` | The check of the removable dividers, run by `check.mjs`. `wrongDividers`: puts each plate of one box in its slots and says where it does not fit, from the two meshes | Load the maker's files itself |
| `scripts/check-lifts.mjs` | The check of the lifting floors, run by `check.mjs`. `wrongLifts`: puts each lifting floor of one box in its section and says where it does not fit or cannot be held, from the two meshes | Load the maker's files itself |
| `scripts/check-tray.mjs` | The check of the lift-out trays, run by `check.mjs`. `wrongTray`: puts the trays of one box in their places, one on the other, and says where one does not fit, would tip or cannot be held, from the meshes. `trayed`: settings with a list of trays, for the other checks | Load the maker's files itself |
| `scripts/check-layout.mjs` | The check of how an inside is divided, run by `check.mjs` | Load the maker's files itself |
| `scripts/check-sizes.mjs` | The check of the three ways to measure a box, run by `check.mjs` | Load the maker's files itself |
| `scripts/check-rules.mjs` | The check of the rules in `maker/checks.js`, run by `check.mjs`: a case for every rule, and what holds for all. `scripts/rules/` has the checks on one feature each | Load the maker's files itself |
| `scripts/check-items.mjs` | The check of the boxes that start from an item, run by `check.mjs` | Load the maker's files itself |
| `scripts/check-designs.mjs` | The check of the format of designs, run by `check.mjs` | Load the maker's files itself |
| `scripts/check-pictures.mjs` | The check of opening picture files on both pages, with Playwright | Be needed by `check.mjs` |
| `scripts/check-gallery.mjs` | The check of the gallery on both pages, and of the faceplate that each picture gives, with Playwright | Be needed by `check.mjs` |
| `scripts/check-making.mjs` | The check of what both pages do with what the engine made, with Playwright: the print order in the converter, and refusing a part that is not a closed solid | Be needed by `check.mjs` |
| `scripts/check-saving.mjs` | The check of saving and opening on the page itself, with Playwright. The checks are in `scripts/saving/`, by subject, and `page.mjs` there uses the page as a person would | Be needed by `check.mjs` |

Dependencies point one way: pages use `shared/`, and `shared/` uses nothing.
Each source file opens with a comment that states its purpose. That comment is its boundary document.

## Files made of pieces

`shared/engine.js`, `maker/box.js`, `maker/checks.js` and `maker/app.js` each put one thing together from the files in a folder. The pages load plain scripts, so nothing can be imported. Instead:

- Each piece is one function, such as `makeLifts`. It takes what it needs by name and returns what others may use. The list at its top shows what it depends on.
- The file that puts them together has them in a list, such as `BOX_PIECES`. A piece can only use those before it.
- Rules ask about each other, and so do the pieces of the page. What comes from a later piece goes through a second argument, `rules` or `page`, and only when it is asked for, never while the pieces are being put together.
- What changes on the page is in `state`, in `maker/page/state.js`. Nothing else is shared by assigning to it.
- A new piece goes in that list, and in the page's `index.html` before the file that has the list. The checks load what `maker/index.html` lists.
- A piece has one job that its opening comment can name. If it needs a second one, that is a new piece.

## How parts are made

- A part is a height map: one height at each point, seen from its printing position. `solid` takes rectangles `[x0, y0, x1, y1, height]`, later ones replacing earlier ones; a height of 0 cuts right through.
- Curves and slopes come from `bend`, which moves finished corners, with `pins` and `levels` adding corners to move.
- A rounded shape on a top face, such as the lid's ridge or scoop, is made by `nested` in `maker/geometry/shapes.js`: an outline at each of several heights, joined by slopes. Between two slopes is a level strip 0.02 mm wide, so each outline must be at least that much inside the one before it.
- A raised wall pattern is a `relief` that replaces one flat outside wall.
- `art` is a map of numbers stamped onto a top face, raised or sunk. `heights` gives the height of each number, and 0 is the face itself. The heights must go up or down with the numbers. Several numbers in a row may share a height. Where areas meet, the map decides which corners are joined, so three heights can meet at a point.
- Lid text is `art` with one height.
- A pattern on the lid is `art` too, made by `lidMap` in `maker/geometry/lid.js` from the distance functions, with the text in the same map. All that stands out has one height, that of the pattern. Embossed letters have 3 mm of bare lid round them. Inset ones are left out of a smooth panel that is as high as the pattern, so nothing is sunk into the lid itself.
- The pattern keeps 5 mm from the lid's edges and 2 mm from its pull, and there is none in front of the pull. The slits behind the springs end 3.1 mm from the edges, and the rims of the box, which lean in by 1.2 mm, end level with the top of the lid.
- `lidMap` divides a pattern into tiles with different numbers in the map. That leaves no mark, but makes many small faces of a big one. They are far quicker to cut into triangles, and with bigger tiles some patterns on a large lid, herringbone above all, are not cut cleanly. A pattern is at most 2 mm high, so always lower than the ridge. Its dots are 0.1 mm, or bigger on a lid over 180 mm, which has at most 1800 along a side.
- A picture on the lid is `art` with a height for each filament, one step apart. Every level is divided into the same tiles, the lowest too: what is bare between small shapes is a face with many holes, which could take a minute. `convert` finds the filaments and levels as for a faceplate, and stops there if asked for `levelsOnly`. `makeBoxParts` then makes the lid from them. The lowest level is the lid itself, so `thickness` is that of the lid, in whole layers.
- `pictureRoom` in `maker/geometry/lid.js` is the rectangle for that picture: 5 mm from the lid's edges, and 10 mm behind its pull, whichever that is and however high the picture. A picture can stand higher than the ridge, so a finger must fit between them. A pattern never does, so it keeps its 2 mm. `makeLid` makes only the lid, for when nothing but its picture has changed.
- `bend` is asked once for each corner and height, and the mesh builder keeps the answers.
- `pullArea` in `maker/geometry/pulls.js` gives the area of the lid that its pull takes up. `lidRoom` works out the room for text from it. Anything else that goes on the lid must keep clear of it too.
- The thumb scoop and the front notch are hollows that leave 0.8 mm of lid beneath them, as inset text does, so the box stays closed. They must be 1.6 mm deep to be of use, so they need a lid 2.4 mm thick (`leastLid`).
- A faceplate made from text is a picture that the page draws: black on white, without blurred edges, whatever its filaments. `conversionOf` gives each of the two colours its filament, and the order that the style asks for. The engine is the same as for any picture.
- Such text is not smoothed and its small spots stay, as a full stop would go with them. Thin strokes are widened as in a picture. A tiny letter by itself on a very big plate can be lost, and the page says so.
- Round pockets in the underside are the one thing that a printer has to bridge. The mesh builder cuts them. The converter has them for magnets, and the box for magnets or stick-on feet. `pocketFor` makes both 0.3 mm wider and 0.1 mm deeper than what goes in them.
- `recessesOf` in `maker/geometry/openings.js` gives the circles of those under a box, as `[x, y, radius]` each. They are placed from the edges of the box itself, without the frames, ribs and patterns that stand out from its walls.
- Those under a box are for something at most 25 mm wide, which a printer can bridge without supports. 0.8 mm of floor stays above them (`SOLID` in `maker/checks/recesses.js`), whatever stands on it, and 0.8 mm of base beside them: to the edge, to the next one and to a hole in the floor. Slots for dividers and the ledge for trays go down to the floor, and lifting floors and trays stand on it, so none of them takes anything from that. The fit test has none.
- Whatever else goes through the floor, cuts into it or into the edge of the base must keep clear of them. Add such a rule to `recessLacks` in `maker/checks/recesses.js`. `recessesFit` says whether they are right, for a rule whose ways out could move something too near them.
- The mesh builder returns `open` and `forced`, and every part passes both on. Both are zero for a closed solid. Both pages ask `isSound` in `shared/engine.js` before they offer a part, so that neither counts for less. To the user, both are gaps. `cure` in `describeParts` says what may help for each part.
- `fill` cuts off one ear after another. When there is none left, it also cuts off needles: corners whose two sides lie on one line, give or take rounding. It takes those only then, as taking them sooner changes the order, and then other shapes get stuck. If it still had to force anything, it does that outline once more, with some slack when it looks for corners in the way of a bridge between a hole and the outline. Change neither for outlines that come out right without, or the parts people already have come out different.

## How an inside is divided

- `layOut` in `maker/geometry/inside.js` turns a space and a layout into sections and edges, in mm. The space is what is inside the walls, and the layout has the size of each column and row, `null` for automatic, and the merged rectangles of cells. It knows nothing of the box, so each lift-out tray has a layout of its own.
- An edge is a stretch of divider, or of the inner face of an outside wall, with the same section all along on each side. The posts where dividers meet belong to none.
- Sections and edges have ids, such as `s1,0`, `x1,0`, `y1,0` and `front1`, which the comment at `layOut` explains. They come from the front left cell, so they stay when columns or rows are added. A setting about a section or a divider should be kept by its id. If there is none with that id for now, because of a merge or fewer columns, keep the setting and leave it unused.
- The box is a slab as high as the dividers with each section cut out of it as one rectangle. `insideOf` gives the layout of a box, and `floorOf` how high the floor of a section is. Only a section wholly in the front row is raised.
- The settings keep the layout as `columnWidths`, `rowDepths` and `mergedSections`, described at the top of `maker/sections.js`. All three are empty when every section is equal. There is one way to write each layout, so that the same one never counts as a change.
- Whatever these lists have beyond the last column or row is kept and not used, as typing 12 passes through 1.

## How a box is measured

- `sizeBy` is `outside`, `inside` or `section`. `boxFrom` always gives the outside. `allowance` is what the walls, floor and lid add to the inside, and by section also what lift-out trays and their ledges add, and `measured` gives the size of the box the way it is measured.
- By section, every column and row has a size in `columnWidths` and `rowDepths`, and the width and depth of the box follow from those. The settings `width` and `depth` do not apply and have their starting values. `height` is the usable height: from the floor of a section that is not raised to the underside of the lowest tray or the lid, or to the rim. The inside is all there is between the walls, trays included.
- `limitsOf` gives the limits of the outside whichever way it is measured: on the inside to the whole mm, and by section exactly.
- A box without dividers is one section, with the first size in each list, whatever `columns` and `rows` say.
- So such settings are complete in themselves: `sizeBy`, `dividers`, `columns`, `rows`, the two lists and `height`. A size that is missing is refused, not guessed.
- The page changes other settings along with one only through `remeasured`, for `sizeBy`, and `relined`, for `columns`, `rows` and `dividers`. Both are plain functions of the settings. `remeasured` is also given the lists as they were before the box was measured by section, to leave the same columns and rows automatic. The page remembers those, each until a size in it is typed, and the design does not have them.
- `check-sizes.mjs` measures boxes one way after another, ten times over. They must stay the same.

## Finger cutouts

- A cutout is a U cut down from the top of an outside wall or divider, in the middle of its edge and through its whole thickness. The settings are `cutouts`, a sorted list of the ids of the edges that have one, `cutoutWidth` and `cutoutDepth`. The depth is measured from the top of what it is cut in, which for the front wall under a lid is the lid's seat.
- `cutoutOn(b, edge)` in `maker/geometry/openings.js` says where the cutout of an edge lies, or gives null. Use it for anything else that is cut from a wall or holds on to it. `cutoutBar` says whether something keeps an edge from having one: a faceplate's frame, or the rim that holds the lid.
- With a frame, the cutout is kept and left out, as one is for an edge that is not there now. With a lid it is refused, as the box would otherwise change without a word when the lid is put on.
- It is made of rectangles whose upright sides `bend` moves to the curve at each height. So the levels of the curve are levels of the whole box, and `pins` keep those corners.
- A rib that meets a cutout ends level, at the height where it comes nearest the middle. A corner of a rib may not move with the curve, so there is one side of the cutout between each two of them. A rib that would keep a sliver is made to stop 0.05 mm short.
- Each step of the curve is a level on every rib. On a wall with very many thin ribs that makes a large file: ribs of 0.4 mm every 0.8 mm on a box of 400 mm come to 4.9 million triangles.
- A pattern gets its height from how far it is from the cutout, as it does from the edges of the wall. In `addRelief`, `tall` leaves the squares of the grid out that a cutout takes, and the flat border is filled in round them.
- At least 3 mm of wall stays on each side of a cutout and above the floor beside it, the higher one if there are two (`KEPT` in `maker/checks/openings.js`).
- For a box measured by section, a cutout or hole that is too wide is never answered with a width or depth of the box, as neither can be entered. It names the columns or rows to make wider or deeper.

## Holes in the floor

- A round hole goes right through the floor in the middle of its section. The settings are `floorHoles`, a sorted list of the ids of the sections that have one, and `floorHoleWidth`.
- `holesOf(b)` in `maker/geometry/openings.js` says where they are, as `[x, y, radius]` each, and `holeIn(b, section)` the same for one section, or null. Use them for anything else that goes through the floor, cuts into it or lies on it.
- A raised section has none, as its floor is solid all the way down. `isRaised` says which are. A hole there is refused, as the box would otherwise change without a word when the front row is raised. One for a section that is not there now is kept and left out.
- `roundHoles` cuts a square out and moves its edge onto the circle, less than 0.02 mm from round at any size.
- At least 3 mm of floor stays between a hole and the walls and dividers round it, the same `KEPT` as for cutouts. `roomFault` in `maker/checks/openings.js` gives the ways out for both.

## Removable dividers

- A removable divider is a flat plate that slides from above into two upright slots and stands on the floor. It prints lying down. The settings are `looseDividers`, a sorted list of the ids of the edges that are removable, `spareSlots` and `slotSpacing`.
- `looseIn(b)` in `maker/geometry/dividers.js` works out everything about them, for the geometry, the rules and the page: the `plates`, the other `places` where one could stand, the `slots`, and the rectangles to cut from the box. It also names the dividers that cannot be as asked.
- Edges in one line are one plate if nothing fixed runs across between them. If one fixed divider ends there, the plate goes past it and the fixed one stops a gap short. If one goes on at both sides, there are two plates with slots on both sides of it.
- The gap setting is on both faces of a plate and at both ends. A plate is as high as a fixed divider. If the floor on one side of it is higher, its lower edge has a step and stands on the higher part.
- A slot holds 1 mm of a plate, or 0.5 mm if any wall or divider of the box with a slot has no room for more (`HOLDS`). That much stays in even if the plate is pushed right over to its other end. It is one number for the whole box and its fit test, so that equal plates stay equal.
- At least 0.8 mm of wall stays behind a slot (`BEHIND`). `thickFor` gives how thick a wall or divider must be. With a gap of 0.3 mm that is 1.9 mm, 3 mm for a divider with slots on both sides, and 3.95 mm for a wall that holds the lid, as the plate must get in past the rim that leans over.
- Extra slots go only where a plate fits just as it is: in a section that spans the same columns or rows as a plate and has the same floor, clear of corners, cutouts and other slots. So a plate with a step has none. `room` says whether any spacing would give a place. A section with a lifting floor has none, as a divider there would stand on it.
- Equal plates are one part, also if one is the other turned round. The mesh has its `places`: where each copy goes in the box, which `describeParts` turns into `at`. `alike` in `maker/geometry/shapes.js` finds equal ones, for these and for lifting floors, and a loose part that is made in several copies later can use it too.
- What cannot be held is refused, by `looseFault` in `maker/checks/dividers.js`: removable dividers that meet, an end with something fixed on only one side, a fixed divider that would stand by itself, and slots in what is too thin. An edge that is not there now is kept and left out. `dividerThere` in `maker/sections.js` says from the layout alone whether one is there, so that the gap setting shows only if something needs it.

## Lifting floors

- A lifting floor is a loose plate on the floor of a section with two upright tabs on opposite sides. Lifting both raises what lies on it. It prints as it lies. The setting is `liftingFloors`, a sorted list of the ids of the sections that have one. A box that is not divided is one section, `s0,0`. There are no sizes to set.
- `liftsIn(b)` in `maker/geometry/lifts.js` works out everything about them, for the geometry, the rules and the page: where each lies, its sizes, where its tabs stand and how each is held, and how much room it leaves.
- All round it is the gap setting and 0.2 mm more (`EASE`). Nothing in a section is narrower above than at its floor, so it comes straight up. The slots of the dividers round it are in the corners of the section and too narrow to catch its edges.
- The plate is 2 mm thick, or a hundredth of its longer side if that is more. A tab is 2 mm thick up to 40 mm high, and 1 mm more for each 40 mm above that, with a foot in four steps of 0.5 mm. Both go up in steps of 0.2 mm.
- The other sizes of a tab are `TAB`: 25 mm wide, or as wide as the plate and never less than 15 mm, up to 1 mm below the lowest tray, the lid or the rim, at least 10 mm high, and with at least 12 mm between the two.
- A tab stands right against its wall if a finger gets at it there: through a cutout at least 15 mm wide that shows at least 10 mm of the tab, or over a divider at least 10 mm lower than the tab. Otherwise it stands 15 mm clear of the wall. An opening to a section that also has a lifting floor does not count, as a tab may stand on both sides, nor does one with less than 15 mm between the tab and the far side of the next section.
- The tabs are on the two sides further apart. They are on the other two if only those are both open, or if there is only room for them there.
- What does not fit is refused, by `liftFault` in `maker/checks/lifts.js`: tabs that would be too low, tabs without room, and dividers less than 3 mm above the plate, over which it could slip. A finger cutout is among the ways out where that would do. A lifting floor in a section that is not there now is kept and left out. `sectionThere` in `maker/sections.js` says from the layout alone whether one is there. The ways out are tried on `otherFaults` without lifting floors, and on `looseFits`.
- It may lie on a raised floor and over a hole in the floor. A finger through the hole then pushes it up.

## The lift-out trays

- Up to ten trays, `MOST_TRAYS`, lie one on the other in the box and lift out one by one. The settings `tray` and `trayRest` are for all of them. `trays` is the list of them, the top one first. Each has `trayDepth`, `trayColumns`, `trayRows`, `trayColumnWidths`, `trayRowDepths` and `trayMergedSections`, which work as those of the inside do and start as `TRAY_START`. `boxFrom` gives them as `b.trays`, or null: what they share, with sizes from `TRAY` in `maker/settings.js`, and `list`.
- All have the same outline, floor and walls, as each stands on the rim of the one below. Walls are 1.6 mm and dividers 1.2 mm, or both 0.9 mm and a hundredth of the depth of the deepest if that is more. Walls are also at least 0.6 mm more than twice the gap round a tray, so that two trays pushed to opposite sides still stand on each other. The floor is 1.6 mm, or a hundredth of the longer side if that is more. All go up in steps of 0.2 mm.
- All round is the gap setting and 0.2 mm more (`EASE`), as for a lifting floor. Nothing between the walls is higher than the underside of a tray, and the rims that hold a lid lean in over the walls only, so each comes straight up.
- `restOf(b)` is the underside of the lowest. In an undivided box they stand on the floor. In a divided one they stand on the dividers, or on a ledge if `trayRest` says so. With a ledge or with dividers as tall as the box, the top one ends 1 mm below the lid or the rim, and the dividers end where the lowest begins. On the floor, or on dividers of a height that was set, they must fit in what is above that.
- The ledge is a step along the whole of the left and the right wall, down to the floor. It is 2 mm wide and twice the gap round a tray more, so that it carries 2 mm of the tray even if that is pushed right over to the other side.
- `spaceIn(b)` is the space between the ledges. So sections, holes, lifting floors, slots and cutouts follow without knowing of the trays. A cutout in the left or right wall that reaches below the trays goes through the ledge too. The ends of the ledge that are left still hold them level.
- Removable dividers end 0.4 mm below the lowest tray, so that they never lift it, and lifting floors 1 mm below it.
- `trayHeld(b)` says whether the fixed dividers hold them level: a load 20 mm in from any two sides, or a quarter of the way in if that is less, must lie within the area that they span, also if the tray is pushed over. A single row or a two by two grid does not do.
- `traysIn(b)` works out everything about each tray for the geometry, the rules and the page. A finger hold is in the middle of each of the two sides furthest apart: 25 mm wide, or as wide as the tray and never less than 15 mm, with 15 mm of room for a finger to the wall of the box. It has a floor and a wall round it. A nook of less than 5 mm beside one is filled in.
- Trays that are alike are one part, by `alike`. Its mesh has their `places`, each with its `number` in the list. Its key is `tray-` and the place of the first one, counted from 0.
- What does not fit is refused, by `trayFault` in `maker/checks/trays.js`: trays that are too high for their place or leave less than 5 mm under them, no room for the finger holds, sections that are too small, a section with less than 12 mm left past a finger hold, and dividers that would let them tip. Such a fault has `tray: true`, `at` if it is about one tray, and its `line` is about the plan of that one. `blameTrays` adds to any other reason that they take some of the room, if the box could be made without them.
- By section the box grows by all of the trays, unless they stand on the floor. Then the usable height is that from the floor to the lid or the rim. Trays that leave less than 5 mm of usable height in a box of 400 mm are refused by `overFault`, not with a range of numbers.
- The fit test has a small box with a ledge and a small tray with both finger holds.

## Adding a printed part

1. Make its mesh in a file in `maker/geometry/`, and add it to `make` in `maker/box.js`.
2. Add it to `describeParts` in `maker/parts.js`. The list, the views, the download and its size and weight follow from that. Several of the same kind are one entry with several places in `at`.
3. Add a sample to `scripts/check-samples.mjs`. The check fails if a part is made but not listed.

## The worker

Each page builds a Web Worker from the text that `engineText` gives, and in the maker also from that of `makePatterns` and `boxPartsText`. The text holds the functions in `ENGINE_PIECES` and `BOX_PIECES` and those that put them together, and nothing else. So everything in them must be defined inside them or passed in.

## Storage

- Settings are kept in `localStorage`, written at every change: `pen-holder-maker` for the maker's current box, `image-to-faceplate` for the converter.
- `pen-holder-maker` is the last box, the one being worked on: a design without its pictures, with six things more: `held`, the keys of its pictures that are known to be in IndexedDB, the printer's `filaments`, the `signature` of what was last saved or opened, `known`, which saved design that was, with `less` if something in it is missing from this one, `filed`, whether it was last saved only to a file, and `by`, the id of the window that stored it, which is new each time the page is opened.
- `box-maker-before` is the last box that was replaced without being saved: a design without its pictures, and `held`.
- `box-maker-window-` and the id of a window is the box of that window, as it was in `pen-holder-maker`, once another window has stored its own there. The window that stores its own moves the other one first, in the same moment. It does not if that box is saved in this browser and unchanged, or, the first time, if it is the one it started from itself, as it was then. The window that lost its place stores its box too if it is not there yet, as only that window knows that it is still open. The record goes when its window stores its box as the last one again, or when it is deleted from the list.
- Saved designs are in the IndexedDB database `box-maker`: `designs` by id, and `pictures` by the same id, so that a list needs no pictures.
- Each picture of the boxes above is in `pictures` by itself, as `['box', key]`. Its key is never used for another picture, so it is never written over. It goes when none of them, nor one that was put aside, refers to it. A window never removes those of the last box as it was when the page was opened, as the window that stored it may still have it open. The next visit does. It counts as kept only when it has been read back.
- When one box makes way for another, its pictures are made sure of first, on the shelf itself, as another window may have taken them off since. Then the two records are changed in one go. The next time pictures are stored, those of the box that was left are given again, in case another window took them off just before its record was written. If that fails, the page says so, the next change tries again, and until the page is closed the box can still be opened with its pictures. No picture is copied or moved, so each box is stored whole at every moment. If the pictures cannot be stored, nothing is changed.
- A last box that this version cannot read, or would lose a setting of, or a choice that it does not know, is put aside: its record is added as it is, named “(newer version)”, to `box-maker-designs`, before anything is stored in its place. Only the newer version can open it whole. Each time a newer version changes the box, there is another copy, as replacing one could lose work.
- “Could not be read” is never taken for “not there”. If IndexedDB does not answer in three seconds, or fails, the page says so. The picture stays part of the last box, and the sample only stands in for it on the page. So other changes can be made, also on several such visits, and the picture is back once it can be read. Until then the box cannot be saved, as the design would lose it. If the sample is changed, or another picture chosen, it is no longer there only for now: the page says so, and asks before the box is saved over its design. If the sample is put back as it was, it is there only for now again. A saved design or “The box before this one” is not opened at all.
- If another picture is chosen in its place, or its box is replaced by two others, the only trace of it would go. Then the box as it was is put aside first, named “(put aside)”. That is only done for pictures that are known to have been kept, so it cannot go on without end. So a visit without an answer, or several, loses nothing that was stored before it. What is chosen on such a visit may not be kept, and the page says so.
- What IndexedDB did not do in time is not done later. If it answers late, the next change stores what is missing.
- Each saved design holds its own pictures. They are not shared between designs, so deleting one cannot harm another.
- `box-maker-designs` has designs that are not in IndexedDB yet: those saved before version 2, and boxes that were put aside. They are listed and can be opened from there. They are moved with their pictures whenever the list is read, one by one, and removed only once they have been read back.
- `box-maker-bed` holds the size of the printer's bed, as width, depth and height in mm, with `null` for a direction that is not checked. It is not part of the current box or of a saved design.
- Pages opened from disk share one store in the browsers tried, so every copy of the folder on a computer shows the same designs.

## The format of a design

Described at the top of `maker/designs.js`. `DESIGN_VERSION` is 2.

- A new setting in `SETTINGS` or `OTHER`, or a new choice for one, needs no new version if its starting value leaves existing designs as they were. An older design gets that value. An older page names the setting, leaves it out, and asks before it replaces the saved design without it. A box that was saved and not changed since does not count as changed because it gets one: `restore` in `maker/library.js` sees to that.
- Anything else needs a new version: a setting that is renamed, removed, or means something else than before, one whose starting value would change existing designs, and anything new in a design outside `set` and the settings of a face, which an older page would drop without a word. So does a setting without which a design should not be opened at all.
- For a new version, add a step to `UPDATES` and one to `DESIGN_VERSION`. Every older design goes through all the steps after its own, and so does the box last worked on, which may date from before there were versions (0). Add a case to `scripts/check-designs.mjs`.
- A face has the settings of its picture and those of its text, whichever is in use. The latter have names that begin with `plate`. If its picture is lost, replaced or cannot be read for now, its text stays. The lid is a face too, `lid`, while it has a picture. It has no settings for text there: those are the lid's own, in `set`.
- Text is kept as words, and drawn again. No picture of it is kept.
- `read` is the only way in, for a file and for what this browser kept. It checks every value by itself, gives words for what it left out, and says with `less` that there was something. Check anything new there too. Nothing may be left out or changed without both. The page keeps to the same rule for what it must drop itself, with `library.forced` and a note.
- The sample picture is always the same, so a design loses nothing if it is missing or damaged. Its crop, colour matches and print order stay, and the page draws it again.
- A newer version is refused whole.
- The size of a picture is read from the picture itself, without opening it, and checked. `shared/picturefile.js` then draws it only if the browser finds the same size.
- Colour matches are kept by the colour of the picture, not by its place in the list, because the list depends on the filaments. The engine gives each to the nearest colour, with `chosen` to say which it was, and reports those with none in `unmatched`. It marks one with `shifted` if the two colours can be told apart, 0.018 or more, and the page says so.
- A print order is a list of filaments, the lowest first. It can be older than the filaments in use, as one is matched with another colour or the crop changes. So the engine gives a filament that the order does not name its automatic place, and the background too if the filament at the bottom is no longer used. Otherwise the background could end up on top, which takes much more filament. The maker keeps the order when a filament is ticked or unticked, and the converter clears it.
- A filament is the same if its name and colour are. Its id counts only with one of those, as every printer's list starts with the same ids.

## Opening an SVG

- It is drawn through an `<img>` only. There the browser runs nothing in it and fetches nothing for it. It is never put on the page, also not hidden or to measure it.
- It is read with `DOMParser`, which loads nothing either, and the browser gets a copy with a size and a `viewBox` written in it. So its size does not depend on the browser. The picture is 2400 to `MOST_SIDE` pixels along its longer side.
- Its size is its width and height, or follows from the `viewBox`. A percentage is no size. If there is nothing to go by, it is drawn in views from near to far, and the picture is what is seen in them. Percentages inside it are then of a page as big as the drawing. What is too fine to see from that far is not noticed, so a line thinner than about a ten-thousandth of the drawing may be cut off at the edge without a word.
- One that comes out fully see-through is refused. One in a single colour is not.
- Addresses outside the file are taken off its elements, or Chromium draws a sign for a missing picture. The page says that parts may be missing.
- The copy is a data URL. From a blob, Chromium and WebKit let nobody read the pixels of an SVG with a `foreignObject`.

## The picture gallery

- The pictures are SVG files in `images/gallery/`, in a folder for each theme. The shape follows from the size of a picture. Its name is its `<title>`, and no two may have the same one.
- `images/gallery/square.js`, `wide.js` and `tall.js` hold the same pictures as text, because a page opened from disk may not read the pixels of a picture in the folder. `scripts/gallery.mjs` writes them. The page adds a script element for a shape when it is first shown.
- `.gitattributes` keeps Git from changing the line endings in that folder, or the two would not match on Windows.
- To add, change or remove a picture: see “To add a picture to the gallery” in the README. A new theme also goes in `GALLERY_THEMES`, and in `FOLDERS` in `scripts/check-gallery.mjs`. A new shape goes in `GALLERY_SHAPES`, in `SHAPES` and the `shape` of a picture in `scripts/check-gallery.mjs`, and in the `[data-shape=…]` rules of `shared/picturegallery.css`. The spaces in `checkGallery`, in `scripts/gallery.mjs`, may then suit another shape, so change those as well. Then run `scripts/gallery.mjs`, `scripts/check.mjs` and the solids of `scripts/check-gallery.mjs`.
- A page calls `choose` with the width and height of the space, what to call it, the label of the picture that is there now, and the button that opened the gallery. It gives the text of an SVG, which goes through `shared/picturefile.js` like that of a file.
- The label of a gallery picture, “Octopus” in quotes with “from the gallery”, is all that marks it as one. By that the gallery shows which picture is in use, also in a saved design, which keeps the picture itself like any other.

## Generated files

- `images/*.png` are written by `gallery/flat.mjs`. Eight of the sixteen designs are kept there.
- Edit `gallery/designs.mjs` and run the script again; do not edit the pictures.
- `images/gallery/*.js` are written by `scripts/gallery.mjs` from the pictures beside them.
- `images/presets/*.png` are written by `scripts/presets.mjs` from `maker/presets.js`.
