# Notification engine (1.5.0)

## The wake-up bug and its fix
Before 1.5.0 the first time the app was opened after 5 AM was stored as the wake time, so opening the app at 10:00 looked like waking at 10:00.
Now three things are separate (`src/lib/wake.ts`): **target** (your setting), **actual** (only what you confirm) and **confirmedAt** (when you told the app).
- Reminder at the target time with buttons: *I'm awake* (records the moment you press), *Snooze 10*, *Snooze 20* (max 3 per day; records nothing).
- Optional follow-ups (0, 1 or 2, 20 minutes apart). Never more. Nothing is sent after you confirm.
- Opening the app late shows: "We haven't recorded your wake-up time yet. When did you actually wake up?" with time chips and a manual HH:MM field (cannot be in the future). It never assumes the time you opened the app.
- Late response: "You planned to wake up at 06:30, but checked in at 08:15 (1 h 45 min later). What happened today?" plus one-tap reasons.
- Old 1.4.0 rows (which stored the app-open time) are treated as unconfirmed.
- Weekly view counts unconfirmed days as "not recorded", never as late. A trend line appears only after three confirmed days.

## My Notification Brain (Settings → My Notification Brain)
20 categories, each with on/off, most per day, priority, days and a time window; 7 personalities plus your own instructions; an overall daily limit; wake follow-ups; your own reminders and yearly special dates; a delivery check with a real test notification.
Decision engine (`src/lib/brain.ts`): duplicates removed, off/day/window filters, collisions (higher score wins), per-category and daily caps in score order. Wake-up and your own reminders are never dropped by caps. The score formula is shown in the app.
Deadlines: for a task with a deadline, reminders at 5 h, 3 h and 1 h before; they stop when the task is marked done. A task moved 2+ times triggers one "is it difficult or being avoided?" nudge.
The engine suggests changes (e.g. "none of the last 8 water reminders were opened: reduce to one a day?") but only applies them if you tap yes.

## Delivery tracking (on the phone, honest)
Scheduled → (time passed) → Delivered (seen in the notification tray) → Opened → Acted. A scheduled notification is never reported as delivered. Android does not tell an app whether a notification was shown unless it is still in the tray, so "delivered" can undercount.
Scheduling is serialised (one run at a time) and every notification has a stable id derived from its kind and time, so scheduling twice cannot create duplicates. The phone holds at most 180 pending alarms.

## Limits you should know
- Server-side delivery to a closed app needs Firebase (not set up). Until then notifications are scheduled on the phone for the next 3 days after each time the app is opened; phone battery settings can delay them (set My Mentor to Unrestricted battery).
- The notification history is stored on the phone, not in the cloud.
- Updating the Krishna prompt (tone preferences, never assume wake time) needs the `mentor` Edge Function to be redeployed.
