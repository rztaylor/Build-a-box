# Build-a-box

Design a box in your browser and download it as STL files, ready to 3D print.
Set the size, divide the inside into equal or uneven sections, add a sliding lid, pattern the walls and the lid,
and turn any picture or typed text into a multicolour faceplate that prints on a single-filament printer. A picture can go on the lid too.

Everything runs in the browser. Your images and designs never leave your computer, and there is nothing to install.

![The Great wave sample picture, drawn in filament colours](images/great-wave.png)

## The tools

| Tool | Folder | What it does |
|---|---|---|
| Box maker | `maker/` | Starts you from a ready-made box or from what it will hold, then designs the box, its lid, wall styles and faceplates, and saves each part as an STL file. |
| Image to faceplate | `converter/` | Turns one image, such as a photo, a drawing or an SVG logo, into a standalone layered plate, with optional magnet pockets. |

## Opening the tools

The pages are plain files. Open one in your browser straight from the folder:

- Box maker: `maker/index.html`
- Image to faceplate: `converter/index.html`

They can also be served by any static web server. With Python installed, run this in the project folder:

```bash
python3 -m http.server 8123 --bind 127.0.0.1
```

Then open <http://localhost:8123/maker/> or <http://localhost:8123/converter/>.

The 3D preview needs a browser with WebGL 2. Without it, the STL files can still be downloaded.

## Designing a box

1. Choose what the box will hold, such as playing cards or pens, and how many: the page says which sizes it assumes, and works out the sections, the height and any openings for your fingers. Or pick the ready-made box closest to what you want.
2. Work through the sections you care about: dimensions, inside, lid, outer walls and faceplates, each made from a picture or from text. A picture on the lid is chosen under Lid, Decoration. The preview changes as you do. If you know what has to go in, measure the box by section: enter the size of each column and row and the usable height, and the outside follows. A box can be as low as 12 mm; a wall style or lid it is too small for says what size it needs.
3. Pick a part in the list under the preview to see it on its own, the way it prints, with its size and weight. Download each part from the same list. On a narrow screen, the Parts button opens it.
4. Read Print and download before you print: it has the fit test and the gap setting. Enter the size of your printer's bed there once, and the list says which parts are too big for it, and which fit only when turned.

Your last box is kept in the browser. Save design keeps as many as you like, in the browser or as files, pictures included. A file is a copy that you can keep safe or open on another computer. It holds the names of your picture files too, so check them before you pass it on. Clearing the browser's data deletes the designs in it, but not the files.

![A pen holder open in the box maker, with the list of sections, the dimensions, the 3D preview and the list of parts](images/box-maker.png)

## Pictures

Both tools take PNG, JPEG, WebP and SVG files. Logos and icons often come as SVG, and their flat colours and clean edges print well.
Without a picture of your own, use Choose from the gallery. It has 192 pictures in four themes, each subject nearly square, wide and tall, and shows the shape that suits the wall or plate first. From there a gallery picture works like any other: crop it, match each colour with a filament of your choice and change the print order.
An SVG should have everything in it: pictures and fonts that it only links to are never fetched. Turn its text into outlines first if the font matters.

## Printing

- Every part is saved the right way up to print without supports.
- A faceplate gets its colours from height. Each filament sits one step above the last, so every printed layer is a single colour. The tool lists the height of each filament change.
- A picture on the lid works the same way, starting from the lid itself: print the lid in the lowest filament and change where the list says. A rounded ridge changes colour at the same heights.
- A box can have recesses under its base, for stick-on feet or disc magnets up to 25 mm wide. The printer bridges the gap above each one, so they need no supports either. For a magnet, enter its thickness as the depth. For a foot, enter less, so that it stands out.
- When a box has a lid, a faceplate, a removable divider, a lifting floor or lift-out trays, print the fit test first. It has a small piece of each join, and its lid has the pull you chose. If it is tight or loose, change the gap setting and download the parts again.
- Weights shown are estimates for PLA.

## Project layout

```text
maker/       Box maker page: controls, box geometry and raised patterns
converter/   Image to faceplate page
shared/      Code both pages use: the mesh engine, the 3D viewer, opening pictures and the picture gallery
gallery/     Faceplate designs drawn in filament colours, and the script that renders them
images/      Sample pictures made from those designs, to load into the box maker, and the pictures of the gallery in images/gallery/
scripts/     The checks to run after a change, and the scripts for the gallery and the ready-made boxes
docs/dev/    Decision log and release policy
```

## Working on it

There is no build step and the pages have no dependencies. After any change, run the check. It needs [Node](https://nodejs.org) and nothing else:

```bash
node scripts/check.mjs
```

It confirms that every script parses, then builds the ready-made boxes, those that start from an item and a range of sample boxes and reports whether each part is a closed solid.
Then open each page and confirm it reports that it is ready.
`scripts/check-saving.mjs` checks saving and opening designs in real browsers. It needs Playwright; see its first lines. `scripts/check-pictures.mjs` does the same for opening pictures, and SVG files in particular, and `scripts/check-gallery.mjs` for the gallery, with every one of its pictures made into a faceplate at three sizes. `scripts/check-making.mjs` checks the print order in the image converter, and that neither page offers a part that is not a closed solid.

The sample pictures in `images/` are made from the designs in `gallery/designs.mjs` by `gallery/flat.mjs`.
It needs [Playwright](https://playwright.dev), which is not part of this repository, and it fetches fonts from Google Fonts:

```bash
PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node gallery/flat.mjs
```

The pictures of the ready-made boxes in `images/presets/` are drawn by `scripts/presets.mjs`, which needs Playwright in the same way but no network.

To add a picture to the gallery:

1. Draw it as an SVG in a few flat colours, without text, photos or anything from outside the file. Turn letters into outlines.
2. Give its `<svg>` tag a `width` and `height` in pixels, and put its name in a `<title>` right after it. No two pictures may have the same name, and a name cannot have `&` or `<` in it.
3. Save it in the folder of its theme in `images/gallery/`: `nature`, `retro`, `abstract` or `imagination`. The gallery shows them in the order of their file names. Whether it counts as nearly square, wide or tall follows from its size.
4. Run `node scripts/gallery.mjs`, which writes all the pictures into the script files that the pages read. Commit those too.

More for contributors:

- [AGENTS.md](AGENTS.md): the rules a change must keep to.
- [docs/dev/decisions.md](docs/dev/decisions.md): why things are the way they are.
- [CHANGELOG.md](CHANGELOG.md): what has changed.

## Licence

MIT. See [LICENSE](LICENSE).
