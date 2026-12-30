const assert = require('node:assert/strict');
const { solve, conflicts, journey, verifiedCampus, presets, canUseOrder, validSettings, bottleneck } = require('./dist/solver.js');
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

// A student estimate must never shorten a known detour.
const liftReport = { type: 'lift', course: 0, room: 0, minutes: 4, status: 'verified' };
const delay = { ...liftReport, type: 'delay', minutes: 5 };
const pending = { ...liftReport, status: 'pending' };
assert.equal(journey(verifiedCampus(normal, [pending]), 0, 0), 4);
assert.equal(journey(verifiedCampus(outage, [pending]), 0, 0), 13);
assert.equal(journey(verifiedCampus(normal, [liftReport]), 0, 0), 13);
assert.equal(journey(verifiedCampus(outage, [delay]), 0, 0), 13);
assert.equal(journey(verifiedCampus(normal, [{...liftReport, status: 'rejected'}]), 0, 0), 4);
assert.equal(journey(verifiedCampus(normal, [{...liftReport, status: 'resolved'}]), 0, 0), 4);
assert.equal(journey(verifiedCampus(normal, [{...liftReport, minutes: null}]), 0, 0), 13);
assert.equal(normal.lift, true);

// Five minutes is allowed on a working route. Six is too long.
const longer = { ...delay, minutes: 6 };
checkScenario(verifiedCampus(normal, [delay]), 2, [0, 1, 2]);
checkScenario(verifiedCampus(normal, [delay, longer]), 1, [1, 0, 2]);
assert.equal(journey(verifiedCampus(normal, [longer, delay]), 0, 0), 6);
assert.equal(journey(verifiedCampus(normal, [delay, {...longer, status: 'resolved'}]), 0, 0), 5);
assert.equal(journey(verifiedCampus(normal, [longer, {...delay, minutes: null}]), 0, 0), null);
assert.equal(journey(verifiedCampus(normal, [{...delay, minutes: null}, longer]), 0, 0), null);

const lab = { type: 'closure', course: 2, room: 2, status: 'verified' };
const labClosed = verifiedCampus(normal, [liftReport, lab]);
checkScenario(labClosed, 0);
assert.equal(journey(labClosed, 2, 2), null);
assert.deepEqual(normal.closed, []);
const blocked = verifiedCampus(normal, [{ ...lab, type: 'blocked' }]);
checkScenario(blocked, 0);
assert.equal(journey(blocked, 2, 2), null);
const secondDelay = verifiedCampus(outage, [{ ...delay, room: 1, minutes: 8 }]);
assert.equal(solve(secondDelay, [1, 0, 2]).options.length, 0);
assert.equal(canUseOrder(outage, [0, 1, 2]), false);
assert.equal(canUseOrder(outage, [1, 0, 2]), true);
assert.equal(canUseOrder(normal, [1, 1, 2]), false);
assert.equal(canUseOrder(labClosed, [0, 1, 2]), false);
assert.match(bottleneck(limitedSeats), /Digital.*History.*Commons/);
assert.match(bottleneck(labClosed), /Science/);
for (const limit of [null, undefined, NaN, 1, 3.2, 16, '13']) {
  assert.equal(validSettings({ ...normal, limit }), false);
  assert.equal(solve({ ...normal, limit }).options.length, 0);
}
console.log('Report priority, multiple incidents, room conflicts and changeover checks passed.');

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

