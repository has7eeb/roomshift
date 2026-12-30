const letter = room => 'ABCD'[room];
const locationName = room => letter(room) + ' · ' + rooms[room];
function duration(course, room) {
  if (state.campus.closed.includes(room)) return 'Closed';
  if (state.campus.blocked.includes(course + '-' + room)) return 'No route';
  const { minutes, issue } = travel(state.campus, course, room);
  if (issue?.startsWith('No ')) return 'No route';
  return minutes === null ? 'Unknown' : minutes + ' min';
}
const windowText = () => '10:00–10:' + String(state.campus.limit).padStart(2, '0');
const pill = (text, tone = '') => `<span class="pill ${tone}">${text}</span>`;
const roomBadge = room => `<span class="letter">${letter(room)}</span>${rooms[room]}`;

function button(action, text, symbol = '', style = 'plain', attrs = '') {
  return `<button data-action="${action}" class="${style}" ${attrs}>${symbol ? icon(symbol) : ''}${text}</button>`;
}

function iconButton(action, symbol, label) {
  return button(action, '', symbol, 'icon', `aria-label="${label}" title="${label}"`);
}

function detail(symbol, text, value) {
  return `<div class="stat">${icon(symbol)}<span>${text}</span><strong>${value}</strong></div>`;
}

function roleSwitch() {
  return button('staff', 'Staff desk', 'grid', 'view', `aria-pressed="${!studentView}"`) +
    button('student', 'Student view', 'book', 'view', `aria-pressed="${studentView}"`);
}

function heading() {
  const copy = studentView
    ? 'Check your next room and report anything that stops you getting there.'
    : 'For timetabling and support staff managing classroom changes.';
  const pending = pendingReports(state).length;
  const reportLabel = pending ? 'Reports (' + pending + ')' : 'Reports';
  const actions = button('reports', reportLabel, 'list') +
    button('activity', 'Activity', 'history') + button('settings', 'Scenario', 'sliders');

  return `<div class="heading">
    <div><h1>${studentView ? 'My next class' : 'Campus access'}</h1><p>${copy}</p></div>
    ${studentView ? '' : `<div class="actions">${actions}</div>`}
  </div>`;
}

function travelBar(minutes, limit) {
  const max = Math.max(minutes, limit);
  return `<div class="timing">
    <div><strong>${minutes} min</strong><span>${minutes - limit} min late</span></div>
    <div class="meter" aria-hidden="true"><div style="width:${100 * limit / max}%"></div></div>
    <div><small>${limit} min available</small><small>Journey time</small></div>
  </div>`;
}

function pendingPanel() {
  const pending = pendingReports(state);
  const latest = pending[pending.length - 1];
  const count = pending.length;
  return `${pill(icon('alert') + 'Awaiting review', 'waiting')}
    <h2>${count} student report${count === 1 ? '' : 's'}</h2>
    <p>Check the reported barriers before moving classes. The current rooms are unchanged.</p>
    <div class="stats">
      ${detail('book', 'Latest report', classes[latest.course].name)}
      ${detail('pin', 'Room', locationName(latest.room))}
      ${detail('alert', 'Issue', reportNames[latest.type])}
      ${latest.minutes === null ? '' : detail('clock', 'Student estimate', latest.minutes + ' min')}
      ${detail('route', 'Current model', duration(latest.course, latest.room))}
    </div>
    ${button('reports', 'Review reports', 'list', 'primary wide')}`;
}

