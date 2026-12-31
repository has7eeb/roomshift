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
  const title = studentView ? 'My next class' : proposal ? 'Review room changes' : 'Campus access';
  const pending = pendingReports(state).length;
  const reportLabel = pending ? 'Reports (' + pending + ')' : 'Reports';
  const actions = button('reports', reportLabel, 'list') +
    button('activity', 'Activity', 'history') + button('editor', state.layout ? 'Edit campus' : 'Build a campus', 'building') + button('settings', 'Scenario', 'sliders');

  return `<div class="heading">
    <div><h1>${title}</h1><p>${icon('clock')} <strong>${windowText()}</strong>
      <span>·</span> ${state.campus.limit} min changeover</p></div>
    ${studentView ? '' : `<div class="actions">${actions}</div>`}
  </div>`;
}

function travelBar(minutes, limit) {
  return `<div class="timing">
    <div><strong>${minutes} min</strong><span>${minutes - limit} min late</span></div>
    <div class="meter" aria-hidden="true"><div style="width:${100 * limit / minutes}%"></div></div>
    <div><small>${limit} min available</small><small>Longest trip</small></div>
  </div>`;
}

function subject(group) {
  return `<span class="subject s${group.icon}">${icon(group.icon)}</span>`;
}

function impactRows(plan, full = false) {
  return plan.order.map((to, i) => {
    const group = classes[i];
    const from = state.order[i];
    const moved = from !== to;
    if (!full && !moved) return '';
    const oldTime = journey(state.campus, i, from);
    const trip = travel(state.campus, i, to);
    const change = trip.minutes - oldTime;
    const delta = oldTime === null ? 'Now fits' : change === 0 ? 'Same time' :
      (change > 0 ? '+' : '−') + Math.abs(change) + ' min';
    const connector = trip.incoming.steps.find(step => step.edge.kind !== 'path');
    const label = moved ? rooms[from] + ' → ' + rooms[to] : 'Keep ' + rooms[to];
    return `<div class="impact">
      ${subject(group)}<div><strong>${group.name}</strong><small>${label}</small></div>
      <div class="change"><b class="${change < 0 ? 'saving' : ''}">${moved ? delta : 'Unchanged'}</b>
        <small>${moved ? duration(i, from) + ' → ' : ''}${duration(i, to)}</small></div>
      ${full ? `<div class="impactNote">${group.size} of ${state.campus.seats[to]} seats · ${state.campus.limit - trip.minutes} min spare${connector ? ' · ' + connector.edge.name : ''}</div>` : ''}
    </div>`;
  }).join('');
}

function studentsMoving(plan) {
  return plan.order.reduce((sum, room, i) => sum + (room === state.order[i] ? 0 : classes[i].size), 0);
}

function pendingPanel() {
  const pending = pendingReports(state);
  const rows = pending.map(report => {
    const { course, room, minutes } = report;
    return `<li><strong>${classes[course].name} · ${rooms[room]}</strong>
      <p>${reportNames[report.type]}</p>
      <small>Reported time · ${minutes === null ? 'Unknown' : minutes + ' min'} &nbsp; / &nbsp; Model · ${duration(course, room)}</small></li>`;
  }).join('');
  return `${pill(icon('alert') + 'Awaiting review', 'waiting')}
    <h2>${pending.length} student report${pending.length === 1 ? '' : 's'}</h2>
    <p>Verify or dismiss each report before changing rooms.</p>
    <ul class="queue">${rows}</ul>
    ${button('reports', 'Review reports', 'list', 'primary wide')}`;
}

