// A report is a claim until a member of staff checks it.
// The campus used by the solver is derived, never stored separately.
const reportNames = {
  lift: 'Lift out of service',
  delay: 'Journey takes longer',
  closure: 'Room closed',
  blocked: 'No accessible route'
};
const reportStates = {
  pending: 'Awaiting review',
  verified: 'Verified',
  rejected: 'Rejected',
  resolved: 'Resolved'
};

function validReport(report, index) {
  return report?.id === index + 1 && inRange(report.course, 0, classes.length - 1) &&
    inRange(report.room, 0, rooms.length - 1) &&
    typeof report.type === 'string' && typeof report.status === 'string' &&
    Object.hasOwn(reportNames, report.type) && Object.hasOwn(reportStates, report.status) &&
    (report.type !== 'lift' || report.room === northHall) &&
    (report.minutes === null || (['lift', 'delay'].includes(report.type) && inRange(report.minutes, 1, 60)));
}

function sessionWithCampus(data) {
  // A getter keeps calculated values out of the saved JSON.
  return Object.defineProperty(data, 'campus', {
    get() { return verifiedCampus(this.settings, this.reports); }
  });
}

function newSession() {
  return sessionWithCampus({
    settings: presets[0], order: originalRooms, previous: null, reports: [],
    log: [{ title: 'Simulation started', note: 'North Hall lift outage', time: 'Start' }]
  });
}

function readSession(raw) {
  const data = JSON.parse(raw);
  if (!validSettings(data?.settings) || !validOrder(data.order) ||
      (data.previous !== null && !validOrder(data.previous)) ||
      !Array.isArray(data.reports) || !data.reports.every(validReport) ||
      !Array.isArray(data.log) || !data.log.every(row =>
        ['title', 'note', 'time'].every(key => typeof row?.[key] === 'string'))) {
    throw new Error('Invalid saved demo');
  }
  return sessionWithCampus(data);
}

function pendingReports(session) {
  return session.reports.filter(r => r.status === 'pending');
}

function waitingForReview(session, course, room) {
  return pendingReports(session).some(r => r.room === room &&
    (r.type === 'closure' || r.type === 'lift' || r.course === course));
}

function submitReport(session, course, type, minutes) {
  const report = {
    id: session.reports.length + 1, room: session.order[course], course, type,
    minutes, status: 'pending'
  };
  if (!validReport(report, session.reports.length)) return null;
  session.reports.push(report);
  return report;
}

// The estimate for a lift journey may be stale once the lift changes state.
// Flag it for rechecking rather than applying it to a different route.
function reviewChangedRoute(session, oldLift) {
  if (session.campus.lift === oldLift) return [];
  const reopened = session.reports.filter(r => r.status === 'verified' && r.type === 'delay' &&
    r.room === northHall && classes[r.course].stepFree);
  for (const r of reopened) r.status = 'pending';
  return reopened;
}

function decideReport(session, id, status) {
  const report = session.reports.find(r => r.id === id);
  if (!report) return false;
  const allowed = report.status === 'pending' && ['verified', 'rejected'].includes(status) ||
    report.status === 'verified' && status === 'resolved';
  if (!allowed) return false;
  const oldLift = session.campus.lift;
  report.status = status;
  return reviewChangedRoute(session, oldLift);
}

function previewReport(session, report) {
  const copy = sessionWithCampus({
    settings: session.settings,
    reports: session.reports.map(r => ({ ...r }))
  });
  const reopened = decideReport(copy, report.id, 'verified');
  return { campus: copy.campus, recheck: reopened.length > 0 };
}

function changeSettings(session, settings, fresh) {
  if (!validSettings(settings)) return false;
  const oldLift = session.campus.lift;
  if (fresh) {
    session.order = originalRooms;
    session.previous = null;
    session.reports = [];
  }
  session.settings = settings;
  return reviewChangedRoute(session, oldLift);
}

function planAllowed(session, order) {
  return !pendingReports(session).length && canUseOrder(session.campus, order);
}
