// A schematic isometric campus. Screen coordinates are illustrations, not survey data.
const mapState = {
  zoom: 1, x: 0, y: 0, expanded: false, open: false, route: true, labels: true,
  course: null, outgoing: false, option: 0, focus: 0
};

function resetRoute() {
  Object.assign(mapState, { course: null, outgoing: false, option: 0 });
}

function buildingPins(destination, atRisk) {
  const sites = state.layout ? campusRooms.map(id => [routing.nodes[id].x, routing.nodes[id].y]) : [[622, 65], [629, 281], [211, 80], [205, 287]];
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
  const controls = ['up','left','right','down'].map((direction, i) =>
    button('pan', icon('arrow'), '', 'icon ' + direction, `data-id="${i}" aria-label="Pan ${direction}"`)).join('');
  return `<div class="mapframe card ${state.layout ? 'customMap' : ''}">
    ${studentView ? button('toggleMap', (mapState.open ? 'Hide' : 'Show') + ' campus map ' + icon('down'), 'layers',
      'mapToggle', `aria-expanded="${mapState.open}" aria-controls="routeViewer"`) : ''}
    <div id="routeViewer" class="${mapState.open ? 'open' : ''}">
    ${routeBar(selected)}
    <section class="card ${expanded ? 'expanded' : ''}" id="map" tabindex="0" aria-label="Campus map" aria-describedby="mapHelp">
    <span id="mapHelp" class="sr">Press plus or minus to zoom. Drag or use arrow keys to pan, Home to reset and Escape to exit the expanded map.</span>
    <div id="scene">
      ${state.layout ? '' : '<img class="grounds" src="campus.svg" draggable="false" alt="">'}
      <svg viewBox="0 0 840 480" width="100%" height="100%" aria-hidden="true">
        ${state.layout ? sketchLines(routing) : ''}
        ${route && path ? journeyLine(path, legLate) : ''}${barriers()}
      </svg>
      ${buildingPins(room, risk)}
    </div>
    <div class="maptools">
      ${button('layers', 'Layers ' + icon('down'), 'layers', 'plain layerbtn', 'aria-label="Map layers" aria-expanded="false" aria-controls="layers"')}
      <div id="layers" hidden>
        <label><input type="checkbox" id="route" ${route ? 'checked' : ''}>Class route</label>
        <label><input type="checkbox" id="labels" ${labels ? 'checked' : ''}>Room names</label>
      </div>
    </div>
    <div class="expand">${iconButton('full', expanded ? 'x' : 'full', expanded ? 'Close map' : 'Expand map')}</div>
    <div class="panner" role="group" aria-label="Move map">${controls}</div>
    <div class="zooms">
      ${iconButton('plus', 'plus', 'Zoom in')}
      ${iconButton('minus', 'minus', 'Zoom out')}
      ${iconButton('centre', 'center', 'Centre map')}
    </div>
    ${route ? `<div class="legend ${legLate || issue ? 'risk' : ''}">${path ? '<span></span>' : ''}${classes[course].name} · ${place}</div>` : ''}
  </section><div class="panHelp">Drag to move · Double-click to zoom · Home to centre</div>${routeInfo(selected)}</div></div>`;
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
    const edge = Math.max(0, (content * zoom - frame) / 2) + Math.min(content, frame) * 0.19;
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

function changeZoom(delta) {
  const focused = document.activeElement;
  mapState.zoom = Math.max(1, Math.min(2.5, mapState.zoom + delta));
  positionMap();
  $('#live').textContent = 'Map zoom ' + Math.round(mapState.zoom * 100) + '%';
  if (focused?.disabled || (mapState.zoom === 1 && focused?.closest?.('.panner'))) $('#map').focus({ preventScroll: true });
}

function panMap(index) {
  const [dx, dy] = [[0,1],[1,0],[-1,0],[0,-1]][index];
  mapState.x += dx * 90;
  mapState.y += dy * 90;
  positionMap();
}

// Bring a keyboard-focused pin into view even when zoomed right in.
document.addEventListener('focusin', event => {
  const pin = event.target.closest('.pin');
  if (!pin || !pin.matches(':focus-visible') || (mapState.zoom <= 1 && !mapState.x && !mapState.y)) return;
  const scene = $('#scene');
  mapState.x = (0.5 - parseFloat(pin.style.left) / 100) * scene.clientWidth * mapState.zoom;
  mapState.y = (0.5 - parseFloat(pin.style.top) / 100) * scene.clientHeight * mapState.zoom;
  positionMap();
});

document.addEventListener('keydown', event => {
  if (!event.target.closest('#map') || event.altKey || event.ctrlKey || event.metaKey) return;
  const arrow = ['ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].indexOf(event.key);
  if (arrow >= 0) panMap(arrow);
  else if (['+', '=', '-'].includes(event.key)) changeZoom(event.key === '-' ? -0.25 : 0.25);
  else if (event.key === 'Home') {
    $('#map').focus({ preventScroll: true });
    resetCamera();
    $('#live').textContent = 'Map centred at 100%';
  }
  else return;
  event.preventDefault();
});

document.addEventListener('dblclick', event => {
  const map = event.target.closest('#map');
  if (!map || event.target.closest('button,.maptools')) return;
  const box = map.getBoundingClientRect();
  const ratio = Math.min(2.5, mapState.zoom + 0.5) / mapState.zoom;
  mapState.x = mapState.x * ratio + (event.clientX - box.left - box.width / 2) * (1 - ratio);
  mapState.y = mapState.y * ratio + (event.clientY - box.top - box.height / 2) * (1 - ratio);
  changeZoom(0.5);
});

let dragStart;
document.addEventListener('pointerdown', event => {
  const map = event.target.closest('#map');
  if (!map || !event.isPrimary || event.button !== 0 || event.target.closest('button, .maptools')) return;
  dragStart = { id: event.pointerId, x: event.clientX - mapState.x, y: event.clientY - mapState.y };
  map.setPointerCapture(event.pointerId);
});
document.addEventListener('pointermove', event => {
  if (!dragStart || event.pointerId !== dragStart.id) return;
  mapState.x = event.clientX - dragStart.x;
  mapState.y = event.clientY - dragStart.y;
  positionMap();
});
for (const name of ['pointerup','pointercancel','lostpointercapture']) {
  document.addEventListener(name, event => {
    if (dragStart?.id === event.pointerId) dragStart = null;
  });
}
window.addEventListener('resize', positionMap);
