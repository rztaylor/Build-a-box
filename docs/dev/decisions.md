# Decisions

Durable product and architecture decisions, newest first. Each says what was decided and why.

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
