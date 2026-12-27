# Frontend facts

## Roots

- `maker/index.html`, `maker/style.css`, `maker/app.js`, and the jobs of the page in `maker/page/`
- `converter/index.html`, `converter/style.css`, `converter/app.js`

No framework or component library. Each page has its own CSS. The picture gallery is the same on both, so its look is in `shared/picturegallery.css`, which uses the colours and buttons of the page.

## Structure of the maker's page

- It opens on a start screen with "Carry on with your last box" when there is one, then the items to start from, then the ready-made boxes. Either way the editor opens on Box dimensions.
- The editor has three parts, left to right: the list of sections, the settings of the chosen section, and the 3D preview.
- The sections are Box dimensions, Inside, Lift-out trays, Lid, Outer walls, Faceplates (only when a wall has one or the lid has a picture) and Print and download. Under "Settings" are Filaments, Load design and Save design. Each shows a short summary of its state.
- Rarely changed settings are folded under "Fine-tune" in their own section.
- Up to 900 pixels wide, the preview stays on top, the sections become a strip that scrolls sideways, and the settings run below. The width is in both `style.css` and `page/tabs.js`.
- The preview turns to face what the open section changes. The trays and the lid are left off while Inside is open. While Lift-out trays is, the lid and the trays above the one being worked on are, so that each plan is of what is on show. When the recesses under the base are switched on, or one of their fields is entered, it turns to look from below, unless it does so already.

## The list of parts

- The list is under the preview and the same in every section. It has "Everything together", "Taken apart" when there is something to take apart, and each part with its printed size, weight and download. It is the only place to download a part.
- A part with gaps in it cannot be downloaded. The status line names every such part and what may help, and the summary of Print and download counts the others, as in “Ready, 3 of 4 parts”. Those can still be downloaded. The converter says the same of its plate.
- Up to 900 pixels wide it is a pop-up over the settings, opened by the Parts button, so that it moves nothing and leaves the preview in view. Opening a section closes it.
- A part on its own lies as it prints. The Front button then reads Above.
- The chosen part stays chosen while settings change. If it no longer exists, everything is shown together.
- Each part names the sections in which it stays on show alone (`sections` in `maker/parts.js`). They are not every section that changes it: the width changes the lid, but is better seen on the whole box. Opening another section that designs the box shows everything together. Filaments, Print and download, Load design and Save design leave the view as it is.
- A faceplate shown alone is always the one being edited. Choosing it in the list picks its wall, and picking another wall shows that wall's faceplate, or everything together if it has none. The exception is while the design cannot be made: the preview is then faded and out of date, and may still show the faceplate of a wall that no longer has one.
- The lid is edited in the same way once it has a picture: choosing it in the list, or opening Lid, makes its picture the one being edited.

## The lid

- Decoration says what is on the lid besides its text: nothing, a pattern, or a picture in place of the text. Another kind of decoration is another choice there. The settings of the pattern are not those of the walls, and are kept while it is off.
- With a pattern there is one height, of the pattern and the text, so Letter depth is out of sight. The note about the text says so.
- A pattern must have room for one whole repeat behind the pull or beside it, though 24 mm is enough of any. The text is not counted: how much of the pattern it leaves is a matter of taste. In a box measured by section, the reason asks for deeper rows, never for a deeper box.
- Dots have no lines, so they have no line width.
- For a lid with gaps in it, the status line suggests a slightly different size for its pattern, as half a millimetre more or less cured the lid it was tried on. For a picture it suggests more smoothing or another crop.
- With a picture, the settings of the text and the lid's own Colour are out of sight and kept. The page says which of the two is built, and which text is kept.
- The picture is chosen, cropped, matched and ordered in the section for faceplates, where the lid is one more choice beside the walls. The section is called Faceplates, Faceplates and lid, or Lid picture, by what is in it. The settings there that are for the whole box, such as Height per colour, hold for the lid too. Base layer does not, so it is out of sight while the lid is edited. If it is wrong then, the reason goes beside the choice of wall.
- A picture that is pasted or dropped while the section Lid is open goes to the lid, once it has a picture. In Outer walls it goes to a faceplate and never to the lid. If no wall has a faceplate, the page says to make one first.
- The lid's picture cannot be made from typed text. The lid has text of its own.
- A picture needs 20 mm from front to back. The reason gives the depth that would do, or by section the row or rows to make deeper, and the pulls that leave enough room. It follows the same rules as that of a pattern, in `lidDecorFaults`. Taking the picture off is offered too. If the lid has text, that would come back and may not fit, so then it is offered only if nothing else helps.

