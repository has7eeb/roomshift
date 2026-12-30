const modal = $('dialog');

function showDialog(title, body, actions = '') {
  modal.innerHTML = `
    <div class="modalhead">
      <h2 id="dialogTitle">${title}</h2>${iconButton('close', 'x', 'Close')}
    </div>
    <div class="modalbody">${body}</div>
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
  const liftAvailable = selectedClass === 0 && room === 0;
  const group = classes[selectedClass];
  const body = `<p>${group.name} · ${locationName(room)} · ${windowText()}</p>
    <form id="barrier">
      <label>What happened?
        <select name="type">
          ${liftAvailable ? '<option value="lift">Lift out of service</option>' : ''}
          <option value="delay">Journey takes longer</option>
          <option value="closure">Room closed</option>
        </select>
      </label>
      <label id="minutesLabel">Estimated travel time in minutes
        <input name="minutes" type="number" min="1" max="60" value="${liftAvailable ? 13 : state.campus.limit + 3}" required>
      </label>
      <p>Use an example time. Reports go to the staff desk in this tab only. No name or medical information is needed.</p>
    </form>`;

  showDialog('Report a barrier', body, formActions('barrier', 'Send to staff desk'));
  const form = $('#barrier');
  form.onchange = () => {
    const hideTime = form.elements.type.value === 'closure';
    $('#minutesLabel').hidden = hideTime;
    form.elements.minutes.disabled = hideTime;
  };
  form.onsubmit = event => {
    event.preventDefault();
    const type = form.elements.type.value;
    const minutes = form.elements.minutes.valueAsNumber;
    const report = { course: selectedClass, room, type, minutes };
    const message = type === 'closure' ? 'Room closed' :
      (type === 'lift' ? 'Lift outage' : 'Journey delay') + ' · ' + minutes + ' min';
    const updated = withReport(state.campus, report);
    state.campus = updated;
    record('Student report', group.name + ' · ' + rooms[room] + ' · ' + message);
    refresh();
    showDialog('Report added', '<p>The staff desk now shows your report in Activity. No classroom has been changed.</p>',
      button('close', 'Done') + button('staff', 'Open staff desk', 'grid', 'primary'));
  };
}

function editScenario() {
  const options = presets.map((preset, id) => button(
    'preset', `<span><strong>${preset.name}</strong><small>${preset.detail}</small></span>`,
    '', 'preset', `data-id="${id}"`
  )).join('');

  const fields = rooms.map((name, room) => `<div class="capacity">
    <label>${letter(room)} · ${name}<input id="seats${room}" type="number" min="1" max="100" required></label>
    <label class="closed"><input id="closed${room}" type="checkbox" aria-label="Close ${name}">Closed</label>
  </div>`).join('');

  const body = `<p>Presets start a new timetable. Editing the current setup keeps approved rooms and reported times.</p>
    <div class="presetgrid">${options}</div>
    <form id="config">
      <label class="switch"><input id="lift" type="checkbox">North Hall lift working</label>
      <label class="field">Changeover in minutes<input id="limit" type="number" min="2" max="15" required></label>
      <h3>Room capacity</h3><div class="seats">${fields}</div>
      <label class="switch"><input id="clearTimes" type="checkbox">Clear reported journey times</label>
    </form>`;

  showDialog('Scenario settings', body, formActions('config', 'Apply scenario'));
  const form = $('#config');
  let chosen = null;

  form.loadPreset = id => {
    chosen = id;
    const settings = id === null ? state.campus : presets[id];
    $('#lift').checked = settings.lift;
    $('#limit').value = settings.limit;
    $('#clearTimes').checked = id !== null;
    $('#clearTimes').disabled = id !== null;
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
      seats: rooms.map((_, i) => $('#seats' + i).valueAsNumber),
      closed: rooms.flatMap((_, i) => $('#closed' + i).checked ? [i] : []),
      delays: $('#clearTimes').checked ? {} : state.campus.delays
    };
    if (chosen !== null) {
      state.order = originalRooms;
      state.previous = null;
    }
    proposal = null;
    showRooms = false;
    state.campus = settings;
    const description = (settings.lift ? 'Lift working' : 'Lift out') + ' · ' +
      settings.limit + ' min changeover · Seats ' + settings.seats.join(', ') +
      (settings.closed.length ? ' · Closed ' + settings.closed.map(letter).join(', ') : '');
    record(chosen === null ? 'Constraints edited' : presets[chosen].name, description);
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
    (room === 0 ? detail('alert', 'Lift', place.lift ? 'Working' : 'Unavailable') : '') +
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
  const comparison = options.map((plan, i) => {
    const places = plan.order.map((room, id) => classes[id].name + ' ' + letter(room));
    const reason = `${plan.moves} moved · longest trip ${plan.worst} min`;
    if (!plan.moves) return '<p class="reason">Your current timetable already fits.</p>';
    return button('choose', `<span>${places.join(' · ')}<small>${i === 0 ? 'Recommended · ' : ''}${reason}</small></span>`,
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
  showDialog('Room constraints', `<p>${options.length} of ${examined} assignments fit. We prefer fewer moves, then the shortest worst journey, then the lowest total travel time.</p>
    ${comparison || '<h3>No valid move</h3><p>Review closed rooms, seating and travel limits with staff.</p>'}
    <h3>Checks by room</h3>${matrix}`);
}

function activity() {
  const events = state.log.map(item => `<div class="log">
    ${icon('history')}<div><strong>${item.title}</strong><p>${item.note}</p></div><small>${item.time}</small>
  </div>`).join('');
  showDialog('Activity in this tab', events, button('exportLog', 'Export log', 'download', 'primary'));
}

function help() {
  showDialog('Who is RoomShift for?', `<p>RoomShift helps colleges keep students in class when a lift fails, a room closes or a journey takes too long.</p>
    <h3>Students</h3><p>Choose Student view, pick your class and report a barrier. Switch back after staff approve a move to check your room.</p>
    <h3>Timetabling and support staff</h3><p>Review affected classes, compare solutions and approve a change. An empty room can still be too small. The Science class always needs the lab.</p>
    <h3>About this demo</h3><p>Both views share the same browser tab. The map is illustrative. Timings use the longer of the incoming and outgoing trips. If reports disagree, the demo keeps the longer reported time until staff clear it in Scenario.</p>
    <p>No real notices are sent. Staff must verify access and travel times before any real room change.</p>`,
    button('close', 'Got it', '', 'primary'));
}
