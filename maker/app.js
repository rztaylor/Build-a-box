// Starts the page. What it does is in the files of page/, one for each job, such as making the
// parts, cropping a picture or the list of trays. PAGE_PIECES has their functions. Each takes
// what it needs by name from the pieces before it, and gives back what others may use. What
// comes from a later piece goes through `page`, which has them all once the page has started.
// The design that is being worked on is `state`, in page/state.js.
//
// Whether a box can be made is decided in checks.js. What the parts are is in parts.js, showing
// and listing them in preview.js, the size of the printer's bed in bed.js, the plan of the inside
// in plan.js, the sizes of a box measured by section in sectionsizes.js, drawing text in
// letters.js, starting from an item in itemform.js, and keeping designs in library.js. Nothing
// leaves this computer.
const PAGE_PIECES = [
  pageState, pageSample, pageControls, pageView, pagePlans, pageFraming, pageCrop, pageFaults, pageMaking, pageColours,
  pageResults, pagePictures, pageNotes, pageTrays, pageWalls, pageChoosing, pageChanges, pageTabs, pageStart, pageKeeping,
];
{
  const page = {};
  for (const piece of PAGE_PIECES) Object.assign(page, piece(page, page));
  const { $, state, plated, library, lend, edit, openTab, starting, run } = page;

  state.set.inks = library.filaments();
  for (const s of plated()) lend(s);
  edit(state.side); openTab('box'); starting(true); library.refresh();
  // Settled once the last box is back, or is known to be gone. No design is opened before that.
  page.ready = library.restore().then(({ last, error }) => {
    $('resume').hidden = !last && !error; $('carryOn').hidden = !last;
    if (error) $('lastNote').textContent = error; else if (last && $('editor').hidden) { starting(true); run(); } // so that it is ready by the time it is carried on with
  });
}
