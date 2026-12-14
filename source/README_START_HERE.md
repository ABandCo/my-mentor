# My Mentor: complete handover (version 1.7.0, 14 Dec 2026)

Everything needed to keep developing: the app source, the server code, the build workflow, notes, Play Store material and helper tools. No private keys inside.

## Open this first
- `CLAUDE.md` (also inside `my-mentor/`): instructions for Claude, rules, map, backend, next steps. If you use Claude (Claude Code, Cowork, or "Duet"), open the folder `my-mentor/` and tell it to read CLAUDE.md first.
- `my-mentor/docs/`: ARCHITECTURE, SECURITY, GITHUB_BUILD, NOTIFICATION_BRAIN, ADOPTION, GOALS_AND_TIME, GOOGLE_CALENDAR, BUILD_AND_PUSH_STEPS.

## Folders
| Path | What |
|---|---|
| `my-mentor/` | The app (Expo / React Native, TypeScript). `src/app` screens, `src/lib` logic, `tests/` 175 unit tests, `supabase/` migrations and Edge Functions |
| `.github/workflows/build-apk.yml` | Builds the Android APK on GitHub. Put it in your repo at `.github/workflows/` (the app must sit at `source/my-mentor/`, or edit `working-directory`) |
| `play-store-pack/` | Listing text, Data-safety answers, graphics, privacy pages (from 1.3.0) |
| `tools/` | Icon generator, APK inspector (from 1.3.0) |

## Run it on a computer
```
cd my-mentor
npm ci
npm test
node node_modules/typescript/bin/tsc --noEmit
node node_modules/expo/bin/cli export --platform web --output-dir dist-web
```
Needs Node 22 or newer.

## Get the APK (no Expo or Firebase account)
1. Create a GitHub repo, upload this folder so the app is at `source/my-mentor/` and the workflow at `.github/workflows/build-apk.yml`. In the workflow, change `branches:` to your branch name.
2. Push. Open the repo's Actions tab, wait for the green *Build Android APK* run (about 15 minutes), download **My-Mentor-APK**, unzip, install `My-Mentor.apk`.
3. If an older My Mentor is installed with a different signing key, uninstall it first and sign in again; data returns from Supabase.

## Live services (not in this zip)
- Supabase project `soueweipaljxbpupiqed` (Mumbai): database, auth, Edge Functions `mentor` and `nudge`, cron jobs. The Gemini key is only a Supabase secret.
- GitHub repo `ABandCo/my-mentor`: built website at abandco.github.io/my-mentor (older version) and this source on the working branch.

## Status honestly
Built and unit-tested: everything listed in CLAUDE.md and docs. Not yet verified on the owner's phone: versions 1.5.0 to 1.7.0 (the 1.4.0 build hit "problem parsing the package", and a re-signing fix was added but never confirmed). Not built: Firebase server push, Google Calendar connection, automatic screen-time minutes, full UI redesign.
