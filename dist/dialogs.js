const modal = $('dialog');

function showDialog(title, body, actions = '') {
  modal.innerHTML = `
    <div class="modalhead">
      <h2 id="dialogTitle">${title}</h2>${iconButton('close', 'x', 'Close')}
    </div>
    <div class="modalbody">${dialogHint(title)}${body}</div>
    ${actions ? `<div class="modalfoot">${actions}</div>` : ''}`;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  $('#dialogTitle').tabIndex = -1;
  $('#dialogTitle').focus({ preventScroll: true });
}

function formActions(id, label) {
  return button('close', 'Cancel') + `<button class="primary" type="submit" form="${id}">${label}</button>`;
}

function reportBarrier() {
  const room = state.order[selectedClass];
  const types = Object.keys(reportNames).filter(t => t !== 'lift' || room === northHall);
  const names = { ...reportNames, blocked: 'I can’t reach this room' };
  const options = types.map(type => `<label class="barrierOption">
    <input type="radio" name="type" value="${type}" required>${names[type]}</label>`).join('');
  const body = `<p>${classes[selectedClass].name} · ${locationName(room)} · ${windowText()}</p>
    <form id="barrier">
      <fieldset><legend>What happened?</legend>${options}</fieldset>
      <div id="minutesLabel">
        <label for="estimate">How long does the trip take?</label>
        <input id="estimate" name="minutes" type="number" inputmode="numeric" min="1" max="60" placeholder="Minutes (optional)">
        <label class="unknown"><input name="unknown" type="checkbox">I don’t know the time</label>
      </div>
      <p>Use example details only. This goes to the demo staff desk in this tab.</p>
    </form>`;

  showDialog('Report a barrier', body, formActions('barrier', 'Send to staff desk'));
  const form = $('#barrier');
  function updateFields() {
    const hide = !['lift', 'delay'].includes(form.elements.type.value);
    $('#minutesLabel').hidden = hide;
    form.elements.minutes.disabled = hide || form.elements.unknown.checked;
  }
  form.onchange = updateFields;
  updateFields();
  form.onsubmit = event => {
    event.preventDefault();
    const field = form.elements.minutes;
    const minutes = field.disabled || field.value === '' ? null : field.valueAsNumber;
    const report = submitReport(state, selectedClass, form.elements.type.value, minutes);
    if (!report) return;
    proposal = null;
    resetRoute();
    record('Report received', reportSummary(report));
    refresh();
    showDialog('Awaiting staff review',
      '<p>Your classroom has not changed. Check with staff before travelling. This report stays in the demo.</p>',
      button('close', 'Done') + button('staff', 'Open staff desk', 'grid', 'primary'));
  };
}

function reportSummary(r) {
  const estimate = r.minutes === null ? '' : ' · ' + r.minutes + ' min reported';
  return `#${r.id} · ${classes[r.course].name} · ${rooms[r.room]} · ${reportNames[r.type]}${estimate}`;
}

function reportCard(r) {
  const attrs = `data-id="${r.id}" aria-describedby="report-${r.id}"`;
  const controls = [];
  if (r.status === 'pending') {
    controls.push(button('reject', 'Reject', '', 'plain', attrs), button('verify', 'Verify', 'check', 'primary', attrs));
  } else if (r.status === 'verified') {
    controls.push(button('resolve', 'Resolve', 'check', 'plain', attrs));
  }
  const { campus, recheck } = r.status === 'pending' ? previewReport(state, r) : state;
  const after = journey(campus, r.course, r.room);
  let consequence = after === null ? 'Travel unavailable or unknown' : 'Journey after verification · ' + after + ' min';
  if (r.type === 'closure') consequence = 'This room will be unavailable for every class.';
  if (r.type === 'blocked') consequence = 'This class will need an alternative room.';
  if (r.type === 'lift') consequence += campus.paths?.includes('ramp') ?
    '. The ramp is closed too.' : '. Step-free access depends on the ramp.';
  if (recheck) consequence += ' Review the earlier travel estimate again.';
  if (r.minutes !== null && after > r.minutes) consequence += ' The longer time takes priority.';
  const presetRestriction = (r.type === 'lift' && !state.settings.lift) ||
    (r.type === 'closure' && state.settings.closed.includes(r.room));
  return `<article class="incident">
    <div>${pill(reportStates[r.status], r.status === 'pending' ? 'waiting' : '')}
      <small>Report #${r.id}</small></div>
    <div id="report-${r.id}" class="reportIdentity">
      <h3>${reportNames[r.type]}</h3>
      <p>${classes[r.course].name} · ${locationName(r.room)}</p>
    </div>
    ${['delay','lift'].includes(r.type) ? `<p>Student estimate · ${r.minutes === null ? 'Unknown' : r.minutes + ' min'}</p>` : ''}
    ${r.status === 'pending' ? `<p class="effect">${consequence}</p>` : ''}
    ${r.status === 'verified' && presetRestriction ? '<p>This restriction also exists in Scenario. Resolving this report alone will not remove it.</p>' : ''}
    ${controls.length ? `<div class="incident-actions">${controls.join('')}</div>` : ''}
  </article>`;
}