## Faceplates

- Each faceplate is made from a picture or from text, chosen under Made from. It starts as a picture. The settings of the other one are out of sight but kept, also in a saved design.
- Another way to get a picture belongs in the box with Choose an image, which only a faceplate made from a picture shows.
- Without any text it is a plain plate in the background colour, and only that colour can be chosen.
- The colours are those of the ticked filaments. The style is the print order: embossed text is printed last and inset text first, so the arrows under Print order change the style.
- Text keeps 1 mm clear of the frame. If it does not fit, the reason gives its size, the room there is, the largest letters that fit and the size of box that would do. A size that no box can have is not offered.
- A picture that is pasted or dropped on a faceplate made from text is shown in place of the text, which is kept. If text is chosen while a picture is on its way, the text stays on show.
- The colours and print order are those of what was last made, so `current` in `maker/page/colours.js` gives them only if that was from the picture or the text that the faceplate has now. Until then they are out of sight. Otherwise a choice made there would be stored for the wrong one.
- Pasting in a field for words puts in the words, even if a picture was copied with them.
- A rule about what each faceplate has for itself gives its wall as `face`. If another faceplate is being worked on, the reason goes beside the choice of wall, as the controls in sight are not the ones it is about.

## The printer's bed

- Its size is entered in Print and download. It belongs to the printer, like the filaments: picking a ready-made box or opening a design leaves it alone, and it is not saved with a design.
- An empty direction is not checked, nor is one with an unusable number, which gets its reason under the fields. The box can still be made.
- A part fits as it lies, or else after a quarter turn, or else at the angle with the most room to spare, in whole degrees. It always lies flat. If it must be turned, its entry says how far, but it is not marked as too big.
- One that fits no way says by how much, as it lies or after a quarter turn, whichever is least over. It can still be downloaded.
- The title of the list and the Parts button say how many parts are too big, since the part may be out of sight or the list closed.
- Changing the bed only marks the list again. It makes no parts. The size is stored at every keystroke, but the list waits until the typing stops. Do not mark it on `change` instead: that fires as a button is pressed, and the list would move from under the mouse.

## The size of the box

- Measured comes first under Box dimensions, and says whether the size is that of the outside, the inside or each section. The line under it gives the outside, or the inside if the outside is what is entered. It is never empty, so the fields do not move while a size is typed.
- Switching never changes the box, and switching back leaves automatic columns and rows automatic, unless the size of a column or row was typed in between. Then a size that was typed is kept, even if it is out of use.
- By section, there is a field for each column, each row and the usable height, or three plain fields if there is one section. They are the only place to enter those sizes. A line below says what the height is measured from and how much a raised front row has.
- The number of columns and rows is still set under Inside. A button leads there, and another leads back from a section picked in the plan.
- More columns or rows make such a box bigger, as each new one is like its neighbour. Switching Divide into sections on or off never does: if the sections come out too small, that is refused beside the switch.
- Lift-out trays lists them from the top down. One is picked to work on, and the settings and the plan below the list are of that one. It can be copied, taken off and moved up or down, and all others can be made like it. That button goes away once they are alike, so the keyboard focus moves to the tray in the list, and a screen reader is told. A line gives the thickness of the walls if the deepest tray or the gap makes them thicker. A reason about another one stands at the list, which marks it.
- It says how much height is left under the trays, or above them if they stand on the floor, and what a ledge takes from the width and in filament. It says how much narrower a ledge makes the sections before the trays are switched on too. By section the box grows instead, and the sections stay as they are.
- Which field is at fault is marked, and the reason goes after the columns or the rows it is about. That includes a wall style or a lid that needs a wider or deeper box, if the reason is shown there.

## The plan of the inside