function issuePanel(affected, results) {
  const course = affected[0];
  const room = state.order[course];
  const { campus } = state;
  const { minutes, baseline, incoming, outgoing } = travel(campus, course, room);
  const late = minutes > campus.limit;
  const outage = !campus.lift && room === northHall && classes[course].stepFree;
  const reason = campus.closed.includes(room) ? 'room closed' : minutes === null ? 'access issue' :
    outage && late ? 'lift outage' : late ? 'travel delay' : 'capacity issue';
  const singleDelay = affected.length === 1 && late && conflicts(campus, course, room).length === 1;
  const issues = affected.map(i => {
    const reasons = conflicts(campus, i, state.order[i]).join('. ');
    return `<p><strong>${classes[i].name} · ${rooms[state.order[i]]}</strong><br>${reasons}.</p>`;
  }).join('');
  const leg = minutes > baseline ? 'Staff verified a longer journey.' :
    outgoing?.minutes > incoming?.minutes ? 'The journey after class takes too long.' :
    outage ? 'The step-free route now uses the ramp.' : 'The journey to class takes too long.';
  const best = results.options[0];
  const count = affected.reduce((sum, i) => sum + classes[i].size, 0);
  return `<div class="statusline">${pill(icon('alert') + (best ? 'Needs review' : 'No valid move'), 'danger')}
      <span>${icon('people')} ${count} affected</span></div>
    <h2>${affected.length > 1 ? 'Multiple access issues' : rooms[room] + ' ' + reason}</h2>
    ${singleDelay ? `<p><strong>${classes[course].name}</strong> · ${leg}</p>${travelBar(minutes, campus.limit)}` : issues}
    ${best ? `<section class="suggestion"><h3>Recommended change</h3>${impactRows(best)}</section>`
      : `<div class="effect"><strong>Why no plan works</strong><p>${bottleneck(campus)}</p></div>`}
    <div class="decision">
      ${best ? button('solve', 'Review room changes ' + icon('arrow'), '', 'primary wide')
        : button('explain', 'See why no rooms fit', 'list', 'primary wide')}
      ${best ? button('explain', 'View all constraints', '', 'textlink')
        : button('settings', 'Adjust scenario', '', 'textlink')}
    </div>`;
}

function reviewPanel(plan, results) {
  const label = plan.moves === 1 ? 'Move one class' : 'Move ' + plan.moves + ' classes';
  const spare = state.campus.limit - plan.worst;
  return `<div class="statusline">${pill('Draft · Awaiting approval', 'waiting')}<span>${results.options.length} of ${results.examined} valid</span></div>
    <h2>${label}</h2>
    <p>${studentsMoving(plan)} students would change rooms. The longest trip takes <strong>${plan.worst} min</strong> with ${spare} min to spare.</p>
    <section class="suggestion full">${impactRows(plan, true)}</section>
    <div class="decision">
      ${button('explain', results.options.length > 1 ? 'Compare options' : 'Why this works', 'list', 'textlink')}
      <div class="actions">${button('cancel', 'Cancel')}${button('approve', 'Approve', 'check', 'primary')}</div>
    </div>`;
}

