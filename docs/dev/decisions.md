# Decisions

Durable product and architecture decisions, newest first. Each says what was decided and why.

## 2026-12-27: Rare shapes are cut into triangles without force, and the rest stay as they were

Flat faces are cut into triangles one ear at a time. Very rarely there was no ear left, and the rest was filled by force. That made a part that could not be used, for no reason anyone could see. There were two causes.

- What is left can have a needle: a corner whose two sides lie on one line. It has no area, so it was refused as an ear, and so were its neighbours. It is now cut off, as a triangle without any width, but only once no ear is left. Such triangles are not new, as rounding gives some along diagonal lines anyway. Taking needles from the start is simpler, but changes the order of cutting, and then other shapes get stuck.
- A bridge from a hole can run through another corner of that hole, on a diagonal line. Rounding could hide that corner, so that the next bridge went behind it and crossed the hole. An outline that is still stuck is now done once more with some slack for that. With slack from the start, about 1 in 5,000 faces that were right would change.
- An area below 1e-9 mm² counts as 0. On diagonal lines that do not start at a round number, it comes out as about 1e-14.
- A face that was cut without force before is the same to the byte. So is every part, with one exception. A pattern or picture is tried with simpler outlines first and exact ones last. If only the simpler ones got stuck, the part was sound but had more exact outlines. It now has the simpler ones, like other parts, with fewer triangles.
- An outline that crosses itself can still need force, so forced fills are still counted.
- Compared with the engine before it, on 4,000 random patterned lids, 1,500 random patterned boxes, all samples and every gallery picture at four sizes: apart from the lid that was faulty, four of the random lids changed, all of the kind above. Nothing had to be forced. It takes as long as before.

## 2026-12-27: Two windows keep both boxes, instead of warning about one

Every window stores its box as the last one, so the one changed last used to replace the other without a word.
A warning would interrupt someone who only wants to compare two boxes, and a window that is closed cannot give one. So both boxes are kept, and the other one is listed under Load design.

- A page cannot tell whether the window that stored a box is still open. So a box is moved before anything is stored in its place, and not when a window closes, which a page may not be told of.
- It is not put among the saved designs, as two windows taking turns would add a copy each time. There is one record for each window, and it goes once that window has its place back.
- It is deleted only by hand. Opening it does not remove it, as its own window may still be open.

## 2026-12-27: A part with forced faces is refused like one with gaps

When a face cannot be cut into triangles properly, the mesh builder forces the last ones, and a slicer may show or print a flaw there. Both pages used to look only for open edges, so such a part was offered as ready. Now neither page offers it, and says what may help. A warning beside the download would be passed over.

It costs next to nothing. Of 278 photos made into plates in the converter, about half of them also at other sizes and with other settings, none had a forced face, and neither did any picture of the gallery. The user is told of gaps either way, as the difference does not change what to do.

## 2026-12-27: Big files are put together from pieces, without imports

The box, the rules, the page and the engine had each grown into one function of 700 to 870 lines that did many jobs. Each is now a short file that puts together pieces from a folder, with one job for each piece.

- The pages open straight from the folder, and browsers do not load ES modules from there. A bundler would be a build step. So a piece is a function in a plain script. It is given what it needs by name, and its first lines show what it depends on.
- The worker gets its functions as text. One list of pieces is used both to put them together and to make that text, so neither can miss one.
- The rules ask about each other, as a way out is only offered if nothing else is wrong then. That goes through one shared object, instead of being hidden by one big function.
- The checks read the list of files from the maker's page, instead of having their own.
- `converter/app.js`, about 300 lines, stays whole: it is one small page. So do the files with one job that are long because of what they list or draw, such as `gallery/designs.mjs`, `maker/settings.js`, `maker/designs.js`, `maker/library.js`, `scripts/check-samples.mjs` and the cases in `scripts/check-rules.mjs`.
- `otherFaults` in `maker/checks.js` stays one function of about 100 lines. It has the order in which reasons are given, and the first one is what the page shows.

