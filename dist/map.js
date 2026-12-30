// A schematic isometric campus. Screen coordinates are illustrations, not survey data.
const paths = [
 'M420 432L330 387L420 342L330 297L420 252L510 207L560 182',
 'M420 432L510 387L563 360.5',
 'M420 432L330 387L420 342L510 297L420 252L330 207L280 182',
 'M420 432L330 387L277 360.5'
];
const mapState = { zoom: 1, x: 0, y: 0, expanded: false, route: true, labels: true };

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

function journeyLine(room, atRisk, course) {
  const colour = atRisk ? '#db4935' : '#00796f';
  const path = room === northHall && (state.campus.lift || !classes[course].stepFree)
    ? 'M420 432L510 387L420 342L510 297L420 252L510 207L560 182'
    : paths[room];
  const [x, y] = [[560, 182], [563, 360.5], [280, 182], [277, 360.5]][room];
  return `<svg viewBox="0 0 840 480" width="100%" height="100%" aria-hidden="true">
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="${path}" stroke="white" stroke-width="11"/>
      <path d="${path}" stroke="${colour}" stroke-width="6" stroke-dasharray="10 9" class="trail"/>
    </g>
    <g fill="${colour}" stroke="white" stroke-width="4">
      <circle cx="420" cy="432" r="10"/><circle cx="${x}" cy="${y}" r="8"/>
    </g>
  </svg>`;
}

function campusMap(schedule, course) {
  const room = schedule[course];
  const pending = waitingForReview(state, course, room);
  const risk = pending || conflicts(state.campus, course, room).length > 0;
  const available = !pending && journey(state.campus, course, room) !== null;
  const { expanded, labels, route } = mapState;
  const place = pending ? 'Under review' : duration(course, room);
  return `<section class="card ${expanded ? 'expanded' : ''}" id="map" aria-label="Campus illustration">
    <div id="scene">
      <img class="grounds" src="campus.svg" draggable="false" alt="">
      ${route && available ? journeyLine(room, risk, course) : ''}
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
    ${route ? `<div class="legend ${risk ? 'risk' : ''}">${available ? '<span></span>' : ''}${classes[course].name} · ${place}</div>` : ''}
  </section>`;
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
