// Each link is walkable in both directions. Minutes are fictional.
// Coordinates and optional bends belong to the 840 × 480 map, not the cost model.
function makeRouting(layout) {
  function place(name, x, y, floor = 0) {
    return { name, x, y, floor };
  }
  const nodes = {
    south: place('South entrance', 420, 432),
    media: place('Media centre', 330, 387),
    east: place('East court', 510, 387),
    square: place('Central square', 420, 342),
    lobby: place('North lobby', 510, 297),
    garden: place('West garden', 330, 297),
    terrace: place('Upper terrace', 420, 252, 1),
    library: place('Library', 510, 207),
    cafe: place('Café', 420, 252),
    prep: place('Prep room', 330, 207),
    A: place('North Hall', 560, 182, 1),
    B: place('Commons', 563, 360.5),
    C: place('Science Lab', 280, 182),
    D: place('Studio', 277, 360.5)
  };
  const roomIds = ['A', 'B', 'C', 'D'];

  function link(id, name, from, to, minutes, kind = 'path', bends = []) {
    return { id, name, from, to, minutes, kind, bends };
  }
  const links = [
    link('southWest', 'South walk', 'south', 'media', 1),
    link('southEast', 'East walk', 'south', 'east', 2),
    link('arcade', 'Media arcade', 'media', 'square', 1),
    link('court', 'Courtyard walk', 'east', 'square', 1),
    link('studio', 'Studio entrance', 'media', 'D', 1),
    link('commons', 'Commons entrance', 'east', 'B', 1),
    link('library', 'Library walk', 'east', 'library', 1, 'path', [[555, 409.5], [690, 342], [690, 297]]),
    link('bridge', 'Library link', 'library', 'cafe', 2),
    link('north', 'North passage', 'square', 'lobby', 1),
    link('cafe', 'Café passage', 'lobby', 'cafe', 1),
    link('garden', 'Garden walk', 'square', 'garden', 2),
    link('west', 'West passage', 'garden', 'cafe', 1),
    link('prep', 'Science corridor', 'cafe', 'prep', 1),
    link('lab', 'Lab entrance', 'prep', 'C', 1),
    link('lift', 'North Hall lift', 'lobby', 'A', 1, 'lift', [[600, 252], [555, 229.5]]),
    link('stairs', 'North stairs', 'lobby', 'A', 1, 'stairs', [[555, 274.5], [555, 207]]),
    link('ramp', 'Garden ramp', 'garden', 'terrace', 6, 'ramp', [[285, 274.5], [375, 229.5]]),
    link('gallery', 'Upper gallery', 'terrace', 'A', 3, 'path', [[510, 207]])
  ];

  // Each edited map gets a fresh graph and route cache. Never derive time
  // from the drawing. A link's duration is an explicit staff estimate.
  if (layout) {
    for (const [id, node] of Object.entries(nodes)) Object.assign(node, layout.places[id]);
    for (const edge of links) {
      edge.minutes = layout.times[edge.id];
      edge.bends = [];
      if (edge.kind === 'path') edge.name = nodes[edge.from].name + ' ↔ ' + nodes[edge.to].name;
      if (edge.kind === 'lift') edge.name = nodes.A.name + ' lift';
      if (edge.kind === 'ramp') edge.name = 'Ramp';
      if (edge.kind === 'stairs') edge.name = 'Stairs';
      if (edge.kind === 'stairs' || edge.kind === 'lift') {
        const a = nodes.lobby, b = nodes.A;
        const offset = edge.kind === 'stairs' ? 0.14 : -0.14;
        edge.bends = [[(a.x+b.x)/2 + offset*(a.y-b.y), (a.y+b.y)/2 + offset*(b.x-a.x)]];
      }
    }
    layout.walks.forEach(({ from, to, minutes }, i) => {
      links.push(link('walk' + i, nodes[from].name + ' ↔ ' + nodes[to].name, from, to, minutes));
    });
  }

  const adjacency = new Map(Object.keys(nodes).map(id => [id, []]));
  for (const edge of links) {
    adjacency.get(edge.from).push({ edge, to: edge.to });
    adjacency.get(edge.to).push({ edge, to: edge.from });
  }

  // Dijkstra's algorithm. With this few places a linear scan is enough to
  // choose the closest unsettled place. Remember the edge as well as the
  // predecessor because the stairs and lift share their endpoints.
  function shortest(start, end, stepFree, blocked) {
    const distance = new Map([[start, 0]]);
    const previous = new Map();
    const settled = new Set();
    while (true) {
      let current;
      let best = Infinity;
      for (const [id, minutes] of distance) {
        if (!settled.has(id) && minutes < best) {
          current = id;
          best = minutes;
        }
      }
      if (!current) return null;
      if (current === end) break;
      settled.add(current);
      for (const { edge, to } of adjacency.get(current)) {
        // A lesson room is a destination, never a public shortcut.
        if (roomIds.includes(to) && to !== end) continue;
        if (blocked.has(edge.id) || (stepFree && edge.kind === 'stairs')) continue;
        const candidate = best + edge.minutes;
        if (candidate >= (distance.get(to) ?? Infinity)) continue;
        distance.set(to, candidate);
        previous.set(to, { from: current, to, edge });
      }
    }
    const steps = [];
    for (let id = end; id !== start;) {
      const step = previous.get(id);
      steps.unshift(step);
      id = step.from;
    }
    return { start, end, steps, minutes: distance.get(end) };
  }

  // Reuse paths across the 24 room assignments. Discard the whole cache
  // whenever the lift or any walkway changes. Reports are applied separately.
  let networkKey;
  const cache = new Map();
  function route(campus, group, room, outgoing = false, compare = false) {
    const closures = campus.paths || [];
    const key = Number(campus.lift) + ':' + closures.join(',');
    if (key !== networkKey) {
      cache.clear();
      networkKey = key;
    }
    const start = outgoing ? roomIds[room] : group.before;
    const end = outgoing ? group.after : roomIds[room];
    const lookup = [start, end, !!group.stepFree, compare].join('/');
    if (cache.has(lookup)) return cache.get(lookup);
    const blocked = new Set(closures);
    if (!campus.lift) blocked.add('lift');
    const find = closed => shortest(start, end, group.stepFree, closed);
    const first = find(blocked);
    const choices = first ? [first] : [];
    if (first && compare) {
      // A distinct simple path omits at least one edge of the best one.
      // Also compare different ways between floors, even on a longer detour.
      let next = null;
      for (const { edge } of first.steps) {
        const other = find(new Set([...blocked, edge.id]));
        if (other && (!next || other.minutes < next.minutes)) next = other;
      }
      if (next) choices.push(next);
      const connectors = links.filter(edge => edge.kind !== 'path');
      if (nodes[start].floor !== nodes[end].floor) {
        for (const entry of connectors) {
          if (choices.some(path => path.steps.some(step => step.edge === entry))) continue;
          const exclude = connectors.filter(edge => edge !== entry).map(edge => edge.id);
          const other = find(new Set([...blocked, ...exclude]));
          if (other) choices.push(other);
        }
      }
      choices.sort((a, b) => a.minutes - b.minutes);
    }
    cache.set(lookup, choices);
    return choices;
  }

  return { nodes, links, roomIds, route };
}
const Routing = makeRouting();

if (typeof module !== 'undefined') module.exports = Routing;