function reportDesk() {
  const recent = [...state.reports].reverse();
  const open = recent.filter(r => ['pending','verified'].includes(r.status));
  const closed = recent.filter(r => ['resolved','rejected'].includes(r.status));
  open.sort((a,b) => Number(b.status === 'pending') - Number(a.status === 'pending'));
  const intro = open.length
    ? 'Verify a barrier to apply it. Resolve it when cleared. Room changes still need separate approval.'
    : 'No open student reports. Scenario settings apply independently.';
  showDialog('Student reports', `<p>${intro}</p>${open.map(reportCard).join('')}
    ${closed.length ? `<details><summary>Report history (${closed.length})</summary>${closed.map(reportCard).join('')}</details>` : ''}`,
    button('close', 'Back to staff desk', '', 'primary'));
}

function reviewReport(id, status) {
  const reopened = decideReport(state, id, status);
  if (!reopened) return;
  proposal = null;
  const report = state.reports.find(r => r.id === id);
  resetRoute();
  record(reportStates[status], reportSummary(report));
  recordRechecks(reopened);
  refresh('Report #' + id + ' · ' + reportStates[status]);
}

function recordRechecks(reopened) {
  for (const r of reopened) record('Route changed · check again', reportSummary(r));
}

function editScenario() {
  const options = state.layout ? '<p>Custom campus · Edit the current values below. Reset the demo to use the fictional presets.</p>' : presets.map((preset, id) => button(
    'preset', `<span><strong>${preset.name}</strong><small>${preset.detail}</small></span>`,
    '', 'preset', `data-id="${id}"`
  )).join('');

  const fields = rooms.map((name, room) => `<div class="capacity">
    <label>${letter(room)} · ${name}<input id="seats${room}" type="number" min="1" max="100" required></label>
    <label class="closed"><input id="closed${room}" type="checkbox" aria-label="Close ${name}">Closed</label>
  </div>`).join('');

  const body = `<p>Presets reset rooms and reports. These settings describe the campus before verified reports. Use Reports to resolve a verified barrier.</p>
    <div class="presetgrid">${options}</div>
    <form id="config">
      <label class="switch"><input id="lift" type="checkbox">${rooms[0]} lift working</label>
      <label class="field">Changeover in minutes<input id="limit" type="number" min="2" max="15" required></label>
      <p id="closedPaths"></p>
      <h3>Room capacity</h3><div class="seats">${fields}</div>

    </form>`;

  showDialog('Scenario settings', body, formActions('config', 'Apply scenario'));
  const form = $('#config');
  let chosen = null;

  form.loadPreset = id => {
    chosen = id;
    const settings = id === null ? state.settings : presets[id];
    $('#lift').checked = settings.lift;
    const blocked = editablePaths.filter(edge => settings.paths?.includes(edge.id));
    $('#closedPaths').textContent = blocked.length ? 'Closed paths · ' + blocked.map(edge => edge.name).join(', ') : '';
    $('#limit').value = settings.limit;
    rooms.forEach((_, room) => {
      $('#seats' + room).value = settings.seats[room];
      $('#closed' + room).checked = settings.closed.includes(room);
    });
    modal.querySelectorAll('.preset').forEach((element, index) => {
      element.setAttribute('aria-pressed', id === index);
    });
  };
  form.loadPreset(null);
  form.onsubmit = event => {
    event.preventDefault();
    const settings = {
      limit: $('#limit').valueAsNumber,
      lift: $('#lift').checked,
      paths: (chosen === null ? state.settings : presets[chosen]).paths || [],
      seats: rooms.map((_, i) => $('#seats' + i).valueAsNumber),
      closed: rooms.flatMap((_, i) => $('#closed' + i).checked ? [i] : [])
    };
    const reopened = changeSettings(state, settings, chosen !== null);
    if (!reopened) return;
    recordRechecks(reopened);
    proposal = null;
    showRooms = false;
    const description = (settings.lift ? 'Lift working' : 'Lift out') + ' · ' +
      settings.limit + ' min changeover · Seats ' + settings.seats.join(', ') +
      (settings.closed.length ? ' · Closed ' + settings.closed.map(letter).join(', ') : '') +
      (settings.paths.length ? ' · Paths closed · ' + editablePaths.filter(edge =>
        settings.paths.includes(edge.id)).map(edge => edge.name).join(', ') : '');
    record(chosen === null ? 'Constraints edited' : presets[chosen].name, description);
    resetRoute();
    resetCamera();
    refresh('Scenario updated');
  };
}

