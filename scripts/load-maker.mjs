// Loads the maker's own functions for the checks, the way its page loads them into its Web Worker:
// as the text of its files, out of reach of anything defined in a check. The files are those that
// its page lists, so a new one is found by itself.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const text = file => readFileSync(ROOT + file, 'utf8');
// Every file that the maker's page loads, in the same order, but for the page itself.
const library = [...text('maker/index.html').matchAll(/<script src="(.*?)"/g)].map(m => m[1]).filter(src => !/^(page\/|app\.js)/.test(src)).map(src => src.startsWith('../') ? src.slice(3) : `maker/${src}`);
export const { engine, fill, patterns, makeBoxParts, boxParts, defaults, SETTINGS, OTHER, TRAY_START, PRESETS, ITEMS, itemSettings, itemNote, boxFrom, limitsOf, RULES, conversionOf, LETTER, BEHIND, makeChecks, describeParts, partsToDraw, printedSize, viewsOf, viewFor, fitOnBed, wordsForFit, wordsForGaps, soundBed, makeDesigns, DESIGN_VERSION, MOST_SIDE, sections, measuring } = new Function(`${library.map(text).join('\n')}
  const engine = makeEngine(), patterns = makePatterns();
  const defaults = { ...Object.fromEntries(SETTINGS.map(s => [s.name, s.initial])), ...OTHER };
  return { engine, fill: engineTriangles().fill, patterns, defaults, SETTINGS, OTHER, TRAY_START, PRESETS, ITEMS, itemSettings, itemNote, boxFrom, limitsOf, RULES, conversionOf, LETTER, BEHIND, makeChecks, describeParts, partsToDraw, printedSize, viewsOf, viewFor, fitOnBed, wordsForFit, wordsForGaps, soundBed, makeDesigns, DESIGN_VERSION, MOST_SIDE, sections: { withSize, withMerge, withoutMerge, grown, soundSizes, soundMerges, withId, edgeName, soundEdges, sectionName, soundSections, dividerThere, sectionThere }, measuring: { measured, remeasured, relined, resized, joined, parted }, makeBoxParts, boxParts: makeBoxParts(engine.solid, patterns) };`)();
