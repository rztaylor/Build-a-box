// The checks that what is inside the box comes back, and can be taken back. Run by check-saving.mjs.
import { deepStrictEqual as same, ok, match } from 'node:assert';
import {
  ready, preset, tab, question, answer, set, save, saved, said, last, leave, openRow, isNamed, parts,
} from './page.mjs';

export const insideTests = {
  'sections of different sizes come back, and taking a size back is no change': async ({ visit }) => {
    let page = await visit(); const width = page => page.locator('.sizes input').first(), said = page => page.locator('#insideNote').textContent();
    await preset(page, 'parts'); await ready(page); const equal = await parts(page); await tab(page, 'inside'); await page.click('[data-id="s1,0"]'); await width(page).fill('60'); await page.click('[data-side=back]'); await page.click('[data-side=right]');
    const files = await parts(page), note = await said(page); ok(files['box.stl'] !== equal['box.stl']); match(note, /^17 sections of different sizes/);
    await save(page, 'Uneven'); await saved(page, 'Uneven'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), files); same(await said(page), note);
    await tab(page, 'inside'); await page.click('[data-id="s0,0"]'); await width(page).fill('30'); await width(page).fill(''); await page.click('[data-id="s4,3"]'); await page.click('[data-side=left]'); await page.click('[data-split]');
    await leave(page, 'parts'); await isNamed(page, 'Small parts box'); same(await parts(page), equal); // nothing to ask about
    await openRow(page, 'Uneven'); await isNamed(page, 'Uneven'); same(await parts(page), files);
    // A size that will not do is marked, and the reason is read with it.
    await tab(page, 'inside'); await page.click('[data-id="s0,0"]'); await width(page).fill('8'); await page.waitForSelector('#why'); same(await page.locator('.sizes input').evaluateAll(all => all.map(f => [f.getAttribute('aria-describedby'), f.getAttribute('aria-invalid')])), [['why', 'true'], [null, null]]);
    await page.click('[data-equal]'); same(await parts(page), equal); await leave(page, 'plain'); match(await question(page), /Uneven/);
  },
  'a box measured by section follows from its sections, and comes back': async ({ visit }) => {
    let page = await visit(); const field = (page, name) => page.getByLabel(name, { exact: true }), note = page => page.textContent('#sizeNote'), measure = (page, way) => page.selectOption('#sizeBy', way);
    const outside = async (page, size) => { await ready(page); ok(await note(page) === `The outside of its walls is ${size} mm.`, `${await note(page)} is not ${size}`); };
    await preset(page, 'parts'); const files = await parts(page); for (const way of ['section', 'inside', 'section', 'outside']) { await measure(page, way); if (way !== 'inside') same(await parts(page), files, way); }
    await leave(page, 'plain'); await isNamed(page, 'Plain box'); // nothing to ask about
    await measure(page, 'section'); await outside(page, '140 × 90 × 60');
    await page.click('#panel-box [data-go=inside]'); await page.check('#dividers'); await page.fill('#columns', '2'); await page.fill('#rows', '1'); await tab(page, 'box');
    await field(page, 'Width of column 1 (mm)').fill('67'); await field(page, 'Width of column 2 (mm)').fill('67'); await page.locator('#sectionSizes input').nth(2).fill('93'); await page.fill('#height', '30');
    await outside(page, '144 × 101 × 34'); // 67 + 2 + 67 and 93, with walls of 4 mm, and a floor of 4 mm
    await tab(page, 'lid'); await page.check('#lid'); await outside(page, '144 × 101 × 37'); await tab(page, 'inside'); await page.fill('#columns', '3'); await outside(page, '213 × 101 × 37'); await tab(page, 'box');
    same(await page.locator('#sectionSizes input').evaluateAll(all => all.map(f => f.value)), ['67', '67', '67', '93']);
    const box = await parts(page), again = async () => { same(await parts(page), box); same(await page.inputValue('#sizeBy'), 'section'); await outside(page, '213 × 101 × 37'); };
    await save(page, 'Decks'); await saved(page, 'Decks'); await page.close(); page = await visit(); await page.click('#carryOn'); await again();
    await leave(page, 'plain'); await isNamed(page, 'Plain box'); await ready(page); await openRow(page, 'Decks'); await isNamed(page, 'Decks'); await again();
    // One without a size is refused beside its fields, and so is a box that is too wide.
    const second = field(page, 'Width of column 2 (mm)'), marks = () => page.locator('#sectionSizes [aria-describedby=why][aria-invalid=true]').count();
    await second.fill(''); await page.waitForSelector('#why'); same([await page.textContent('#why'), await marks()], ['Column 2 needs a width of at least 12 mm.', 1]);
    await second.fill('300'); await page.waitForFunction(() => /come to 446 mm, but the box can be at most 400 mm wide/.test(document.querySelector('#why')?.textContent)); same(await marks(), 3); await second.fill('67'); await again();
  },
  'a box measured by section and back is the design that was there, automatic columns included': async ({ visit }) => {
    const page = await visit(), measure = way => page.selectOption('#sizeBy', way), lists = () => page.evaluate(() => { const { columnWidths, rowDepths, width } = JSON.parse(localStorage['pen-holder-maker']).set; return [columnWidths, rowDepths, width]; });
    await preset(page, 'plain'); await tab(page, 'inside'); await page.check('#dividers'); await page.fill('#columns', '3'); await page.fill('#rows', '1'); await page.click('[data-id="s0,0"]'); await page.locator('.sizes input').first().fill('67');
    await ready(page); await save(page, 'One wide'); await saved(page, 'One wide'); await tab(page, 'box');
    for (const way of ['section', 'outside', 'inside', 'section', 'inside', 'outside']) { await measure(way); await ready(page); } same(await lists(), [[67], [], 140]);
    await leave(page, 'tidy'); await isNamed(page, 'Desk tidy'); await openRow(page, 'One wide'); await isNamed(page, 'One wide'); await tab(page, 'box'); // which asked nothing, as nothing had changed
    await measure('section'); await page.click('#panel-box summary'); await page.fill('#wall', '5'); await measure('outside'); await page.fill('#width', '200'); await ready(page); same(await lists(), [[67], [], 200]);
    await measure('section'); await page.locator('#sectionSizes input').nth(1).fill('30'); await measure('outside'); await page.fill('#width', '210'); await page.waitForSelector('#why'); same((await lists())[0].slice(0, 2), [67, 30]); // every one is set now
    // A size that was typed is not forgotten either, though its column is out of use by then: the box is not divided, or has fewer columns.
    for (const [column, control, value, expected] of [[0, '#dividers', false, [[null, 30.5, 30.5], [], 123]], [0, '#columns', '1', [[null, 30.5], [], 58]], [2, '#columns', '2', [[67, 30.5, 50], [], 107.5]]]) {
      await openRow(page, 'One wide'); await answer(page, 'Open without saving'); await isNamed(page, 'One wide'); await tab(page, 'box'); await measure('section');
      await page.locator('#sectionSizes input').nth(column).fill('50'); await tab(page, 'inside'); await (value ? page.fill(control, value) : page.uncheck(control)); await tab(page, 'box'); await measure('outside'); same(await lists(), expected);
    }
  },
  'finger cutouts come back, and taking one off again is no change': async ({ visit }) => {
    let page = await visit(); const pick = id => page.click(`[data-id="${id}"]`), cutout = () => page.locator('[data-have=cutouts] input'), name = id => page.getAttribute(`[data-id="${id}"]`, 'aria-label'), kept = async () => (await last(page)).set.cutouts;
    await preset(page, 'pens'); await ready(page); const without = await parts(page); await tab(page, 'inside'); ok(await page.isHidden('#cutoutWidth'));
    for (const id of ['back1', 'x1,1', 'left0']) { await pick(id); await cutout().check(); } match(await name('back1'), /^Back wall at column 2, with a finger cutout$/); await set(page, 'cutoutWidth', 22);
    const files = await parts(page); same(Object.keys(files).filter(f => files[f] !== without[f]), ['box.stl']);
    await save(page, 'Cut'); await saved(page, 'Cut'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), files); same(await kept(), ['back1', 'left0', 'x1,1']);
    // By keyboard, and back as it was.
    await tab(page, 'inside'); await pick('back1'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Enter'); await cutout().focus(); await page.keyboard.press('Space'); ok(await cutout().isChecked()); await page.keyboard.press('Space');
    await leave(page, 'pens'); await isNamed(page, 'Pen holder'); same(await parts(page), without); // nothing to ask about
    await openRow(page, 'Cut'); await isNamed(page, 'Cut'); same(await parts(page), files);
    // A wall with a faceplate cannot have one and says why, one that is not there now is kept, and a lid does not go with one in the left wall.
    await tab(page, 'inside'); await pick('front0'); await cutout().focus(); await page.keyboard.press('Space'); ok(!await cutout().isChecked()); match(await page.locator('#' + await cutout().getAttribute('aria-describedby')).textContent(), /has a faceplate/); match(await name('front0'), /cannot have/);
    await set(page, 'columns', 1); await ready(page); match(await page.locator('#cutoutNote').textContent(), /2 cutouts are left out/); await set(page, 'columns', 4); same(await parts(page), files);
    await tab(page, 'lid'); await page.click('#lid'); await page.waitForSelector('#why'); match(await page.locator('#why').textContent(), /^The back and left walls hold the lid/); await tab(page, 'inside'); match(await name('left0'), /with a finger cutout, needs a change$/);
    for (const id of ['left0', 'back1']) { await pick(id); same(await cutout().getAttribute('aria-invalid'), 'true'); await cutout().uncheck(); } await ready(page); same(await kept(), ['x1,1']);
    // A wall at fault is red also while it is picked, and a section that is picked can be read with the pointer on it.
    const colour = (selector, what = 'backgroundColor') => page.locator(selector).evaluate((e, what) => getComputedStyle(e)[what], what);
    await pick('x1,1'); const blue = await colour('[data-id="x1,1"]>span'); await set(page, 'cutoutDepth', 300); await page.waitForSelector('#why'); const red = await colour('[data-id="x1,1"]>span'); ok(red !== blue); same(await colour('[data-id="x1,1"]>span', 'outlineColor'), blue); await pick('x1,1'); same(await colour('[data-id="x1,1"]>span'), red);
    await pick('s0,0'); same(await colour('[data-id="s0,0"]'), blue); await set(page, 'cutoutDepth', 20); await ready(page);
    // One open space stays picked and has no size of its own, and the keyboard gets to it and to the walls.
    const only = async () => { same(await page.locator('#panel-inside .plan [aria-pressed=true]').evaluateAll(all => all.map(b => b.dataset.id)), ['s0,0']); same(await page.locator('#panel-inside .plan [tabindex="0"]').evaluateAll(all => all.map(b => b.dataset.id)), ['s0,0']); same(await page.locator('#panel-inside .picked > :not([hidden])').evaluateAll(all => all.map(e => e.dataset.have || e.localName)), ['h3', 'floorHoles', 'liftingFloors']); };
    await pick('s0,0'); await pick('s0,0'); await page.uncheck('#dividers'); await only(); await pick('s0,0'); match(await page.locator('#plan > p').textContent(), /Pick a section to give it a hole in the floor or put a lifting floor in it, or a wall to give it a finger cutout\.$/); await page.check('#dividers'); match(await page.locator('#plan > p').textContent(), /, or a wall or divider to give/);
    await pick('s0,0'); await set(page, 'columns', 1); await set(page, 'rows', 1); await only(); await page.focus('.plan [tabindex="0"]'); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter'); ok(await page.isVisible('[data-have=cutouts]'));
    // By section, one that is too wide leads to the sizes of the sections, as the box has no width to type in.
    await tab(page, 'lid'); await page.uncheck('#lid'); await tab(page, 'box'); await page.selectOption('#sizeBy', 'section'); await tab(page, 'inside'); ok(await page.isHidden('.picked [data-go]')); await cutout().check(); await set(page, 'cutoutWidth', 200);
    await page.waitForSelector('#why'); match(await page.locator('#why').textContent(), /make the section at least 206 mm wide under Box dimensions, or take this one off\.$/); await tab(page, 'box'); await page.locator('#sectionSizes input').first().fill('206'); await ready(page);
  },
  'holes in the floor come back, and taking one off again is no change': async ({ visit }) => {
    let page = await visit(); const pick = id => page.click(`[data-id="${id}"]`), hole = () => page.locator('[data-have=floorHoles] input'), name = id => page.getAttribute(`[data-id="${id}"]`, 'aria-label'), kept = async () => (await last(page)).set.floorHoles, about = async () => page.locator('#' + await hole().getAttribute('aria-describedby')).textContent();
    await preset(page, 'pens'); await ready(page); const without = await parts(page); await tab(page, 'inside'); ok(await page.isHidden('#floorHoleWidth'));
    for (const id of ['s3,1', 's1,0']) { await pick(id); await hole().check(); } match(await name('s3,1'), /^Column 4, row 2, .* mm, with a hole in the floor$/); await set(page, 'floorHoleWidth', 20);
    const files = await parts(page); same(Object.keys(files).filter(f => files[f] !== without[f]), ['box.stl']);
    await save(page, 'Holed'); await saved(page, 'Holed'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), files); same(await kept(), ['s1,0', 's3,1']);
    // By keyboard, and back as it was.
    await tab(page, 'inside'); await pick('s1,0'); await page.keyboard.press('End'); await page.keyboard.press('Enter'); await hole().focus(); await page.keyboard.press('Space'); ok(await hole().isChecked()); same(await kept(), ['s1,0', 's3,0', 's3,1']); await page.keyboard.press('Space');
    await leave(page, 'pens'); await isNamed(page, 'Pen holder'); same(await parts(page), without); // nothing to ask about
    await openRow(page, 'Holed'); await isNamed(page, 'Holed'); same(await parts(page), files);
    // One whose section is not there now is kept.
    await tab(page, 'inside'); await set(page, 'columns', 1); await ready(page); match(await page.locator('#floorHoleNote').textContent(), /2 holes are left out/); await set(page, 'columns', 4); same(await parts(page), files);
    // One that is too large is refused, and so is one in a raised section, which can only be taken off.
    await set(page, 'floorHoleWidth', 40); await page.waitForSelector('#why'); match(await page.locator('#why').textContent(), /^2 holes leave less than 3 mm/); match(await name('s1,0'), /with a hole in the floor, needs a change$/); await set(page, 'floorHoleWidth', 20); await ready(page);
    await set(page, 'raise', 10); await page.waitForSelector('#why'); match(await page.locator('#why').textContent(), /^The front row is raised/); await pick('s1,0'); same(await hole().getAttribute('aria-invalid'), 'true'); await hole().uncheck(); await ready(page); same(await kept(), ['s3,1']);
    await hole().focus(); await page.keyboard.press('Space'); ok(!await hole().isChecked()); match(await about(), /raised/); match(await name('s1,0'), /cannot have a hole in the floor$/);
    // The only section there is can have one too, also by keyboard.
    await page.click('#dividers'); await page.focus('.plan [tabindex="0"]'); if (await page.locator('.plan [aria-pressed=true]').count()) await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await hole().check(); await ready(page); same(await kept(), ['s0,0', 's3,1']); match(await name('s0,0'), /^One open space, .* with a hole in the floor$/);
    // One at fault is red also while its section is picked. By section, it leads to the sizes of the sections, as the box has no width to type in.
    const disc = () => page.locator('[data-id="s0,0"]>i').evaluate(e => getComputedStyle(e).backgroundColor), blue = await disc(); await tab(page, 'box'); await page.selectOption('#sizeBy', 'section'); await tab(page, 'inside'); await set(page, 'floorHoleWidth', 100);
    await page.waitForSelector('#why'); const text = await page.locator('#why').textContent(); match(text, /^The hole leaves less than 3 mm of floor on each side\. .*make the section at least 106 mm deep under Box dimensions, or take this one off\.$/); ok(!/give the box/.test(text)); ok(await disc() !== blue);
    await page.click('.picked [data-go]'); await page.locator('#sectionSizes input').last().fill('106'); await ready(page);
  },
  'a box started from an item is one like any other': async ({ visit }) => {
    let page = await visit(); const count = page => page.locator('#itemCount input'), go = page => page.click('#itemCount button'), item = (page, id, n) => page.check(`#itemList [value=${id}]`).then(() => count(page).fill(String(n)));
    const text = (page, id) => page.textContent('#' + id), of = async (page, id, n) => { await item(page, id, n); await go(page); };
    // By keyboard: the list, how many, and Enter.
    ok(await page.isHidden('#itemCount')); same(await page.getByRole('radiogroup', { name: 'Start from what it will hold' }).getByRole('radio').count(), 6);
    await page.focus('#itemList [value=cards]'); await page.keyboard.press('Space'); await page.keyboard.press('ArrowDown'); match(await text(page, 'itemAssumes'), /66 × 91 mm/); await page.keyboard.press('ArrowUp'); match(await text(page, 'itemAssumes'), /63\.5 × 89 mm/); same(await page.locator('#itemList :checked').inputValue(), 'cards');
    await page.keyboard.press('Tab'); same(await page.getByLabel('How many decks, from 1 to 6').inputValue(), '2'); await page.keyboard.type('4'); match(await text(page, 'itemResult'), /4 sections, in a box of 143 × 194 × 24 mm/);
    // A number that will not do is refused once it is meant, and not while it is typed.
    await count(page).fill('12'); ok(!await page.locator('#whyItem').count()); ok(await page.isHidden('#itemResult')); await page.keyboard.press('Enter'); same([await text(page, 'whyItem'), await count(page).getAttribute('aria-describedby'), await page.isVisible('#start')], ['Choose a whole number from 1 to 6.', 'whyItem', true]);
    for (const wrong of ['', '2.5', '0']) { await count(page).fill(wrong); ok(await page.isVisible('#whyItem'), wrong); } await count(page).fill('4'); ok(!await page.locator('#whyItem').count()); same(await count(page).getAttribute('aria-invalid'), null);
    await page.keyboard.press('Enter'); await isNamed(page, 'Playing cards'); const cards = await parts(page), { set: made } = await last(page); same([made.sizeBy, made.columnWidths, made.rowDepths, made.height, made.floorHoles.length, made.cutouts], ['section', [66.5, 66.5], [92, 92], 20, 4, ['front0', 'front1', 'y0,0', 'y1,0']]); same(await said(page), '');
    // The plan writes the size of a section clear of the hole in it.
    const written = () => page.locator('.plan button.cut:not(.edge)').evaluateAll(all => all.map(b => { const [text, disc, all] = [...b.children, b].map(e => e.getBoundingClientRect()); return !text.height ? 'nowhere' : text.top >= disc.bottom && text.bottom <= all.bottom ? 'below' : text.left >= disc.right && text.right <= all.right ? 'beside' : 'over it'; }));
    await tab(page, 'inside'); same(await written(), ['below', 'below', 'below', 'below']);
    await page.click('#again'); await of(page, 'index', 2); await isNamed(page, 'Index cards'); await page.locator('#sectionSizes input').first().fill('150'); await page.locator('#sectionSizes input').nth(1).fill('20'); // a low, wide section
    await tab(page, 'inside'); await page.click('[data-id="s0,0"]'); await page.check('[data-have=floorHoles] input'); await set(page, 'floorHoleWidth', 14); await ready(page); same(await written(), ['beside']);
    // The reason moves nothing, so a click that leaves the field gets where it was meant to.
    await page.click('#again'); await item(page, 'cards', 12); const { x, y } = await page.locator('#presets button').last().boundingBox(); await page.mouse.click(x + 40, y + 2); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box');
    // Leaving it as it is asks nothing. Once it is changed, it does, and the choice on the start screen is still there.
    await page.click('#again'); await page.evaluate(() => { window.told = 0; new MutationObserver(all => { if (all.some(m => m.addedNodes.length)) window.told++; }).observe(document.querySelector('#told'), { childList: true }); });
    await of(page, 'pens', 24); await isNamed(page, 'Pens and pencils'); await page.waitForFunction(() => window.told === 2); await ready(page); match(await said(page), /a lid would not close over them.* usable height at least 191 mm/); // put there again once it is in sight, or it would not be read out
    await tab(page, 'lid'); ok(await page.isVisible('#told'));
    await tab(page, 'box'); await set(page, 'height', 90); const pens = await parts(page); await page.click('#again'); same(await count(page).inputValue(), '24'); await of(page, 'cards', 4); match(await question(page), /“Pens and pencils”/); await answer(page, 'Cancel'); ok(await page.isVisible('#start'));
    await go(page); await answer(page, 'Open without saving'); await isNamed(page, 'Playing cards'); same(await parts(page), cards); same(await said(page), '');
    await openRow(page, 'The box before this one (Pens and pencils)'); await isNamed(page, 'Pens and pencils'); same(await parts(page), pens);
    // It is saved and comes back like any other, with a lid too.
    await leave(page, 'plain'); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box'); await page.click('#again'); await of(page, 'small', 7); await isNamed(page, 'Small loose items'); await tab(page, 'lid'); await page.check('#lid'); const small = await parts(page); same(Object.keys(small).length, 3);
    await save(page, 'Screws'); await saved(page, 'Screws'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), small); await leave(page, 'plain'); await isNamed(page, 'Plain box'); await openRow(page, 'Screws'); await isNamed(page, 'Screws'); same(await parts(page), small);
  },
  'removable dividers come back, and keeping one fixed again is no change': async ({ visit }) => {
    let page = await visit(); const pick = id => page.click(`[data-id="${id}"]`), loose = () => page.locator('[data-have=looseDividers] input'), name = id => page.getAttribute(`[data-id="${id}"]`, 'aria-label'), kept = async () => (await last(page)).set.looseDividers, why = () => page.locator('#why').textContent(), files = list => Object.keys(list).filter(f => /divider/.test(f));
    await preset(page, 'pens'); await ready(page); const without = await parts(page); await tab(page, 'inside'); ok(await page.isHidden('#spareSlots')); await pick('back0'); ok(await page.isHidden('[data-have=looseDividers]')); // no wall can be taken out
    for (const id of ['x2,1', 'x0,0']) { await pick(id); await loose().check(); } match(await name('x2,1'), /^Divider between columns 3 and 4 at row 2, removable$/); const all = await parts(page); same(files(all), ['box-divider.stl']); ok(all['box.stl'] !== without['box.stl']);
    match(await page.locator('#parts').textContent(), /Removable divider.*Print 2/); match(await page.locator('#facts').textContent(), /g for the removable dividers\.$/);
    // Extra slots change the box and not the divider. A divider that would meet a removable one cannot be removable.
    await page.click('#panel-inside details summary'); await set(page, 'divider', 3); await page.check('#spareSlots'); const spare = await parts(page); match(await page.locator('#looseNote').textContent(), /give 10 more places/); await set(page, 'slotSpacing', 12); const closer = await parts(page); ok(spare['box.stl'] !== closer['box.stl']); same(spare['box-divider.stl'], closer['box-divider.stl']);
    await pick('y0,0'); await loose().focus(); await page.keyboard.press('Space'); ok(!await loose().isChecked()); match(await page.locator('#' + await loose().getAttribute('aria-describedby')).textContent(), /^This divider ends at a removable one/); match(await name('y0,0'), /cannot be removable$/);
    await save(page, 'Loose'); await saved(page, 'Loose'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), closer); same(await kept(), ['x0,0', 'x2,1']);
    // By keyboard, and back as it was.
    await tab(page, 'inside'); await pick('x0,0'); await loose().focus(); await page.keyboard.press('Space'); ok(!await loose().isChecked()); await ready(page); same(await kept(), ['x2,1']); await page.keyboard.press('Space'); same(await parts(page), closer);
    await leave(page, 'pens'); await isNamed(page, 'Pen holder'); same(await parts(page), without); await openRow(page, 'Loose'); await isNamed(page, 'Loose'); same(await parts(page), closer);
    // One whose place is not there now is kept.
    await tab(page, 'inside'); await set(page, 'columns', 1); await ready(page); match(await page.locator('#insideNote').textContent(), /^2 sections/); same(await page.locator('#looseNote').textContent(), '2 removable dividers are left out, as their places are not there now.'); ok(await page.isVisible('[data-when=looseDividers]')); await set(page, 'columns', 2); await ready(page); match(await page.locator('#looseNote').textContent(), /One removable divider is left out/); await set(page, 'columns', 4); same(await parts(page), closer);
    // Slots that leave too little are refused, and the switches that would help are marked.
    await page.click('#panel-inside details summary'); await set(page, 'divider', 2); await page.waitForSelector('#why'); match(await why(), /^With slots for removable dividers on both sides/); match(await name('x0,0'), /, removable, needs a change$/); await pick('x0,0'); same(await loose().getAttribute('aria-invalid'), 'true'); same(await page.locator('[data-have=cutouts] input').getAttribute('aria-invalid'), null);
    await page.uncheck('#spareSlots'); await ready(page); await tab(page, 'box'); await page.click('#panel-box details summary'); await set(page, 'wall', 1); await page.waitForSelector('#why'); match(await why(), /The outer walls must be at least 1\.9 mm thick, and are 1 mm/); await set(page, 'wall', 1.9); await ready(page);
    // With all of them out of use there is no fit test, so the settings for it are not shown.
    await leave(page, 'plain'); await answer(page, 'Open without saving'); await isNamed(page, 'Plain box'); await tab(page, 'inside'); await page.check('#dividers'); await ready(page); await pick('x0,0'); await loose().check(); const fit = async () => { const list = await parts(page); return [await page.locator('section[data-when=joins]').getAttribute('hidden') === null, Object.keys(list).some(f => /fit/.test(f))]; };
    same(await fit(), [true, true]); await set(page, 'columns', 1); await ready(page); same(await fit(), [false, false]); match(await page.locator('#looseNote').textContent(), /^One removable divider is left out/);
  },
  'lifting floors come back, and taking one off again is no change': async ({ visit }) => {
    let page = await visit(); const pick = async id => { if (await page.getAttribute(`[data-id="${id}"]`, 'aria-pressed') !== 'true') await page.click(`[data-id="${id}"]`); }, lift = () => page.locator('[data-have=liftingFloors] input'), name = id => page.getAttribute(`[data-id="${id}"]`, 'aria-label'), kept = async () => (await last(page)).set.liftingFloors, why = () => page.locator('#why').textContent(), about = async () => page.locator('#' + await lift().getAttribute('aria-describedby')).textContent(), files = list => Object.keys(list).filter(f => /lifting/.test(f));
    await preset(page, 'tidy'); await ready(page); await tab(page, 'inside'); await page.uncheck('#dividers'); await ready(page); const whole = await parts(page); ok(await page.isHidden('#liftNote')); const [, wide, deep] = /, ([\d.]+) × ([\d.]+) mm/.exec(await name('s0,0'));
    // The whole box, by keyboard. What it leaves is said beside its switch. The box itself stays as it was.
    await page.focus('.plan [tabindex="0"]'); if (!await page.locator('.plan [aria-pressed=true]').count()) await page.keyboard.press('Enter'); await lift().focus(); await page.keyboard.press('Space'); ok(await lift().isChecked()); const lifted = await parts(page);
    same([files(lifted), Object.keys(whole).filter(f => lifted[f] !== whole[f] && !/fit-test/.test(f))], [['box-lifting-floor.stl'], []]); const [, high, between, along] = /^It leaves ([\d.]+) mm of height, and ([\d.]+) × ([\d.]+) mm between its tabs for things to lie flat\. Each tab stands 15 mm clear of its wall/.exec(await about()).map(Number), thick = Math.max(2, Math.ceil((1 + (high - 1) / 40) * 5 - 1e-6) / 5); same(along, Number(deep)); ok(Math.abs(wide - 2 * (15 + 0.5 + thick + 2) - between) < 0.02, `${wide}, ${thick}, ${between}`); // less the foot of each
    match(await name('s0,0'), /^One open space, .* with a lifting floor$/);
    ok(await page.isVisible('#liftNote')); match(await page.locator('#parts').textContent(), /Lifting floor/); match(await page.locator('#facts').textContent(), /g for the lifting floor\.$/);
    await save(page, 'Lifted'); await saved(page, 'Lifted'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), lifted); same(await kept(), ['s0,0']);
    await tab(page, 'inside'); await pick('s0,0'); await lift().uncheck(); await ready(page); same(await parts(page), whole); same(await kept(), []); await lift().check(); same(await parts(page), lifted);
    // Sections that are too narrow are refused, until their tabs stand against a cutout.
    await leave(page, 'pens'); await isNamed(page, 'Pen holder'); await ready(page); await tab(page, 'inside'); await pick('s0,0'); await lift().check(); await page.waitForSelector('#why');
    match(await why(), /^The lifting floor in column 1, front row, does not fit\. .* take this one off\.$/); match(await name('s0,0'), /with a lifting floor, needs a change$/); same(await lift().getAttribute('aria-invalid'), 'true');
    const [, side] = /finger cutouts? (on the left|on the right|in front)/.exec(await why()); await pick({ 'on the left': 'left0', 'on the right': 'y0,0', 'in front': 'front0' }[side]); await page.locator('[data-have=cutouts] input').check(); await ready(page); await pick('s0,0'); match(await about(), /right against its wall, and a finger reaches it through the cutout/); same(files(await parts(page)), ['box-lifting-floor.stl']);
    // One whose section is not there now is kept.
    await lift().uncheck(); await set(page, 'columns', 2); await ready(page); await pick('s1,1'); await lift().check(); await ready(page); await set(page, 'columns', 1); await ready(page); match(await page.locator('#liftNote').textContent(), /^One lifting floor is left out, as its section is not there now\.$/); same(await kept(), ['s1,1']);
  },
  'a tray comes back with its own sections, and taking it out again is no change': async ({ visit }) => {
    let page = await visit(); const why = () => page.locator('#why').textContent(), text = id => page.locator('#' + id).textContent(), pick = id => page.click(`#trayPlan [data-id="${id}"]`);
    await preset(page, 'tidy'); await ready(page); const without = await parts(page), inside = await text('insideNote'); await tab(page, 'tray'); ok(await page.isHidden('#trayDepth')); ok(await page.isHidden('#trayPlan'));
    await page.check('#tray'); await page.waitForSelector('#why'); match(await why(), /^The tray would tip on the dividers .* Rest it on a ledge or do without the tray\.$/); await page.selectOption('#trayRest', 'ledge'); await ready(page); await page.uncheck('#tray'); match(await text('trayNote'), /The ledge they rest on makes the space for the sections 6 mm narrower\.$/); await page.check('#tray'); await ready(page); match(await text('trayNote'), /^There is [\d.]+ mm of height left under the tray\./); match(await text('restNote'), /^The ledge runs along the left and the right wall, 3 mm wide .* It makes the space for the sections 6 mm narrower\./); match(await text('facts'), /g for the tray\.$/); match(await text('sum-tray'), /^20 mm deep, 2 sections$/); ok(await text('insideNote') !== inside);
    // Its own plan, by keyboard. The plan of the inside stays as it was.
    await set(page, 'trayColumns', 3); await page.focus('#trayPlan [tabindex="0"]'); await page.keyboard.press('Enter'); same(await page.locator('#trayPlan [aria-pressed=true]').count(), 1); same(await page.locator('#plan [aria-pressed=true]').count(), 0); match(await page.getAttribute('#trayPlan [data-id="s0,0"]', 'aria-label'), /, beside a finger hold$/); same(await page.locator('#trayPlan .edge').count(), 0);
    await page.locator('#trayPlan .sizes input').first().fill('45'); await ready(page); await pick('s1,0'); await page.click('#trayPlanMore [data-side=right]'); await ready(page); const lists = ({ set: { trays: [t], columnWidths, mergedSections } }) => [t.trayColumnWidths, t.trayMergedSections, columnWidths, mergedSections];
    same(lists(await last(page)), [[45], [[1, 0, 2, 1]], [], []]); const made = await parts(page); ok('box-tray.stl' in made && 'box-fit-test.stl' in made);
    await save(page, 'Tray'); await saved(page, 'Tray'); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), made); same(lists(await last(page)), [[45], [[1, 0, 2, 1]], [], []]);
    await tab(page, 'tray'); await page.uncheck('#tray'); await ready(page); same(await parts(page), without); await page.check('#tray'); same(await parts(page), made);
    // What is wrong with it is said beside it, and what it takes from the box as well.
    await page.click('#trayPlanMore [data-equal]'); await set(page, 'trayColumns', 9); await page.waitForSelector('#why'); match(await why(), /^The finger holds of the tray leave too little/); same(await page.getAttribute('#trayColumns', 'aria-invalid'), 'true'); match(await page.getAttribute('#trayPlan [data-id="s0,0"]', 'aria-label'), /needs a change$/); same(await page.locator('#plan .bad').count(), 0);
    await set(page, 'trayColumns', 2); await ready(page); await page.uncheck('#tray'); await ready(page); await tab(page, 'inside'); await page.check('#dividers'); await set(page, 'rows', 1); await set(page, 'columns', 2); await page.click('#plan [data-id="s0,0"]'); await page.locator('#plan .sizes input').first().fill('12'); await page.click('#plan [data-id="s1,0"]');
    const wide = Number(/([\d.]+) × /.exec(await page.locator('#plan h3 .small').textContent())[1]); await page.locator('#plan .sizes input').first().fill(String(wide)); await ready(page); await tab(page, 'tray'); await page.check('#tray'); await page.waitForSelector('#why'); match(await why(), /The tray takes some of the room, so you could also do without it/); ok(await page.locator('#panel-tray #why').count() === 1);
    await page.uncheck('#tray'); await ready(page);
  },
  // What was asked for: a box for 48 kinds of charms.
  'four trays of twelve sections take a few steps, and each can be changed by itself': async ({ visit }) => {
    let page = await visit(); const rows = () => page.locator('#trayList button').allInnerTexts().then(all => all.map(text => text.replace(/\s+/g, ' '))), text = id => page.locator('#' + id).textContent(), row = n => page.click(`#trayList button:nth-child(${n})`), trays = async () => (await last(page)).set.trays, keys = () => page.locator('[data-get^=tray]').evaluateAll(all => all.map(b => b.dataset.get));
    await preset(page, 'pens'); await ready(page); await tab(page, 'tray'); await page.check('#tray'); await set(page, 'trayColumns', 4); await set(page, 'trayRows', 3); for (let i = 0; i < 3; i++) await page.click('#addTray'); await ready(page);
    same(await rows(), [1, 2, 3, 4].map(n => `Tray ${n} 20 mm deep, 12 sections`)); same(await text('sum-tray'), '4 trays, 12 sections each'); match(await page.locator('#parts').innerText(), /Lift-out tray\n.*\n.*Print 4/); same(await keys(), ['tray-0']); match(await text('whichTray'), /^Tray 4 of 4$/); match(await text('trayNote'), /^There is 8\.6 mm of height left under the trays\. The trays take 86\.4 mm/); match(await text('traySizes'), /^12 sections, each [\d.]+ × [\d.]+ mm\. The finger holds take part of 6 of them\.$/);
    // One is changed, moved up by the keyboard and copied to all.
    await set(page, 'trayDepth', 12); await ready(page); same(await keys(), ['tray-0', 'tray-3']); match(await page.locator('#parts').innerText(), /Lift-out trays 1, 2 and 3\n/);
    await page.focus('#raiseTray'); await page.keyboard.press('Enter'); await page.keyboard.press('Enter'); await ready(page); same((await trays()).map(t => t.trayDepth), [20, 12, 20, 20]); match(await text('whichTray'), /^Tray 2 of 4$/); same(await page.evaluate(() => document.activeElement.id), 'raiseTray');
    await row(1); same(await page.inputValue('#trayDepth'), '20'); same(await page.locator('#trayList [aria-pressed=true]').count(), 1); await row(2); same(await page.inputValue('#trayDepth'), '12');
    await save(page, 'Charms'); await saved(page, 'Charms'); const made = await parts(page); same(Object.keys(made).filter(name => /tray/.test(name)), ['box-tray-1.stl', 'box-tray-2.stl']); await page.close(); page = await visit(); await page.click('#carryOn'); same(await parts(page), made); same((await trays()).map(t => [t.trayDepth, t.trayColumns, t.trayRows]), [[20, 4, 3], [12, 4, 3], [20, 4, 3], [20, 4, 3]]);
    // What is wrong with another one is said beside the list, and leads to it.
    await tab(page, 'tray'); await row(3); await set(page, 'trayRows', 1); await set(page, 'trayColumns', 9); await page.waitForSelector('#why'); await row(1); ok(await page.locator('#trayList + #why, #why + #trayList').count() || await page.locator('#why').isVisible()); match(await text('why'), /^The finger holds of tray 3 leave/); match(await page.getAttribute('#trayList button:nth-child(3)', 'aria-label'), /^Tray 3, .*, needs a change$/); same(await page.locator('#trayPlan .bad').count(), 0); same(await page.getAttribute('#trayColumns', 'aria-invalid'), null);
    await row(2); await page.focus('#sameTrays'); await page.keyboard.press('Enter'); await ready(page); same(new Set((await trays()).map(t => JSON.stringify(t))).size, 1); ok(await page.isHidden('#sameTrays')); same(await text('alikeNow'), 'All trays are alike now.'); same(await page.evaluate(() => [...document.querySelectorAll('#trayList button')].indexOf(document.activeElement)), 1);
    // The walls of all follow the deepest.
    await set(page, 'trayDepth', 50); ok(/because of the deepest one/.test(await text('traySizes')), await text('traySizes')); await set(page, 'trayDepth', 12); ok(!/because/.test(await text('traySizes')));
    // Too many for the box is refused, and there are never more than ten.
    for (let i = 0; i < 8; i++) await page.click('#addTray', { force: true }); same((await rows()).length, 10); same(await page.getAttribute('#addTray', 'aria-disabled'), 'true'); await page.waitForSelector('#why'); match(await text('why'), /^The trays leave .* do without the trays\.$/);
    for (let i = 0; i < 12; i++) await page.click('#dropTray', { force: true }); await ready(page); same((await rows()).length, 1); same(await page.getAttribute('#dropTray', 'aria-disabled'), 'true'); match(await text('whichTray'), /^The tray$/);
    // A number that makes no sense is not worked with.
    for (const [id, v] of [['trayDepth', ''], ['trayDepth', 1e9], ['trayDepth', -5]]) { await set(page, id, v); await page.waitForSelector('#why'); match(await text('trayNote'), /^How much height is left follows/); ok(!/NaN|-\d|undefined/.test(await page.locator('#panel-tray').innerText().then(t => t.replace(/[^]*Trays/, ''))), String(v)); ok(!/NaN|high/.test(await text('insideNote')), await text('insideNote')); }
  },
  'what would bring a tray within reach is named only if it does': async ({ visit }) => {
    const page = await visit(), text = id => page.locator('#' + id).textContent(), add = async n => { for (let i = 0; i < n; i++) await page.click('#addTray'); };
    await preset(page, 'plain'); await ready(page); await tab(page, 'box'); await set(page, 'height', 100); await tab(page, 'tray'); await page.check('#tray'); await ready(page); same(await text('reachNote'), '');
    await tab(page, 'box'); await set(page, 'height', 120); await tab(page, 'tray'); await ready(page); match(await text('reachNote'), /are 94\.4 mm down, .* A lower box, a ledge or 90 mm/);
    await tab(page, 'box'); await set(page, 'height', 200); await tab(page, 'tray'); await add(4); await ready(page); match(await text('reachNote'), /tip the box to get it out\. Fewer or lower trays on a ledge or 90 mm of room both ways inside would bring it within reach\.$/);
    await page.selectOption('#trayRest', 'ledge'); await ready(page); match(await text('reachNote'), /87\.4 mm down, .* Fewer or lower trays or 90 mm/); await page.click('#dropTray'); await ready(page); same(await text('reachNote'), '');
  },
  'the note about the recesses gives their size only once there is one': async ({ visit }) => {
    const page = await visit(), note = () => page.locator('#recessNote').textContent(); await preset(page, 'plain'); await ready(page); await page.check('#recesses'); await ready(page); match(await note(), /made 10\.3 mm wide and 1\.1 mm deep/);
    for (const id of ['recessWidth', 'recessDepth']) { const was = await page.inputValue('#' + id); await set(page, id, ''); same(await note(), '', id); await page.waitForSelector('#why'); await set(page, id, was); }
    await ready(page); match(await note(), /made 10\.3 mm wide and 1\.1 mm deep/);
  },
  'recesses that do not fit are refused beside their own settings, and what is offered puts them right': async ({ visit }) => {
    const page = await visit(), why = () => page.textContent('#why'), open = id => page.locator(`.panel:has(#${id})`).evaluate(e => !e.hidden), beside = id => page.getAttribute('#' + id, 'aria-describedby');
    await preset(page, 'plain'); await ready(page); await tab(page, 'inside'); await page.click('[data-id="s0,0"]'); await page.check('[data-have=floorHoles] input'); await set(page, 'floorHoleWidth', 60); await ready(page);
    await tab(page, 'box'); await page.check('#recesses'); await ready(page); await set(page, 'recessInset', 39); await page.waitForSelector('#why');
    match(await why(), /^The hole would come within 0\.8 mm of a recess under the base\. Put the centres of the recesses [\d.]+ mm from the edges, make holes [\d.]+ mm wide or less, or take that hole off\.$/); same([await beside('recessInset'), await open('recesses')], ['why', true]);
    match(await page.getAttribute('[data-id="s0,0"]', 'aria-label'), /needs a change$/); await set(page, 'recessInset', /recesses ([\d.]+) mm/.exec(await why())[1]); await ready(page);
    // By section, it is the size of the section that is asked for, and the reason can go beside that.
    await page.selectOption('#sizeBy', 'section'); await ready(page); await tab(page, 'inside'); await page.uncheck('[data-have=floorHoles] input'); await tab(page, 'box'); await set(page, 'recessInset', 20); await ready(page);
    const depth = page.locator('#sectionSizes [data-of=rows]'); await depth.fill('30'); await page.waitForFunction(() => /each other/.test(document.querySelector('#why')?.textContent)); match(await why(), /make the section at least ([\d.]+) mm deep under Box dimensions\.$/); same(await depth.getAttribute('aria-describedby'), 'why');
    await depth.fill(/least ([\d.]+) mm deep/.exec(await why())[1]); await ready(page);
  },
};
