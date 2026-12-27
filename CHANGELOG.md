# Changelog

Notable changes to Build-a-box. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
No version has been released yet, so everything is listed under Unreleased.

## Unreleased

### Added

- A README, this changelog, a decision log, a release policy and project facts for contributors.
- The MIT licence.
- A start screen in the box maker with eight ready-made boxes to begin from, and a button to carry on with your last box.
- Designs can be saved by name in the browser or to a file, and opened again with their pictures, crops, colour matches and print order. They can be renamed and deleted. A design file from someone else finds its filaments in your own list by name and colour.
- A question before unsaved changes, or another design of the same name, would be lost. The last box you left without saving can be opened again.
- If the browser cannot read your pictures for a while, the page says so and shows a sample instead. You can carry on with the box, and the pictures are back once they can be read. If you choose another picture meanwhile, the box as it was appears under Load design.
- A list of parts under the preview, in every section. Choose everything together, taken apart, or one part lying as it prints, with its size, weight and download.
- Enter the size of your printer's bed under Print and download, and any part too big for it is marked in the list of parts, with how much it is over. A part that fits only when turned, even at an angle, says how far to turn it. The size is remembered for every box.
- Make a faceplate from typed text instead of a picture, with its own font, size, style and two of your filaments. Each faceplate can be switched between its picture and its text without losing either.
- Shallow boxes and trays, down to 12 mm high, with or without a sliding lid. A wall style or lid that the box is too small for is greyed out and says what size it needs.
- Four ways to pull the sliding lid open: a rounded ridge, a thumb scoop, a notch in the front edge, or nothing. The scoop and the notch do not stand above the top, so they are not in the way when boxes are stacked. Text on the lid keeps clear of the one you choose, and the lid in the fit test has it too, so you can try it first.
- SVG files, such as logos and icons, can be used in the image converter and for faceplate pictures. The whole drawing shows, whatever the file says about its size. If a file needs pictures or fonts from elsewhere, the page says so and never fetches them.
- A gallery of 192 pictures for faceplates, in the box maker and the image converter, under Choose from the gallery. Each of 64 subjects comes nearly square, wide and tall, and the shape that suits the wall is shown first. A gallery picture can be cropped, matched with other filaments and saved in a design like your own.
- Sections of different sizes. Under Inside, a plan shows the sections and how big they are. Pick one to set how wide its column or how deep its row is, or to merge it with its neighbours. Sizes left empty share what is left, and sizes that do not fit are refused with what would.
- Size a box by what its sections must hold. Under Box dimensions, choose Measured by section, then enter how wide each column is, how deep each row is and the usable height. The page adds the dividers, walls, floor and lid, and shows the outside. A box can be measured on the outside, on the inside or by section, and stays the same when you switch.
- Finger cutouts, to reach what is in a section. Pick an outside wall or a divider in the plan under Inside and switch one on. All cutouts share one width and depth, and their bottom is round. A wall with a faceplate cannot have one, nor can a wall that holds the sliding lid, and the page says why. One that leaves too little wall is refused, with what would fit.
- Holes in the floor, to push up from below what is too snug to grip, such as a deck of cards. Pick a section in the plan under Inside and switch one on. It is round, in the middle of its section, and all holes share one diameter. A raised section cannot have one, and one that leaves too little floor round it is refused with what would fit.
- Start from what the box will hold. On the start screen, choose playing cards, cards in sleeves, sticky notes, index cards, pens and pencils or small loose items, and say how many. The page says which sizes it assumes and sets the sections, the height, and any finger cutouts and holes in the floor to suit. You can change everything afterwards.
- Dividers that can be taken out and moved. Pick a divider in the plan under Inside and make it removable. It is a part of its own that prints flat and slides into slots from above. Extra empty slots can be added at a spacing you choose. The gap setting applies to the slots, and the fit test has a slot and a piece of divider. A wall or divider that is too thin for a slot is refused, with how thick it must be.
- Lifting floors, to raise small things such as beads or screws out of a deep box. Pick a section in the plan under Inside, or the whole box if it is not divided, and switch one on. It is a loose plate with two upright tabs that stop below the lid, and it prints without supports. A tab stands against its wall where a finger cutout or a low divider lets you reach it, and otherwise leaves room for a finger behind it. The page says which, and how much room is left. The gap setting applies to it, and the fit test has a small one to try. A section that is too small is refused, with what would do.
- Trays that lift out of the box one by one, each with its own depth and sections. Four trays of twelve sections hold 48 kinds of charms in one box. Switch them on under Lift-out trays, set the first one and add another like it, up to ten. They stand on the dividers, on the floor of a box that is not divided, or on a ledge along two walls. The page says how much height is left. Trays that are alike are one part to print several times. Two finger holds let you lift each out of a full box, and all stay below a sliding lid. The gap setting applies to them, and the fit test has a small one to try.
- Recesses under the base for stick-on feet or disc magnets, in Box dimensions. Choose their diameter, depth and distance from the edges. They are made slightly larger, as in the image converter, and print without supports. One that is too deep for the floor, or too close to the edge, to another or to a hole in the floor, is refused with what would fit.
- A raised pattern on the sliding lid, under Decoration. It can be any of the wall patterns, with a size, line width and height of its own, and it keeps clear of the pull and of whatever slides and clicks. Text on a patterned lid has a clear space round it, or is sunk into a smooth panel.
- A multicolour picture on the sliding lid, under Decoration, from your own file or the gallery. It has the same crop, colour matching and print order as a faceplate, and its filament changes are listed and can be copied. It takes the place of text on the lid, which is kept for when you take the picture off.
- A check for contributors, `node scripts/check.mjs`, that builds sample boxes and confirms every part is a closed solid.

