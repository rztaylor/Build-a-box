# Box maker to-do list

Ordered so that each step builds on the ones before it and leaves the maker working.
Sizes are relative: S small, M medium, L large. Letters such as A1 are the ids from the ideas list.

## Stage 0: Safety net

Done first so that every later step can be checked and undone.

- [ ] **0.1 Put the project under git.** (S) The folder has no version history yet.
- [ ] **0.2 Automatic part check.** (S) A script builds a range of sample boxes and confirms every part is a closed solid. Run it after every step below.

## Stage 1: New page layout

Done before the features, because every one of them adds settings. They are then placed once, in a layout made for them.

- [ ] **1.1 Choose the layout.** Three concepts to pick from. The brief:
  - Start with the size of the box, and nothing else on show.
  - Then one group at a time: Inside, Lid, Outside, Print.
  - A feature is one switch. Its settings appear only when it is on, and it folds to a one-line summary when you move on.
  - Settings that rarely change (wall thickness, fit gap, picture smoothing) sit under "Fine-tune".
  - A choice that cannot work says why, in place, instead of an error under the preview.
  - The preview stays in view and turns to show what you are changing.
- [ ] **1.2 Describe each setting once.** (M) Its label, limits, group and when it applies, so the page builds itself and hides what is not relevant. Adding a feature later is then a short list of settings plus its geometry.
- [ ] **1.3 Build the chosen layout around today's features.** (L) Needs 1.1 and 1.2.
- [ ] **1.4 View any part by itself.** (S–M) A parts list beside the preview: everything together, taken apart, or one part alone, as it prints. Replaces the three view buttons. Each part shows its size and weight and has its download button.
- [ ] **1.5 Printer bed check (E6).** (S) Enter the bed size once. Any part that will not fit is flagged in the parts list. Needs 1.4.
- [ ] **1.6 Shallower boxes (E3).** (S) Lower the 40 mm minimum height so flat trays are possible. Wall styles that need more height are greyed out with the reason.
- [ ] **1.7 Saved designs (E4).** (M) Named boxes you can reopen, with their pictures, and a file to back up or share. Needs 1.2. The saved designs also become samples for the part check in 0.2.

## Stage 2: Small additions to parts that exist

Independent of each other and of everything below. Each is a first test of adding a feature to the new layout.

- [ ] **2.1 Choice of lid pull (A1).** (S) Smooth rounded ridge, recessed thumb scoop, notch in the front edge, or none.
- [ ] **2.2 Recesses under the base (D5).** (S) For rubber feet or magnets. The engine already makes these for faceplate magnets.
- [ ] **2.3 Text faceplate (D1).** (S) Type a label in filament colours instead of supplying an image.

## Stage 3: Layout of the inside

3.1 comes first because every other inside feature needs to name a section, a divider or a wall.

- [ ] **3.1 Uneven sections (C1).** (M) Set each row and column size, and merge neighbouring sections.
- [ ] **3.2 Size by section (E2).** (S) Enter the space each section needs and the outside follows. Needs 3.1.
- [ ] **3.3 Finger cutouts (B1).** (S–M) U-shaped notches in chosen walls and dividers. Needs 3.1.
- [ ] **3.4 Push-up hole (B3).** (S) A hole in the floor of chosen sections. Needs 3.1.
- [ ] **3.5 Start from an item (E1).** (S–M) Choose "playing cards, 2 decks, sleeved" or "sticky notes" and it sets the sections, cutouts and height. Becomes the other way to begin, next to typing a size. Needs 1.6 and 3.2, and uses 3.3 and 3.4.

## Stage 4: Loose parts for the inside

Each adds a new printed part and a piece in the fit test. In order of difficulty.

- [ ] **4.1 Removable dividers (C2).** (M) Slots in the walls, and dividers printed flat. Needs 3.1.
- [ ] **4.2 Lifting floor (B2).** (M) A loose floor with two upright grip tabs, for the whole box or chosen sections. Needs 3.1, and 3.3 for the finger room beside each tab.
- [ ] **4.3 Lift-out tray (C3).** (M–L) A shallow upper layer on a ledge, with its own sections. Needs 3.1 and 3.3.

## Stage 5: Lid decoration (A5)

- [ ] **5.1 Patterns on the lid.** (M) The wall patterns, raised on the lid and kept clear of any text.
- [ ] **5.2 Pictures on the lid.** (M) A multicolour picture, one height per filament as on a faceplate. Needs an engine change: the stamp used for lid text has to carry several heights.

## Stage 6: Rounded corners and softer edges (D4)

Last because it touches every wall style and the lid, so it is easier once those have stopped changing.

- [ ] **6.1 Softer top and bottom edges.** (M) A small bevel along the rim and the base.
- [ ] **6.2 Rounded outside corners.** (L) Outside only, up to about the wall thickness, so the parts inside need no change.

## Changing the order

Stages 2, 5 and 6 do not depend on stages 3 and 4, so any of them can move earlier.
Stage 1 should stay ahead of them all.

## Not chosen

Lift-off lid (A2), hinged lid (A3), matchbox sleeve (A4), magnetic closure (A6), scooped floors (B4),
sloped floors (B5), fitted holders (C4), secret compartment (C5), window wall (D2), stacking boxes (D3),
handles, mounting and vents (D6), single 3MF download (E5), cutaway view with contents (E7).
