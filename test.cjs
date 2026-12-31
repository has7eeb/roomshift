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

// Independently enumerate all simple paths on the small demo graph. This
// cross-checks Dijkstra, parallel connectors and the runner-up, including ties.
const { classes, travel } = require('./dist/solver.js');
const { route, links, nodes, roomIds } = require('./dist/routes.js');
assert.equal(new Set(links.map(edge => edge.id)).size, links.length);
for (const edge of links) {
  assert.ok(Number.isFinite(edge.minutes) && edge.minutes > 0);
  assert.equal(nodes[edge.from].floor !== nodes[edge.to].floor, edge.kind !== 'path');
}
function allPaths(start, end, group, campus) {
  const paths = [];
  function visit(id, seen, used, minutes) {
    if (id === end) {
      paths.push({ key: used.join('/'), minutes });
      return;
    }
    if (seen.length && roomIds.includes(id)) return;
    for (const edge of links) {
      if (edge.from !== id && edge.to !== id) continue;
      if (campus.paths.includes(edge.id) || (!campus.lift && edge.kind === 'lift')) continue;
      if (group.stepFree && edge.kind === 'stairs') continue;
      const to = id === edge.from ? edge.to : edge.from;
      if (!seen.includes(to)) visit(to, [...seen, id], [...used, edge.id], minutes + edge.minutes);
    }
  }
  visit(start, [], [], 0);
  return paths.sort((a, b) => a.minutes - b.minutes);
}

const ids = links.filter(edge => edge.kind !== 'lift').map(edge => edge.id);
const closures = [[], ids];
ids.forEach((id, i) => {
  closures.push([id]);
  for (const other of ids.slice(i + 1)) closures.push([id, other]);
});
let checks = 0;
for (const lift of [true, false]) {
  for (const paths of closures) {
    const campus = { ...normal, lift, paths };
    const times = classes.map((group, i) => roomIds.map((room, r) => {
      const legs = [false, true].map(outgoing => {
        const start = outgoing ? room : group.before;
        const end = outgoing ? group.after : room;
        const expected = allPaths(start, end, group, campus);
        const actual = route(campus, group, r, outgoing, true);
        assert.deepEqual(actual.slice(0, 2).map(p => p.minutes), expected.slice(0, 2).map(p => p.minutes));
        assert.deepEqual(route(campus, group, r, outgoing)[0], actual[0]);
        const unique = new Set();
        for (const path of actual) {
          const key = path.steps.map(step => step.edge.id).join('/');
          assert.ok(!unique.has(key));
          unique.add(key);
          assert.ok(expected.some(p => p.key === key && p.minutes === path.minutes));
          let at = start;
          for (const step of path.steps) {
            assert.equal(at, step.from);
            assert.ok([step.edge.from, step.edge.to].includes(step.to));
            at = step.to;
          }
          assert.equal(at, end);
        }
        checks++;
        return expected[0]?.minutes ?? Infinity;
      });
      const worst = Math.max(...legs);
      assert.equal(journey(campus, i, r), Number.isFinite(worst) ? worst : null);
      return worst;
    }));
    // For the default seats, only ABC and BAC can ever qualify.
    const valid = [[0,1,2], [1,0,2]].filter(order => order.every((r, i) => times[i][r] <= 5));
    assert.deepEqual(solve(campus).options.map(option => option.order), valid);
  }
}
console.log(checks + ' route comparisons passed, including all single and paired path closures with both lift states.');

const isolated = { ...normal, paths: ['southWest', 'arcade'] };
assert.ok(route(isolated, classes[0], 0)[0]);
assert.equal(travel(isolated, 0, 0).issue, 'No step-free route after class');
checkScenario(isolated, 0);
checkScenario({ ...outage, paths: ['stairs'] }, 0);
checkScenario({ ...outage, paths: ['ramp'] }, 1, [1,0,2]);
const noArcade = { ...normal, paths: ['arcade'], limit: 5 };
const borderline = travel(noArcade, 0, 0);
assert.equal(borderline.incoming.minutes, 5);
assert.equal(borderline.outgoing.minutes, 6);
checkScenario(noArcade, 1, [1,0,2]);
checkScenario({ ...noArcade, limit: 6 }, 2, [0,1,2]);
assert.equal(validSettings({ ...normal, paths: ['missing'] }), false);
assert.equal(validSettings({ ...normal, paths: ['lift'] }), false);
assert.equal(validSettings({ ...normal, paths: 'stairs' }), false);
assert.equal(journey({ ...normal, paths: ['ramp'], lift: false, delays: {'0-0': 1} }, 0, 0), null);

