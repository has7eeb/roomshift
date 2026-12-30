const assert = require('node:assert/strict');
const { solve, conflicts, journey, withReport, presets } = require('./dist/solver.js');
const [outage, normal, extraSeats, limitedSeats, closure] = presets;

function checkScenario(campus, count, best) {
  const result = solve(campus);
  assert.equal(result.examined, 24);
  assert.equal(result.options.length, count);
  assert.deepEqual(result.options[0]?.order, best);
}

checkScenario(outage, 1, [1, 0, 2]);
checkScenario(normal, 2, [0, 1, 2]);
checkScenario(extraSeats, 3, [3, 1, 2]);
checkScenario(limitedSeats, 0);
checkScenario(closure, 2, [0, 3, 2]);
checkScenario({ ...outage, limit: 3 }, 0);
assert.equal(solve(outage, [1, 0, 2]).options[0].moves, 0);
assert.equal(journey(outage, 0, 0), 13);
assert.equal(journey(normal, 0, 0), 4);
assert.ok(conflicts(outage, 2, 1).includes('Science needs a fitted lab'));
assert.ok(conflicts({ ...normal, seats: [] }, 0, 0).includes('Unverified capacity'));
checkScenario({ ...normal, delays: { '0-0': null } }, 1, [1, 0, 2]);

// Five minutes is allowed. One more minute is enough to force the swap.
const liftReport = { type: 'lift', course: 0, room: 0, minutes: 5 };
const onTime = withReport(normal, liftReport);
const late = withReport(onTime, { ...liftReport, minutes: 6 });
checkScenario(onTime, 2, [0, 1, 2]);
checkScenario(late, 1, [1, 0, 2]);
assert.equal(journey(withReport(late, liftReport), 0, 0), 6);
assert.equal(journey(withReport(outage, { ...liftReport, type: 'delay' }), 0, 0), 13);
assert.equal(normal.lift, true);

// The only lab is closed. Even an empty classroom cannot replace it.
const labClosed = withReport(normal, { type: 'closure', room: 2, course: 2 });
checkScenario(labClosed, 0);
assert.deepEqual(normal.closed, []);
const secondDelay = withReport(outage, { type: 'delay', course: 0, room: 1, minutes: 8 });
assert.equal(solve(secondDelay, [1, 0, 2]).options.length, 0);
console.log('Scenarios, reports, approval baseline and missing data passed.');

// Independent cross-check for the lift outage. Science always occupies C.
// List every possible pair for Digital and History without using the solver.
function expectedPlans(seats, limit) {
  const expected = [];
  for (const digital of [0, 1, 3]) {
    for (const history of [0, 1, 3]) {
      if (digital === history || seats[digital] < 24 || seats[history] < 28) continue;
      const d = [13, 3, 6, 2][digital];
      const h = [4, 2, 4, 4][history];
      if (d > limit || h > limit) continue;
      expected.push({
        order: [digital, history, 2],
        moves: Number(digital !== 0) + Number(history !== 1),
        worst: Math.max(d, h, 2),
        total: d + h + 2
      });
    }
  }
  return expected.sort((a, b) => a.moves - b.moves || a.worst - b.worst || a.total - b.total);
}

let comparisons = 0;
for (let hall = 14; hall <= 34; hall++) {
  for (let studio = 14; studio <= 34; studio++) {
    for (let limit = 2; limit <= 15; limit++) {
      const seats = [hall, 30, 20, studio];
      const result = solve({ ...outage, seats, limit });
      assert.deepEqual(result.options, expectedPlans(seats, limit));
      comparisons++;
    }
  }
}
console.log(comparisons + ' capacity and travel time comparisons passed.');
// A hidden panel can report zero size on first load. Replay the resize
// notification with the route hidden, so no SVG can size the scene for us.
const fs = require('node:fs');
const vm = require('node:vm');
let onResize;
const panel = {
  clientWidth: 0, clientHeight: 0,
  style: { setProperty() {} },
  classList: { toggle() {} }
};
const scene = { style: {} };
const page = {
  $: selector => ({ '#map': panel, '#scene': scene }[selector] || {}),
  document: { addEventListener() {} },
  window: { addEventListener() {} },
  ResizeObserver: class {
    constructor(callback) { onResize = callback; }
    observe(target) { assert.equal(target, panel); }
    disconnect() {}
  }
};
vm.runInNewContext(fs.readFileSync(__dirname + '/dist/map.js', 'utf8'), page);
page.mountMap();
assert.equal(scene.style.width, undefined);
for (const [width, height] of [[850, 460], [282, 256], [740, 430], [1024, 360], [320, 650]]) {
  panel.clientWidth = width;
  panel.clientHeight = height;
  onResize();
  const w = parseFloat(scene.style.width);
  const h = parseFloat(scene.style.height);
  assert.ok(w > 0 && h > 0 && w <= width + 0.01 && h <= height + 0.01);
  assert.ok(Math.abs(w / h - 1.75) < 0.001);
  assert.ok(Math.abs(width - w) < 0.01 || Math.abs(height - h) < 0.01);
}
console.log('Hidden map and five resize checks passed.');
