# Product facts

## What it is

- Name: Build-a-box. The main page calls itself "Box maker".
- Audience: people with a 3D printer who want a box made to measure, for stationery, playing cards, odds and ends and similar.
- Shape: static browser pages. No account, server or installation.
- It began as a pen holder maker. Storage keys and the faceplate designs still say "pen holder".

## The tools

- Box maker (`maker/`): ready-made boxes to start from, or items such as playing cards, sticky notes and pens that a box is worked out for, size on the outside, on the inside or by section, sections of any size, finger cutouts in walls and dividers, holes in the floor to push contents up, dividers that can be taken out and moved to extra slots, floors that lift out by two tabs, up to ten trays with their own sections that stand on each other and lift out one by one, recesses under the base for feet or magnets, sliding lid with text or a multicolour picture, a raised pattern and a choice of pull, wall styles (plain, ribs, raised patterns, framed faceplates from a picture or typed text), saved designs, a warning when a part is too big for the printer, and STL downloads with a fit test.
- Image to faceplate (`converter/`): one image, SVG included, to a standalone layered plate, with optional magnet pockets.
- Picture gallery, inside both tools: 64 subjects in four themes, each nearly square, wide and tall (`images/gallery/`). All are original and may be published under the project's licence.
- Sample pictures (`images/`): faceplate designs in seven filament colours, drawn in `gallery/designs.mjs`. The gallery page that showed them was removed on 2026-12-26.

## Direction

- Make the box maker useful for general-purpose boxes, not only pen holders.
- The maker's page starts from a ready-made box or from what the box will hold, and shows a setting only when it is relevant. New features go into its sections; see `frontend-ui.md`.
- The agreed features and their order are tickets on the board, grouped into workstreams. See `planning.md`.

## Boundaries

- Nothing leaves the computer: no uploads, analytics or accounts.
- Parts print without supports, on a printer with one filament at a time.
- Weights are estimates for PLA.

## Licence and hosting

- Licence: MIT.
- The pages are opened straight from the folder in a browser. They are not published anywhere.
- They may be published to Cloudflare Pages later. Nothing is set up for that yet.