- It is always in the Inside section, also with one open space, as its walls can be picked too. Until something is picked there is only the drawing and one line of text. Picking a section brings the controls for its size, merging and splitting, and picking anything brings a switch for each thing it can have.
- It is drawn to scale from above, with the front at the bottom. Nothing in it is less than 24 pixels wide or high to press. A wall or divider looks thinner than that: its button takes some of the room of the sections beside it, and an outside wall's lies outside the drawing. If that takes more room than there is, it scrolls inside its own frame.
- What can be switched on for a wall, divider or section is the list `haves` that `page/plans.js` gives to `makePlan`: a label, the setting with the ids of those that have it, and why some cannot. A new one needs an entry there and its settings below the plan. Its switch is refused with the reason, but one that is on can always be switched off.
- An entry of `haves` with `inner` is for dividers only. Any can have `words` of its own for screen readers, a `look`, a class for those that have it, and `about`, what to say beside the switch of one that has it. For a lifting floor that is the room it leaves and how its tabs are held.
- A cutout shows as a gap in the wall, as wide as it is. A removable divider is dashed.
- A hole in the floor shows as a disc with a thin ring in its section, as wide as it is. The size goes inside the disc if it fits, or else below or beside it, so that it never runs over the edge where there is room. The ring has the colour of the text, so that it stands out in every state. A lifting floor shows as a thin frame inside its section, and the size stays within it.
- Settings that all cutouts share are under the plan, and show once there is one. So are those of all holes and of all removable dividers. Lifting floors have only a note there. The note says how many are left out for now.
- A size that is set is bold. An empty field is automatic: the automatic columns or rows share what is left. In a box measured by section every size is set, under Box dimensions, so the plan has no fields for them and no Make all equal.
- Merging makes the smallest rectangle with both sections, and takes any section it would cut in whole.
- Sizes that do not fit are still drawn, so that they can be put right there. A column or row that is too small is marked, and so are the fields of the sizes at fault. The reason goes under the size fields, or beside the width, depth or number of sections if that was changed last.
- A wall or divider at fault is red, also while it is picked, which its outline shows. A section at fault is red, and a hole in it stays red while it is picked. The reason says how many there are, and names it if there is one.
- The tray being worked on has a second plan, in the section Lift-out trays, made by `makePlan` too. Only its sections can be picked, for their size and to merge them. Its finger holds are drawn over them, and sizes are written beside those. Sizes of a tray are set there whichever way the box is measured.
- If the finger holds of the lowest tray are more than 80 mm down and the box is less than 90 mm wide or deep inside, a note says so. It names a lower box, a ledge or fewer trays only if that brings the holds within reach. It is not refused: both numbers are estimates, and a box can be tipped.
- What is picked belongs to the page. It is not part of a design.

## Adding a setting

1. Describe it in `SETTINGS` in `maker/settings.js`: name, label, type, limits, starting value, its place on the page (`slot`) and the rule for when it applies (`when`). The page builds the control, reads it, checks its limits and saves it.
2. If it needs a new place, add an element with that `data-slot` to `maker/index.html`. If it needs a new rule, add it to `RULES`.
3. If it changes the box, pass it on in `boxFrom` in the same file, and add a sample to `scripts/check-samples.mjs`.
   A setting that each faceplate has for itself has `each: true`. `conversionOf` passes on what its picture needs. If it is about its text, begin its name with `plate`.
4. If it can clash with another setting, add the rule to its feature in `maker/checks/`, or to `otherFaults` in `maker/checks.js`, with its reason and the controls concerned, and a case for it to `scripts/check-rules.mjs`. A control of one wall style is hidden while another wall is worked on, so name one that is in sight too, such as `gallery`. Each control named, and each way out the reason offers, must help on its own. Mark a fault that the lid causes with `lid`, so that the lid is refused for it.
5. Think of all three ways of measuring. Measured on the inside or by section, the box grows by its walls, floor and lid, so making those thinner leaves no more room, and a lid takes none. By section there is no control for the width or depth: a rule that names one gets the fields of the columns or the rows instead.

