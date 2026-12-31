// Keep a proposal separate from the approved timetable. Student view only
// reads the approved version, even if staff were comparing options.
// Participant sessions start from the same example and never read or
// write a shared computer's previous demo session.
const trialMode = window.location?.search === '?trial=1' ||
  document.documentElement?.hasAttribute('data-trial') === true;
const storageKey = 'roomshift-demo-v4';
let storageMessage = '';
let state = restoreSession();
let studentView = trialMode;
let selectedClass = 0;
let proposal = null;
let showRooms = false;
let messageTimer;

function restoreSession() {
  useNetwork(null);
  if (trialMode) return newSession(true);
  try {
    const saved = sessionStorage.getItem(storageKey);
    if (!saved) return newSession();
    const data = JSON.parse(saved);
    if (data?.layout) {
      data.layout = checkedLayout(data.layout);
      useNetwork(data.layout);
    }
    return readSession(JSON.stringify(data));
  } catch {
    useNetwork(null);
    storageMessage = 'The previous demo could not be loaded. A fresh example is open.';
    return newSession();
  }
}

function saveSession() {
  if (trialMode) return;
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(state));
    storageMessage = '';
  } catch {
    // Avoid restoring an outdated timetable after a write failure.
    try { sessionStorage.removeItem(storageKey); } catch { /* Storage can be disabled. */ }
    storageMessage = 'This browser could not save the latest changes. Keep this tab open for the test.';
  }
}

function record(title, note) {
  const time = new Date().toLocaleTimeString('en-GB');
  state.log.unshift({ title, note, time });
  saveSession();
}

function announce(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.className = 'on';
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => toast.className = '', 3000);
}

function refresh(message, focus = 'aside') {
  modal.close();
  render();
  const target = $(focus);
  target?.focus({ preventScroll: true });
  const rect = target?.getBoundingClientRect?.();
  if (rect && (rect.top < 0 || rect.bottom > window.innerHeight)) {
    target.scrollIntoView({ block: focus === 'aside' ? 'start' : 'nearest', inline: 'nearest' });
  }
  if (message) announce(message);
  else if (focus === 'aside' && proposal) announce('Draft ready. No rooms have changed.');
}

function updateSchedule(order, title) {
  if (!planAllowed(state, order)) {
    proposal = null;
    render();
    const problem = pendingReports(state).length ? 'Review outstanding reports first.' :
      'These rooms no longer meet the current requirements.';
    showDialog('Timetable kept', '<p>' + problem + ' No classes have moved.</p>',
      button('close', 'Done', '', 'primary'));
    return;
  }
  const changes = order.flatMap((room, i) => {
    const previous = state.order[i];
    return previous === room ? [] : [classes[i].name + ' ' + letter(previous) + ' → ' + letter(room)];
  });
  state.previous = proposal ? state.order : null;
  state.order = order;
  resetRoute();
  proposal = null;
  record(title, changes.join(' · '));
  refresh(title);
}

function preview(index) {
  if (pendingReports(state).length) return reportDesk();
  proposal = solve(state.campus, state.order).options[index];
  if (!proposal) return;
  resetRoute();
  resetCamera();
  mapState.route = true;
  showRooms = false;
  refresh();
}

function switchView(student) {
  studentView = student;
  mapState.open = false;
  resetRoute();
  proposal = null;
  resetCamera();
  refresh('', student ? '[data-action="student"]' : '[data-action="staff"]');
  window.scrollTo(0, 0);
}

function download(content, name, type = 'text/plain') {
  const anchor = document.createElement('a');
  const url = URL.createObjectURL(new Blob([content], { type }));
  anchor.href = url;
  anchor.download = 'RoomShift-' + name;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1800);
}

