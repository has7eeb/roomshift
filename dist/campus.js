// A four-classroom template. Keep floor transitions, lab and lesson endpoints
// explicit so a sketch can't turn a staircase into a step-free shortcut.
const campusPoints = Object.keys(Routing.nodes);
const campusRooms = Routing.roomIds;
const templatePositions = {
  A:[660,100], B:[660,340], C:[180,100], D:[180,340],
  south:[420,420], media:[300,340], east:[540,340], square:[420,270],
  garden:[310,215], lobby:[550,215], terrace:[420,70], library:[650,220],
  cafe:[420,155], prep:[250,195]
};
const placeCode = id => campusRooms.includes(id) ? id : String(campusPoints.indexOf(id) + 1);
const campusName = () => state.layout?.name || 'Harbour College';

function newLayout() {
  const places = {};
  for (const [id, [x,y]] of Object.entries(templatePositions)) {
    places[id] = { name:Routing.nodes[id].name, x, y };
  }
  const times = Object.fromEntries(Routing.links.map(edge => [edge.id, edge.minutes]));
  return { version:1, name:'My college', places, times, walks:[] };
}

function canConnect(layout, from, to) {
  const ground = id => campusPoints.includes(id) && Routing.nodes[id].floor === 0;
  const exists = edge => (edge.from === from && edge.to === to) || (edge.from === to && edge.to === from);
  return ground(from) && ground(to) && from !== to &&
    !(campusRooms.includes(from) && campusRooms.includes(to)) &&
    !Routing.links.some(exists) && !layout.walks.some(exists);
}