- A feature that is switched off shows its switch and nothing else.
- `when` decides whether a setting is checked. A note, heading or group that should show only for the wall being worked on uses a rule ending in `Here`, with `data-when`.
- When the box cannot be made, the reason goes under the control just changed, the section is marked "Needs a change", and the preview fades because it is out of date. From another section, the status line gives the reason and a link to it.

## What cannot be chosen

- A wall style that is too big for its wall, or a lid that does not fit the box, is greyed out and says what the box would need. It is worked out by asking `maker/checks.js` about the settings with that change made, so there is no second set of rules.
- Only the size of the box counts. A clash with the style's own settings, or the lid's, is allowed: once it is chosen those settings show, and the reason goes beside them. A fault somewhere else in the design greys nothing out.
- Sizes are given the way the box is measured, inside or outside, so they can be typed in as they are. If they would have to be shared among several sections, they are given for the outside, as the page shows it.
- The size needed can depend on a setting that is out of sight until the thing is chosen: the lid's thickness, the width of the frame or the size of a pattern's repeat. The line then says what that is now, as in “for a 12 mm repeat”. To use a smaller one on a very low box, make the box higher, choose the style, change its setting and lower the box again.
- Greyed out is `aria-disabled` with the reason as its description, not `disabled`, so the keyboard reaches it and it is read out.
- Use this style on every wall is greyed out if any wall cannot take it. It does not skip walls.
- The pull of the lid is a plain list, so none is greyed out. One that needs a thicker lid is refused with the reason beside it.
- Nothing already chosen is changed. If the height is lowered under a style or a lid, that stays, and the reason goes beside the height. A lid that is on can always be taken off.
- The least heights, with the starting settings: 12 mm for plain walls, ribs and a lid, 20.4 mm for patterns (23.4 mm in front, under a lid) and 34.6 mm for faceplates. They follow from the rules and change with the floor, lid, frame, gap and pattern.

## Starting from an item

- The items are in `maker/items.js`. Choosing one shows how many, what is assumed of it with the room it gets, the size of the box that comes of it, and one button. Until then there is only the list.
- It gives ordinary settings, measured by section, and opens like a ready-made box. Nothing remembers the item, so nothing is locked.
- What is assumed is said before the box is made, with every size in mm, as things differ by maker. If you change a size of an item, change its words too: the check compares them.
- An item sets its sections, height, cutouts and holes, and plain walls, as a faceplate goes with neither a cutout nor a low box. Everything else starts as usual.
- Cutouts are only in the front wall and in dividers, so that a lid can be added. If an item stands out of its box, a lid can still be chosen but would not close, which the page cannot know from the settings. So a note above the settings gives the usable height it must have for one.
- A number that will not do is refused when the field is left or the box is asked for, not while it is typed. The reason takes the place of the size of the box, so that nothing moves from under the mouse.
- To add an item: add it to `ITEMS`, and its sizes, worked out by hand, to `scripts/check-items.mjs`. Think of how it goes in and comes out, whether the box stands, and a bed of 220 mm.

## Ready-made boxes and saved designs