### Changed

- The box maker's page is rebuilt around a list of sections, the settings of the one you choose, and a preview that is always in view. Settings show only when they apply.
- The section Faceplate pictures is now called Faceplates.
- Two windows of the box maker no longer overwrite each other's box. The one changed last is your last box. If you did not save the other, it is under Load design, as “A box from another window”, and the start screen says so.
- When a box can't be made, the reason appears beside the setting that caused it.
- "Reset all settings" is replaced by picking a ready-made box. Filaments are kept, and have their own button to go back to the original ones.
- Filaments chosen by hand, the print order and the number of colours stay when you change the size, the crop or your filaments, and the first two when you change the number of colours. A choice goes only when its filament is unticked or its colour is no longer in the picture, and the page says so. A filament that is not in your print order goes where it would without one, so the background stays at the bottom.
- A picture that takes a while to open goes to the wall you chose it for, and the page shows that it is on its way.
- The ridge on the sliding lid is rounded instead of square, also on boxes you designed before. It is in the same place and as high, and leaves as much room for text. Nothing else about the lid has changed.
- Your last box still opens, now with its pictures, and boxes with the same settings download exactly the same parts as before, apart from the ridge on the lid.
- A picture that cannot be opened is refused with what is wrong with it, and what was there stays. An SVG with nothing to see in it, or a very large one, no longer gives a blank plate.
- For contributors: the box geometry, the rules, the box maker's page and the mesh engine are split into short files with one job each. The pages and the parts they make are the same as before.

### Fixed

- In the image converter, matching a colour with a filament that was not in use no longer puts that filament on top of a print order you set. It goes where it would without one, so a new background is printed first and the rest keep their order.
- A part with a small flaw in its mesh is no longer offered as ready to print. The box maker names the part and the image converter its plate, with what may help. In the box maker the other parts can still be downloaded.
- A lid with a pattern could, very rarely, not be downloaded because it had gaps in it, until the size of the pattern was changed a little. Its flat faces are now cut into triangles properly. The same goes for every other part, and for the plates of the image converter.

### Removed

- The faceplate gallery page and the script that rendered its previews. Its designs remain as sample pictures for the box maker.
