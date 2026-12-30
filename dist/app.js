// Keep a proposal separate from the approved timetable. Student view only
// reads the approved version, even if staff were comparing options.
const storageKey = 'roomshift-demo-v2';
let state = restoreSession();
let studentView = false;
let selectedClass = 0;
let proposal = null;
let showRooms = false;
let messageTimer;

function newSession() {
  return {
    campus: presets[0],
    order: originalRooms,
    previous: null,
    log: [{ title: 'Simulation started', note: 'North Hall lift outage', time: 'Start' }]
  };
}

function restoreSession() {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey)) || newSession();
  } catch {
    return newSession();
  }
}

function saveSession() {
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Some browsers disable storage for local files. Keep the in-memory demo usable.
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
  $(focus)?.focus({ preventScroll: true });
  if (message) announce(message);
}

function updateSchedule(order, title) {
  const changes = order.flatMap((room, i) => {
    const previous = state.order[i];
    return previous === room ? [] : [classes[i].name + ' ' + letter(previous) + ' → ' + letter(room)];
  });
  state.previous = proposal ? state.order : null;
  state.order = order;
  proposal = null;
  record(title, changes.join(' · '));
  refresh(title);
}

function preview(index) {
  proposal = solve(state.campus, state.order).options[index];
  if (!proposal) return;
  resetCamera();
  mapState.route = true;
  showRooms = false;
  refresh();
}

function switchView(student) {
  studentView = student;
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
    const issue = conflicts(state.campus, i, room).length;
    return [group.name, letter(room), rooms[room], group.size, journey(state.campus, i, room),
      state.campus.limit, issue ? 'At risk' : 'On time'].join(',');
  });
  const header = 'Class,Room,Building,Students,Travel (min),Changeover (min),Status';
  download([header, ...lines].join('\r\n'), proposal ? 'proposal.csv' : 'timetable.csv', 'text/csv');
}

function classNotice() {
  const lines = state.order.map((room, i) => classes[i].name + ' · ' + locationName(room));
  showDialog('Updated rooms', `<p>Harbour College · ${windowText()}</p>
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
  activity,
  report: reportBarrier,
  room: inspectRoom,
  class: inspectClass,
  explain,
  settings: editScenario,
  preset: id => $('#config').loadPreset(id),
  solve: () => preview(0),
  choose: preview,
  cancel() {
    proposal = null;
    refresh('Preview cancelled');
  },
  approve() {
    if (!proposal || affectedClasses(state.campus, proposal.order).length) return;
    updateSchedule(proposal.order, 'Room changes approved');
  },
  undo() {
    if (state.previous) updateSchedule(state.previous, 'Approval undone');
  },
  notice: classNotice,
  export: exportSchedule,
  exportLog() {
    const lines = state.log.map(item => [item.time, item.title, item.note].join(' · '));
    download(lines.join('\n'), 'activity.txt');
  },
  layers: () => toggleLayers($('#layers').hidden),
  full: expandMap,
  plus() {
    mapState.zoom = Math.min(2.5, mapState.zoom + 0.25);
    positionMap();
  },
  minus() {
    mapState.zoom = Math.max(1, mapState.zoom - 0.25);
    positionMap();
  },
  centre: resetCamera,
  reset() {
    showDialog('Reset the demo?', '<p>Clear this tab’s activity, reports and room changes and restore the original lift outage.</p>',
      button('close', 'Cancel') + button('confirm', 'Reset demo', 'history', 'primary'));
  },
  confirm() {
    state = newSession();
    selectedClass = 0;
    showRooms = false;
    mapState.labels = mapState.route = true;
    saveSession();
    switchView(false);
    announce('Demo reset');
  }
};

document.addEventListener('click', event => {
  if (!event.target.closest('.maptools')) toggleLayers(false);
  const control = event.target.closest('[data-action]');
  if (control) actions[control.dataset.action](Number(control.dataset.id));
});

document.addEventListener('change', event => {
  const key = event.target.id;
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

$('.help').innerHTML = icon('help');
render();
