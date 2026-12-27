// The start screen: the ready-made boxes, starting from an item, and going on with the last box.
function pageStart({ $, boxOf, number, DEFAULTS, boxParts, preview, openTab, state, run }, page) {
  $('presets').innerHTML = PRESETS.map((p, i) => `<li><button data-preset="${i}"><img alt="" src="../images/presets/${p.id}.png" width="640" height="400"><b>${p.name}</b><span>${p.note}</span></button></li>`).join('');
  function starting(on) {
    $('start').hidden = !on; $('editor').hidden = on; scrollTo(0, 0);
    if (!on) return;
    const b = boxOf(), more = page.library.elsewhere();
    $('lastNote').textContent = `${number(b.width)} × ${number(b.depth)} × ${number(b.height)} mm${!more ? '' : more === 1 ? '. Another box, from another window, is under Load design.' : `. ${more} more boxes, from other windows, are under Load design.`}`;
    $('ask').focus({ preventScroll: true });
  }
  const begin = async (name, changes, notes) => { await page.ready; page.library.openPreset({ name, set: { ...DEFAULTS, ...changes }, notes }); };
  $('presets').onclick = e => { const b = e.target.closest('[data-preset]'); if (b) { const p = PRESETS[b.dataset.preset]; begin(p.name, p.set); } };
  makeItemForm({
    at: { form: $('items'), list: $('itemList'), count: $('itemCount'), assumes: $('itemAssumes'), result: $('itemResult') },
    describe: changes => {
      const b = boxFrom({ ...DEFAULTS, ...changes }), n = boxParts.insideOf(b).sections.length;
      return `This makes ${n === 1 ? 'one section' : `${n} sections`}, in a box of ${number(b.width)} × ${number(b.depth)} × ${number(b.height)} mm on the outside.`;
    },
    begin: (item, count) => begin(item.name, itemSettings(item, count), [itemNote(item)].filter(Boolean)),
  });
  $('again').onclick = () => { $('resume').hidden = $('carryOn').hidden = false; starting(true); };
  // What was said while the editor was hidden has not been read out. The line is
  // emptied and filled again a moment later, as only a change is read out. If it is no
  // longer empty by then, that is newer.
  function sayAgain() {
    for (const line of [$('status'), $('told')]) {
      const said = [...line.childNodes];
      line.replaceChildren(); setTimeout(() => { if (!line.hasChildNodes()) line.append(...said); }, 100);
    }
    preview.sayAgain();
  }
  const resume = async name => { await page.ready; page.library.carryOn(); starting(false); openTab(name, true); if (state.made) sayAgain(); else run(); };
  $('carryOn').onclick = () => resume('box');
  $('startLoad').onclick = () => resume('load');

  return { starting, sayAgain };
}