## 2026-12-27: A picture on the lid starts from the lid itself

The lid is printed in the lowest filament of its picture, and each of the others stands one step higher. A layer of background on top would cost one more filament change and show nothing new. It also means that the lid has no colour of its own while it has a picture, so that setting is out of sight.

- A lid has a picture or text, not both. Text would need a height and a filament among those of the picture, and it would lie over it. The text is kept, and the page says so.
- The lid has no typed text as its picture, which a faceplate can have. It has text already, and two ways to write on it would be hard to tell apart.
- The picture is a rectangle behind the pull, not beside it as a pattern may be. A crop has to be a rectangle to be judged.
- It leaves 10 mm free behind the pull. A picture can stand higher than the ridge, which is pulled from behind, and nearer than that no fingertip fits. The space is the same for every pull and every height, so the picture does not move when a step or a filament changes. A pattern is never higher than the ridge and keeps its 2 mm.
- The height of a step, the layers and the smoothing are shared with the faceplates. They belong to the printer and the filaments more than to one part.
- A rounded ridge prints in the filaments that come at its height. To keep it in one colour it would have to be lower than the first step, and then there is nothing to pull.
- Designs need no new version. An older page names the picture and the choice it does not know, and asks before it replaces the design without them.

## 2026-12-27: A pattern on the lid and its text have one height

The lid prints flat, so a pattern on it has upright sides and a whole number of layers, and does not slope like one on a wall.
Embossed text is as high as the pattern, in a clear space. With a height for each there would be another setting for little to see, and the higher of the two would take all the wear.
Inset text is cut out of a smooth panel as high as the pattern, instead of being sunk into the lid. It then reads as clearly as on a plain lid, needs no thicker lid, and prints in the same layers.

- The space round the text is a rectangle. If it followed the letters, bits of pattern would show between and inside them.
- The settings are the lid's own. A lid is seen from closer by than a wall, and suits a finer or lower pattern. Swapping raised and flat, which walls have, was not asked for and is left out.
- The pattern is chosen from a plain list, like the pull. The lid is in view while it is chosen, so small pictures would add little.
- A pattern with no room for one whole repeat is refused, as on a wall, because less looks like stray marks.

## 2026-12-27: Recesses under the base are bridged, and 0.8 mm of base stays round them

A part has one height at each point, so that it prints without supports. A recess in the underside breaks that: the first layer above it is printed over open air. A round one is held all the way round, so a printer can bridge it if it is not too wide. The converter already did this for its magnets.

- The widest is for something of 25 mm, which covers the usual stick-on feet and disc magnets. How deep a recess is makes no difference to the bridge.
- 0.8 mm of floor stays above it: four layers of 0.2 mm, the first of which may sag. It is what the converter and the lid leave as well, and lets a magnet 3 mm thick go in the usual floor of 4 mm. The walls and a raised front row are not counted, as a section can lie above. It carries lift-out trays too, whatever they rest on. This is for boxes of a few kilograms. A rough sum, for 10 kg spread evenly over four feet and a floor that holds the edge of the recess firmly, gives about 17 N/mm² above each, without the layer that may sag. New PLA breaks at about 50. On an uneven desk, or with a thin floor, it can be two to three times as much, and PLA gives way slowly under a lasting load. So a heavy box needs a thicker floor above its recesses.
- 0.8 mm stays beside it too, to the edge, to the next one and to a hole in the floor. A hole needs 3 mm to a wall, as the contents stand on that. Here they stand on the floor above the recess, so two lines of a usual nozzle are enough.
- If a hole and a recess are too near each other, that is refused, as both were asked for. Moving the recesses, making either smaller or taking the hole off are offered, but not another size of the box, which would move every hole.
- The distance is from the centre of a recess to the edge of the box itself, as in the converter. Frames and ribs that stand out from the walls do not count, or a recess would move when a wall gets another style.
- The depth is that of what goes in it, for a magnet to lie flush. A foot has to stand out, so for one a smaller depth is entered, which the page says.
- A size that does not fit is refused, never made smaller without asking. By section, the page asks for a bigger column or row, as the box has no width or depth to type in.

