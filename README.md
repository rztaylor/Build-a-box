# Build-a-box

Design a box in your browser and download it as STL files, ready to 3D print.
Set the size, divide the inside into sections, add a sliding lid, pattern the walls,
and turn any picture or typed text into a multicolour faceplate that prints on a single-filament printer.

Everything runs in the browser. Your images and designs never leave your computer, and there is nothing to install.

![The Great wave sample picture, drawn in filament colours](images/great-wave.png)

## The tools

| Tool | Folder | What it does |
|---|---|---|
| Box maker | `maker/` | Starts you from a ready-made box, then designs the box, its lid, wall styles and faceplates, and saves each part as an STL file. |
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

1. Pick the ready-made box closest to what you want.
2. Work through the sections you care about: dimensions, inside, lid, outer walls and faceplates, each made from a picture or from text. The preview changes as you do. A box can be as low as 12 mm; a wall style or lid it is too small for says what size it needs.
3. Pick a part in the list under the preview to see it on its own, the way it prints, with its size and weight. Download each part from the same list. On a narrow screen, the Parts button opens it.
4. Read Print and download before you print: it has the fit test and the gap setting. Enter the size of your printer's bed there once, and the list says which parts are too big for it, and which fit only when turned.

Your last box is kept in the browser. Save design keeps as many as you like, in the browser or as files, pictures included. A file is a copy that you can keep safe or open on another computer. It holds the names of your picture files too, so check them before you pass it on. Clearing the browser's data deletes the designs in it, but not the files.

![A pen holder open in the box maker, with the list of sections, the dimensions, the 3D preview and the list of parts](images/box-maker.png)

## Pictures

Both tools take PNG, JPEG, WebP and SVG files. Logos and icons often come as SVG, and their flat colours and clean edges print well.
An SVG should have everything in it: pictures and fonts that it only links to are never fetched. Turn its text into outlines first if the font matters.

## Printing

- Every part is saved the right way up to print without supports.
- A faceplate gets its colours from height. Each filament sits one step above the last, so every printed layer is a single colour. The tool lists the height of each filament change.
- When a box has a lid or a faceplate, print the fit test first. It has a small piece of each join, and its lid has the pull you chose. If it is tight or loose, change the gap setting and download the parts again.
- Weights shown are estimates for PLA.

## Project layout

```text
maker/       Box maker page: controls, box geometry and wall patterns
converter/   Image to faceplate page
shared/      Code both pages use: the mesh engine, the 3D viewer and opening pictures
gallery/     Faceplate designs drawn in filament colours, and the script that renders them
images/      Sample pictures made from those designs, to load into the box maker
scripts/     The checks to run after a change, and the script that draws the ready-made boxes
docs/dev/    Decision log and release policy
```

## Working on it

There is no build step and the pages have no dependencies. After any change, run the check. It needs [Node](https://nodejs.org) and nothing else:

```bash
node scripts/check.mjs
```

It confirms that every script parses, then builds the ready-made boxes and a range of sample boxes and reports whether each part is a closed solid.
Then open each page and confirm it reports that it is ready.
`scripts/check-saving.mjs` checks saving and opening designs in real browsers. It needs Playwright; see its first lines. `scripts/check-pictures.mjs` does the same for opening pictures, and SVG files in particular.

The sample pictures in `images/` are made from the designs in `gallery/designs.mjs` by `gallery/flat.mjs`.
It needs [Playwright](https://playwright.dev), which is not part of this repository, and it fetches fonts from Google Fonts:

```bash
PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node gallery/flat.mjs
```

The pictures of the ready-made boxes in `images/presets/` are drawn by `scripts/presets.mjs`, which needs Playwright in the same way but no network.

More for contributors:

- [AGENTS.md](AGENTS.md): the rules a change must keep to.
- [docs/dev/decisions.md](docs/dev/decisions.md): why things are the way they are.
- [CHANGELOG.md](CHANGELOG.md): what has changed.

## Licence

MIT. See [LICENSE](LICENSE).