function inspectRoom(room) {
  const place = state.campus;
  const course = (proposal?.order || state.order).indexOf(room);
  const facilities = ['Upper floor', 'Ground floor', 'Fitted lab', 'Ground floor'];
  const body = detail('people', 'Seats', place.seats[room]) +
    detail('calendar', proposal ? 'Proposed class' : 'Class', course < 0 ? 'Unassigned' : classes[course].name) +
    detail('building', 'Facilities', facilities[room]) +
    (room === northHall ? detail('alert', 'Lift', place.lift ? 'Working' : 'Unavailable') : '') +
    (place.closed.includes(room) ? pill('Room closed', 'danger') : '') +
    '<h3>Estimated journeys</h3>' + classes.map((group, i) => detail(group.icon, group.name, duration(i, room))).join('');
  showDialog(locationName(room), body, studentView ? button('close', 'Done') : button('explain', 'All constraints', 'list', 'primary'));
}

function inspectClass(course) {
  const group = classes[course];
  const room = (proposal?.order || state.order)[course];
  const body = `<p>${group.needs} · ${group.size} students</p>` + rooms.map((_, id) => {
    const reasons = conflicts(state.campus, course, id);
    return `<div class="reason">
      <strong>${locationName(id)} ${room === id ? (proposal ? '· Proposed' : '· Current') : ''}</strong>
      <p>${duration(course, id)} · ${reasons.join('. ') || 'Meets class requirements'}</p>
    </div>`;
  }).join('');
  showDialog(group.name, body, button('close', 'Done', '', 'primary'));
}

function explain() {
  const { options, examined } = solve(state.campus, state.order);
  const best = options[0];
  function ranking(plan, index) {
    if (index === 0) return options.length === 1 ? 'Only valid plan' : 'Recommended';
    if (plan.moves !== best.moves) return 'Moves more classes';
    if (plan.worst !== best.worst) return 'Longer maximum trip';
    if (plan.total !== best.total) return 'Higher total travel time';
    return 'Equal score';
  }
  const comparison = pendingReports(state).length ? button('reports', 'Review reports first', 'list', 'plain') : options.map((plan, i) => {
    const places = plan.order.map((room, id) => classes[id].name + ' ' + letter(room));
    const reason = `${studentsMoving(plan)} students move · longest trip ${plan.worst} min · total ${plan.total} min`;
    if (!plan.moves) return '<p class="reason">Your current timetable already fits.</p>';
    return button('choose', `<span><b>${ranking(plan, i)}</b><strong>${places.join(' · ')}</strong><small>${reason}</small></span>`,
      'right', 'choice', `data-id="${i}"`);
  }).join('');
  const matrix = rooms.map((_, room) => {
    const rows = classes.map((group, course) => {
      const reasons = conflicts(state.campus, course, room);
      const note = reasons.length ? reasons.join('. ') : duration(course, room) + ', fits';
      return `<div class="${reasons.length ? 'fail' : 'pass'}">
        ${icon(reasons.length ? 'x' : 'check')}<span>${group.name} · ${note}</span>
      </div>`;
    }).join('');
    return `<div class="reason"><strong>${locationName(room)} · ${state.campus.seats[room]} seats</strong>${rows}</div>`;
  }).join('');
  showDialog('Room constraints', `<p>${options.length} of ${examined} assignments fit. We prioritise fewer class moves, then a shorter maximum trip. To break a tie we add each class’s longer trip and prefer the lower total.</p>
    ${comparison || '<h3>No valid move</h3><p>' + bottleneck(state.campus) + '</p>'}
    <h3>Checks by room</h3>${matrix}`);
}

function escapeText(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function activity() {
  const events = state.log.map(item => `<div class="log">
    ${icon('history')}<div><strong>${escapeText(item.title)}</strong><p>${escapeText(item.note)}</p></div><small>${escapeText(item.time)}</small>
  </div>`).join('');
  showDialog('Activity in this tab', events, button('exportLog', 'Export log', 'download', 'primary'));
}

function help() {
  showDialog('Who is RoomShift for?', `<p>RoomShift helps colleges keep students in class when a lift fails, a room closes or a journey takes too long.</p>
    <h3>Students</h3><p>Choose Student view, pick your class and report a barrier. Switch back after staff approve a move to check your room.</p>
    <h3>Timetabling and support staff</h3><p>In Reports, verify or reject each student report. Compare room changes and approve a move. Resolve reports when the problem is fixed. An empty room can still be too small. The Science class always needs the lab.</p>
    <h3>About this demo</h3><p>Both views share the same browser tab. The map is illustrative. Timings use the longer of the incoming and outgoing trips. A verified estimate can extend a known trip. It cannot shorten it. A delay without an estimate leaves the trip unverified. Drag the map, use the arrow keys to pan, or double-click to zoom. Choose Build a campus in Staff desk to simulate a different school. Press Home to reset the map. The map compares the fastest paths before and after class. Choose Directions for each step. Use Paths to block a walkway or Scenario to change lift access. The search skips stairs for Digital and rules out a room if either trip is impossible.</p>
    <p>No real notices are sent. Staff must verify access and travel times before any real room change.</p>`,
    button('close', 'Got it', '', 'primary'));
}