## 2026-12-27: Lift-out trays stand on each other, and on the dividers or the floor

A box can have several trays, each as wide and deep as the box and with its own depth and sections. Someone who sorts charms wants four of twelve sections, to be lifted out one after the other.

- They stand on the dividers, or on the floor of a box that is not divided. So switching them on changes no section of the box. A ledge along the left and right walls is the other choice, for dividers that would not hold them level and for large things below. It makes the sections 6 mm narrower with the usual gap, which the page says.
- The page does not choose by itself. If adding or merging a divider could switch the ledge on or off, every section would change size unasked. Dividers that would not do are refused, with the ledge as a way out.
- Dividers that are as tall as the box end where the trays begin. A height that was set is kept, and the trays must fit above it.
- The ledge goes all the way down to the floor, as a part has one height at each point. A shelf would need supports. Two walls are enough, and cost half of four.
- Dividers count only if a load near any corner of a tray stays within the area they span. It must not tip when one end is filled. Removable dividers never count, as the trays must stay level without them.
- Trays stand on the rims of each other, with the same outline and no lip to locate them. The box keeps them in line, and walls that are thick enough for the gap make sure that they cannot slip off or let anything through.
- Trays that are alike are one part to print several times, as with faceplates and dividers. Adding one copies the one being worked on. There can be ten at most, more than fit in all but the highest boxes.
- By section, the usable height is that under the trays, and they and their ledges are added to the box as the walls and the lid are. Sections made to measure then stay as they are. Trays that stand on the floor have nothing under them, so there the height is theirs.
- A tray is gripped by two hollows in its ends that are open to the wall of the box. A cutout in its wall would give no hold against a smooth wall in a full box, and small things would fall out through it. Each hollow has a floor for the same reason. They take some of the end sections.
- Finger holds far down in a narrow box are only noted, not refused. How far a finger reaches is an estimate, and a box can be tipped.
- There is no setting for the thickness of their walls and dividers. They are thinner than those of the box because a tray has walls on all sides and carries little, and grow with its depth. By calculation, a push of 2 N at the top then bends none by more than a thirtieth of its height, as for the tabs of a lifting floor.
- **None has been printed yet.** Change these numbers after a test print: 0.2 mm more than the gap setting on each side (`EASE`), 2 mm of tray on the ledge, 0.6 mm of tray on tray at the worst, walls of 1.6 mm (`TRAY` in `maker/settings.js`), 15 mm of room for a finger (`TAB` in `maker/geometry/lifts.js`), and 80 mm of reach and 90 mm for a hand (`maker/app.js`).

## 2026-12-27: A lifting floor belongs to a section, and its tabs stand where a finger reaches them

A lifting floor is given as a hole in the floor is: by picking its section in the plan, and kept by the id of that section. The whole box is the one section of a box that is not divided.

- It has no settings of its own. Where its tabs stand and how thick they are follows from the section, and the page says how they are held and what room is left.
- **It has not been printed yet.** Change these numbers in `maker/geometry/lifts.js` after a test print:
  - 0.2 mm more than the gap setting on each side (`EASE`). The gap setting is for short joins. This plate runs along four walls, and its first layer and the foot of the walls both print a little wide. It is small because beads could fall through anything larger, and it is added to the setting so that one number still governs every fit.
  - 15 mm of room for a finger behind a tab, the least width of a tab and of a cutout that counts, and 10 mm of tab to hold (`TAB`).
  - Tabs 2 mm thick and 1 mm more for each 40 mm above 40 mm, with a foot of 2 mm. They print upright, so they are weakest between two layers at the foot.
