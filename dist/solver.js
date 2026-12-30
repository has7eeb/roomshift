// Times are fictional minutes. Each entry is the longer of the incoming and
// outgoing trips. Keep columns in room order A, B, C, D.
const rooms = ['North Hall', 'Commons', 'Science Lab', 'Studio'];
const classes = [
  { name: 'Digital', size: 24, icon: 'laptop', needs: 'Step-free access', times: [4, 3, 6, 2] },
  { name: 'History', size: 28, icon: 'book', needs: 'Standard room', times: [4, 2, 4, 4] },
  { name: 'Science', size: 18, icon: 'flask', needs: 'Fitted lab', times: [7, 4, 2, 5] }
];

const originalRooms = [0, 1, 2];
const presets = [
  { name: 'Lift outage', detail: 'A step-free detour to North Hall.', lift: false, seats: [28, 30, 20, 16] },
  { name: 'Normal operations', detail: 'All rooms and the lift are open.', lift: true, seats: [28, 30, 20, 16] },
  { name: 'Extra seating', detail: 'The Studio now fits Digital.', lift: false, seats: [28, 30, 20, 24] },
  { name: 'Limited capacity', detail: 'North Hall has two fewer seats.', lift: false, seats: [26, 30, 20, 16] },
  { name: 'Room closure', detail: 'Commons is unavailable today.', lift: true, seats: [28, 30, 20, 28], closed: [1] }
].map(settings => ({ limit: 5, closed: [], delays: {}, ...settings }));

function journey(campus, course, room) {
  const reported = campus.delays?.[course + '-' + room];
  if (reported !== undefined) return reported;
  if (course === 0 && room === 0 && !campus.lift) return 13;
  return classes[course].times[room];
}

// Keep every reason so staff can see why a seemingly empty room cannot be used.
function conflicts(campus, course, room) {
  const group = classes[course];
  const capacity = campus.seats[room];
  const minutes = journey(campus, course, room);
  const issues = [];

  if (campus.closed?.includes(room)) issues.push('Room closed');
  if (!Number.isFinite(capacity)) issues.push('Unverified capacity');
  else if (capacity < group.size) issues.push('Only ' + capacity + ' seats for ' + group.size + ' students');
  if (course === 2 && room !== 2) issues.push('Science needs a fitted lab');
  if (!Number.isFinite(minutes) || minutes < 0) issues.push('Unverified journey');
  else if (minutes > campus.limit) issues.push(minutes + ' min exceeds the ' + campus.limit + ' min changeover');
  return issues;
}

function affectedClasses(campus, order) {
  return order.flatMap((room, course) => conflicts(campus, course, room).length ? [course] : []);
}

function rankPlans(a, b) {
  return a.moves - b.moves || a.worst - b.worst || a.total - b.total;
}

// For three classes we can try all 24 assignments, including the ones we
// reject. Each index in order is a class, and its value is a room.
function solve(campus, current = originalRooms) {
  const options = [];
  let examined = 0;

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

// A report changes only the reported constraint. Staff still decide which
// schedule to use. If times disagree, retain the longer trip for review.
function withReport(campus, report) {
  const { room, course, type, minutes } = report;
  if (type === 'closure') {
    return { ...campus, closed: [...new Set([...campus.closed, room])] };
  }
  const next = { ...campus, delays: { ...campus.delays } };
  if (type === 'lift') next.lift = false;
  const key = course + '-' + room;
  const minimum = type === 'lift' ? classes[course].times[room] : journey(campus, course, room);
  next.delays[key] = Math.max(minimum, campus.delays[key] || 0, minutes);
  return next;
}

if (typeof module !== 'undefined') {
  module.exports = { classes, solve, journey, conflicts, presets, withReport };
}