run("actions.confirm(); actions.settings(); $('#config').loadPreset(1)");
run("$('#limit').valueAsNumber=5; presets[1].seats.forEach((v,i)=>$('#seats'+i).valueAsNumber=v); $('#config').onsubmit({preventDefault(){}})");
assert.match(main(), /North Hall lift/);
const line = () => main().match(/<path d="([^"]+)"[^>]+class="trail"/)?.[1];
const direct = line();
run('actions.path(2); actions.steps()');
assert.notEqual(line(), direct);
assert.match(element('dialog').innerHTML, /Garden ramp/);
assert.match(element('dialog').innerHTML, /Level 1/);
assert.equal(run('journey(state.campus,0,0)'), 4);
run('actions.leg(1); actions.steps()');
assert.match(main(), /North Hall \(L1\) → Media centre/);
assert.match(element('dialog').innerHTML, /Ground floor/);
assert.ok(line().startsWith('M560 182'));
run("actions.paths(); $('#block-ramp').checked=true; $('#paths').onsubmit({preventDefault(){}})");
assert.equal(run('state.settings.paths.join()'), 'ramp');
assert.equal(line(), direct);
run("submitReport(state,0,'lift',null); reviewReport(1,'verified')");
assert.equal(line(), undefined);
assert.match(main(), /No step-free route/);
run('actions.solve(); mapState.course=1; render()');
assert.match(main(), /North stairs/);
run("actions.paths(); $('#block-stairs').checked=true; $('#paths').onsubmit({preventDefault(){}})");
assert.equal(run('proposal'), null);
assert.equal(run('restoreSession().settings.paths.length'), 2);
assert.match(main(), /No valid move/);
run("actions.confirm(); submitReport(state,0,'delay',18); reviewReport(1,'verified')");
run("changeSettings(state,{...presets[0],paths:['studio']},false)");
assert.equal(run('state.reports[0].status'), 'verified');
run("changeSettings(state,{...presets[0],paths:['arcade']},false); render()");
assert.equal(run('state.reports[0].status'), 'pending');
assert.equal(line(), undefined);
assert.equal(run('journey(state.campus,0,0)'), 15);
console.log('Leg selection, alternatives, route rechecks, closures, draft cancellation and saved settings passed.');