- The tabs have no holes or hooks to hold them by. A hole through one would be a sideways hole.
- They stand on the sides further apart, which leaves the most room between them and lifts evenly. They move to the other two only if both of those are open and neither of these is, or if there is no room otherwise. So one new cutout does not turn a lifting floor round that fits as it is.
- A tab may use an opening to the next section, but not if that has a lifting floor too. Both tabs would stand behind the same opening, and no finger would fit between them. The next section must also be wide enough for a finger.
- Dividers must stand 3 mm above the plate. With lower ones it would not stay in its section.
- Extra slots for removable dividers are left out of a section with a lifting floor. A divider in one would stand on the plate and keep it down.
- The fit test has a small box with a small lifting floor, with cutouts to hold it by. It shows the gap, and takes about 6 g.

## 2026-12-27: A removable divider is a flat plate in two slots, and one of any two that meet stays fixed

A divider is made removable as a finger cutout is given: by picking it in the plan, and kept by the id of its edge.

- It prints lying down, which is quick and strong, and has no feet or hooks. So it needs something fixed at both ends, with a slot in it.
- Two removable dividers cannot cross or meet. Halving joints would let them, but each would need cuts that only suit that one place, and could then not be moved. The page says which to keep fixed.
- The slots are cut into the walls. Ribs on the walls instead would take room from the sections and catch what is in them.
- A slot goes down to the floor and the plate stands on it. Nothing small can get under it.
- **How deep a slot holds has not been printed yet.** It is 1 mm where every wall and divider with a slot has room for that, and otherwise 0.5 mm, measured with the plate pushed right over to its other end. 0.5 mm is shallow, but much more would refuse the dividers of 2 mm that boxes start with. The numbers are `HOLDS` in `maker/geometry/dividers.js`: change them there after a test print. The fit test has the same depth as the box.
- It is one depth for the whole box. One for each slot would hold some plates better, but plates of the same section would then have different lengths and could not change places.
- At least 0.8 mm stays behind a slot, two lines of a usual nozzle. So dividers with slots on both sides must be 3 mm thick with the usual gap. They are not made thicker without being asked, as that changes every section.
- Extra slots have one spacing for the whole box, counted from the left and the front of the inside. They are left out where they would meet a corner, a cutout or another slot, and the page says how many places are left.

## 2026-12-27: An item is data that gives ordinary settings

A box can be started from an item and how many there are. That gives settings, measured by section, and nothing remembers the item. A design that did would have to say what happens to it once a size is changed.

- Sizes are the usual ones: poker cards of 63.5 × 89 mm, sleeves of 66 × 91 mm, notes of 76 × 76 mm, index cards of 5 × 3 inches. How thick they are differs by maker, so those are rounded up a little, and said with “about”. Your own sizes are not asked for: the fields for the sections are one step further.
- Decks lie flat, each in its own section, with a hole in the floor, which lifts a loose deck as a whole. A row behind is reached by that hole, as there is no room for a finger between two decks. The cutouts in the dividers are for when the deck in front is out.
- Sticky notes are peeled from their front edge, so there is never a row behind. More pads make two higher piles.
- Index cards and pens stick out of the top, which is how they are taken out, so they need no aid. A lid would not close over them, and the page says what height would do.
- Pens have at least two by two sections, as a narrower box would fall over with long pens in it. The height is more than half a new pencil, so none tips out.
- Small items have no aid, as they would fall out through it. If the sections do not fill the box, some are merged with their neighbour, so there are as many as there are kinds.
- No box is wider or deeper than 220 mm, a common bed, which sets the most of each item.
- Walls and floor are as thick as in any new box, and there is no lid. Both are a matter of taste, not of the item.

## 2026-12-27: A hole in the floor belongs to a section, and all holes share one diameter

A hole is chosen and kept as a finger cutout is: by picking its section in the plan, by the id of that section, in the middle of it, and with one size for all.

- It starts 20 mm wide. A finger goes through that, and it suits a section from 26 mm. In the ready-made Card box it starts at 16 mm, the most that its narrow sections allow. It can be as narrow as 5 mm, so that even the smallest section can have one, to push through with a pencil.
- 3 mm of floor must stay round it, as wall must beside a cutout. The contents stand on that, and would fall through without it.
- A raised section cannot have one. It is solid underneath, so the hole would be a shaft as deep as it is raised. If the front row is raised while it has holes, that is refused rather than the holes left out, as both were asked for. A small raise is no exception, or the limit would have to be explained.

