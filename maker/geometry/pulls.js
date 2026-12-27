// What the sliding lid is pulled open by: the ridge, the scoop, the notch or nothing. The area
// each takes up, the thinnest lid it can have, and its shape.
function makePulls({ lidSizes, tidy, arc, nested, along, sloped }) {
  const { min, sin, cos, PI } = Math;
  // The area of the lid that its pull takes up, as [x0, y0, x1, y1] from the lid's
  // front left corner, or null without one. Whatever else goes on the lid keeps clear
  // of it. Each fits the smallest lid there is.
  function pullArea(b) {
    const { width } = lidSizes(b), [wide, front, back] = { ridge: [min(60, width * 0.5), 7, 10], scoop: [26, 4, 16], notch: [26, 0, 16] }[b.pull] || [];
    return wide ? [(width - wide) / 2, front, (width + wide) / 2, back] : null;
  }
  // The scoop and the notch are hollows in the top. One leaves UNDER of the lid beneath
  // it, is no deeper than DEEPEST, and must be CATCH deep to be of use.
  const UNDER = 0.8, CATCH = 1.6, DEEPEST = 4;
  const leastLid = pull => ['scoop', 'notch'].includes(pull) ? tidy(UNDER + CATCH) : 0; // the thinnest lid that can have it
  // The outline of a hollow: straight in front, with rounded corners, and half an
  // ellipse behind, `back` deep.
  const hollow = (x, half, front, corner, back) => [
    ...arc(x + half - corner, front + corner, corner, corner, -90, 0, 4),
    ...arc(x, front + corner, half, back, 0, 180, 16).slice(1),
    ...arc(x - half + corner, front + corner, corner, corner, 180, 270, 4).slice(1),
  ];
  // What makes the pull: rectangles to lay on the lid, points to keep, and how to
  // move them. The lid slides out towards the front, so a finger pulls on whatever
  // faces the back.
  const PULLS = {
    // Rounded over the top and at both ends. Its sides start upright, to hold on to.
    ridge(b, area) {
      const [x0, y0, x1, y1] = area, y = (y0 + y1) / 2, half = (y1 - y0) / 2, END = 4, STEPS = 6, angle = n => n / STEPS * 80;
      const outline = (n, by) => {
        const across = cos(angle(n) * PI / 180), end = END * across - by, side = half * across - by;
        return [...arc(x1 - END, y, end, side, -90, 90, 8), ...arc(x0 + END, y, end, side, 90, 270, 8)];
      };
      return nested(area, STEPS, outline, n => b.lid + 2.4 * sin(angle(n) * PI / 180) / sin(angle(STEPS) * PI / 180));
    },
    // Slopes gently down from the back and the sides to a steep front with a rounded
    // foot, which the thumb pulls against.
    scoop(b, area) {
      const [x0, y0, x1, y1] = area, x = (x0 + x1) / 2, deep = min(b.lid - UNDER, DEEPEST), CORNER = 4, STEPS = 8, LAST = 0.15;
      const out = n => 1 - n / STEPS * (1 - LAST), down = n => (1 - out(n) ** 2) / (1 - LAST ** 2); // how far out from the deepest part, and how far down
      const outline = (n, by) => hollow(x, (x1 - x0) / 2 * (0.6 + 0.4 * out(n)) - by, y0 + 0.15 * deep * down(n) + 0.35 * (n / STEPS) ** 2 + by, CORNER, (y1 - y0 - CORNER) * out(n) - 2 * by);
      return nested(area, STEPS, outline, n => b.lid - deep * down(n));
    },
    // A hollow of the same size with a flat floor, open at the front edge. A finger
    // lies in the opening and pulls against the lid on both sides of it. The floor
    // stays, so it does not matter whether a wall or a cap is beneath it, and the box
    // stays closed.
    notch(b, area) {
      const [x0, y0, x1, y1] = area, x = (x0 + x1) / 2, half = (x1 - x0) / 2, deep = min(b.lid - UNDER, DEEPEST), MOUTH = 4.5, BAR = 4, ROUND = 1.5, CORNER = 4;
      const outline = drawn => { // in from the slope at the sides and the back
        const right = [...arc(MOUTH + ROUND, ROUND, ROUND, ROUND, 270, 180, 4), ...arc(MOUTH + ROUND, BAR - ROUND, ROUND, ROUND, 180, 90, 4)];
        return [...right.map(([u, v]) => [x + u, y0 + v]), ...hollow(x, half - 0.4 * drawn, y0 + BAR, CORNER, y1 - y0 - BAR - CORNER - 1.2 * drawn), ...right.reverse().map(([u, v]) => [x - u, y0 + v])];
      };
      const start = outline(0), edges = along([[x + MOUTH, y0], [x + MOUTH, y0 + BAR], [x1, y0 + BAR], [x1, y1], [x0, y1], [x0, y0 + BAR], [x - MOUTH, y0 + BAR], [x - MOUTH, y0]], start.length);
      return { rects: [[x - MOUTH, y0, x + MOUTH, y0 + BAR, b.lid - deep], [x0, y0 + BAR, x1, y1, b.lid - deep]], ...sloped([{ edges, start, end: outline(deep), from: b.lid, to: b.lid - deep }]) };
    },
    none: () => ({ rects: [], pins: [], bend: () => null }),
  };

  return { pullArea, leastLid, PULLS };
}
