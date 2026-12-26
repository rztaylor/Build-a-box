# Frontend facts

This describes the pages as they are. A redesign of the maker's page is planned (workstream `new-page-layout`); revise this file with it.

## Roots

- `maker/index.html`, `maker/style.css`, `maker/app.js`
- `converter/index.html`, `converter/style.css`, `converter/app.js`

No framework, component library or shared stylesheet. Each page has its own CSS.

## Structure of the maker's page

- Two columns: a sticky stage with the 3D preview on the left, settings on the right. One column on narrow screens.
- Settings are in tabs: Box, Inside, Walls, Picture, Colours, Print.
- A control's `id` is the name of its setting in `DEFAULTS` in `maker/app.js`. Adding a control with a matching `id` is enough for it to be read, shown and saved.
- `data-when="name"` hides a group of settings unless the rule of that name in `SHOWN` is true.
- `problem()` returns the one message to show when the settings cannot make a box.

## Styling

- Colours are CSS custom properties on `:root`, using `light-dark()` for light and dark themes.
- System fonts only. Fonts offered for lid text are those already on the computer.

## Accessibility

- Tabs follow the ARIA tab pattern with arrow keys. Toggle groups use `aria-pressed`.
- The preview and the crop box work from the keyboard, and the status line is a live region.
- Keep these when changing the page.

## Wording

- Plain and direct, in sentences. Say what a setting does, and what to change when something will not fit.

## Checks

- No component tests or visual tests. See `testing.md`.
