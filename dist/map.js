// A schematic isometric campus. Screen coordinates are illustrations, not survey data.
const mapState = {
  zoom: 1, x: 0, y: 0, expanded: false, route: true, labels: true,
  course: null, outgoing: false, option: 0, focus: 0
};

function resetRoute() {
  Object.assign(mapState, { course: null, outgoing: false, option: 0 });
}

function buildingPins(destination, atRisk) {
  const sites = [[622, 65], [629, 281], [211, 80], [205, 287]];
  return sites.map(([x, y], room) => {
    const closed = state.campus.closed.includes(room);
    const outage = room === northHall && !state.campus.lift;
    const active = room === destination;
    const tone = closed || (active && atRisk) ? 'bad' : active ? 'good' : '';
    const warning = closed ? 'Closed' : outage ? 'Lift outage' : '';
    return `<button data-action="room" data-id="${room}" class="pin ${tone}"
      style="left:${x / 8.4}%;top:${y / 4.8}%"
      aria-label="Room ${locationName(room)} ${warning}">
      <b>${letter(room)}</b>
      ${mapState.labels ? `<span>${rooms[room]}</span>` : ''}
      ${warning ? icon('alert') : ''}
    </button>`;
  }).join('');
}

function journeyLine(path, atRisk) {
  const colour = atRisk ? '#cf4230' : '#00796f';
  const start = routing.nodes[path.start];
  let line = `M${start.x} ${start.y}`;
  let stops = '';
  for (const { from, to, edge } of path.steps) {
    const bends = from === edge.from ? edge.bends : [...edge.bends].reverse();
    const { x, y } = routing.nodes[to];
    for (const [u, v] of bends) line += `L${u} ${v}`;
    line += `L${x} ${y}`;
    stops += `<circle cx="${x}" cy="${y}" r="${to === path.end ? 10 : 5}"/>`;
  }
  return `<g fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="${line}" stroke="white" stroke-width="11"/>
    <path d="${line}" stroke="${colour}" stroke-width="6" stroke-dasharray="10 9" class="trail"/>
    </g>
    <g fill="${colour}" stroke="white" stroke-width="3">${stops}
      <circle cx="${start.x}" cy="${start.y}" r="9" fill="white" stroke="${colour}" stroke-width="5"/>
    </g>`;
}

function barriers() {
  return editablePaths.filter(edge => state.settings.paths?.includes(edge.id)).map(edge => {
    const a = routing.nodes[edge.from];
    const b = routing.nodes[edge.to];
    const [x,y] = edge.bends[0] || [(a.x + b.x) / 2, (a.y + b.y) / 2];
    return `<g transform="translate(${x} ${y})" stroke="white" stroke-width="3">
      <circle r="12" fill="#b73525"/><path d="M-6 0H6"/></g>`;
  }).join('');
}

function campusMap(schedule, course) {
  mapState.focus = course;
  const selected = selection(schedule, course);
  const { room, issue, path } = selected;
  const risk = !!issue || conflicts(state.campus, course, room).length > 0;
  const legLate = path?.minutes > state.campus.limit;
  const { expanded, labels, route } = mapState;
  const place = path ? path.minutes + ' min' : issue === 'Under review' ? issue : duration(course, room);
  return `<div class="mapframe card">${routeBar(selected)}<section class="card ${expanded ? 'expanded' : ''}" id="map" aria-label="Campus illustration">
    <div id="scene">
      <img class="grounds" src="campus.svg" draggable="false" alt="">
      <svg viewBox="0 0 840 480" width="100%" height="100%" aria-hidden="true">
        ${route && path ? journeyLine(path, legLate) : ''}${barriers()}
      </svg>
      ${buildingPins(room, risk)}
    </div>
    <div class="maptools">
      ${button('layers', 'Map layers ' + icon('down'), 'layers', 'plain layerbtn', 'aria-expanded="false"')}
      <div id="layers" hidden>
        <label><input type="checkbox" id="route" ${route ? 'checked' : ''}>Class route</label>
        <label><input type="checkbox" id="labels" ${labels ? 'checked' : ''}>Room names</label>
      </div>
    </div>
    <div class="expand">${iconButton('full', expanded ? 'x' : 'full', expanded ? 'Close map' : 'Expand map')}</div>
    <div class="zooms">
      ${iconButton('plus', 'plus', 'Zoom in')}
      ${iconButton('minus', 'minus', 'Zoom out')}
      ${iconButton('centre', 'center', 'Centre map')}
    </div>
    ${route ? `<div class="legend ${legLate || issue ? 'risk' : ''}">${path ? '<span></span>' : ''}${classes[course].name} · ${place}</div>` : ''}
  </section>${routeInfo(selected)}</div>`;
}

// Keep the illustration, route and room buttons on the same 840 × 480 canvas.
// A hidden tab or panel can have no size yet. Measure again when it opens.
function fitScene(width, height) {
  if (width <= 0 || height <= 0) return null;
  const scale = Math.min(width / 840, height / 480);
  return { width: 840 * scale, height: 480 * scale };
}

const mapObserver = typeof ResizeObserver === 'function'
  ? new ResizeObserver(positionMap)
  : null;

function mountMap() {
  // Each view change replaces the map element.
  mapObserver?.disconnect();
  mapObserver?.observe($('#map'));
  positionMap();
}

function positionMap() {
  const map = $('#map');
  const scene = $('#scene');
  if (!map || !scene) return;
  const { zoom } = mapState;
  const width = map.clientWidth;
  const height = map.clientHeight;
  const size = fitScene(width, height);
  if (!size) return;

  scene.style.width = size.width + 'px';
  scene.style.height = size.height + 'px';

  function clamp(value, content, frame) {
    const edge = Math.max(0, (content * zoom - frame) / 2);
    return Math.max(-edge, Math.min(edge, value));
  }
  mapState.x = clamp(mapState.x, size.width, width);
  mapState.y = clamp(mapState.y, size.height, height);
  scene.style.transform = `translate(-50%,-50%) translate(${mapState.x}px,${mapState.y}px) scale(${zoom})`;
  map.classList.toggle('can-pan', zoom > 1);
  map.style.setProperty('--zoom', zoom);
  $('[data-action="minus"]').disabled = zoom <= 1;
  $('[data-action="plus"]').disabled = zoom >= 2.5;
}

function resetCamera() {
  Object.assign(mapState, { zoom: 1, x: 0, y: 0 });
  positionMap();
}

let dragStart;
document.addEventListener('pointerdown', event => {
  const map = event.target.closest('#map');
  if (!map || mapState.zoom <= 1 || event.target.closest('button, .maptools')) return;
  dragStart = { x: event.clientX - mapState.x, y: event.clientY - mapState.y };
  map.setPointerCapture(event.pointerId);
});
document.addEventListener('pointermove', event => {
  if (!dragStart) return;
  mapState.x = event.clientX - dragStart.x;
  mapState.y = event.clientY - dragStart.y;
  positionMap();
});
for (const event of ['pointerup', 'pointercancel']) {
  document.addEventListener(event, () => { dragStart = null; });
}
window.addEventListener('resize', positionMap);
