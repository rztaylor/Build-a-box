// Writes the pictures of the gallery into the script files that the pages read, one for
// each shape. Run it after adding, changing or removing a picture in images/gallery. It
// needs Node and nothing else. check.mjs uses it too, to see that the two still match.
//   node scripts/gallery.mjs
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const FOLDER = new URL('../images/gallery/', import.meta.url);
const { GALLERY_SHAPES, GALLERY_THEMES, galleryShape } = new Function(`${readFileSync(new URL('../shared/picturegallery.js', import.meta.url), 'utf8')}
  return { GALLERY_SHAPES, GALLERY_THEMES, galleryShape };`)();
const SHAPES = Object.keys(GALLERY_SHAPES);

// Every picture: its file, theme, shape, name and SVG, in the order of the themes and
// then of the file names. `faults` has what is wrong with it. It must say its own size
// and name, need nothing from elsewhere, and look the same on every computer.
function pictures() {
  const all = Object.keys(GALLERY_THEMES).flatMap(theme => readdirSync(new URL(theme, FOLDER)).filter(f => !f.startsWith('.')).sort().map(name => {
    const file = `images/gallery/${theme}/${name}`, svg = readFileSync(new URL(`${theme}/${name}`, FOLDER), 'utf8'), start = /<svg[^>]*>/.exec(svg)?.[0] || '';
    const [width, height] = ['width', 'height'].map(side => Number(new RegExp(`\\s${side}="([\\d.]+)"`).exec(start)?.[1])), title = /<title[^>]*>([^]*?)<\/title>/.exec(svg)?.[1].trim();
    const faults = [
      !name.endsWith('.svg') && 'is not an SVG', !title && 'has no name in a <title>', /[&<]/.test(title) && `has the name “${title}”, which would be shown just like that. Use one without & and <`, !(width > 0 && height > 0) && 'does not give its width and height in pixels',
      /<(script|foreignObject|image|text|style)\b|\son\w+\s*=|href|url\((?!#)|<!(?!--)/i.test(svg) && 'has text, or something in it that could run or be fetched',
    ].filter(Boolean).map(fault => `${file} ${fault}`);
    return { file, theme, shape: galleryShape(width, height), title, svg, faults };
  }));
  for (const [i, { title, file, faults }] of all.entries()) { const twin = all.find((p, j) => j < i && p.title === title); if (title && twin) faults.push(`${file} has the same name as ${twin.file}`); }
  return all;
}
// The script file of each shape, as its name and text.
const scripts = all => SHAPES.map(shape => [`${shape}.js`, `// Written by scripts/gallery.mjs from the pictures in this folder. Do not edit it.
(globalThis.GALLERY ||= {}).${shape} = [
${all.filter(p => p.shape === shape).map(({ theme, title, svg }) => `  ${JSON.stringify([theme, title, svg])},\n`).join('')}];
`]);

// What is wrong with the gallery, for check.mjs.
export function checkGallery() {
  const all = pictures(), faults = all.flatMap(p => p.faults), known = [...Object.keys(GALLERY_THEMES), ...SHAPES.map(shape => shape + '.js')];
  for (const name of readdirSync(FOLDER)) if (!name.startsWith('.') && !known.includes(name)) faults.push(`images/gallery/${name} is neither a theme nor written by scripts/gallery.mjs`);
  for (const shape of SHAPES) if (!all.some(p => p.shape === shape)) faults.push(`there is no picture for “${GALLERY_SHAPES[shape][0]}”`);
  for (const [name, text] of scripts(all)) {
    let there = '';
    try { there = readFileSync(new URL(name, FOLDER), 'utf8'); } catch {}
    if (there !== text) faults.push(`images/gallery/${name} does not match the pictures. Run node scripts/gallery.mjs`);
  }
  for (const [width, height, shape] of [[146, 86, 'wide'], [386, 20, 'wide'], [100, 90, 'square'], [90, 100, 'square'], [100, 77, 'square'], [100, 72, 'wide'], [60, 86, 'tall'], [20, 380, 'tall'], [160, 100, 'wide'], [100, 160, 'tall']]) {
    if (galleryShape(width, height) !== shape) faults.push(`a space of ${width} × ${height} mm is offered “${galleryShape(width, height)}” pictures, not “${shape}”`);
  }
  return faults;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const all = pictures(), faults = all.flatMap(p => p.faults);
  if (faults.length) { console.error(faults.join('\n')); process.exit(1); }
  for (const [name, text] of scripts(all)) writeFileSync(new URL(name, FOLDER), text);
  console.log(`${all.length} pictures written to images/gallery/: ${SHAPES.map(shape => `${all.filter(p => p.shape === shape).length} ${shape}`).join(', ')}`);
}
