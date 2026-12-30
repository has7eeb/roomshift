// Times are fictional minutes. Each entry is the longer of the incoming and
// outgoing trips. Keep columns in room order A, B, C, D.
const rooms = ['North Hall', 'Commons', 'Science Lab', 'Studio'];
const classes = [
  { name: 'Digital', size: 24, icon: 'laptop', needs: 'Step-free access', stepFree: true, times: [4, 3, 6, 2] },
  { name: 'History', size: 28, icon: 'book', needs: 'Standard room', times: [4, 2, 4, 4] },
  { name: 'Science', size: 18, icon: 'flask', needs: 'Fitted lab', lab: true, times: [7, 4, 2, 5] }
];

const originalRooms = [0, 1, 2];
const presets = [
  { name: 'Lift outage', detail: 'A step-free detour to North Hall.', lift: false, seats: [28, 30, 20, 16] },
  { name: 'Normal operations', detail: 'All rooms and the lift are open.', lift: true, seats: [28, 30, 20, 16] },
  { name: 'Extra seating', detail: 'The Studio now fits Digital.', lift: false, seats: [28, 30, 20, 24] },
  { name: 'Limited capacity', detail: 'North Hall has two fewer seats.', lift: false, seats: [26, 30, 20, 16] },
  { name: 'Room closure', detail: 'Commons is unavailable today.', lift: true, seats: [28, 30, 20, 28], closed: [1] }
].map(settings => ({ limit: 5, closed: [], delays: {}, ...settings }));

const northHall = 0;
const scienceLab = 2;
const detourMinutes = 13;

function inRange(n, low, high) {
  return Number.isInteger(n) && n >= low && n <= high;
}

function validSettings(campus) {
  return typeof campus?.lift === 'boolean' && inRange(campus.limit, 2, 15) &&
    Array.isArray(campus.seats) && campus.seats.length === rooms.length &&
    campus.seats.every(n => inRange(n, 1, 100)) &&
    Array.isArray(campus.closed) && campus.closed.every(id => inRange(id, 0, rooms.length - 1));
}

function validOrder(order) {
  return Array.isArray(order) && order.length === classes.length &&
    new Set(order).size === classes.length && order.every(id => inRange(id, 0, rooms.length - 1));
}

// Rebuild from the scenario each time. Resolving one incident cannot
// accidentally reopen a room that another incident still closes.
function verifiedCampus(settings, reports) {
  const closed = new Set(settings.closed);
  const delays = {};
  const blocked = [];
  let lift = settings.lift;
  for (const report of reports) {
    if (report.status !== 'verified') continue;
    const { type, course, room, minutes } = report;
    const key = course + '-' + room;
    if (type === 'closure') closed.add(room);
    if (type === 'blocked') blocked.push(key);
    if (type === 'lift') lift = false;
    if (type === 'delay' && minutes === null) delays[key] = null;
    if ((type === 'lift' || type === 'delay') && minutes !== null && delays[key] !== null) {
      delays[key] = Math.max(delays[key] || 0, minutes);
    }
  }
  return { ...settings, closed: [...closed], lift, delays, blocked };
}

function journey(campus, course, room) {
  const key = course + '-' + room;
  if (campus.closed?.includes(room) || campus.blocked?.includes(key)) return null;
  const group = classes[course];
  const detour = group.stepFree && room === northHall && !campus.lift;
  const baseline = detour ? detourMinutes : group.times[room];
  const estimate = campus.delays?.[key];
  if (!Number.isFinite(baseline) || baseline < 0) return null;
  if (estimate === undefined) return baseline;
  if (!Number.isFinite(estimate) || estimate < 0) return null;
  return Math.max(baseline, estimate);
}

// Keep every reason so staff can see why a seemingly empty room cannot be used.
function conflicts(campus, course, room) {
  const group = classes[course];
  const capacity = campus.seats[room];
  const minutes = journey(campus, course, room);
  const issues = [];

  if (!Number.isFinite(capacity)) issues.push('Unverified capacity');
  else if (capacity < group.size) issues.push('Only ' + capacity + ' seats for ' + group.size + ' students');
  if (group.lab && room !== scienceLab) issues.push('Science needs a fitted lab');
  if (!inRange(campus.limit, 2, 15)) issues.push('Invalid changeover');
  if (campus.closed?.includes(room)) issues.push('Room closed');
  else if (campus.blocked?.includes(course + '-' + room)) issues.push('No accessible route');
  else if (minutes === null) issues.push('Unverified journey');
  else if (minutes > campus.limit) issues.push(minutes + ' min exceeds the ' + campus.limit + ' min changeover');
  return issues;
}

function affectedClasses(campus, order) {
  return order.flatMap((room, course) => conflicts(campus, course, room).length ? [course] : []);
}

function canUseOrder(campus, order) {
  return validSettings(campus) && validOrder(order) && affectedClasses(campus, order).length === 0;
}

// Explain a shared-room conflict even if each class fits somewhere on its own.
function bottleneck(campus) {
  const choices = classes.map((group, i) => rooms.flatMap((_, room) =>
    conflicts(campus, i, room).length ? [] : [room]));
  const none = choices.flatMap((list, i) => list.length ? [] : [classes[i].name]);
  if (none.length) return 'No suitable room for ' + none.join(' or ') + '. Check the requirements with staff.';
  for (const [i, list] of choices.entries()) {
    if (list.length !== 1) continue;
    const other = choices.findIndex((r, j) => j > i && r.length === 1 && r[0] === list[0]);
    if (other !== -1) {
      return classes[i].name + ' and ' + classes[other].name + ' both need ' + rooms[list[0]] +
        '. They cannot use it at the same time. Ask staff for another room or time.';
    }
  }
  return 'There are too few suitable rooms for simultaneous classes. Ask staff about another time.';
}

function rankPlans(a, b) {
  return a.moves - b.moves || a.worst - b.worst || a.total - b.total;
}

// For three classes we can try all 24 assignments, including the ones we
// reject. Each index in order is a class, and its value is a room.
function solve(campus, current = originalRooms) {
  const options = [];
  let examined = 0;
  if (!validSettings(campus) || !validOrder(current)) return { examined, options };

  function assignNext(order) {
    if (order.length < classes.length) {
      for (let room = 0; room < rooms.length; room++) {
        if (!order.includes(room)) assignNext([...order, room]);
      }
      return;
    }

    examined++;
    if (affectedClasses(campus, order).length) return;
    const times = order.map((room, course) => journey(campus, course, room));
    options.push({
      order,
      moves: order.filter((room, course) => room !== current[course]).length,
      worst: Math.max(...times),
      total: times.reduce((sum, minutes) => sum + minutes, 0)
    });
  }

  assignNext([]);
  return { examined, options: options.sort(rankPlans) };
}

if (typeof module !== 'undefined') {
  module.exports = { classes, solve, journey, conflicts, presets, verifiedCampus,
    canUseOrder, validSettings, bottleneck };
}
