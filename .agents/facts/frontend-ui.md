# Frontend facts

## Roots

- `maker/index.html`, `maker/style.css`, `maker/app.js`
- `converter/index.html`, `converter/style.css`, `converter/app.js`

No framework, component library or shared stylesheet. Each page has its own CSS.

## Structure of the maker's page

- It opens on a start screen of ready-made boxes, with "Carry on with your last box" when there is one. Picking a box opens the editor on Box dimensions.
- The editor has three parts, left to right: the list of sections, the settings of the chosen section, and the 3D preview.
- The sections are Box dimensions, Inside, Lid, Outer walls, Faceplate pictures (only when a wall has a faceplate) and Print and download. Under "Settings" are Filaments, Load design and Save design. Each shows a short summary of its state.
- Rarely changed settings are folded under "Fine-tune" in their own section.
- Up to 900 pixels wide, the preview stays on top, the sections become a strip that scrolls sideways, and the settings run below. The width is in both `style.css` and `app.js`.
- The preview turns to face what the open section changes. The lid is left off while Inside is open.

## The list of parts

- The list is under the preview and the same in every section. It has "Everything together", "Taken apart" when there is something to take apart, and each part with its printed size, weight and download. It is the only place to download a part.
- Up to 900 pixels wide it is a pop-up over the settings, opened by the Parts button, so that it moves nothing and leaves the preview in view. Opening a section closes it.
- A part on its own lies as it prints. The Front button then reads Above.
- The chosen part stays chosen while settings change. If it no longer exists, everything is shown together.
- Each part names the sections in which it stays on show alone (`sections` in `maker/parts.js`). They are not every section that changes it: the width changes the lid, but is better seen on the whole box. Opening another section that designs the box shows everything together. Filaments, Print and download, Load design and Save design leave the view as it is.
- A faceplate shown alone is always the one being edited. Choosing it in the list picks its wall, and picking another wall shows that wall's faceplate, or everything together if it has none. The exception is while the design cannot be made: the preview is then faded and out of date, and may still show the faceplate of a wall that no longer has one.

## The printer's bed

- Its size is entered in Print and download. It belongs to the printer, like the filaments: picking a ready-made box or opening a design leaves it alone, and it is not saved with a design.
- An empty direction is not checked, nor is one with an unusable number, which gets its reason under the fields. The box can still be made.
- A part fits as it lies, or else after a quarter turn, or else at the angle with the most room to spare, in whole degrees. It always lies flat. If it must be turned, its entry says how far, but it is not marked as too big.
- One that fits no way says by how much, as it lies or after a quarter turn, whichever is least over. It can still be downloaded.
- The title of the list and the Parts button say how many parts are too big, since the part may be out of sight or the list closed.
- Changing the bed only marks the list again. It makes no parts. The size is stored at every keystroke, but the list waits until the typing stops. Do not mark it on `change` instead: that fires as a button is pressed, and the list would move from under the mouse.

## Adding a setting

1. Describe it in `SETTINGS` in `maker/settings.js`: name, label, type, limits, starting value, its place on the page (`slot`) and the rule for when it applies (`when`). The page builds the control, reads it, checks its limits and saves it.
2. If it needs a new place, add an element with that `data-slot` to `maker/index.html`. If it needs a new rule, add it to `RULES`.
3. If it changes the box, pass it on in `boxFrom` in the same file, and add a sample to `scripts/check.mjs`.
4. If it can clash with another setting, add the rule to `faults()` in `maker/checks.js`, with its reason and the controls concerned, and a case for it to `scripts/check-rules.mjs`. A control of one wall style is hidden while another wall is worked on, so name one that is in sight too, such as `gallery`. Each control named, and each way out the reason offers, must help on its own. Mark a fault that the lid causes with `lid`, so that the lid is refused for it.
5. Think of both ways of measuring. Measured on the inside, the box grows by its walls, floor and lid, so making those thinner leaves no more room, and a lid takes none.

- A feature that is switched off shows its switch and nothing else.
- `when` decides whether a setting is checked. A note, heading or group that should show only for the wall being worked on uses a rule ending in `Here`, with `data-when`.
- When the box cannot be made, the reason goes under the control just changed, the section is marked "Needs a change", and the preview fades because it is out of date. From another section, the status line gives the reason and a link to it.

## What cannot be chosen

- A wall style that is too big for its wall, or a lid that does not fit the box, is greyed out and says what the box would need. It is worked out by asking `maker/checks.js` about the settings with that change made, so there is no second set of rules.
- Only the size of the box counts. A clash with the style's own settings, or the lid's, is allowed: once it is chosen those settings show, and the reason goes beside them. A fault somewhere else in the design greys nothing out.
- Sizes are given the way the box is measured, inside or outside, so they can be typed in as they are.
- The size needed can depend on a setting that is out of sight until the thing is chosen: the lid's thickness, the width of the frame or the size of a pattern's repeat. The line then says what that is now, as in “for a 12 mm repeat”. To use a smaller one on a very low box, make the box higher, choose the style, change its setting and lower the box again.
- Greyed out is `aria-disabled` with the reason as its description, not `disabled`, so the keyboard reaches it and it is read out.
- Use this style on every wall is greyed out if any wall cannot take it. It does not skip walls.
- Nothing already chosen is changed. If the height is lowered under a style or a lid, that stays, and the reason goes beside the height. A lid that is on can always be taken off.
- The least heights, with the starting settings: 12 mm for plain walls, ribs and a lid, 20.4 mm for patterns (23.4 mm in front, under a lid) and 34.6 mm for faceplates. They follow from the rules and change with the floor, lid, frame, gap and pattern.

## Ready-made boxes and saved designs

- Ready-made boxes are in `maker/presets.js`, as what differs from the starting settings. After changing one, run `scripts/presets.mjs` to redraw its picture.
- A saved design is its name and settings. It has no filaments, which belong to the printer, and no pictures yet; the page says so.
- Settings read from a design file are checked one by one in `sound()`. Anything unusable keeps its starting value.

## Styling

- Colours are CSS custom properties on `:root`, using `light-dark()` for light and dark themes.
- System fonts only. Fonts offered for lid text are those already on the computer.

## Accessibility

- The sections follow the ARIA tab pattern with arrow keys. On/off settings are switches. Toggle groups use `aria-pressed`.
- In the list of parts, the chosen view has `aria-pressed`, and a live region of its own says what is now shown. Another says which parts are too big for the printer, only when that changes. What was said while the start screen was up is said again when the editor opens. The list keeps the keyboard's place while parts are made again, so its downloads are switched off with `aria-disabled`, not `disabled`.
- The preview and the crop box work from the keyboard, and the status line is a live region. A reason beside a control is an alert, and describes that control.
- The preview turns at once, without gliding, when less motion is asked for.
- Keep these when changing the page.

## Wording

- Plain and direct, in sentences. Say what a setting does, and what to change when something will not fit.

## Checks

- No component tests or visual tests. See `testing.md`.
