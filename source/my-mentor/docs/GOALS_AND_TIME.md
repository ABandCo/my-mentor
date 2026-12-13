# Goal Studio and Time Mentor (1.7.0)

## Why the design looks like this (sources checked December 2026)
- Specific, difficult goals with feedback beat "do your best": Locke & Latham. In their reviews, specific hard goals led to higher performance in 64 of 66 studies; commitment is the boundary condition. https://goal-lab.psych.umn.edu/orgpsych/2020/readings/5.%20Motivation/Locke%20&%20Latham%20(2002).pdf
- Imagining success alone can hurt; contrasting the wish with the obstacle and adding an if-then plan (WOOP / MCII, Oettingen) helps. Most of that evidence comes from Oettingen's own lab, so treat it as promising, not settled. https://www.npr.org/2020/08/21/904680577/you-2-0-woop-woop
- If-then plans add a medium-to-large effect on goal attainment (Gollwitzer & Sheeran 2006). https://cancercontrol.cancer.gov/brp/constructs/implementation_intentions/ii5.html
- Android: an app cannot read other apps' screens without an Accessibility service, which Google Play restricts and which can see everything on screen (banking included); reading per-app usage time needs the user to grant "Usage access" in Settings. https://support.google.com/googleplay/android-developer/answer/10964491

## What other goal apps do well (and what we took)
| App | Strength | In My Mentor |
|---|---|---|
| Strides | Tracker types (habit, target, average, milestone) and a pace line that turns red when you fall behind | Pace status on every goal; targets with a unit; milestone line ("2 sessions more to reach 50%") |
| Habitica | Game rewards | Already has XP and badges; kept light on purpose (reviewers note the clutter) |
| Todoist | Projects, priorities, recurring tasks | Goals create a real planner task for the first action; Today shows each focus goal's next action |
| Notion | Build your own system, but nothing happens when you miss a week | The opposite: weekly review prompt, next-action prompts, auto-progress |
| Reclaim / Motion | Auto-schedule tasks into free time | Not yet (see roadmap) |
| OKR tools (Lattice) | Objectives with measurable key results, regular check-ins | Goal = objective, number+deadline = key result, weekly review = check-in |
Sources: https://clickup.com/blog/goal-tracking-apps/ , https://www.usemotion.com/blog/goal-tracking (vendor roundups: treat rankings with caution).

## What was built
- **Goals tab** (Goal Studio): up to 3 focus goals; each with number, deadline, why, if-then plan and ONE next action; pace, milestone line; weekly review; habit packs; Time Mentor card; link to the full goal tree (the old Goals screen, now at /goal-tree).
- **Guided wizard**: ready ideas (₹10 lakh billing, 12 posts, 8 networking, gym 12×, walk, sleep by 11, scrolling under 60, reading, family evening, first digital product) or your own; refuses goals with no number and no first action.
- **Goals that fill themselves**: billing (this month), focus minutes (this week), posts published (this week), days a habit was done (this week). Hand-updated goals stay hand-updated.
- **Habit packs** (for "no habits"): Morning foundation, CA practice engine, Evening shutdown, Move and breathe, Family and growth. Max 3 added at once, each with a minimum version; a warning appears above 5 active habits.
- **Time Mentor**: minutes per app (Instagram, YouTube, Facebook, WhatsApp, other) typed from Digital Wellbeing; your own daily limit; week bars; trend; hours you could reclaim; an if-then plan for the moment you scroll with a one-tap tiny habit.

## What is NOT built, and why
- **Counting reels**: not possible without reading other apps' screens. Not built on purpose.
- **Automatic minutes** (Usage access): possible, needs a native Android module and the user granting access in Settings. Not built yet.
- **Blocking apps**: use Digital Wellbeing app timers and Focus mode on the phone; blocking from inside this app would need the same restricted permissions.

## Roadmap for goals (ranked)
1. Auto-schedule each focus goal's weekly actions into free time blocks in the planner.
2. Goal-linked habit streak shown on the goal card (the habit is already linked; show it).
3. Partner goals: a shared goal that both see through Couple Space (the couple space already supports shared goals).
4. Monthly goal review report with a PDF.
5. "Pre-mortem" prompt before big goals (what would make this fail?).
6. Usage-access time tracking (opt-in) feeding Time Mentor automatically.