## 2026-12-27: Finger cutouts belong to a wall or divider in the plan, and share one size

A cutout is chosen by picking its wall or divider in the plan, and kept by the id of that edge. It is always in the middle of it. A cutout meant for a section stays with it when other sizes change, which a place in mm would not.

- One width and one depth serve all cutouts. Fingers do not differ from one section to the next, and a size for each would need a control for each.
- The bottom is as round as the width and depth allow: a half circle when it is deep enough, otherwise a flat bottom with round corners. A round bottom has no corner where a thin divider would start to crack.
- A wall with a faceplate cannot have one, as it would cut the frame that holds the plate. If a wall with a cutout is given a faceplate, the cutout is kept and left out, so trying a style loses nothing.
- With a sliding lid, only the front wall and the dividers can have one. The other three walls hold the lid in a rim along the top, and a gap there would let it lift. The lid is refused then, rather than the cutouts dropped, as the two were both asked for.
- 3 mm of wall must be left beside and below. Less is a thin post or strip that breaks off.
- Ribs that meet a cutout end level instead of following the curve. A slanted end would leave a sliver at one side of the rib.

## 2026-12-27: Measured by section, the sizes of the columns and rows are the size of the box

A box measured on the outside or the inside has a width and depth, and its columns and rows share them. By section it is the other way round: every column and row has a size, and the width and depth are what those come to. They are never kept as well, so nothing can disagree, and a set of settings needs no page to make it consistent. The height is the usable one, which is the same as that of the inside.

- Switching fills in the sizes the sections have, to a millionth of a millimetre, as thirds must add up again. The fields show them to a hundredth.
- Switching back gives the design that was there, automatic columns and rows included. The page remembers which those were, and makes them automatic again if that gives the same box. A thicker wall, a merge or another number of sections does not stand in the way. Once the width of a column is typed, what was remembered of the columns is forgotten, and likewise for the rows, so that a size someone chose never makes way for an older one, even if its column is out of use by then. After that, or if the page was reloaded, columns that are all equal become automatic, and rows likewise, as that is the same box. Any others stay set. What the page remembers is not part of the design.
- A box may be no bigger or smaller by section than on the outside, to the hundredth of a millimetre. On the inside its limits are rounded to whole ones, as before, so a box can be up to a millimetre past them there. Measured another way it is then refused, with what would help.
- A new column gets the size of its neighbour, so the box grows. A size that was there before comes back instead, as it does when a box is measured otherwise.
- Dividing a box or not leaves its size as it is. One section as wide as the first column would mostly be too small for a box, and as many sections as large as the whole too big. If the sections come out too small, that is refused. Making them just big enough would leave a bigger box behind after changing one's mind.
- The sizes are entered under Box dimensions, where the height is too and the outside is shown, and not in the plan. The plan leads there. It still merges and splits.

## 2026-12-27: The inside is divided by columns and rows, with a size or none for each

A size is a number, or automatic. The automatic ones share what the others leave, so most boxes need only one or two sizes, and they keep fitting when the box changes. Sections can be merged into a larger rectangle. Any other shape would need a list of dividers, which is harder to set up and to refer to.

- If nothing is automatic, the sizes must fill the inside exactly, and the reason says which box they would fit. The last one could have taken what is left, but then a number that was typed would not be true.
- Every column and row must be at least 12 mm, also one that only merged sections cover. Counting by section would let dividers be staggered by less, but the reasons for a refusal would be hard to follow.
- Fewer columns hide sizes and merges instead of dropping them. Typing 12 passes through 1, and that must not lose anything.
- Only a section wholly in the front row is raised. One that goes further back has a level floor, low all the way. A step inside a section would be in the way of its contents, and of what is to come: a hole in its floor or a lifting floor.
- Merging is by buttons for the four sides, not by dragging over the plan. They are the same for mouse, touch and keyboard, and dragging would stop the page from scrolling on a phone.

