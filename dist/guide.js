// Pick a hint from the actual timetable, even if someone explores out of order.
let guideOpen = true;

function nextHint(affected, results, waiting) {
  const changed = state.order.some((room, i) => room !== originalRooms[i]);
  if (studentView) {
    if (waiting.length) return ['Hand over to staff', 'Your room hasn’t changed. Switch to Staff desk in this tab to check the report.', 'staff'];
    if (affected.length) return ['Check the problem', 'Switch to Staff desk to see which classes need help and compare rooms.', 'staff'];
    if (changed) {
      const index = state.order.findIndex((room, i) => room !== originalRooms[i]);
      if (state.order[selectedClass] === originalRooms[selectedClass])
        return ['See who moved', 'Choose ' + classes[index].name + ' to find the new room.', 'pick', index];
      return ['Find your new room', 'Read the room name and journey time. Open Directions to class to check each step.', 'toClass'];
    }
    const useLift = state.order[0] === northHall && state.campus.lift;
    if (useLift && selectedClass !== 0) return ['Try the lift example', 'Select Digital. This class needs a step-free route.', 'pick', 0];
    return useLift
      ? ['Imagine the lift breaks', 'You have ' + state.campus.limit + ' minutes to reach Digital. Choose Report a barrier to tell staff about the lift.', 'report']
      : ['Report a problem', 'Imagine this room has closed. Choose Report a barrier, then Room closed.', 'report'];
  }
  if (waiting.length) return ['Check the report', 'Open Review reports. Verify a barrier only if you’ve checked it. This won’t move anyone yet.', 'reports'];
  if (proposal) return ['Check both journeys', 'Compare the changes for each class. Choose Approve to move them, or Cancel to keep the timetable.', 'approve'];
  if (affected.length) return results.options.length
    ? ['Compare the rooms', 'Choose Review room changes to see who would move and how much time each class has left.', 'solve']
    : ['No rooms fit', 'Choose See why no rooms fit. Check seats, travel times and room requirements before changing the scenario.', 'explain'];
  if (changed) return ['Check the student’s view', 'The move is approved. Switch to Student view to find the new room and directions.', 'student'];
  return ['Try a student report', 'Switch to Student view to report a problem. Both roles share this tab.', 'student'];
}

function renderGuide(affected, results, pending) {
  const [title, tip, action, id] = nextHint(affected, results, pending);
  const find = button('point', 'Show me', 'pin', 'hintJump',
    `data-target="${action}" ${id === undefined ? '' : 'data-choice="' + id + '"'}`);
  const toggle = button('guide', guideOpen ? 'Hide guide' : 'Show guide', guideOpen ? 'x' : 'help',
    'guideToggle', `aria-expanded="${guideOpen}" aria-controls="guideTip"`);
  $('#coach').innerHTML = `<div class="wrap guideBar">
    <div id="guideTip" role="status" ${guideOpen ? '' : 'hidden'}>
      <strong>${title}</strong> <span>${tip}</span></div>
    ${guideOpen ? find : ''}${toggle}</div>`;
}

function pointToAction() {
  const { target, choice } = $('[data-action="point"]').dataset;
  const selector = '[data-action="' + target + '"]' + (choice === undefined ? '' : '[data-id="' + choice + '"]');
  const item = $('aside ' + selector) || $(selector);
  if (!item) return;
  item.scrollIntoView({ block: 'center', inline: 'nearest' });
  item.focus({ preventScroll: true });
  item.classList.add('highlight');
  item.addEventListener('blur', () => item.classList.remove('highlight'), { once:true });
}

function dialogHint(title) {
  if (!guideOpen) return '';
  const lift = state.order[selectedClass] === northHall && state.campus.lift;
  const tips = {
    'Report a barrier': lift ? 'Choose Lift out of service, tick I don’t know the time and send to staff.' :
      'Select the problem you want to test, then send it to staff.',
    'Awaiting staff review': 'Choose Open staff desk to play the other role in this tab.',
    'Student reports': pendingReports(state).length ? 'For this exercise assume the report is accurate. Check the impact, then choose Verify.' : '',
    'Scenario settings': 'Choose a preset or edit the settings, then select Apply scenario.'
  };
  return tips[title] ? `<p class="miniHint">${tips[title]}</p>` : '';
}