// The decision comes first in keyboard order. Check that the preview counts
// everyone who moves and never changes the student room before approval.
run('actions.confirm()');
assert.ok(main().indexOf('Room decisions') < main().indexOf('id="map"'));
assert.match(main(), /−10 min/);
assert.match(main(), /\+2 min/);
run('actions.solve()');
assert.match(main(), /52 students would change rooms/);
assert.match(main(), /28 of 28 seats · 1 min spare/);
assert.match(main(), /Keep Science Lab/);
run('actions.student()');
assert.match(main(), /Digital · Room A/);
assert.match(main(), /The lift is out/);
assert.doesNotMatch(main(), /Directions to class/);
assert.match(main(), /Show campus map/);
run('actions.toggleMap()');
assert.match(main(), /Hide campus map/);
run("submitReport(state,0,'lift',null); render(); actions.receipt()");
assert.match(main(), /View report status/);
assert.match(element('dialog').innerHTML, /Report #1/);
run('actions.staff()');
assert.match(main(), /Reported time · Unknown/);
assert.doesNotMatch(main(), /Review room changes/);
run("reviewReport(1,'verified'); actions.solve(); actions.approve(); actions.student()");
assert.match(main(), /Digital · Room B/);
assert.match(main(), /Room updated/);
assert.match(main(), /Directions to class/);
run('actions.leg(1); actions.toClass()');
assert.match(element('dialog').innerHTML, /South entrance → Commons/);
run('actions.staff(); changeSettings(state,presets[2],true); actions.solve(); actions.explain()');
assert.match(main(), /24 students would change rooms/);
assert.match(element('dialog').innerHTML, /Moves more classes/);
run("actions.confirm(); changeZoom(0.5); panMap(2)");
assert.ok(run('mapState.x') < 0);
run("actions.centre()");
assert.equal(run('mapState.x'), 0);
assert.equal(run('mapState.zoom'), 1);
console.log('Decision order, room comparison, draft isolation, report status, directions and map controls passed.');

// A failed write must be visible after the toast fades. If possible remove
// the outdated snapshot so a reload cannot silently undo the latest approval.
run('actions.confirm()');
const storage = browser.sessionStorage;
browser.sessionStorage = {
  getItem() { return saved; },
  setItem() { throw new Error('Quota exceeded'); },
  removeItem() { saved = undefined; }
};
run('actions.solve(); actions.approve()');
assert.equal(run("state.order.join('')"), '102');
assert.equal(saved, undefined);
assert.match(element('#storage').textContent, /could not save/);
browser.sessionStorage = {
  getItem() { throw new Error('Storage blocked'); },
  setItem() { throw new Error('Storage blocked'); },
  removeItem() { throw new Error('Storage blocked'); }
};
run('state = restoreSession(); actions.confirm()');
assert.match(element('#storage').textContent, /could not save/);
browser.sessionStorage = storage;
run('actions.confirm()');
assert.equal(element('#storage').textContent, '');

// A later room closure must supersede an approved move. It must not expose
// the old route through the map, directions, the timetable or the CSV.
run("actions.solve(); actions.approve(); actions.student(); submitReport(state,0,'closure',null); render()");
assert.doesNotMatch(main(), /class="trail"|Directions to class/);
run('exportSchedule()');
assert.match(run('recordedCsv'), /Digital,B,Commons,24,,5,Pending review,,,/);
run("actions.staff(); reviewReport(1,'verified'); actions.student()");
assert.match(main(), /Room closed/);
assert.doesNotMatch(main(), /class="trail"|Directions to class/);
run("actions.staff(); reviewReport(1,'resolved'); actions.student()");
assert.match(main(), /Directions to class/);
run("actions.staff(); actions.confirm(); actions.solve(); state=restoreSession(); proposal=null; render()");
assert.equal(run("state.order.join('')"), '012');
assert.doesNotMatch(main(), /Draft · Awaiting approval/);
console.log('Blocked storage, failed writes, pending exports, post-approval closures and draft reload passed.');

// A practice tab must never pick up another participant's state.
const previous = saved;
const trialTab = vm.createContext({
  document: browser.document,
  window: { addEventListener() {}, scrollTo() {}, location: { search: '?trial=1' } },
  sessionStorage: {
    getItem: () => assert.fail('Trial read a saved demo'),
    setItem: () => assert.fail('Trial wrote to demo storage')
  },
  setTimeout() {}, clearTimeout() {}
});
for (const [, file] of html.matchAll(/<script defer src="([\w.-]+\.js)/g)) {
  vm.runInContext(fs.readFileSync(__dirname + '/dist/' + file, 'utf8'), trialTab, { filename: file });
}
const trial = code => vm.runInContext(code, trialTab);
assert.equal(trial('studentView && state.campus.lift && trialMode'), true);
assert.match(main(), /Room confirmed/);
trial("submitReport(state,0,'lift',null); actions.staff(); reviewReport(1,'verified'); actions.solve(); actions.approve(); actions.student()");
assert.match(main(), /Digital · Room B/);
trial('actions.pick(2); actions.confirm()');
assert.equal(trial("state.order.join('')"), '012');
assert.equal(trial('state.reports.length'), 0);
assert.equal(trial('state.log.length'), 1);
assert.equal(trial('selectedClass'), 0);
assert.match(main(), /Digital · Room A/);
assert.equal(saved, previous);
console.log('Isolated practice sessions and participant reset passed.');

// The editor uses the same journey engine. Drawing coordinates never set cost.
run("actions.confirm(); const school = newLayout(); school.places.A.name='Oak Hall'; school.places.A.x=600");
run("applyCampus(school, presets[1])");
assert.equal(run('journey(state.campus,0,0)'),4);
assert.match(main(), /Oak Hall/);
assert.doesNotMatch(main(), /North Hall/);
run("school.times.lift=4;applyCampus(school,presets[1])");
assert.equal(run('journey(state.campus,0,0)'),7);
run("school.walks.push({from:'south',to:'lobby',minutes:1});applyCampus(school,presets[1])");
assert.equal(run('travel(state.campus,0,0).incoming.minutes'),5);
assert.equal(run('travel(state.campus,0,0).outgoing.minutes'),6);
run("state=restoreSession();render()");
assert.equal(run("routing.nodes.A.name"),"Oak Hall");
assert.equal(run('travel(state.campus,0,0).incoming.minutes'),5);
assert.equal(run("editablePaths.at(-1).id"),"walk0");
run("const backup=JSON.stringify(editorPackage(school,state.settings));const reopenedMap=parseCampus(backup);applyCampus(reopenedMap.layout,reopenedMap.settings);");
assert.equal(run('travel(state.campus,0,0).incoming.minutes'),5);
assert.throws(() => run("checkedLayout({...school, name:'<img>'})"));
assert.throws(() => run("checkedLayout({...school,walks:[{from:'south',to:'A',minutes:1}]})"));
assert.throws(() => run("checkedLayout({...school,times:{...school.times,stairs:0}})"));
assert.throws(() => run("checkedLayout({...school,walks:[...school.walks,...school.walks]})"));
assert.throws(() => run("parseCampus('null')"));
assert.throws(() => run("checkedLayout({...school,places:{...school.places,B:school.places.A}})"));
run('actions.confirm()');
assert.equal(run('journey(state.campus,0,0)'),13);
assert.equal(run('routing.nodes.A.name'),'North Hall');
assert.equal(run("editablePaths.some(e=>e.id==='walk0')"),false);
assert.match(element('#coach').innerHTML,/Compare the rooms/);
run("actions.solve()");
assert.match(element('#coach').innerHTML,/Check both journeys/);
run("actions.approve();actions.student()");
assert.match(element('#coach').innerHTML,/Find your new room/);
console.log('Map validation, path costs, shortcuts, restore, reset and guide transitions passed.');
