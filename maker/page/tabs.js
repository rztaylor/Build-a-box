// The list of sections beside the preview, and opening one.
function pageTabs({
  state, pictured, edit, $, preview, VIEWS, turnTo, summaries, explain, drawBox,
}, page) {
  const narrow = matchMedia('(max-width: 900px)'), turned = () => document.querySelector('.tabs').setAttribute('aria-orientation', narrow.matches ? 'horizontal' : 'vertical');
  narrow.onchange = turned; turned();
  const TABS = [...document.querySelectorAll('[data-tab]')];
  function openTab(name, focus) {
    state.tab = name;
    const here = { lid: 'lid', walls: state.wall }[name]; // a picture that is dropped there goes to what the section is about
    if (here && here !== state.side && pictured().includes(here)) edit(here);
    for (const t of TABS) {
      const on = t.dataset.tab === name;
      t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $('panel-' + t.dataset.tab).hidden = !on;
      if (on && focus) t.focus({ preventScroll: true });
    }
    document.querySelector('.side').scrollTop = 0; if (narrow.matches) { scrollTo(0, 0); $('tab-' + name).scrollIntoView({ inline: 'center', block: 'nearest' }); }
    preview.open(false); preview.openSection(name);
    if (name in VIEWS && !preview.lying) turnTo(name); // to what is being changed
    if (name === 'load') page.library.refresh();
    summaries(); explain();
    drawBox();
  }
  for (const t of TABS) t.onclick = () => openTab(t.dataset.tab);
  document.querySelector('.tabs').addEventListener('keydown', e => {
    const seen = TABS.filter(t => t.offsetParent), i = seen.findIndex(t => t.dataset.tab === state.tab), to = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: seen.length - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); openTab(seen[(to + seen.length) % seen.length].dataset.tab, true); }
  });

  return { openTab };
}