## 2026-12-27: The picture gallery is a chooser inside the two pages

The gallery page was removed on 2026-12-26, and that still stands: there is no page of its own to look at designs. This gallery is a dialog, opened where a picture is wanted, that puts one there.
It is one unit in `shared/`. It knows only the shape that is wanted and gives back a picture and its name, so that it can serve for any part.

A page opened from disk may show the pictures in the folder but not read their pixels, in Chromium and WebKit. It may load a script from there. So `scripts/gallery.mjs` writes the pictures into script files, and they are kept twice. There is one script file for each shape, loaded when that shape is first shown, so the pages open as quickly as without a gallery.
The previews come from the same files, so what is shown is always what is put on the wall.

Pictures are not left out for how they look in the starting filaments. Each colour can be matched by hand, and other filaments may suit a picture better.

## 2026-12-27: Text on a faceplate is kept as words, and drawn in black and white

A design keeps the words and their settings, and the page draws them again, as it does for the lid. On the same computer that gives exactly the same parts.
A picture of the text is not kept beside them. It could disagree with the words, and the page would have to choose between the two at every change. The cost is that a font which differs on another computer gives slightly different letters there, or the standard font, which is said.

The page draws the text in black on white and tells the engine which filament each of the two has. Drawn in the colours of the filaments, two that look alike would become one and the text would be gone, and so would a small word on a large plate. A single letter of the smallest size can still be lost on a very big plate, and the page then says so.
Text is not smoothed, and small spots stay in it: those settings clean up photos, and would take away a full stop, so that M1.5 could read M15.

The choice between embossed and inset is the print order of the text. Its two filaments need no other order, so nothing else is stored for it.

Each line runs the way that its first letter does, so that Hebrew or Arabic has its punctuation on the right side, and spaces that end a line do not count. Text on the lid has neither, as that would change lids that were designed before.

## 2026-12-27: The lid has a choice of pulls, and all but the ridge leave its top flat

The square ridge caught on things and got in the way of stacking. A rounded one takes its place, in the same spot and as high, and is what a lid starts with. Designs saved before get it too. That is a deliberate exception to the rule that an old design makes exactly the same parts: no one is likely to want the square one, and keeping it would have meant a fifth choice.

- The lid slides out towards the front, so a finger can only pull on something that faces the back. The scoop therefore has a steep front, and slopes gently elsewhere.
- For the same reason a plain cut in the front edge would be of no use, and a finger cannot get under the lid, as the front wall or the front cap is right below it. So the notch is wider behind the edge than at it, and the fingertip pulls on the lid at both sides of the opening.
- The notch does not go right through the lid. A finger's length reaches past the wall, so that would leave a hole into the box. It also makes no difference then what is below.
- Both leave 0.8 mm of lid, as inset text does, and must be 1.6 mm deep to catch a finger. A lid thinner than 2.4 mm is refused with that reason. They are no deeper than 4 mm, however thick the lid. All pulls fit on the smallest lid there is, so there is no rule for its size.
- The small lid of the fit test has the pull that was chosen. It is cheap to print, and shows whether the lid can be opened that way, also with no pull at all.

## 2026-12-27: An SVG is measured by drawing it, never by putting it on the page

An SVG that does not state its size came out differently in each browser. `getBBox` could measure it, but only once it is on the page, where its scripts could run and its addresses be fetched. It also leaves out the width of lines.
Drawn as an image, an SVG can do neither. So the page draws it from several distances and looks where there is anything. That takes about a tenth of a second, and only for files without a size and a `viewBox`.
Both pages open pictures with the same code, so a file that works in one works in the other.

## 2026-12-26: A picture is never written over, and one that cannot be read stays part of its box

