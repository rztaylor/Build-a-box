// Puts the plans of the inside of the box and of its trays, and the sizes of a box measured by
// section, on the page, and takes what is changed in them into the design.
function pagePlans({ $, boxParts, number, checks, state }, page) {
  const plan = makePlan({
    at: $('plan'), more: $('planMore'), layOut: boxParts.layOut, number: v => number(v),
    haves: [
      { list: 'cutouts', of: 'edges', label: 'Finger cutout', offer: 'give it a finger cutout', now: () => ({ barred: checks.cutoutBars(state.set), wide: state.set.cutoutWidth }) },
      { list: 'floorHoles', of: 'sections', label: 'Hole in the floor', offer: 'give it a hole in the floor', now: () => ({ barred: checks.holeBars(state.set), wide: state.set.floorHoleWidth }) },
      { list: 'looseDividers', of: 'edges', inner: true, label: 'Removable', words: ['removable', 'cannot be removable'], look: 'loose', offer: 'be made removable', now: () => ({ barred: checks.looseBars(state.set) }) },
      { list: 'liftingFloors', of: 'sections', label: 'Lifting floor', look: 'lifting', offer: 'put a lifting floor in it', now: () => ({ barred: {}, about: page.liftNotes() }) }],
    changed: ({ widths, depths, merged, ...others }) => { Object.assign(state.set, { columnWidths: widths, rowDepths: depths, mergedSections: merged, ...others }); state.changed = 'plan'; page.notes(); page.library.keep(); page.later(); },
  });
  const trayPlan = makePlan({
    at: $('trayPlan'), more: $('trayPlanMore'), name: 'tray', layOut: boxParts.layOut, number: v => number(v), haves: [],
    changed: ({ widths, depths, merged }) => { state.set = withChanges(state.set, { trayColumnWidths: widths, trayRowDepths: depths, trayMergedSections: merged }, state.level); state.changed = 'trayPlan'; page.notes(); page.library.keep(); page.later(); },
  });
  const sectionSizes = makeSectionSizes({
    at: $('sectionSizes'), number: v => number(v),
    changed: ({ widths, depths }) => {
      if (widths !== state.set.columnWidths) delete state.shared?.columnWidths; if (depths !== state.set.rowDepths) delete state.shared?.rowDepths; // or a size that is typed could make way for the one from before
      Object.assign(state.set, { columnWidths: widths, rowDepths: depths }); state.changed = 'sectionSizes'; page.notes(); page.offers(); page.drawBox(); page.library.keep(); page.later();
    },
  });

  return { plan, trayPlan, sectionSizes };
}