// Rebuild an allowlisted copy on import and session restore. Labels are
// also used in HTML attributes and CSV, so allow only plain names.
function checkedLayout(input) {
  function label(value) {
    if (typeof value !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .’'()-]{0,23}$/u.test(value.trim()))
      throw Error('Use 1–24 characters for each name. Start with a letter or number. Spaces, apostrophes, brackets, dots and hyphens are allowed.');
    return value.trim();
  }
  function minutes(n) {
    if (!inRange(n,1,60)) throw Error('Use whole minutes from 1 to 60 for each path.');
    return n;
  }
  if (input?.version !== 1 || !Array.isArray(input.walks) || input.walks.length > 12)
    throw Error('Choose a RoomShift campus file with up to 12 extra paths.');
  const clean = newLayout();
  clean.name = label(input.name);
  const seen = new Set();
  for (const id of campusPoints) {
    const {x,y,name} = input.places?.[id] || {};
    const title = label(name);
    if (seen.has(title.toLowerCase())) throw Error('Choose different names for each place. Check ' + title + '.');
    seen.add(title.toLowerCase());
    if (!inRange(x,80,760) || !inRange(y,55,425)) throw Error('Keep all points on the grid.');
    clean.places[id] = {x,y,name:title};
  }
  for (const [i,a] of campusPoints.entries()) {
    for (const b of campusPoints.slice(i+1)) {
      const p = clean.places[a], q = clean.places[b];
      const roomsOnly = campusRooms.includes(a) && campusRooms.includes(b);
      if (Math.abs(p.x-q.x) < (roomsOnly ? 150 : 58) && Math.abs(p.y-q.y) < (roomsOnly ? 100 : 55))
        throw Error('Move ' + p.name + ' and ' + q.name + ' further apart.');
    }
  }
  for (const edge of Routing.links) clean.times[edge.id] = minutes(input.times?.[edge.id]);
  for (const walk of input.walks) {
    if (!canConnect(clean,walk?.from,walk?.to)) throw Error('Check your extra ground-floor paths for duplicate or invalid links.');
    clean.walks.push({from:walk.from,to:walk.to,minutes:minutes(walk.minutes)});
  }
  return clean;
}

function useNetwork(layout) {
  routing = layout ? makeRouting(layout) : Routing;
  campusRooms.forEach((id,i) => rooms[i] = routing.nodes[id].name);
  editablePaths = routing.links.filter(edge => edge.kind !== 'lift');
}

function applyCampus(layout, settings) {
  const checked = checkedLayout(layout);
  const fresh = newSession(true);
  fresh.layout = checked;
  fresh.settings = { ...settings, paths: [], closed: [], delays: {} };
  if (!validSettings(fresh.settings)) throw Error('Check the room capacities and time limit.');
  useNetwork(checked);
  state = fresh;
  selectedClass = 0;
  showRooms = false;
  mapState.route = mapState.labels = true;
  record('Custom campus', checked.name + ' · Simulation only');
  switchView(false);
  announce('Campus ready. Use Student view to report a barrier.');
}

function sketchLines(graph, active) {
  const roads = graph.links.map(edge => {
    const a = graph.nodes[edge.from], b = graph.nodes[edge.to];
    const line = [ [a.x,a.y], ...edge.bends, [b.x,b.y] ].map(p => p.join(',')).join(' ');
    const selected = active && (edge.from === active || edge.to === active);
    return `<polyline points="${line}" fill="none" stroke="${selected ? '#007569' : '#9cbab2'}"
      stroke-width="${selected ? 6 : 4}" ${edge.kind === 'stairs' ? 'stroke-dasharray="6 6"' : ''}/>`;
  }).join('');
  if (active) return roads;
  return roads + campusPoints.filter(id => !campusRooms.includes(id)).map(id => {
    const {x,y} = graph.nodes[id];
    return `<circle cx="${x}" cy="${y}" r="9" fill="#fff" stroke="#668d87" stroke-width="3"/>`;
  }).join('');
}

function editorPackage(layout, settings) {
  return { layout:checkedLayout(layout), seats:settings.seats, lift:settings.lift, limit:settings.limit };
}

function parseCampus(raw) {
  const input = JSON.parse(raw);
  const layout = checkedLayout(input.layout);
  const settings = { seats:input.seats, lift:input.lift, limit:input.limit, paths:[], closed:[] };
  if (!validSettings(settings)) throw Error('Missing room or lesson settings.');
  return {layout,settings};
}

function campusEditor() {
  // Work on a draft until the teacher explicitly replaces the current session.
  let layout = state.layout ? JSON.parse(JSON.stringify(state.layout)) : newLayout();
  let settings = { seats:[...state.settings.seats], lift:state.settings.lift, limit:state.settings.limit };
  let active = 'A';
  let previewing = false;
  const pins = campusPoints.map(id => `<button type="button" data-point="${id}" class="dot ${campusRooms.includes(id) ? 'isRoom' : ''}">${placeCode(id)}</button>`).join('');
  showDialog('Build a campus', `
    <p>Adapt the four-room template. Drag a point or select it and tap the grid. Change path minutes to change journey times.</p>
    <div class="workbench">
      <div>
        <label>School or college<input id="school" maxlength="24"></label>
        <div id="drawing" class="squared">
          <svg viewBox="0 0 840 480" preserveAspectRatio="none" aria-hidden="true"></svg>${pins}
        </div>
        <p class="keyline">A–D are classrooms. Numbers mark waypoints. Select a point to see its connections. Arrow keys move a focused point.</p>
        <div class="schoolRules">
          <label>Minutes between lessons<input type="number" min="2" max="15" id="gap"></label>
          <label><input type="checkbox" id="hasLift"> Lift working</label>
        </div>
        <div class="fileRow">
          <button class="plain" id="saveMap">${icon('download')} Save map</button>
          <button class="plain" id="readMap">Load map</button>
          <input hidden type="file" id="campusFile" accept=".json,application/json" aria-label="Choose a saved map">
        </div>
        <p class="keyline">Save a local file to reuse the map and settings. Use example names only. Room A is upstairs and C is the lab. The three classes stay the same.</p>
      </div>
      <div id="editPoint"></div>
    </div>
    <p id="mapMessage" role="status"></p>`,
    button('close','Cancel') + '<button class="primary" id="tryMap">Test campus</button>');
  const drawing = $('#drawing');
  const message = (note = '') => { $('#mapMessage').textContent = note; };
  function warn(error) {
    message(error.message);
    $('#mapMessage').scrollIntoView({block:'nearest'});
  }
  function resetPreview() {
    previewing = false;
    $('#tryMap').textContent = 'Test campus';
    message();
  }
  function placePins() {
    const graph = makeRouting(layout);
    drawing.querySelector('svg').innerHTML = sketchLines(graph, active);
    for (const dot of drawing.querySelectorAll('button')) {
      const id = dot.dataset.point;
      const point = layout.places[id];
      dot.style.left = point.x / 8.4 + '%';
      dot.style.top = point.y / 4.8 + '%';
      dot.title = point.name;
      dot.setAttribute('aria-label', placeCode(id) + ' · ' + point.name);
      dot.setAttribute('aria-pressed', id === active);
    }
  }
  function options(ids) {
    return ids.map(id => `<option value="${id}">${placeCode(id)} · ${escapeText(layout.places[id].name)}</option>`).join('');
  }
  function inspect(id) {
    active = id;
    placePins();
    const index = campusRooms.indexOf(id);
    const point = layout.places[id];
    const peers = campusPoints.filter(other => canConnect(layout,id,other));
    const paths = [...Routing.links, ...layout.walks].filter(e => [e.from,e.to].includes(id));
    const rows = paths.map((e,i) => {
      const other = e.from === id ? e.to : e.from;
      const kind = !e.kind || e.kind === 'path' ? '' : ' · ' + e.kind;
      const time = e.id ? layout.times[e.id] : e.minutes;
      return `<div class="connection">
        <label>${escapeText(layout.places[other].name)}${kind}
          <input type="number" min="1" max="60" data-time="${i}" value="${Number.isFinite(time) ? time : ''}"></label>
        ${e.id ? '' : `<button data-remove="${i}" aria-label="Remove path to ${placeCode(other)}">${icon('x')}</button>`}
      </div>`;
    }).join('');
    $('#editPoint').innerHTML = `<label>Selected place<select id="placeList">${options([...campusRooms, ...campusPoints.filter(key => !campusRooms.includes(key))])}</select></label>
      <div class="namesRow"><label>Place name<input id="placeName" maxlength="24"></label>
      ${index >= 0 ? '<label>Seats<input type="number" id="capacity" min="1" max="100"></label>' : ''}</div>
      <h3>Connected paths · minutes</h3>${rows}
      ${peers.length && layout.walks.length < 12 ? `<div class="addWalk">
        <label>New ground-floor link<select id="peer">${options(peers)}</select></label>
        <button class="plain" id="connect">Add path</button></div>` : ''}
      <p class="keyline">Times work both ways. Added paths start at one minute. Close a path under Paths after applying the map.</p>`;
    $('#placeList').value = id;
    $('#placeList').onchange = e => { inspect(e.target.value); $('#placeList').focus(); };
    $('#placeName').value = point.name;
    $('#placeName').oninput = e => {
      point.name = e.target.value;
      $('#placeList').selectedOptions[0].textContent = placeCode(id) + ' · ' + point.name;
      placePins();
    };
    if (index >= 0) {
      $('#capacity').value = settings.seats[index];
      $('#capacity').oninput = e => settings.seats[index] = e.target.valueAsNumber;
    }
    for (const field of modal.querySelectorAll('[data-time]')) {
      const path = paths[field.dataset.time];
      field.oninput = () => {
        if (path.id) layout.times[path.id] = field.valueAsNumber;
        else path.minutes = field.valueAsNumber;
      };
    }
    for (const remove of modal.querySelectorAll('[data-remove]')) {
      remove.onclick = () => {
        layout.walks.splice(layout.walks.indexOf(paths[remove.dataset.remove]),1);
        resetPreview();
        inspect(id);
        $('#placeList').focus();
      };
    }
    if ($('#connect')) $('#connect').onclick = () => {
      layout.walks.push({from:id,to:$('#peer').value,minutes:1});
      resetPreview();
      inspect(id);
      [...modal.querySelectorAll('[data-time]')].at(-1).focus();
    };
  }

  function move(x,y) {
    const p = layout.places[active];
    p.x = Math.round(Math.max(80,Math.min(760,x)));
    p.y = Math.round(Math.max(55,Math.min(425,y)));
    placePins();
    resetPreview();
  }
  let drag;
  function moveTo(event) {
    const box = drawing.getBoundingClientRect();
    move(840*(event.clientX-box.left)/box.width,480*(event.clientY-box.top)/box.height);
  }
  drawing.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || !e.target.dataset.point) return;
    inspect(e.target.dataset.point);
    drag = e.pointerId;
    e.target.setPointerCapture(drag);
  };
  drawing.onpointermove = e => { if (drag === e.pointerId) moveTo(e); };
  drawing.onpointerup = drawing.onpointercancel = () => drag = undefined;
  drawing.onclick = e => {
    if (e.target.dataset.point) {
      inspect(e.target.dataset.point);
      if (e.detail === 0) $('#placeName').focus();
    }
    else moveTo(e);
  };
  drawing.onkeydown = e => {
    const arrows = {ArrowRight:[10,0],ArrowLeft:[-10,0],ArrowDown:[0,10],ArrowUp:[0,-10]};
    if (!Object.hasOwn(arrows,e.key)) return;
    e.preventDefault();
    if (active !== e.target.dataset.point) inspect(e.target.dataset.point);
    const [dx,dy] = arrows[e.key], p = layout.places[active];
    move(p.x + dx,p.y + dy);
    message(p.name + ' · ' + p.x + ', ' + p.y);
  };
  function populate() {
    $('#school').value = layout.name;
    $('#gap').value = settings.limit;
    $('#hasLift').checked = settings.lift;
    inspect('A');
    resetPreview();
  }
  populate();
  $('.workbench').oninput = resetPreview;
  $('#school').oninput = e => layout.name = e.target.value;
  $('#gap').oninput = e => settings.limit = e.target.valueAsNumber;
  $('#hasLift').onchange = e => settings.lift = e.target.checked;
  function validated() {
    if (!validSettings({...settings, closed:[]})) throw Error('Enter 1–100 seats for every room and 2–15 minutes between lessons. Use whole numbers.');
    return editorPackage(layout,settings);
  }
  $('#saveMap').onclick = () => {
    try {
      download(JSON.stringify(validated(),null,2),'campus.json','application/json');
      message('Map file prepared. Use Load map to open it again.');
    } catch (error) { warn(error); }
  };
  $('#readMap').onclick = () => $('#campusFile').click();
  $('#campusFile').onchange = async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 64000) throw Error('Choose a small RoomShift JSON file.');
      const parsed = parseCampus(await file.text());
      if (!drawing.isConnected) return;
      ({layout,settings} = parsed);
      populate();
      message('Map loaded into the editor. Test campus to apply it.');
    } catch (error) {
      if (drawing.isConnected) warn(error instanceof SyntaxError ? Error('Choose a RoomShift map in JSON format.') : error);
    }
  };
  $('#tryMap').onclick = () => {
    try {
      validated();
      if (previewing) return applyCampus(layout,settings);
      message('Start a new simulation? This replaces this tab’s map, reports, closures and timetable. Save the map first if you want to reuse it.');
      previewing = true;
      $('#tryMap').textContent = 'Start simulation';
      $('#mapMessage').scrollIntoView({block:'nearest'});
    } catch (error) { warn(error); }
  };
}