function exportSchedule() {
  const order = proposal?.order || state.order;
  const lines = order.map((room, i) => {
    const group = classes[i];
    const issues = conflicts(state.campus, i, room);
    const waiting = waitingForReview(state, i, room);
    const status = waiting ? 'Pending review' : issues.length ? 'At risk' : 'On time';
    const trip = travel(state.campus, i, room);
    const time = waiting ? '' : trip.minutes ?? '';
    return [proposal ? 'Draft' : 'Current', group.name, letter(room), rooms[room], group.size,
      time, state.campus.limit, status, issues.join(' / '),
      waiting ? '' : trip.incoming?.minutes ?? '', waiting ? '' : trip.outgoing?.minutes ?? ''].join(',');
  });
  const header = 'Version,Class,Room,Building,Students,Travel (min),Changeover (min),Status,Issues,Fastest to class (min),Fastest after class (min)';
  download([header, ...lines].join('\r\n'), proposal ? 'proposal.csv' : 'timetable.csv', 'text/csv');
}

function classNotice() {
  const lines = state.order.map((room, i) => classes[i].name + ' · ' + locationName(room));
  showDialog('Updated rooms', `<p>${campusName()} · ${windowText()}</p>
    <div class="reason">${lines.map(line => `<p>${line}</p>`).join('')}</div>
    <p>This is a draft for staff review. No messages have been sent.</p>`,
    button('close', 'Done') + button('export', 'Export CSV', 'download', 'primary'));
}

function toggleLayers(open) {
  $('#layers').hidden = !open;
  $('.layerbtn').setAttribute('aria-expanded', open);
}

function expandMap() {
  mapState.expanded = !mapState.expanded;
  refresh('', '.expand button');
}

const actions = {
  staff: () => switchView(false),
  student: () => switchView(true),
  pick(id) {
    selectedClass = id;
    resetRoute();
    resetCamera();
    refresh('', `[data-action="pick"][data-id="${id}"]`);
  },
  schedule() {
    showRooms = false;
    refresh('', '[data-action="schedule"]');
  },
  rooms() {
    showRooms = true;
    refresh('', '[data-action="rooms"]');
  },
  close: () => modal.close(),
  help,
  guide() {
    guideOpen = !guideOpen;
    renderGuide(affectedClasses(state.campus,state.order),solve(state.campus,state.order),pendingReports(state));
    $('.guideToggle').focus();
  },
  point: pointToAction,
  editor: campusEditor,
  activity,
  report: reportBarrier,
  reports: reportDesk,
  verify: id => reviewReport(id, 'verified'),
  reject: id => reviewReport(id, 'rejected'),
  resolve: id => reviewReport(id, 'resolved'),
  room: inspectRoom,
  class: inspectClass,
  explain,
  settings: editScenario,
  steps: () => showDirections(),
  toClass() {
    const selected = selection(state.order, selectedClass);
    if (selected.issue) return;
    showDirections({ ...selected, path: selected.trip.incoming });
  },
  receipt() {
    const rows = pendingReports(state).filter(r => r.room === state.order[selectedClass] &&
      (r.course === selectedClass || r.type === 'closure' || r.type === 'lift'));
    showDialog('Awaiting staff review', rows.map(r =>
      `<p class="reason">Report #${r.id} · ${reportNames[r.type]} · ${rooms[r.room]}</p>`).join('') +
      '<p>Your room stays the same until staff approve a change. This demo only shares reports in this tab.</p>',
      button('close', 'Done', '', 'primary'));
  },
  toggleMap() {
    mapState.open = !mapState.open;
    refresh('', '.mapToggle');
  },
  paths: editPaths,
  leg(id) {
    mapState.outgoing = Boolean(id);
    mapState.option = 0;
    mapState.route = true;
    resetCamera();
    refresh('', `[data-action="leg"][data-id="${id}"]`);
  },
  path(id) {
    mapState.option = id;
    mapState.route = true;
    resetCamera();
    refresh('', `[data-action="path"][data-id="${id}"]`);
  },
  preset: id => $('#config').loadPreset(id),
  solve: () => preview(0),
  choose: preview,
  cancel() {
    resetRoute();
    proposal = null;
    refresh('Preview cancelled');
  },
  approve() {
    if (!proposal) return;
    updateSchedule(proposal.order, 'Room changes approved');
  },
  undo() {
    if (!state.previous) return;
    if (!planAllowed(state, state.previous)) {
      const reasons = affectedClasses(state.campus, state.previous).map(i =>
        '<p><strong>' + classes[i].name + '</strong> · ' +
        conflicts(state.campus, i, state.previous[i]).join('. ') + '</p>').join('');
      showDialog('Cannot undo this move',
        '<p>The previous timetable would bring back an access issue. Your approved rooms are unchanged.</p>' +
        reasons + '<p>Check Scenario or Reports before trying again.</p>', button('close', 'Done', '', 'primary'));
      return;
    }
    updateSchedule(state.previous, 'Approval undone');
  },
  notice: classNotice,
  export: exportSchedule,
  exportLog() {
    const lines = state.log.map(item => [item.time, item.title, item.note].join(' · '));
    download(lines.join('\n'), 'activity.txt');
  },
  layers: () => toggleLayers($('#layers').hidden),
  full: expandMap,
  plus: () => changeZoom(0.25),
  minus: () => changeZoom(-0.25),
  pan: panMap,
  centre() {
    resetCamera();
    $('#live').textContent = 'Map centred at 100%';
  },
  reset() {
    if (state.layout) {
      showDialog('Return to the demo?', '<p>This removes the custom map, reports and changes in this tab. Save a copy in Build a campus before resetting if you need it again.</p>', button('close', 'Cancel') + button('confirm', 'Return to demo', 'history', 'primary'));
      return;
    }
    if (trialMode) {
      showDialog('Start a new session?', '<p>This clears the current reports and room changes. The next person will start in Digital with the lift working.</p>',
        button('close', 'Cancel') + button('confirm', 'Start fresh', 'history', 'primary'));
      return;
    }
    showDialog('Reset the demo?', '<p>Clear this tab’s activity, reports and room changes and restore the original lift outage.</p>',
      button('close', 'Cancel') + button('confirm', 'Reset demo', 'history', 'primary'));
  },
  confirm() {
    useNetwork(null);
    state = newSession(trialMode);
    mapState.expanded = false;
    $('#live').textContent = '';
    selectedClass = 0;
    showRooms = false;
    mapState.labels = mapState.route = true;
    saveSession();
    switchView(trialMode);
    announce(trialMode ? 'Ready for the next participant' : 'Demo reset');
  }
};

