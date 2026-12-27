// Which wall or face is being worked on, and what has to be shown anew when that changes.
function pageChoosing({ state, drawPicture, fillIn, showFace, turnToFace, pictured, face }) {
  function edit(s) { state.side = s; drawPicture(); fillIn(); showFace(); } // the face whose picture, colours and print order can be changed
  const pick = s => { if (s !== 'lid') state.wall = s; edit(s); };
  function choose(s) { pick(s); turnToFace(s); }
  // Once a face has come into use or gone out of it, what is edited is `first`, or else one that is in use.
  function settle(first) {
    const now = pictured();
    state.side = [first, state.side, ...now].find(s => now.includes(s)) || (state.side === 'lid' ? state.wall : state.side);
    if (face().picture) drawPicture();
    fillIn(); showFace();
  }

  return { pick, choose, edit, settle };
}
