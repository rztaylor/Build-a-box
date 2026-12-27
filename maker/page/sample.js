// Draws the sample picture that a faceplate or lid shows until it has one of its own.
function pageSample() {
  function sample() { // a balloon, in colours that are not in the filament list
    const c = Object.assign(document.createElement('canvas'), { width: 1600, height: 1000 }), g = c.getContext('2d');
    const blob = (colour, draw) => { g.fillStyle = colour; g.beginPath(); draw(); g.fill(); };
    g.fillStyle = '#8fd0ea'; g.fillRect(0, 0, 1600, 1000);
    for (const [x, y, s] of [[250, 250, 1], [1300, 200, 1.2], [1420, 520, .8], [120, 560, .7]]) blob('#ffffff', () => { for (const [dx, dy, r] of [[-70, 10, 45], [0, -15, 65], [70, 10, 48], [0, 25, 40]]) { g.moveTo(x + (dx + r) * s, y + dy * s); g.arc(x + dx * s, y + dy * s, r * s, 0, 7); } });
    blob('#5da34a', () => { g.moveTo(0, 860); g.bezierCurveTo(300, 700, 500, 780, 800, 850); g.bezierCurveTo(1100, 920, 1350, 720, 1600, 780); g.lineTo(1600, 1000); g.lineTo(0, 1000); });
    const balloon = () => { g.moveTo(735, 690); g.bezierCurveTo(660, 560, 520, 500, 520, 350); g.bezierCurveTo(520, 30, 1080, 30, 1080, 350); g.bezierCurveTo(1080, 500, 940, 560, 865, 690); };
    blob('#d9402f', balloon);
    g.save(); g.beginPath(); balloon(); g.clip();
    for (const [a, b] of [[-190, -95], [95, 190]]) blob('#f6c344', () => { g.moveTo(800 + a * .2, 700); g.bezierCurveTo(800 + a * 1.5, 480, 800 + a * 1.5, 260, 800 + a * .3, 100); g.lineTo(800 + b * .3, 100); g.bezierCurveTo(800 + b * 1.5, 260, 800 + b * 1.5, 480, 800 + b * .2, 700); });
    g.restore();
    g.strokeStyle = '#4a2c1a'; g.lineWidth = 10; g.beginPath(); g.moveTo(745, 690); g.lineTo(765, 790); g.moveTo(855, 690); g.lineTo(835, 790); g.stroke();
    blob('#4a2c1a', () => g.roundRect(750, 780, 100, 80, 12));
    return c;
  }

  return { sample };
}