function issuePanel(affected, results) {
  const course = affected[0];
  const room = state.order[course];
  const { campus } = state;
  const closed = campus.closed.includes(room);
  const { minutes, incoming, outgoing } = travel(campus, course, room);
  const late = minutes > campus.limit;
  const outage = !campus.lift && room === northHall && classes[course].stepFree && late;
  const reason = closed ? 'room closed' : minutes === null ? 'access issue' :
    outage ? 'lift outage' : late ? 'travel delay' : 'capacity issue';
  const issue = affected.map(i => {
    const reasons = conflicts(campus, i, state.order[i]).join('. ');
    return `<p><strong>${classes[i].name} · ${rooms[state.order[i]]}</strong><br>${reasons}.</p>`;
  }).join('');
  const count = affected.reduce((total, id) => total + classes[id].size, 0);
  const possible = results.options.length > 0;

  return `<div class="statusline">${pill(icon('alert') + (possible ? 'Needs review' : 'No valid move'), 'danger')}
      <span>${windowText()}</span></div>
    <h2>${affected.length > 1 ? 'Multiple access issues' : rooms[room] + ' ' + reason}</h2>
    ${issue}
    ${possible ? '' : `<p class="effect">${bottleneck(campus)}</p>`}
    ${late && !closed && affected.length === 1 ? travelBar(minutes, campus.limit) : ''}
    <div class="stats">
      ${detail('book', affected.length > 1 ? 'Classes' : 'Class', affected.map(i => classes[i].name).join(', '))}
      ${affected.length === 1 && minutes !== null ? detail('route', 'To class / after class',
        incoming.minutes + ' / ' + outgoing.minutes + ' min') : ''}
      ${detail('people', 'Students in class' + (affected.length > 1 ? 'es' : ''), count)}
    </div>
    ${possible ? button('solve', 'Review room changes', 'swap', 'primary wide')
      : button('explain', 'See why no rooms fit', 'list', 'primary wide')}
    ${possible ? button('explain', 'View all constraints', '', 'textlink')
      : button('settings', 'Adjust scenario', '', 'textlink')}`;
}

function reviewPanel(plan, results) {
  const changes = plan.order.map((room, i) => {
    const from = state.order[i];
    const name = classes[i].name;
    const incoming = travel(state.campus, i, room).incoming;
    const connector = incoming.steps.find(step => step.edge.kind !== 'path');
    if (room === from) return detail(classes[i].icon, name, 'Keep ' + letter(room));
    return `<div class="transition">
      <div><strong>${name}</strong><span>${letter(from)} → ${letter(room)}</span></div>
      <div><small>${rooms[from]} → ${rooms[room]}</small>
        <small>${duration(i, from)} → ${duration(i, room)}</small></div>
      ${connector ? `<small>To class via ${connector.edge.name}</small>` : ''}
    </div>`;
  }).join('');
  const label = plan.moves === 1 ? 'Move one class' : 'Move ' + plan.moves + ' classes';
  return `<div class="statusline">${pill(icon('check') + 'Proposed', 'safe')}<span>${results.options.length} of ${results.examined} valid</span></div>
    <h2>${label}</h2>
    <p>Every class fits. The longest trip takes ${plan.worst} of the ${state.campus.limit} available minutes.</p>
    <div class="stats">${changes}</div>
    ${button('explain', results.options.length > 1 ? 'Compare options' : 'Why this works', '', 'textlink')}
    <div class="actions">${button('cancel', 'Cancel')}${button('approve', 'Approve', 'check', 'primary')}</div>`;
}

function clearPanel() {
  const moved = state.order.some((room, i) => room !== originalRooms[i]);
  const longest = Math.max(...state.order.map((room, i) => journey(state.campus, i, room)));
  return `${pill(icon('ok') + 'All classes fit', 'safe')}
    <h2>${moved ? 'Changes approved' : 'No room changes needed'}</h2>
    <p>${moved ? 'The updated rooms are visible in Student view.' : 'The current timetable meets every class requirement.'}
    ${state.campus.lift ? '' : 'The North Hall lift is still unavailable.'}</p>
    <div class="stats">
      ${detail('route', 'Longest journey', longest + ' min')}
      ${detail('clock', 'Changeover', state.campus.limit + ' min')}
      ${detail('people', 'Students covered', classes.reduce((sum, group) => sum + group.size, 0))}
    </div>
    ${moved ? button('notice', 'View class notice', 'list', 'primary wide')
      : button('settings', 'Try another scenario', 'sliders', 'primary wide')}
    ${state.previous ? button('undo', 'Undo approval', 'history', 'textlink') : ''}`;
}

function studentPanel() {
  const room = state.order[selectedClass];
  const group = classes[selectedClass];
  const issues = conflicts(state.campus, selectedClass, room);
  const moved = room !== originalRooms[selectedClass];
  const pending = waitingForReview(state, selectedClass, room);
  const status = pending ? 'Awaiting staff review' : issues.length ? 'Needs review' : moved ? 'Room updated' : 'On time';
  const message = pending ? 'Your room has not changed. Check with staff before travelling.' :
    issues.length ? issues.join('. ') + '. Check with staff before travelling.' :
    moved ? 'Staff approved this room change.' : 'Your class is in its usual room.';
  const latest = state.reports.filter(r => r.course === selectedClass).at(-1);
  return `${pill(status, pending ? 'waiting' : issues.length ? 'danger' : 'safe')}
    <h2>${group.name}</h2>
    <p>${message}</p>
    <div class="stats">
      ${detail('pin', 'Room', locationName(room))}
      ${detail('clock', 'Changeover', windowText())}
      ${detail('route', 'Longest trip', pending ? 'Under review' : duration(selectedClass, room))}
      ${latest ? detail('list', 'Report #' + latest.id, reportStates[latest.status]) : ''}
    </div>
    <p class="note">This demo shares updates between views in this tab only.</p>
    ${button('report', 'Report a barrier', 'alert', 'primary wide')}`;
}