// Run the actual browser scripts in page order with a minimal set of DOM
// elements. This covers the state transitions that the search alone cannot test.
const elements = new Map();
function element(key) {
  if (!elements.has(key)) {
    elements.set(key, {
      classList: { toggle() {} }, style: { setProperty() {} },
      close() {}, showModal() {}, focus() {}, querySelectorAll() { return []; },
      clientWidth: 850, clientHeight: 460
    });
  }
  return elements.get(key);
}
let saved;
const browser = vm.createContext({
  document: { querySelector: element, querySelectorAll: () => [], body: element('body'), addEventListener() {} },
  window: { addEventListener() {}, scrollTo() {} },
  sessionStorage: { getItem() { return saved; }, setItem(key, value) { saved = value; } },
  setTimeout() {}, clearTimeout() {}
});
const html = fs.readFileSync(__dirname + '/dist/index.html', 'utf8');
for (const [, file] of html.matchAll(/<script defer src="([\w.-]+\.js)/g)) {
  vm.runInContext(fs.readFileSync(__dirname + '/dist/' + file, 'utf8'), browser, { filename: file });
}
const run = code => vm.runInContext(code, browser);
const main = () => element('#main').innerHTML;
assert.match(main(), /13 min/);
assert.match(main(), /class="trail"/);
run("switchView(true); submitReport(state, 0, 'lift', 4); render()");
assert.match(main(), /Awaiting staff review/);
assert.doesNotMatch(main(), /class="trail"/);
run('switchView(false); preview(0)');
assert.equal(run('proposal'), null);
run("reviewReport(1, 'verified'); preview(0)");
assert.equal(run("state.order.join('')"), '012');
assert.equal(run("proposal.order.join('')"), '102');
run('actions.approve(); actions.undo()');
assert.equal(run("state.order.join('')"), '102');
assert.match(element('dialog').innerHTML, /Cannot undo/);
run('state = restoreSession(); render()');
assert.equal(run("state.order.join('')"), '102');
assert.equal(run('state.reports[0].status'), 'verified');

run('state = newSession(); changeSettings(state, presets[1], true)');
run("submitReport(state, 2, 'closure', null); reviewReport(1, 'verified'); switchView(true); actions.pick(2)");
assert.match(main(), /Room closed/);
assert.doesNotMatch(main(), /class="trail"|null min/);
run("switchView(false); reviewReport(1,'resolved'); render()");
assert.equal(run('state.campus.closed.length'), 0);
run("submitReport(state, 0, 'lift', 13); reviewReport(2,'rejected')");
assert.equal(run('state.campus.lift'), true);
run("submitReport(state, 0, 'lift', 13); reviewReport(3,'verified'); preview(0); actions.approve()");
run("reviewReport(3,'resolved'); actions.undo()");
assert.equal(run("state.order.join('')"), '012');
assert.equal(run('journey(state.campus, 0, 0)'), 4);
run("submitReport(state, 0, 'delay', 5); reviewReport(4,'verified'); changeSettings(state,presets[0],false)");
assert.equal(run('state.reports[3].status'), 'pending');
assert.equal(run('journey(state.campus,0,0)'), 13);
run("reviewReport(4,'verified'); preview(0); changeSettings(state,presets[3],false); actions.approve()");
assert.equal(run("state.order.join('')"), '012');
assert.match(main(), /both need Commons/);
run("changeSettings(state,{...presets[0], closed:[0,2]},true); render()");
assert.match(main(), /Multiple access issues/);
assert.match(main(), /Science · Science Lab/);
assert.doesNotMatch(main(), /class="trail"/);

for (const invalid of ['{', 'null', '{}', '{"order":[0,0,0]}']) {
  saved = invalid;
  assert.equal(run("restoreSession().order.join('')"), '012');
}
console.log('App startup, review, rejection, approval, undo, restoration and route rendering passed.');

// Review previews must not change the actual decision or leave stale times.
run("state = newSession(); changeSettings(state,presets[1],true); submitReport(state,0,'delay',18); reviewReport(1,'verified')");
run("submitReport(state,0,'lift',4); reportDesk()");
assert.match(element('dialog').innerHTML, /13 min/);
assert.equal(run('state.campus.lift'), true);
assert.equal(run('journey(state.campus,0,0)'), 18);
run("reviewReport(2,'verified')");
assert.equal(run('state.reports[0].status'), 'pending');
assert.equal(run('journey(state.campus,0,0)'), 13);
assert.equal(run("decideReport(state,2,'rejected')"), false);
assert.equal(run("submitReport(state,0,'delay',-1)"), null);
run("reviewReport(1,'rejected'); reviewReport(2,'resolved')");
assert.equal(run('journey(state.campus,0,0)'), 4);
run("submitReport(state,2,'closure',null); reviewReport(3,'verified')");
run("submitReport(state,2,'closure',null); reviewReport(4,'verified'); reviewReport(3,'resolved')");
assert.equal(run('state.campus.closed.includes(2)'), true);
run("reviewReport(4,'resolved'); submitReport(state,0,'blocked',null); reviewReport(5,'verified')");
assert.match(main(), /No accessible route/);
assert.doesNotMatch(main(), /class="trail"/);
run("reviewReport(5,'resolved'); submitReport(state,0,'delay',null); reviewReport(6,'verified')");
assert.match(main(), /Unverified journey/);
assert.doesNotMatch(main(), /class="trail"|null min/);
run("reviewReport(6,'resolved'); submitReport(state,0,'lift',4); reviewReport(7,'verified'); preview(0)");
run("download = content => { recordedCsv = content; }; exportSchedule()");
assert.match(run('recordedCsv'), /Draft,Digital,B,Commons/);
run("actions.approve(); exportSchedule()");
assert.match(run('recordedCsv'), /Current,Digital,B,Commons/);
run("actions.confirm()");
assert.equal(run('state.reports.length'), 0);
assert.match(main(), /North Hall lift outage/);
console.log('Report preview, independent resolution, unavailable routes, CSV and reset passed.');