The browser's storage can be slow, or fail for one visit. The page waits three seconds and then carries on, as a box can be designed without it. It must not take that for an empty store, or the next change would lose a photo that is still there.
The last box and the one before it each used to have one place for all their pictures. Every change of box wrote over it, so each had to be guarded by copies made just before. Now every picture has a place of its own, and a box only refers to it. A change to the box then touches no picture, and one that cannot be read costs nothing.
A saved design still has its own copies, so that deleting one can harm no other.

## 2026-12-26: A print order that is kept leaves the background at the bottom

The maker keeps a print order when the filaments change. A filament that it does not name used to go on top, so a new background was printed last and took much more filament. It now gets its automatic place instead. The converter follows the same rule, as a colour can be matched with another filament after the order was set there too.
If the filament at the bottom of the order is no longer in use, the background goes there, even if the order names it higher up.

## 2026-12-26: What was chosen by hand for a picture lasts until it no longer fits

Unticking a filament used to clear the filaments chosen by hand, the print order and the number of colours of every picture, a change of size or crop cleared the first, and another number of colours the first two. That was needed while a choice was kept by its place in the list of colours, which changes. It is now kept by the colour itself, so only what cannot be used any more goes, and the page says so.
Now that designs are saved, clearing more than that would also spoil the saved copy at the next save.

## 2026-12-26: A new setting does not need a new design version

Many settings are planned. If each needed a version, a design would be refused by any page even slightly older.
Instead, an older page opens it, names the settings it does not know, and asks before it saves over the original. A version is for changes that would make an older page misread a design.

## 2026-12-26: A design keeps its pictures, but never the original files

A picture is kept as a PNG made from what is on the page, with nothing else in it, and at most 4000 pixels wide or high. A photo's own file can say where and when it was taken, and that would travel with a design passed to someone else.
PNG loses nothing, so a design makes exactly the same parts when it is opened again. JPEG would be smaller, but would not. A large photo makes a design file of up to some 30 MB.
In Firefox, drawing a see-through picture again changes it very slightly, so the picture on the page is always the one read back from the kept bytes.

Designs are in IndexedDB, as `localStorage` has room for a few megabytes only. The settings of the box being worked on stay in `localStorage`, because they are written at once, even as the page closes.

## 2026-12-26: Filaments are not added by a design

They belong to the printer. A design has the name and colour of those it uses, to find the same ones on another computer, where they may be numbered differently.
One that is missing is matched automatically and the page says so. Adding it to the list would offer a filament the person may not have.

## 2026-12-26: A design file is not trusted

It may come from anyone. Only pictures inside the file are used: following an address would be a network request, and would tell someone that the file was opened. Their type and size are read from the picture itself before it is drawn.
A value or picture that cannot be used is left out alone, and named, so that one fault does not cost the rest. A design from a newer version is refused instead, since what this one does not know about could matter.

## 2026-12-26: A box can be 12 mm high, and must have 5 mm of room above its floor

The least height was 40 mm, and the floor had to be 10 mm below the rim, which ruled out trays.
The least room is now 5 mm: enough for a few coins, cards or beads, and a finger to reach them. With the usual 4 mm floor and 3 mm lid, a box 12 mm high has just that.
The lid's rims, springs and clicks are made from its underside up, so they are the same at any height, and so is the fit test.

- Plain walls and ribs work at any height.
- A pattern must show one whole repeat standing out in full between its smooth borders. Any less looks like stray marks. 24 mm between the borders is enough for any repeat, so every pattern that could be used before on a box 40 mm high still can.
- A faceplate still needs an opening of 20 mm, which its frame turns into about 35 mm of height.

A style that does not fit is greyed out with the size it needs. One already chosen is kept when the height is lowered, and the reason is given instead, so that no one's design is changed without asking.
A ready-made tray was tried on the start screen. A ninth box left one alone on a row of its own, wide and narrow, so it was left out.

## 2026-12-26: The rules for what can be made are kept apart from the page

They are in `maker/checks.js`, so they can be tested without a browser, and so that the page can ask them about a change before it is made.

## 2026-12-26: The printer's bed is not part of a design

