# Making the app a habit: why people stop and what 1.6.0 does about it

## What the research says (sources checked in December 2026)
- **Behaviour = motivation + ability + a prompt at the same moment** (BJ Fogg's model). Constant "why" nagging is the weakest tool; a tiny, easy step with a well-placed prompt is the strongest. Habit apps are often abandoned within months, and broken streaks are a known trigger for quitting. https://spectrum.ieee.org/qa-bj-fogg-explains-why-fitness-gadgets-fail , https://blog.marvelapp.com/introduction-to-behavior-based-design/
- **"If-then" plans** ("After my tea, I will open the app and…") raise goal attainment well beyond good intentions alone: Gollwitzer & Sheeran (2006), 94 tests, d ≈ 0.65. https://cancercontrol.cancer.gov/brp/constructs/implementation_intentions/ii5.html
- **Habits take about two months, and one missed day barely matters**: Lally et al. (2010), average 66 days (range 18 to 254); a single missed opportunity did not materially affect formation, repeated misses did. https://www.ucl.ac.uk/news/2009/aug/how-long-does-it-take-form-habit , https://bps.org.uk/research-digest/how-form-habit
- **Too many notifications make people mute or uninstall.** Industry surveys (vendor data, not peer-reviewed) consistently link frequent, irrelevant pushes to opt-outs and uninstalls. https://www.braze.com/blog/dont-bury-customers-notifications/ , https://www.nngroup.com/articles/push-notification/

## What this means for My Mentor
Version 1.5.0 added up to ~12+ notifications a day by default (hourly check-ins, 30-minute nudges, water, meals). That is the opposite of what the research supports for someone who is not yet opening the app. Version 1.6.0 adds **My 7-Day Start**:
1. One tiny step a day (5 seconds to 1 minute): mood tap, One Thing, a glass of water, a 10-minute focus, the evening check-in, tick one habit, review the week.
2. An if-then plan tied to a routine the person chooses (tea, bath, breakfast, desk, bed) and one prompt at that time.
3. A notification diet while the habit forms: at most 4 a day at first, 6 later. Hourly check-ins, water, food and 30-minute nudges are held back (saved settings are never changed). The diet ends after the 7 days unless the person keeps it.
4. Progress by steps done, not calendar days: a missed day repeats the step. A forgiving "used on N of the last 7 days" count instead of a streak that breaks.
5. After a 2-day gap: one tap "what got in the way?" (forgot, too busy, felt pointless, too many notifications, felt guilty, did not know what to do). Each answer gets a short reply; changes (cut to 3 a day, make the step tiny) are applied only if the person says yes.
Only recorded taps count. Opening the app never does.

## Not measured yet
We have not measured whether this raises daily use. After two weeks look at: days used out of 14, how many steps were finished, and which "what got in the way" answers appear most often.
