# Build-a-box

Design a box in your browser and download it as STL files, ready to 3D print.
Set the size, divide the inside into sections, add a sliding lid, pattern the walls,
and turn any picture into a multicolour faceplate that prints on a single-filament printer.

Everything runs in the browser. Your images and designs never leave your computer, and there is nothing to install.

![The Great wave sample picture, drawn in filament colours](images/great-wave.png)

## The tools

| Tool | Folder | What it does |
|---|---|---|
| Box maker | `maker/` | Designs the box, its lid, wall styles and faceplates, and saves each part as an STL file. |
| Image to faceplate | `converter/` | Turns one image into a standalone layered plate, with optional magnet pockets. |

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

## Printing

- Every part is saved the right way up to print without supports.
- A faceplate gets its colours from height. Each filament sits one step above the last, so every printed layer is a single colour. The tool lists the height of each filament change.
- When a box has a lid or a faceplate, print the fit test first. It has a small piece of each join. If it is tight or loose, change the gap setting and download the parts again.
- Weights shown are estimates for PLA.

## Project layout

```text
maker/       Box maker page: controls, box geometry and wall patterns
converter/   Image to faceplate page
shared/      Code both pages use: the mesh engine and the 3D viewer
gallery/     Faceplate designs drawn in filament colours, and the script that renders them
images/      Sample pictures made from those designs, to load into the box maker
scripts/     The check to run after a change
docs/dev/    Decision log and release policy
```

## Working on it

There is no build step and the pages have no dependencies. After any change, run the check. It needs [Node](https://nodejs.org) and nothing else:

```bash
node scripts/check.mjs
```

It confirms that every script parses, then builds a range of sample boxes and reports whether each part is a closed solid.
Then open each page and confirm it reports that it is ready.

The sample pictures in `images/` are made from the designs in `gallery/designs.mjs` by `gallery/flat.mjs`.
It needs [Playwright](https://playwright.dev), which is not part of this repository, and it fetches fonts from Google Fonts:

```bash
PLAYWRIGHT=/path/to/node_modules/playwright/index.mjs node gallery/flat.mjs
```

More for contributors:

- [AGENTS.md](AGENTS.md): the rules a change must keep to.
- [docs/dev/decisions.md](docs/dev/decisions.md): why things are the way they are.
- [CHANGELOG.md](CHANGELOG.md): what has changed.

## Licence

MIT. See [LICENSE](LICENSE).
