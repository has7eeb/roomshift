# RoomShift

You’ve got five minutes to get to your next lesson. The lift’s broken and the only step-free route takes 13 minutes. What are you meant to do?

That’s the problem I picked for my solo project at Cosmo Hacks. My idea was pretty simple. What if the college could move the lesson instead?

## Who I made it for

**Students** can check where their next lesson is and report a problem getting there. They don’t have to give their name or explain why they need step-free access.

**College timetabling and support staff** can see which classes are affected, compare rooms and decide whether to approve a change.

## Try it yourself

[Download the project](https://github.com/has7eeb/roomshift/archive/refs/heads/main.zip), unzip it and open [`dist/index.html`](dist/index.html) in your browser. You don’t need an account or an API key.

1. Start on **Staff desk** and click **Review room changes**.
2. Check what happens to History as well as Digital, then click **Approve**.
3. Switch to **Student view** and choose **Digital**. You should see Commons and a three-minute journey.
4. Try **Report a barrier**. Go back to **Staff desk** and open **Activity** to see the report.

Both views run in the same tab. Harbour College, the timetable and all the journey times are made up for the demo. Nothing gets sent to a real college.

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

## How it works

I kept the example small enough to check by hand. Three classes and four rooms give 24 possible ways to put each class in a different room.

The [JavaScript solver](dist/solver.js) rules out closed rooms, rooms that are too small and rooms without the equipment a class needs. It checks the longer trip into or out of each lesson. If the time is unknown or over the limit, that option is out.

If a few options work, RoomShift picks the one that moves the fewest classes. If there’s a tie, it compares the longest journey first and then the total travel time.

The app uses HTML, CSS, JavaScript and an SVG map. To run the automatic checks, open a terminal in the project folder and run `node test.cjs` with Node.js installed.

## What I’d improve next

I’d like to sit down with students and the people who actually change timetables and see what they find confusing. I’d also want to check the routes in person. The map is just an illustration, and trying every possible combination would be too slow for a whole college timetable.

## How I used AI

I’m still learning to code, so I used ChatGPT and Codex to help me research and plan the project, write the code, test it, find mistakes and improve the design. They also helped me with the map and this README. The room swaps follow the rules above and don’t use AI.

## References

- [Goldington Academy’s SEND report, page 8](https://www.goldington.beds.sch.uk/ckfinder/userfiles/files/SEND/SEND%20Report%202025-26.pdf#page=8) covers timetable changes when a lift is unavailable.
- [LSE’s mobility guidance](https://info.lse.ac.uk/current-students/student-wellbeing/disability-wellbeing/mobility-difficulties) discusses the distance between classes.
- The font is DM Sans by the DM Sans Project Authors, included under the [SIL Open Font License](dist/OFL.txt).
