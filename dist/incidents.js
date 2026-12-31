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

function newSession(trial = false) {
  return sessionWithCampus({
    settings: trial ? presets[1] : presets[0], order: originalRooms, previous: null, reports: [],
    log: [{ title: 'Simulation started', note: trial ? 'Normal operations' : 'North Hall lift outage', time: 'Start' }]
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

// Recheck a delay if either of the two paths it described has changed.
// Changing seats or blocking an unrelated walkway leaves the report alone.
function pathSignature(campus, report) {
  return [false, true].map(outgoing => {
    const path = routing.route(campus, classes[report.course], report.room, outgoing)[0];
    return path ? path.steps.map(step => step.edge.id).join('/') : '-';
  }).join('|');
}

function reviewChangedRoute(session, before) {
  const after = session.campus;
  const reopened = session.reports.filter(report => report.status === 'verified' &&
    report.type === 'delay' && pathSignature(before, report) !== pathSignature(after, report));
  for (const report of reopened) report.status = 'pending';
  return reopened;
}

function decideReport(session, id, status) {
  const report = session.reports.find(r => r.id === id);
  if (!report) return false;
  const allowed = report.status === 'pending' && ['verified', 'rejected'].includes(status) ||
    report.status === 'verified' && status === 'resolved';
  if (!allowed) return false;
  const before = session.campus;
  report.status = status;
  return reviewChangedRoute(session, before);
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
  const before = session.campus;
  if (fresh) {
    session.order = originalRooms;
    session.previous = null;
    session.reports = [];
  }
  session.settings = settings;
  return reviewChangedRoute(session, before);
}

function planAllowed(session, order) {
  return !pendingReports(session).length && canUseOrder(session.campus, order);
}