The size of the bed is stored on its own and is never saved with a design, so a design from someone else is checked against your printer.
A part that is too big is only marked. It can still be downloaded, because it can be scaled or cut in the slicer, or printed elsewhere.

A part counts as fitting if it can be turned to fit, by a quarter turn or to any whole angle, so that a long thin part can lie from corner to corner. The list says how far to turn it.
A quarter turn is preferred to an angle, as it is easier to set. Tipping a part up is not considered, because parts are made to print lying as they are.

## 2026-12-26: One list of parts, under the preview

One list chooses what the preview shows, gives each part's size and weight, and downloads it. It is in view from every section, and Print and download no longer has a list of its own.
It is under the preview, not beside it, because beside it the preview would lose more than a third of its width.
On a narrow page it is a pop-up over the settings, so the settings stay where they are.

A chosen part is kept until it no longer exists, or until a section is opened where the whole box shows the change better. Keeping it always would hide the change being made.
Every part is described once, in `maker/parts.js`, so that a new part appears in the list, the views and the downloads from one entry.

## 2026-12-26: The maker is a list of sections, one pane of settings and the preview

The old page had everything a box needs, but showed it all at once.
The editor now has a list of sections, one pane with the settings of the chosen section, and the 3D preview, which is always in view.
Design tasks such as filaments, loading and saving sit in the same list, under "Settings".

The page opens on a set of ready-made boxes, so that most people start close to what they want and change little.
Choosing one keeps the person's filaments, and the last box they worked on can be brought back.

Three earlier ideas that began with the kind of box and its size were turned down: they said little about how editing would feel or where the live preview would be.

## 2026-12-26: Each setting is described once

`maker/settings.js` lists every setting with its label, limits, starting value, place and when it applies, and the page builds its controls from that.
Before, a setting was spread over the page, the defaults and the rules for hiding, which would not have held up with sixteen more features.

## 2026-12-26: Redesign the page before adding features

Sixteen features were chosen for the box maker, plus viewing each part on its own.
Every one adds settings, so the maker's page is redesigned first: it starts with the size of the box and shows a setting only when it is relevant.
Features are then placed once, in a layout made for them.

Chosen: choice of lid pull, lid decoration, finger cutouts, lifting floor, push-up hole, uneven sections, removable dividers, lift-out tray, text faceplate, rounded corners and softer edges, recesses under the base, start from an item, size by section, shallower boxes, saved designs, printer bed check.

Turned down for now: lift-off lid, hinged lid, matchbox sleeve, magnetic closure, scooped floors, sloped floors, fitted holders, secret compartment, window wall, stacking boxes, handles and wall mounting, single 3MF download, cutaway view with contents.

## 2026-12-26: MIT licence

The project is public and is licensed under MIT.

## 2026-12-26: Pages run from the folder; Cloudflare Pages is possible later

The pages are opened straight from the folder in a browser, with nothing to serve or install.
They may be published to Cloudflare Pages in future. Until that is set up, nothing may be added that only works when served.

## 2026-12-26: The faceplate gallery page is removed

The page that showed the sixteen faceplate designs is no longer needed, nor is the script that rendered its preview images.
The designs stay in `gallery/designs.mjs`, and some are kept in `images/` as sample pictures for the box maker.

## 2026-12-26: Work is tracked on the Flashheart board

Tickets live on the board under the key `BAB`. The repository keeps durable docs only.
The to-do list that first held the plan was moved to the board and deleted.

## Recorded from the existing code

These were in place before this log began. They are written down so that a change to them is deliberate.

- **Everything runs in the browser.** No server, account or upload, so a user's pictures stay private and the tools work offline.
- **No build step and no dependencies.** The pages are plain files that open as they are.
- **Colour comes from height.** Each filament sits one step above the last, so a multicolour faceplate prints on a printer with one filament, with a pause to change it.
- **A part has one height at each point.** It can then always be printed without supports. The cost is that overhangs and sideways holes are not possible.
- **Joins are tuned by one gap setting and a fit test.** Printers differ, so the user prints a small test before the whole box.
