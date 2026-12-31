# RoomShift

You’ve got five minutes to get to your next lesson. The lift’s broken and the quickest step-free route takes 13 minutes. What are you meant to do?

That’s the problem I picked for my solo project at Cosmo Hacks. My idea was pretty simple. What if the college could move the lesson instead?

## Who I made it for

**Students** can check where their next lesson is and report a problem getting there. They don’t have to give their name or explain why they need step-free access.

**College timetabling and support staff** can see which classes are affected, compare rooms and decide whether to approve a change.

## Try it yourself

[Download the project](https://github.com/has7eeb/roomshift/archive/refs/heads/main.zip), unzip it and open [`dist/index.html`](dist/index.html) in your browser. You don’t need an account or an API key.

1. Start on **Staff desk**. The first card shows who’s affected, which rooms could change and how much time each class would gain or lose. Click **Review room changes**.
2. Check what happens to History as well as Digital, then click **Approve**.
3. Switch to **Student view** and choose **Digital**. You should see Commons and a three-minute journey.
4. Try **Report a barrier** and choose the issue. On the staff side, open **Review reports** to verify or reject it. **Reports** is also where staff can resolve a verified problem once it’s fixed.

The preview shows the number of students who would move, the seats in each room and the time left for each class. Try **Scenario → Extra seating** and click **Review room changes → Compare options** to see why moving one class wins.

On a phone, **Student view** puts the room and any warning first. Tap **Show campus map** to compare routes. If the room is confirmed and the trips fit, **Directions to class** gives the steps without opening the map. When reporting a barrier you can choose **I don’t know the time**.

To use the map with the keyboard, press Tab until the map gets a focus outline. Use **+** or **−** to zoom and the **arrow keys** to pan when zoomed in. **Home** centres the map and **Escape** closes the layer menu or the expanded map. You can also use the on-screen pan buttons.

Both views run in the same tab. Harbour College, the timetable and all the journey times are made up for the demo. Nothing gets sent to a real college.

## Run a practice session

With Node.js installed, run `node trial.cjs` in the project folder. It builds **RoomShift-Trial.html**. You can take that one file to a laptop and open it in a browser offline. On a hosted copy, add `?trial=1` to the address.

The practice session starts in Student view with Digital in North Hall and the lift working. Choose **Report a barrier → Lift out of service → I don’t know the time**. Send the report and open the staff desk in the same tab. Verify the report and check the journey time before approving a move. I kept this example separate so each person can start with a clean timetable.

Use **New session → Start fresh** between people. Refreshing the practice page also clears the changes. This is a simulation, so use fictional details only.

## How I show people around

The guide stays on screen while you use the app. It checks what’s happening in the timetable so it can tell you what to try next. **Show me** jumps to the button without clicking it. If I’m checking whether someone can find their own way around, I choose **Hide guide** first and record when they need help.

You can drag the map at normal zoom and double-click the background to zoom in. On a phone, expand the map first for free movement in both directions. You can still select a room to check its details.

## Try a different school

1. From the practice session, go to **Staff desk → Build a campus**. I kept the example to four rooms, ten other places and three classes. A is upstairs and C has the lab.
2. Name the school and rename A. Drag it, select it and tap the grid, or use the arrow keys while the point has focus. Moving a marker changes the drawing. Minutes come from the connected paths.
3. Try changing the lift time from one minute to four, with the lift working. Digital’s quickest step-free trip now takes seven minutes. You can also change seats, the time between lessons or add a ground-floor path. Use **Paths** on the dashboard to close a link.
4. **Save map** downloads a JSON file with the layout, path times, extra connections, seats, lift setting and time limit. **Load map** brings it back into the editor. It leaves reports, temporary closures and room decisions behind.
5. Choose **Test campus → Start simulation** to replace this tab’s example. Use **Edit campus** to make another change. Reset to return to Harbour College. Refreshing the practice session clears the custom map, so save it first.

Use example details. The drawing isn’t GPS or a surveyed floor plan. A staff member would have to check the actual routes, timings and access before using a plan in real life.

## Why swap two classes?

There’s already an empty room, so why can’t Digital just use it? The Studio only has 16 seats and there are 24 students in Digital. Commons has enough space, but History is in there.

Here’s the swap RoomShift suggests when the lift breaks down.

| Class | Before | After |
| --- | --- | --- |
| Digital | North Hall · 13 min | Commons · 3 min |
| History | Commons · 2 min | North Hall · 4 min |
| Science | Science Lab · 2 min | Science Lab · 2 min |

History now has a longer walk, but they can still get there within five minutes. Science keeps the lab.

To see how close this is, go to **Scenario**, choose **Limited capacity** and click **Apply scenario**. North Hall loses just two seats. History has 28 students and now only 26 would fit, so the swap stops working. You can see exactly why under **See why no rooms fit**.

## Try closing a path

1. Choose **Scenario → Normal operations → Apply scenario**. Digital takes four minutes to reach North Hall with the lift working. Click another route below the map, then **Directions** to see the difference.
2. Open **Paths**, tick **Media arcade** and choose **Update paths**. Digital can get to the lesson in five minutes. Click **After class** and you’ll see why the room still fails. Getting to the Media centre takes six minutes.
3. Try the **Lift and ramp closed** scenario. Digital can’t use the stairs, so there’s no step-free route to North Hall. History can still use the stairs. Close **North stairs** too and the swap stops working.

## How it works

I split the problem into two questions. How long does each journey take? Which rooms can everyone actually use?

The default [campus graph](dist/routes.js) has 14 places and 18 links across two floors. Each link has a time in minutes. I used Dijkstra’s algorithm to find the quickest open route. It keeps the best time it’s found to each place and remembers how it got there. That gives me the directions and the line on the map. Digital needs step-free access, so the search skips stairs for that class.

Each class starts and finishes somewhere different. RoomShift checks both trips because getting to one lesson on time doesn’t help if you’re late for the next one. The buttons above the map show the quickest times. The cards underneath let you compare another route without changing the timetable.

I kept the example small enough to check by hand. Three classes and four rooms give 24 possible ways to put each class in a different room.

The [JavaScript solver](dist/solver.js) rules out closed rooms, rooms that are too small and rooms without the equipment a class needs. It checks the longer trip into or out of each lesson. If the time is unknown or over the limit, that option is out.

If a few options work, RoomShift picks the one that moves the fewest classes. If there’s a tie, it compares the longest journey first and then the sum of the three classes’ longest trips.

The app uses HTML, CSS, JavaScript and an SVG map. To run the automatic checks, open a terminal in the project folder and run `node test.cjs` with Node.js installed.

The tests also list every simple route on this small graph and compare the quickest two with the search results. They check both lift states, every single path closure and every pair of closures, as well as all paths being open or closed.

The [browser checks](.github/workflows/qa.yml) run in GitHub Actions using Playwright and axe-core. They try the student and staff tasks at two screen widths in Chromium, Firefox and WebKit. The app itself works without those testing tools. Automated checks can miss things, so I still need feedback from people using it.

## What happens if two reports disagree?

Imagine the lift is out and someone puts four minutes on their report. The step-free detour still takes 13 minutes in the example. Even if staff verify the report, RoomShift keeps the longer time. I wanted the app to show the difference between what a student reports and what staff have checked.

A report waits for staff review before it affects the timetable search. Room changes pause while any report is waiting. A verified delay with no time makes the journey unknown. A lift report without a time triggers a search for an open route. If a confirmed delay was for a path that changes, it goes back to staff for review. The map hides the route when the room is closed, the journey is unknown or blocked, or the trip is under review.

**Verify** confirms the barrier. **Approve** moves classes. **Resolve** clears that report. If the scenario already has a broken lift, you’ll need to mark it working in **Scenario** as well. Undo checks the old rooms before putting anyone back.

To see this from the start, select **Scenario**, **Normal operations**, then **Apply scenario**. Report a lift outage from Digital and follow it through both views.

## What I’d improve next

I’d like to sit down with students and the people who actually change timetables and see what they find confusing. I’d also want to check the routes in person. The map is just an illustration, and trying every possible combination would be too slow for a whole college timetable.

## How I used AI

I’m still learning to code, so I used ChatGPT and Codex to help me write the code, test it, find mistakes and improve the design. The room swaps follow the rules above and don’t use AI.

## References

- [Goldington Academy’s SEND report, page 8](https://www.goldington.beds.sch.uk/ckfinder/userfiles/files/SEND/SEND%20Report%202025-26.pdf#page=8) covers timetable changes when a lift is unavailable.
- [LSE’s mobility guidance](https://info.lse.ac.uk/current-students/student-wellbeing/disability-wellbeing/mobility-difficulties) discusses the distance between classes.
- The font is DM Sans by the DM Sans Project Authors, included under the [SIL Open Font License](dist/OFL.txt).