- Ready-made boxes are in `maker/presets.js`, as what differs from the starting settings. After changing one, run `scripts/presets.mjs` to redraw its picture.
- A saved design has its settings, pictures, crops, colour matches and print order. It has no filaments, which belong to the printer, only the names and colours of those it uses. A filament that is missing here is matched automatically, and never added to the list.
- Text has a font and two filaments of its own. A font that is not on this computer becomes the standard one. A filament of text that is missing or not ticked becomes the closest one that is ticked and is not the other of the two. Both are said, also for text behind a picture.
- What was left out of a design, or could not be found here, is said in words above the settings, in every section, until it is closed or another design is opened.
- A box has unsaved changes if anything in the design differs from what was last saved or opened, pictures and name included. Saving to a file counts. The filaments and the printer's bed do not.
- Before another design replaces unsaved changes, a dialog offers to save and open, to open without saving, or to cancel. Opened without saving, the box becomes “The box before this one”. So does one saved only to a file, without a question, as the page cannot tell whether the file was ever written. That box always counts as unsaved when it is opened, as it is kept nowhere else. If it cannot be kept, nothing is changed, and the dialog asks again and says that the changes would be lost.
- Filaments chosen by hand and the print order last through any change of size, crop, filaments or number of colours, and the number of colours through all but its own. A chosen filament goes only when it is no longer ticked or its colour is no longer in the picture, and the number of colours only falls to the number of filaments ticked. The print order goes when the filament at the bottom of it is taken off the list. Each time, the page says so. It also says so when a chosen filament goes to another colour close by, as its own is no longer in the picture: once for each choice, as every step of the zoom can give another shade. A new picture starts afresh.
- If the maker is open in two windows, each keeps its box. The one changed last is the last box, and any other that is not saved is listed under Load design as “A box from another window”, until it is deleted there or changed again in its own window. The start screen says so beside “Carry on with your last box”. If there is no room to keep both, the other window's box stays, and the page says that this one is forgotten when it is closed.
- If the design on the page is deleted, here or in another window, the box counts as unsaved, as it is now the only copy.
- If the page itself drops something, on opening a design or because of the filaments, the saved design is not replaced without asking.
- A picture goes to the wall that was shown when it was chosen, even if another is shown by the time it is ready. If another design has been opened, or a newer picture chosen for that wall, it is dropped.
- Names are unique, whatever their capitals. Saving under a name that is taken asks first, unless it is the design on the page. So does saving one that another window has changed since.
- Where the browser keeps nothing, saving to a file and opening one still work, and both sections say so. When there is no room, the older copy of a design stays.

## Opening a picture

- Both pages take PNG, JPEG, WebP and SVG, and whatever else the browser can open, by choosing, dropping or pasting. The reasons for refusing one come from `shared/picturefile.js`, so they are the same.
- What was there stays, a picture or text. The converter gives the reason under the button, as its status line is out of sight on a narrow page. The maker gives it in the status line, which stays in view.
- What an SVG needs from outside itself is never fetched. The converter says so in the same place, and the maker above the settings.

## The picture gallery

- “Choose from the gallery” is beside “Choose an image”, on both pages. It opens a dialog with one shape at a time, the one closest to the wall or plate first, under the four themes. The others are a button away.
- Choosing a picture closes it and puts the picture on the wall that was being worked on, exactly as a chosen file would be. What it is called and where it is from shows under the button. The picture in use is marked when the gallery is opened again.
- A faceplate made from text does not show the button. If text is chosen while a picture from the gallery is on its way, the text stays on show, as with a file.
- No picture is left out because of its colours. The dialog says that each can be matched with another filament afterwards.
- The Tab key stops once in each theme and the arrow keys go through all the pictures. Escape closes it, and the button gets the focus back. The Enter key does nothing more while it is held down, or it would choose the first picture unseen.
- If its script files are missing, it says so and tries again the next time.

## Styling

- Colours are CSS custom properties on `:root`, using `light-dark()` for light and dark themes.
- System fonts only. Fonts offered for text are those already on the computer.

## Accessibility

- The sections follow the ARIA tab pattern with arrow keys. On/off settings are switches. Toggle groups use `aria-pressed`.
- In the plan of the inside, each section, wall and divider is a button with `aria-pressed`. A section is named by its columns, rows and size, a wall or divider by where it is, and each by what it has, cannot have, or needs changed. One of them is in the tab order. The arrow keys go to the nearest one that way, so from a section to its divider and then to the next section, and along a wall from an outside wall. Home and End go to the ends of the row. What merging and splitting did is said in a live region.
- In the list of parts, the chosen view has `aria-pressed`, and a live region of its own says what is now shown. Another says which parts are too big for the printer, only when that changes. What was said while the start screen was up is said again when the editor opens. The list keeps the keyboard's place while parts are made again, so its downloads are switched off with `aria-disabled`, not `disabled`.
- Once a picture has been opened, a live region says which wall now has it, if that wall shows it and not text. The region is outside the sections, so that it is never hidden. In the converter the name of the picture is one.
- The preview and the crop box work from the keyboard, and the status line is a live region. A reason beside a control is an alert, and describes that control.
- The preview turns at once, without gliding, when less motion is asked for.
- Keep these when changing the page.

## Wording

- Plain and direct, in sentences. Say what a setting does, and what to change when something will not fit.

## Checks

- No component tests or visual tests. See `testing.md`.