document.addEventListener('click', event => {
  if (!event.target.closest('.maptools')) toggleLayers(false);
  const control = event.target.closest('[data-action]');
  if (!control) return;
  actions[control.dataset.action](Number(control.dataset.id));
  if (['pick', 'path', 'leg', 'toggleMap'].includes(control.dataset.action)) describeSelection();
});

function describeSelection() {
  const { path, course, issue } = selection(proposal?.order || state.order, mapState.focus);
  const description = path ? endpoint(path.start) + ' to ' + endpoint(path.end) + ', ' +
    path.minutes + ' minutes via ' + routeName(path, path) : issue;
  $('#live').textContent = classes[course].name + '. ' + description;
}

document.addEventListener('change', event => {
  const key = event.target.id;
  if (key === 'mapClass') {
    resetRoute();
    mapState.course = Number(event.target.value);
    mapState.route = true;
    resetCamera();
    refresh('', '#mapClass');
    describeSelection();
    return;
  }
  if (key !== 'route' && key !== 'labels') return;
  mapState[key] = event.target.checked;
  render();
  toggleLayers(true);
  $('#' + key).focus();
});

document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || modal.open) return;
  if (!$('#layers').hidden) {
    toggleLayers(false);
    $('.layerbtn').focus();
  } else if (mapState.expanded) expandMap();
});

// Shared devices can restore the last page from the browser's back cache.
window.addEventListener('pageshow', event => {
  if (trialMode && event.persisted) actions.confirm();
});

$('.help').innerHTML = icon('help');
render();
