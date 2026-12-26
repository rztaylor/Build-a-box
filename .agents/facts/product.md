# Product facts

## What it is

- Name: Build-a-box. The main page calls itself "Box maker".
- Audience: people with a 3D printer who want a box made to measure, for stationery, playing cards, odds and ends and similar.
- Shape: static browser pages. No account, server or installation.
- It began as a pen holder maker. Storage keys and the faceplate designs still say "pen holder".

## The tools

- Box maker (`maker/`): size, sections, sliding lid with text, wall styles (plain, ribs, raised patterns, framed faceplates), and STL downloads with a fit test.
- Image to faceplate (`converter/`): one image to a standalone layered plate, with optional magnet pockets.
- Sample pictures (`images/`): faceplate designs in seven filament colours, drawn in `gallery/designs.mjs`. The gallery page that showed them was removed on 2026-12-26.

## Direction

- Make the box maker useful for general-purpose boxes, not only pen holders.
- Redesign the maker's page before adding features: start with the size of the box and show a setting only when it is relevant.
- The agreed features and their order are tickets on the board, grouped into workstreams. See `planning.md`.

## Boundaries

- Nothing leaves the computer: no uploads, analytics or accounts.
- Parts print without supports, on a printer with one filament at a time.
- Weights are estimates for PLA.

## Licence and hosting

- Licence: MIT.
- The pages are opened straight from the folder in a browser. They are not published anywhere.
- They may be published to Cloudflare Pages later. Nothing is set up for that yet.
