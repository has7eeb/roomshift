// The explorer is a read-only comparison. Changing the highlighted path
// never changes the approved timetable or the fastest paths used by solve().
function selection(schedule, course) {
  const room = schedule[course];
  const pending = waitingForReview(state, course, room);
  const trip = travel(state.campus, course, room);
  const issue = pending ? 'Under review' : trip.issue;
  const choices = issue ? [] : routing.route(state.campus, classes[course], room, mapState.outgoing, true);
  const path = choices[mapState.option] || choices[0];
  return { course, room, issue, trip, choices, path };
}

function routeBar({ course, trip, issue }) {
  const group = classes[course];
  const chooser = studentView ? `<strong>${group.name}</strong>` :
    `<select id="mapClass" aria-label="Class on map">${classes.map((item, index) =>
      `<option value="${index}" ${course === index ? 'selected' : ''}>${item.name}</option>`).join('')}</select>`;
  const switches = ['To class', 'After class'].map((label, i) => {
    const leg = i ? trip.outgoing : trip.incoming;
    return button('leg', label + (issue ? '' : ` <b>${leg.minutes} min</b>`), '', 'leg',
      `data-id="${i}" aria-pressed="${mapState.outgoing === Boolean(i)}" ${issue ? 'disabled' : ''}`);
  }).join('');
  return `<div class="routebar">
    <div>${icon('route')}${chooser}</div>
    <div class="legs" role="group" aria-label="Fastest journeys">${switches}</div>
    ${studentView ? '' : button('paths', 'Paths' + (state.settings.paths?.length ? ' (' + state.settings.paths.length + ')' : ''), 'sliders', 'textlink')}
  </div>`;
}

function routeName(path, fastest) {
  const connector = path.steps.find(step => step.edge.kind !== 'path');
  if (path === fastest) return (connector || path.steps[0]).edge.name;
  const newEdge = step => !fastest.steps.some(other => other.edge === step.edge);
  if (connector && newEdge(connector)) return connector.edge.name;
  return path.steps.find(newEdge).edge.name;
}

function endpoint(id) {
  const point = routing.nodes[id];
  return point.name + (point.floor ? ' (L1)' : '');
}

function routeInfo({ course, room, issue, trip, choices, path }) {
  const group = classes[course];
  const title = (proposal ? 'Proposed · ' : '') + (group.stepFree ? 'Step-free' : 'Standard');
  const blocked = state.settings.paths || [];
  const closures = blocked.length ? `<p class="closureNote">Closed · ${editablePaths
    .filter(edge => blocked.includes(edge.id)).map(edge => edge.name).join(', ')}</p>` : '';
  if (issue) return `<div class="routeinfo" aria-live="polite">
    <strong>${title} · ${rooms[room]}</strong><p>${issue}. Check with staff before travelling.</p>${closures}</div>`;

  const alternatives = choices.map((other, i) => {
    const label = i ? 'Option ' + (i + 1) : 'Fastest';
    const late = other.minutes > state.campus.limit;
    return button('path', `<span>${label} · ${routeName(other, choices[0])}</span>
      <b>${other.minutes} min${late ? ' · late' : ''}</b>`, '', 'pathChoice' + (late ? ' late' : ''),
      `data-id="${i}" aria-pressed="${other === path}"`);
  }).join('');
  const comparison = path !== choices[0] ? 'Comparing ' + path.minutes + ' min · ' : '';
  const adjustment = trip.minutes > trip.baseline ?
    `<p>Staff verified a longer estimate. Room checks use ${trip.minutes} min.</p>` : '';
  return `<div class="routeinfo">
    <div class="tripTitle"><strong aria-live="polite">${endpoint(path.start)} → ${endpoint(path.end)}</strong>
      ${button('steps', 'Directions', 'list', 'textlink')}</div>
    <div class="pathOptions" role="group" aria-label="Compare routes">${alternatives}</div>
    <p>${comparison}${title} · ${choices.length === 1 ? 'Only open route' : 'Room checks use the fastest route each way'} · ${state.campus.limit} min limit</p>
    ${adjustment}${closures}</div>`;
}

function showDirections(selected) {
  const { path, trip, course } = selected?.path ? selected : selection(proposal?.order || state.order, mapState.focus);
  if (!path) return;
  const floor = id => routing.nodes[id].floor ? 'Level 1' : 'Ground floor';
  const rows = path.steps.map(({ edge, to }) => `<li>
    <div><strong>${edge.name}</strong><small>${routing.nodes[to].name} · ${floor(to)}</small></div>
    <b>${edge.minutes} min</b></li>`).join('');
  const difference = path.minutes - state.campus.limit;
  const status = difference > 0 ? difference + ' min over the limit' : 'Within limit for this leg';
  const caution = studentView && conflicts(state.campus, course, state.order[course]).length > 0 ?
    '<p class="caution">Your room needs review. Check with staff before travelling.</p>' : '';
  const warning = trip.minutes > trip.baseline ? `<p>Staff estimate · ${trip.minutes} min for the longer trip.</p>` : '';
  showDialog(classes[course].name + ' · Directions', `<p>${endpoint(path.start)} → ${endpoint(path.end)}</p>
    ${caution}<p>${pill(path.minutes + ' min · ' + status, difference > 0 ? 'danger' : 'safe')}</p>
    <ol class="steps"><li><div><strong>Start at ${routing.nodes[path.start].name}</strong><small>${floor(path.start)}</small></div></li>${rows}</ol>
    ${warning}<p>Fictional route for this demo. Check actual access with staff.</p>`,
    button('close', selected?.path ? 'Done' : 'Back to map', '', 'primary'));
}

function editPaths() {
  const closed = state.settings.paths || [];
  const byType = [...editablePaths].sort((a, b) => Number(a.kind === 'path') - Number(b.kind === 'path'));
  const rows = byType.map(edge => `<label>
    <input type="checkbox" id="block-${edge.id}" ${closed.includes(edge.id) ? 'checked' : ''}>
    <span>${edge.name}<small>${endpoint(edge.from)} ↔ ${endpoint(edge.to)}</small></span></label>`);
  showDialog('Blocked paths', `<p>Tick a link to close it in both directions. Untick it to reopen it. Manage the ${rooms[0]} lift in Scenario.</p>
    <form id="paths">${rows.join('')}</form>`, formActions('paths', 'Update paths'));
  $('#paths').onsubmit = event => {
    event.preventDefault();
    const edges = editablePaths.filter(edge => $('#block-' + edge.id).checked);
    const reopened = changeSettings(state, { ...state.settings, paths: edges.map(edge => edge.id) }, false);
    if (!reopened) return;
    proposal = null;
    recordRechecks(reopened);
    record('Path update', edges.length ? 'Closed · ' + edges.map(edge => edge.name).join(', ') : 'All paths reopened');
    resetRoute();
    resetCamera();
    refresh('Routes recalculated', '[data-action="paths"]');
  };
}