function timetable(schedule) {
  const rows = schedule.map((room, i) => {
    const group = classes[i];
    const issue = conflicts(state.campus, i, room).length > 0;
    const status = waitingForReview(state, i, room) ? pill('Pending', 'waiting') : issue ? pill(icon('alert') + 'At risk', 'danger') : pill(icon('check') + 'On time', 'safe');
    return `<tr data-action="class" data-id="${i}">
      <td><button class="classlink" data-action="class" data-id="${i}">
        <span class="subject s${group.icon}">${icon(group.icon)}</span>${group.name}</button></td>
      <td>${roomBadge(room)}</td><td>${group.size}</td>
      <td>${state.campus.closed.includes(room) ? 'Closed' : duration(i, room)}</td>
      <td>${status}</td><td>${icon('right')}</td></tr>`;
  }).join('');
  return `<div class="tablewrap"><table>
    <thead><tr><th>Class</th><th>Room</th><th>Students</th><th>Longest trip</th><th>Status</th><th aria-label="Details"></th></tr></thead>
    <tbody>${rows}</tbody></table></div>`;
}

function roster(schedule) {
  const roomList = rooms.map((name, room) => {
    const course = schedule.indexOf(room);
    const closed = state.campus.closed.includes(room);
    const status = closed ? 'Closed' : course < 0 ? 'Available' : classes[course].name;
    const link = `<strong>${roomBadge(room)}</strong> <span>${state.campus.seats[room]} seats</span>
      ${pill(status, closed ? 'danger' : course < 0 ? 'safe' : '')}${icon('right')}`;
    return button('room', link, '', 'roomrow', `data-id="${room}"`);
  }).join('');
  return `<section class="card schedule">
    <div class="sectionTitle"><div class="tabs">
      ${button('schedule', proposal ? 'Proposed timetable' : 'Timetable', 'calendar', 'tab', `aria-pressed="${!showRooms}"`)}
      ${button('rooms', 'Rooms', 'building', 'tab', `aria-pressed="${showRooms}"`)}
    </div>
    ${button('export', 'Export CSV', 'download', 'textlink')}</div>
    ${showRooms ? roomList : timetable(schedule)}
  </section>`;
}

function studentClasses() {
  return `<div class="classpicker" aria-label="Choose a class">${classes.map((group, i) =>
    button('pick', group.name, group.icon, 'tab', `aria-pressed="${selectedClass === i}" data-id="${i}"`)
  ).join('')}</div>`;
}

function render() {
  const affected = affectedClasses(state.campus, state.order);
  const results = solve(state.campus, state.order);
  const schedule = proposal?.order || state.order;
  const pending = pendingReports(state);
  const focusClass = studentView ? selectedClass : mapState.course ?? pending.at(-1)?.course ?? affected[0] ?? 0;
  let panel;
  if (studentView) panel = studentPanel();
  else if (pending.length) panel = pendingPanel();
  else if (proposal) panel = reviewPanel(proposal, results);
  else if (affected.length) panel = issuePanel(affected, results);
  else panel = clearPanel();

  $('nav').innerHTML = roleSwitch();
  $('#main').innerHTML = heading() + (studentView ? studentClasses() : '') + `
    <div class="dashboard">
      ${campusMap(schedule, focusClass)}
      <aside class="card" tabindex="-1">${panel}</aside>
    </div>
    ${studentView ? '' : roster(schedule)}
    <footer>Fictional campus · Local demo ${button('help', 'How it works', '', 'textlink')}
    ${studentView ? '' : button('reset', 'Reset demo', 'history', 'textlink')}</footer>`;
  document.body.classList.toggle('isfull', mapState.expanded);
  for (const element of document.querySelectorAll('header,.heading,.classpicker,.routebar,.routeinfo,aside,.schedule,footer')) {
    element.inert = mapState.expanded;
  }
  mountMap();
}
