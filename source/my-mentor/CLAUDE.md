# My Mentor: instructions for Claude (read this first)

Owner: Arpan Bohra, practising CA (GST litigation first). Users: Arpan and his wife Priya. Private family app, two phones. The AI mentor is called **Krishna** (a guru plus a modern "Chanakya Niti" voice). Reply to the owner in plain language: he is a layman for software. Be honest about what is and is not verified.

## What it is
Expo / React Native (expo-router, TypeScript) app, offline-first, syncing to Supabase when signed in. Android APK is built on GitHub Actions (no Expo account needed). Version 1.8.0, versionCode 100 (jumped from 13 on 14 Dec 2026 so no older Expo or CI build can ever be "newer"), package `com.arpanbohra.mymentor`.

## Commands (run in this folder)
```
npm ci
npm test                                   # 222 tests, Node 22+; must stay green
node node_modules/typescript/bin/tsc --noEmit
node node_modules/expo/bin/cli export --platform web --output-dir dist-web   # proves the bundle builds
node scripts/sync-nudge-copy.mjs           # after editing src/lib/nudges.ts (a test checks the server copy)
```
Read `AGENTS.md` too (Expo changes fast: check docs for any Expo/EAS/RN API before using it).

## Map
- `src/app` screens (expo-router). Tabs: Home, Habits, Goals, Mentor (orb), Grow, Me. Other routes: planner, focus, time-mentor, goal-tree, notification-brain, couple, work, reports, settings, memory, comm-lab, comm-practice, onboarding, sign-in.
- `src/lib` pure logic (unit-tested, no React): `wake.ts` (target/actual/confirmed wake times), `brain.ts` (20 notification categories, scoring, caps), `notification-plan.ts` + `notifications.ts` (planner and scheduler), `notif-log.ts` (delivery tracking), `nudges.ts` (Hindi/English nudges for Arpan and Priya), `starter.ts` (7-Day Start habit programme and notification diet), `goal-studio.ts`, `screen-time.ts`, `focus.ts`, `discipline.ts`, `billing.ts`, `network.ts`, `pipeline.ts`, `reminders.ts`, `summary.ts`, `calendar.ts`, `couple*.ts`, `habits.ts`, `goals.ts`, `metrics.ts`, `store.tsx` (state + sync outbox), `ai/*` (mentor client, masking, crisis).
- `src/components` UI pieces. `src/theme/tokens.ts` colours/spacing.
- `supabase/migrations` 0001-0004 (all applied to the live project). `supabase/functions/mentor` (Gemini AI, live v7) and `supabase/functions/nudge` (server nudges, live v1, dormant without Firebase).
- `.github/workflows/build-apk.yml` (at the package root) builds the APK. `docs/` has architecture, security, build, notification engine, adoption and goals notes.

## Rules that must not be broken
1. **Wake time is never assumed.** Opening the app never records a wake time; only the person's confirmation does. Acceptance test: target 06:30, app opened 10:00 -> the app asks "When did you actually wake up?". Unconfirmed days are "not recorded", never "late".
2. **Honesty.** No invented data. Praise only what is recorded. No shaming, no fear tactics, never mention Priya's weight or body. Priya's nudges always name Arpan and ask (1) discussed with Arpan? (2) delegating or working alone?
3. **Privacy.** Names/PAN/GSTIN/phone masked before anything goes to AI (`src/lib/ai/mask.ts`, copied in the edge function; a test keeps them identical). The Gemini key lives only as the Supabase secret `GEMINI_API_KEY`. Couple Space shares only what each person chooses. Keep owner-only RLS on every table.
4. **Safety.** Crisis resources (112, Tele-MANAS 14416) stay in the mentor and crisis reply.
5. **Notifications must stay few.** Research and the owner's own experience: too many pushes make him stop opening the app. Defaults must not exceed what the 7-Day Start diet allows for new users. Scheduling is serialised and ids are stable (no duplicates). Do not claim "delivered" for merely scheduled notifications.
6. **Opt-in data sharing, opt-in nudges, changes to schedules/goals need the person's yes** (AI and the engine may only suggest).
7. **Do not add unbuilt UI.** Every button must work and have a test where it has logic.
8. Never count reels or read other apps' screens. The only Accessibility use is the opt-in "pause before apps" service (`modules/mm-native`): off until the person turns it on, limited to Instagram/YouTube/Facebook window-state events with `canRetrieveWindowContent="false"`, it only learns WHICH app came to the front and shows a pause screen; it never reads screen content. Automatic minutes use Android Usage access (opt-in, minutes per app only).

