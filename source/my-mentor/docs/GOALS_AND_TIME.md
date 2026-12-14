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

## Added in the goals upgrade (after 1.7.0)
Goals now get one honest daily question and a visible record, instead of only a number.
- **"Closer today?" log** per focus goal: Yes, a real step / A small step / Not today, plus an optional one-line "what I did". For "Not today" one tap on why (no time, next step unclear, avoided it, low energy, other). Stored in `journal_entries` as `glog:<goalId>:<date>` (kind `goal_log`); saving again replaces that day. Logic in `src/lib/goal-log.ts` (Progress Principle, Amabile).
- **Momentum**: a 4-week dot chain per goal (unrecorded days are grey, never shown as a miss) and "days closer this week" (Monday to today).
- **Never miss twice** (Atomic Habits): when the last two recorded days were "Not today", a gentle line tailored to the last reason and one tap to shrink the next action to a 2-minute version. The full step is kept and comes back once the 2-minute version is done; a 2-minute step logs as a small step and does not add to the goal's number.
- **Lead measure** (4DX): optional key weekly action and count. Scoreboard = "Yes" days this week vs the target; "behind" only counts full days already gone, so Monday is never behind.
- **Identity line** ("I am becoming someone who…") and **why it matters** on each card; **pre-mortem** question in the wizard (Gary Klein) that can be turned into the if-then plan.
- **Weekly review**: each goal's last 7 days (counts, lead score, notes, reasons), wins, what blocked, and next week's one action per goal (it replaces that goal's next step and goes into today's planner). Old review rows still read fine.
- **Compact Goals tab**: all focus goals fit on one screen; details open on tap; Goal science, other goals, habit packs and completed goals are folded.
- **Home card** (`GoalToday`): one row per focus goal with %, the three one-tap answers, the next action and the never-miss-twice line.
- Doing a goal's next action also records today as a step. No new notifications were added.
- For Home and the widget: `goalTodayList(cols, today, measures?)`, `goalLogRow(goalId, date, closer, extra?)`, `closerOn(cols, goalId, date)` in `goal-studio.ts`.

## What is NOT built, and why
- **Counting reels**: not possible without reading other apps' screens. Not built on purpose.
- **Automatic minutes** (Usage access): possible, needs a native Android module and the user granting access in Settings. Not built yet.
- **Blocking apps**: use Digital Wellbeing app timers and Focus mode on the phone; blocking from inside this app would need the same restricted permissions.

## Roadmap for goals (ranked)
1. Auto-schedule each focus goal's weekly actions into free time blocks in the planner.
2. Goal-linked habit streak shown on the goal card (the habit is already linked; show it).
3. Partner goals: a shared goal that both see through Couple Space (the couple space already supports shared goals).
4. Monthly goal review report with a PDF.
5. ~~"Pre-mortem" prompt before big goals~~ (done in the wizard).
6. Usage-access time tracking (opt-in) feeding Time Mentor automatically.
