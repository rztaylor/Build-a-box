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

## Adding a setting

1. Describe it in `SETTINGS` in `maker/settings.js`: name, label, type, limits, starting value, its place on the page (`slot`) and the rule for when it applies (`when`). The page builds the control, reads it, checks its limits and saves it.
2. If it needs a new place, add an element with that `data-slot` to `maker/index.html`. If it needs a new rule, add it to `RULES`.
3. If it changes the box, pass it on in `boxFrom` in the same file, and add a sample to `scripts/check.mjs`.
4. If it can clash with another setting, add the reason to `problem()` in `maker/app.js`, naming the controls concerned.

- A feature that is switched off shows its switch and nothing else.
- `when` decides whether a setting is checked. A note, heading or group that should show only for the wall being worked on uses a rule ending in `Here`, with `data-when`.
- When the box cannot be made, the reason goes under the control just changed, the section is marked "Needs a change", and the preview fades because it is out of date. From another section, the status line gives the reason and a link to it.

## Ready-made boxes and saved designs

- Ready-made boxes are in `maker/presets.js`, as what differs from the starting settings. After changing one, run `scripts/presets.mjs` to redraw its picture.
- A saved design is its name and settings. It has no filaments, which belong to the printer, and no pictures yet; the page says so.
- Settings read from a design file are checked one by one in `sound()`. Anything unusable keeps its starting value.

## Styling

- Colours are CSS custom properties on `:root`, using `light-dark()` for light and dark themes.
- System fonts only. Fonts offered for lid text are those already on the computer.

## Accessibility

- The sections follow the ARIA tab pattern with arrow keys. On/off settings are switches. Toggle groups use `aria-pressed`.
- The preview and the crop box work from the keyboard, and the status line is a live region. A reason beside a control is an alert, and describes that control.
- The preview turns at once, without gliding, when less motion is asked for.
- Keep these when changing the page.

## Wording

- Plain and direct, in sentences. Say what a setting does, and what to change when something will not fit.

## Checks

- No component tests or visual tests. See `testing.md`.