## Build and deploy
- Push to the working branch (see workflow `on.push.branches`; change it to your branch). GitHub builds in about 15 minutes; download artifact **My-Mentor-APK** (a zip containing `My-Mentor.apk`) from the run page.
- The signing key is created on first build and kept in GitHub's private cache `mm-signing-v2`; GitHub deletes caches unused for 7 days, which forces phones to uninstall and reinstall. **Permanent fix still to do:** store the keystore as GitHub secrets (`ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`) and read them in the workflow's "signing key" step.
- The workflow re-signs with v1+v2 and 16 KB alignment because the owner's OnePlus (OxygenOS 16 / Android 16) rejected v2-only APKs ("problem parsing the package"). Do not remove that step. This is unverified on the phone as of this handover.
- Edge functions are deployed with the Supabase tools/CLI; the repo copy must match the live one. After changing `nudges.ts` run the sync script.
- `GOOGLE_CALENDAR.md` and `BUILD_AND_PUSH_STEPS.md` describe the not-yet-done Google Calendar and Firebase server-push set-ups.

## Live backend (Supabase project `soueweipaljxbpupiqed`, Mumbai)
Tables (owner-only RLS): profiles, habits, habit_logs, day_plans, hour_checkins, commitments, mentor_memory, mentor_sessions, ai_usage, goals, habit_meta, planner_items, comm_attempts, time_logs, biz_log, compliance_items, xp_events, badges, journal_entries (document table: also stores water, wake, billing, people, pipeline, settings, screen time, reviews, starter programme), couples, couple_items, keepalive, push_devices, push_log. pg_cron jobs: keepalive (every 2 days), `mymentor-nudges` (every 15 min), push-log cleanup (daily). Vault secret `nudge_cron_secret`.

## Known gaps and next ideas (ranked)
1. Permanent signing key (above). 2. Firebase/FCM so server nudges reach a closed app (Android needs it). 3. Home-screen widget with a one-tap check-in (biggest friction reducer). 4. Opt-in automatic screen-time minutes via Android Usage access (native module; needs the user to grant access). 5. Auto-schedule goal actions into free time. 6. Partner buddy/shared goals via Couple Space. 7. Full UI redesign (design system, dark mode, avatars, celebration screens). 8. Couple challenges, extra gamification. 9. Google Calendar sync (needs a Google Cloud OAuth client). 10. Update the old website at abandco.github.io/my-mentor (still the first web build).
Nothing in 1.5-1.7 has been run on a real phone yet: ask the owner for the exact error text/screenshots when something fails.

## 1.8.0 (Dec 2026): focus on use, not features
- Home feed order: mood → Morning card (thought of the day, "what we're building", Start my day 0–5 from real actions) → One Thing → Goals "closer today?" → Couple card → habits → this hour → Discipline → evening Close the day (from 17:00: done, moves, tomorrow's One Thing, 3 good things) → 7-Day Start, wake.
- `src/lib/day-flow.ts` (pure, tested): quotes (own words), mission row, good3 rows, shutdown rows, stuck check, breathing phases, calm rows. All in journal_entries, no migration.
- Focus: "Just 2 minutes" preset first, and the "why am I stuck" check. Calm corner `/calm` with a muteable sound (assets/sounds/calm-breath.wav, generated tone).
- Widgets refresh from `src/components/widget-sync.tsx` (root layout). Couple Space rebuilt (Today/Dates/Story/Talk). Goals log "closer today?". Children removed; Communication Lab and Work & Business sit under "More tools" in Grow.
- Default Krishna tone is now gentle (warm), still changeable in Settings. KeyboardAvoidingView uses behavior "padding" on Android too (edge-to-edge hid the composer).