function clearPanel() {
  const moved = state.order.some((room, i) => room !== originalRooms[i]);
  const longest = Math.max(...state.order.map((room, i) => journey(state.campus, i, room)));
  return `${pill(icon('ok') + 'All classes fit', 'safe')}
    <h2>${moved ? 'Changes approved' : 'No room changes needed'}</h2>
    <p>${moved ? 'The updated rooms are visible in Student view.' : 'The current timetable meets every class requirement.'}
    ${state.campus.lift ? '' : 'The ' + rooms[0] + ' lift is still unavailable.'}</p>
    <div class="stats">
      ${detail('route', 'Longest journey', longest + ' min')}
      ${detail('clock', 'Changeover', state.campus.limit + ' min')}
      ${detail('people', 'Students covered', classes.reduce((sum, group) => sum + group.size, 0))}
    </div>
    ${moved ? `<div class="confirmedRooms"><h3>Approved rooms</h3>
      ${state.order.map((room, i) => detail(classes[i].icon, classes[i].name, locationName(room))).join('')}</div>` : ''}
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
  const trip = travel(state.campus, selectedClass, room);
  const problem = pending || issues.length > 0;
  const status = pending ? 'Awaiting staff review' : issues.length ? 'Check with staff' : moved ? 'Room updated' : 'Room confirmed';
  const reports = state.reports.filter(r => r.course === selectedClass);
  const latest = reports.filter(r => r.status === 'pending' && r.room === room).at(-1) || reports.at(-1);
  const liftProblem = group.stepFree && room === northHall && !state.campus.lift;
  const rampDelay = liftProblem && trip.incoming && trip.minutes === trip.incoming.minutes &&
    trip.minutes > state.campus.limit && issues.length === 1;
  const problemText = rampDelay ?
    'The lift is out. The step-free route takes ' + trip.minutes + ' minutes and you have ' + state.campus.limit + '.' :
    issues.join('. ') + '.';
  const message = pending ? 'Your room has not changed. Check with staff before travelling.' :
    issues.length ? problemText + ' Speak to staff before setting off.' :
    moved ? 'Your class has moved from ' + rooms[originalRooms[selectedClass]] + '. Go to ' + rooms[room] + '.' :
    'Your room is unchanged. Both trips fit the changeover.';
  const canTravel = !pending && !trip.issue;
  return `${pill(icon(problem ? 'alert' : 'ok') + status, pending ? 'waiting' : issues.length ? 'danger' : 'safe')}
    <div class="destination">
      <span aria-hidden="true">${letter(room)}</span>
      <div><strong>${group.name} · Room ${letter(room)}</strong>
      <h2>${rooms[room]}</h2><p>${room === northHall ? 'Level 1' : 'Ground floor'} · ${group.stepFree ? 'Step-free access needed' : group.needs}</p></div>
    </div>
    <p class="${problem ? 'caution' : 'confirmation'}">${message}</p>
    ${canTravel ? `<div class="studentTimes">
      <div>To class<strong>${trip.incoming.minutes} min</strong></div>
      <div>After class<strong>${trip.outgoing.minutes} min</strong></div>
      <div>Time limit<strong>${state.campus.limit} min</strong></div></div>
      ${trip.minutes > trip.baseline ? `<p>Staff estimate · ${trip.minutes} min for the longer trip</p>` : ''}` : ''}
    ${latest && (!pending || latest.status === 'pending') ? `<p class="reportUpdate">Report #${latest.id} · ${reportNames[latest.type]} · ${rooms[latest.room]}<br><strong>${reportStates[latest.status]}</strong></p>` : ''}
    <div class="decision">
      ${problem ? '' : button('toClass', 'Directions to class', 'route', 'primary wide')}
      ${pending ? button('receipt', 'View report status', 'list', 'plain wide') :
        button('report', 'Report a barrier', 'alert', problem ? 'primary wide' : 'textlink')}
      ${pending ? button('report', 'Report another barrier', '', 'textlink') : ''}
      <p class="note">Demo only · Reports stay in this browser tab.</p>
    </div>`;
}

function timetable(schedule) {
  const rows = schedule.map((room, i) => {
    const group = classes[i];
    const issue = conflicts(state.campus, i, room).length > 0;
    const status = waitingForReview(state, i, room) ? pill('Pending', 'waiting') : issue ? pill(icon('alert') + 'At risk', 'danger') : pill(icon('check') + 'On time', 'safe');
    return `<tr data-action="class" data-id="${i}">
      <td><button class="classlink" data-action="class" data-id="${i}">
        ${subject(group)}${group.name}</button></td>
      <td>${roomBadge(room)}</td><td>${group.size}<span class="phoneLabel"> students</span></td>
      <td><span class="phoneLabel">Longest trip · </span>${waitingForReview(state, i, room) ? 'Pending' : duration(i, room)}</td>
      <td>${status}</td><td>${icon('right')}</td></tr>`;
  }).join('');
  return `<div class="tablewrap"><table aria-label="${proposal ? 'Draft' : 'Current'} timetable">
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
  return `<div class="classpicker" role="group" aria-label="Choose a class">${classes.map((group, i) =>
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

  $('.college').innerHTML = campusName() + (state.layout ? ' <span>Simulation</span>' : ' <span>Demo</span>');
  renderGuide(affected,results,pending);
  $('nav').innerHTML = roleSwitch();
  $('#storage').textContent = storageMessage;
  $('#main').innerHTML = heading() + (studentView ? studentClasses() : '') + `
    <div class="dashboard ${studentView ? 'student' : ''}">
      <aside class="card" tabindex="-1" aria-label="${studentView ? 'Your room' : 'Room decisions'}">${panel}</aside>
      ${campusMap(schedule, focusClass)}
    </div>
    ${studentView ? '' : roster(schedule)}
    <footer>${state.layout ? campusName() + ' · Simulated routes' : trialMode ? 'Practice session · Refresh to start over' : 'Fictional campus · Local demo'} ${button('help', 'How it works', '', 'textlink')}
    ${trialMode ? button('reset', 'New session', 'history', 'textlink') : studentView ? '' : button('reset', 'Reset demo', 'history', 'textlink')}</footer>`;
  document.body.classList.toggle('isfull', mapState.expanded);
  for (const element of document.querySelectorAll('header,#storage,#coach,.heading,.classpicker,.routebar,.routeinfo,aside,.schedule,footer,.mapToggle,.skip')) {
    element.inert = mapState.expanded;
  }
  mountMap();
}
