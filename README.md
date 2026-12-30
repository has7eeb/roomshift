# RoomShift

A classroom relocation simulator for students who need step-free access and the staff who manage room changes.

A lift outage turns a four-minute journey into thirteen minutes in a fictional college. Five minutes separate classes. RoomShift checks the whole timetable before proposing a change. A staff member can review it, reject it or approve it in this demo.

## Try it

Open **dist/index.html** in a modern browser. The fonts, map and solver are bundled. No dependencies, account, paid API or live student data are needed. If your browser restricts local files, run `python -m http.server 8000 --directory dist` from the project folder and open http://localhost:8000.

1. Select **View constraints** to see the checks for every class and room.
2. Select **Find a room swap**. Digital changes from A to B, History changes from B to A, and Science keeps C. The longest journeys become 3, 4 and 2 minutes.
3. Approve to update the simulated timetable. Read the class update or export a CSV. Check the activity log, then undo the approval from Overview.
4. Under **Change scenario**, try **Extra seating** for a one-class move or **Limited capacity** for a case with no valid move. Choosing a preset requires applying it.
5. Use **Report barrier** to test a different travel time for Digital. This creates a local example, restores the original room assignments and models an unavailable lift. Reset clears the demo log.

## Why this problem matters

[Goldington Academy's SEND report](https://www.goldington.beds.sch.uk/ckfinder/userfiles/files/SEND/SEND%20Report%202025-26.pdf#page=8) describes timetable changes when the lift is unavailable. [LSE's mobility guidance](https://info.lse.ac.uk/current-students/student-wellbeing/disability-wellbeing/mobility-difficulties) discusses reducing distances between classes. These examples informed the problem choice. No campus records were taken from either institution.

## How it works

- **dist/solver.js** holds the classroom capacities, example journey times, scenarios and selection rules. The search recursively tries every unused room for the next class. Three classes and four rooms give 4 × 3 × 2 = 24 assignments.
- A class must fit the room, Science needs the lab and each journey must be verified and within the changeover time. Each time is the longer of the inbound and outbound trips for that class and room. Only Digital needs the step-free alternative in this sample.
- Feasible options rank by number of moves, then longest journey, then total travel time. No valid option means staff must revisit the constraints. The solver never silently relaxes a requirement.
- **dist/app.js** renders scenarios, reviews, approvals, local activity, room details and exports. **dist/map.js** draws the schematic campus with SVG. **dist/style.css** controls responsive design, focus states and reduced motion.
- This small exhaustive search grows rapidly with more rooms. A full campus pilot would need verified accessibility data, additional constraints, staff authentication and a larger scheduling solver. The map is an illustration. It cannot direct people around real buildings.
- Browser session storage retains scenario state where available. Approvals have no effect outside the demo and no notices are sent. The app has no runtime AI, live sensors or external API calls.

## Tests

Run `node test.cjs` with Node.js 24. It exercises standard scenarios, the changeover boundary, unknown timing, approvals and simulated reports. A separate reference loop compares feasible assignments across 6,174 combinations of capacity and time. This tests software behaviour only. No live campus trial has been performed.

## Development and acknowledgements

This prototype was developed during Cosmo Hacks 2026. The participant selected the concept, solo scope and £0 budget. OpenAI ChatGPT and Codex assisted with research, planning, writing the implementation and tests, generating the SVG campus in code, debugging and documentation. The synthetic examples are original to this project. No previous hackathon project code was imported into this build.

DM Sans is by the DM Sans Project Authors, distributed under the SIL Open Font License in dist/OFL.txt. The remaining visuals are code-drawn. The Git commits record development checkpoints made with AI assistance.
