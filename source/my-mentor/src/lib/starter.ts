// "My 7-Day Start": a short programme to make opening the app a habit, built on three findings from behaviour science:
//  - a behaviour needs a prompt, and the easiest prompt is one anchored to something you already do (BJ Fogg, Tiny Habits);
//  - an "if-then" plan ("After my tea I will…") works much better than good intentions alone (Gollwitzer & Sheeran 2006, d ≈ 0.65);
//  - too many notifications make people mute or uninstall, and one missed day does not break a habit (Lally et al. 2010).
// So: one tiny step a day (under a minute), one prompt at a routine the person chooses, a deliberately small notification
// diet while the habit forms, a forgiving "days used" count instead of a streak that breaks, and a one-tap "what got in the way?"
// that adapts the plan. Only GENUINE actions count (a tap that records something); merely opening the app never does.
// Pure module. Settings live in journal_entries `starter:cfg`; answers in `why:<date>`.
import { type BrainPrefs, type CategoryKey, CATEGORY_KEYS } from './brain';
import { type Collections } from './collections';
import { lastNDates } from './metrics';
import type { L } from './wisdom';

export type Need = 'mood' | 'onething' | 'water' | 'focus' | 'evening' | 'habit' | 'review';
/** What the person actually did on a day. Built from recorded data only (see starter-data.ts). */
export type DayActions = Partial<Record<Need | 'wake', boolean>>;

export const STEPS: { need: Need; title: L; how: L }[] = [
  { need: 'mood', title: { en: 'Tap how you feel', hi: 'बताओ आज कैसा लग रहा है' }, how: { en: 'On Today, tap one face under "How\'s your energy?". 5 seconds.', hi: 'Today पर "How\'s your energy?" के नीचे एक चेहरा दबाओ। 5 सेकंड।' } },
  { need: 'onething', title: { en: 'Write today\'s One Thing', hi: 'आज का One Thing लिखो' }, how: { en: 'One line: the single outcome that makes today a win.', hi: 'एक पंक्ति: वह एक नतीजा जिससे आज का दिन सफल हो।' } },
  { need: 'water', title: { en: 'Log one glass of water', hi: 'एक गिलास पानी दर्ज करो' }, how: { en: 'Drink a glass, tap +1 glass. Done.', hi: 'एक गिलास पियो, +1 glass दबाओ। बस।' } },
  { need: 'focus', title: { en: 'One 10-minute focus', hi: '10 मिनट का एक फ़ोकस' }, how: { en: 'Open Focus, choose Custom 10, start. Only ten minutes.', hi: 'Focus खोलो, Custom 10 चुनो, शुरू करो। सिर्फ़ दस मिनट।' } },
  { need: 'evening', title: { en: 'Answer the evening check-in', hi: 'शाम का चेक-इन भरो' }, how: { en: 'One line each: what you shipped, what fixes tomorrow.', hi: 'हर सवाल पर एक पंक्ति: क्या पूरा किया, कल क्या सुधारोगे।' } },
  { need: 'habit', title: { en: 'Tick one habit', hi: 'एक आदत टिक करो' }, how: { en: 'Open Habits and mark one habit done (or partly).', hi: 'Habits खोलो और एक आदत पूरी (या आंशिक) टिक करो।' } },
  { need: 'review', title: { en: 'Look back and choose', hi: 'पीछे देखो और चुनो' }, how: { en: 'Open Reports, see your week, then decide what to keep.', hi: 'Reports खोलो, अपना हफ़्ता देखो, फिर तय करो क्या रखना है।' } },
];

export type AnchorKey = 'tea' | 'bath' | 'breakfast' | 'desk' | 'bed';
export const ANCHORS: { key: AnchorKey; label: L; time: string }[] = [
  { key: 'tea', label: { en: 'my morning tea/coffee', hi: 'सुबह की चाय/कॉफ़ी' }, time: '07:30' },
  { key: 'bath', label: { en: 'my bath', hi: 'नहाने' }, time: '08:00' },
  { key: 'breakfast', label: { en: 'breakfast', hi: 'नाश्ते' }, time: '09:00' },
  { key: 'desk', label: { en: 'I sit at my desk', hi: 'डेस्क पर बैठने' }, time: '10:00' },
  { key: 'bed', label: { en: 'I get into bed', hi: 'बिस्तर में जाने' }, time: '21:30' },
];

export type StarterCfg = { startedOn: string; anchor: AnchorKey; time: string; tiny: boolean; keepDiet: boolean; reviewed: boolean; reviewedOn?: string; stopped: boolean };
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
export const isTime = (t: string) => HHMM.test(t);
export const starterOf = (cols: Collections): StarterCfg | null => {
  const r = cols.journal_entries?.['starter:cfg'];
  if (!r || r.deletedAt || typeof r.startedOn !== 'string') return null;
  const a = ANCHORS.find((x) => x.key === r.anchor);
  return { startedOn: r.startedOn, anchor: a?.key ?? 'tea', time: typeof r.time === 'string' && HHMM.test(r.time) ? r.time : (a?.time ?? '07:30'), tiny: r.tiny === true, keepDiet: r.keepDiet === true, reviewed: r.reviewed === true, reviewedOn: typeof r.reviewedOn === 'string' ? r.reviewedOn : undefined, stopped: r.stopped === true };
};
export const starterRow = (c: StarterCfg) => ({ id: 'starter:cfg', kind: 'starter', ...c });

const dayNum = (d: string) => Math.floor(new Date(`${d}T12:00:00Z`).getTime() / 86400000);
export const needFor = (idx: number, tiny: boolean): Need => (tiny ? 'mood' : STEPS[Math.min(idx, STEPS.length - 1)].need);
/** "any real action" counts a day as used, for the forgiving count. */
export const used = (a: DayActions | undefined) => !!a && Object.values(a).some(Boolean);

export type StarterView = {
  phase: 'off' | 'active' | 'graduated';
  /** 0-based index of the step the person is on (completed steps = idx). */
  idx: number;
  dayNo: number; // calendar day of the programme (1-based)
  step: (typeof STEPS)[number];
  doneToday: boolean;
  usedLast7: number;
  /** consecutive unused days ending yesterday */
  gap: number;
  comeback: boolean;
  needsWhy: boolean;
  /** one-sentence if-then plan */
  plan: L;
};

/**
 * Progress is by STEPS DONE, not by calendar days, so a missed day never makes you "fall behind": you simply do the same step
 * again. At most one step advances per day. Graduation = step 7 done AND the person confirmed the review.
 */
export function viewOf(cfg: StarterCfg | null, today: string, acts: Record<string, DayActions>): StarterView {
  const empty: StarterView = { phase: 'off', idx: 0, dayNo: 0, step: STEPS[0], doneToday: false, usedLast7: 0, gap: 0, comeback: false, needsWhy: false, plan: { en: '', hi: '' } };
  if (!cfg || cfg.stopped) return empty;
  const days: string[] = [];
  for (let d = dayNum(cfg.startedOn); d < dayNum(today); d++) days.push(new Date(d * 86400000 + 43200000).toISOString().slice(0, 10));
  let idx = 0;
  for (const d of days) if (idx < STEPS.length && acts[d]?.[needFor(idx, cfg.tiny)]) idx++;
  const doneToday = !!acts[today]?.[needFor(idx, cfg.tiny)] && idx < STEPS.length;
  const last7 = lastNDates(7, new Date(`${today}T12:00:00+05:30`));
  const usedLast7 = last7.filter((d) => used(acts[d])).length;
  let gap = 0;
  for (let i = last7.length - 2; i >= 0 && !used(acts[last7[i]]); i--) gap++;
  // Graduation: step 7 (the review) is done, today or on an earlier day, and the person confirmed it.
  const phase = (idx >= STEPS.length || (idx === STEPS.length - 1 && doneToday)) && cfg.reviewed ? 'graduated' : 'active';
  const anchor = ANCHORS.find((a) => a.key === cfg.anchor)!;
  const step = STEPS[Math.min(idx, STEPS.length - 1)];
  const cur = cfg.tiny ? STEPS[0] : step;
  return {
    phase,
    idx: Math.min(idx, STEPS.length),
    dayNo: dayNum(today) - dayNum(cfg.startedOn) + 1,
    step: cur,
    doneToday,
    usedLast7,
    gap,
    comeback: gap >= 2 && used(acts[today]),
    needsWhy: gap >= 2 && !used(acts[today]),
    plan: { en: `After ${anchor.label.en} (${cfg.time}), I will open My Mentor and: ${cur.title.en.toLowerCase()}.`, hi: `${anchor.label.hi} के बाद (${cfg.time}), मैं My Mentor खोलकर यह करूँगा/करूँगी: ${cur.title.hi}।` },
  };
}

// ---------- the notification diet ----------
const ALLOWED: CategoryKey[] = ['wake', 'daily_targets', 'evening_review', 'custom', 'special', 'pending_tasks'];
/**
 * While the habit forms, only a few high-value notifications are allowed: the wake-up reminder, one morning nudge (also the
 * anchor prompt), the evening review, deadlines and the person's own reminders. Everything else (hourly check-ins, water,
 * food, every-30-minute nudges…) is held back, not deleted. The saved preferences are never changed; the diet is applied only
 * when scheduling, and ends when the programme ends unless the person chooses to keep it.
 */
export function dietPrefs(prefs: BrainPrefs, idx: number, tiny = false): BrainPrefs {
  const cats = { ...prefs.cats };
  for (const k of CATEGORY_KEYS) {
    const c = prefs.cats[k];
    cats[k] = ALLOWED.includes(k) ? { ...c, on: c.on, max: k === 'daily_targets' || k === 'evening_review' ? 1 : c.max } : { ...c, on: false };
  }
  return { ...prefs, dailyCap: tiny || idx < 3 ? 4 : 6, wakeFollowUps: Math.min(prefs.wakeFollowUps, 1), cats };
}
export const dietActive = (cfg: StarterCfg | null, v: StarterView) => !!cfg && !cfg.stopped && (v.phase === 'active' || cfg.keepDiet);

/** The anchor prompt for the next days: one short message at the routine the person chose. */
export function anchorNotifs(cfg: StarterCfg, view: StarterView, days: string[], today: string, say: (l: L) => string, sayTitle: (l: L) => string) {
  if (cfg.stopped || (view.phase === 'graduated' && !cfg.keepDiet)) return [];
  const a = ANCHORS.find((x) => x.key === cfg.anchor)!;
  const m = Number(cfg.time.slice(0, 2)) * 60 + Number(cfg.time.slice(3, 5));
  return days
    .filter((d) => !(d === today && view.doneToday))
    .map((day) => {
      // Today and tomorrow show the step the person is on; later days show it too (the step only advances when it is done).
      const s = view.idx >= STEPS.length ? { title: { en: 'Open My Mentor', hi: 'My Mentor खोलो' }, how: { en: 'One tap to log how you feel.', hi: 'एक टैप में बताओ कैसा लग रहा है।' } } : view.step;
      return {
        day, atMin: m, kind: 'anchor', route: '/',
        title: sayTitle({ en: `After ${a.label.en}`, hi: `${a.label.hi} के बाद` }),
        body: say({ en: `${s.title.en}. Under a minute.`, hi: `${s.title.hi}। एक मिनट से कम।` }),
        urgency: 25,
      };
    });
}

// ---------- "what got in the way?" ----------
export type Why = 'forgot' | 'busy' | 'pointless' | 'too_many' | 'guilty' | 'unclear';
export const WHYS: { key: Why; label: L; reply: L; fix?: 'fewer' | 'tiny' | 'move' }[] = [
  { key: 'forgot', label: { en: 'I forgot', hi: 'भूल गया' }, reply: { en: 'Forgetting means the prompt is in the wrong place. Pick a routine you never skip and move the reminder there.', hi: 'भूलना मतलब रिमाइंडर ग़लत जगह है। ऐसी दिनचर्या चुनो जो कभी नहीं छूटती और रिमाइंडर वहीं रखो।' }, fix: 'move' },
  { key: 'busy', label: { en: 'Too busy', hi: 'बहुत व्यस्त' }, reply: { en: 'Then the step must be smaller. Make it a 5-second tap: just say how you feel.', hi: 'तो कदम और छोटा होना चाहिए। इसे 5 सेकंड का टैप बनाओ: बस बताओ कैसा लग रहा है।' }, fix: 'tiny' },
  { key: 'pointless', label: { en: 'Felt pointless', hi: 'बेकार लगा' }, reply: { en: 'Fair. Let us go back to one tiny win a day, and look at your week on day 7 before deciding if it is worth it.', hi: 'ठीक है। रोज़ एक छोटी जीत पर लौटते हैं, और 7वें दिन अपना हफ़्ता देखकर तय करेंगे कि यह काम का है या नहीं।' }, fix: 'tiny' },
  { key: 'too_many', label: { en: 'Too many notifications', hi: 'नोटिफ़िकेशन बहुत ज़्यादा' }, reply: { en: 'Agreed. I will cut it to 3 a day: wake-up, your routine prompt, and the evening review.', hi: 'सही बात। मैं इन्हें दिन में 3 कर देता हूँ: उठना, आपका रूटीन-रिमाइंडर, और शाम की समीक्षा।' }, fix: 'fewer' },
  { key: 'guilty', label: { en: 'I felt guilty about missing', hi: 'छूटने पर बुरा लगा' }, reply: { en: 'One missed day does not undo a habit; research on habit formation found a single miss made little difference. Just do today\'s tiny step.', hi: 'एक दिन छूटने से आदत नहीं टूटती; आदत बनने पर हुए शोध में एक दिन छूटने से बहुत फ़र्क़ नहीं पड़ा। बस आज का छोटा कदम करो।' } },
  { key: 'unclear', label: { en: 'Did not know what to do', hi: 'पता नहीं क्या करना था' }, reply: { en: 'Today I will show only one step with exactly how to do it. Nothing else matters yet.', hi: 'आज मैं सिर्फ़ एक कदम और उसे करने का तरीक़ा दिखाऊँगा। अभी और कुछ ज़रूरी नहीं।' } },
];
export const whyRow = (date: string, why: Why) => ({ id: `why:${date}`, kind: 'why', date, why });
export const whysOf = (cols: Collections): { date: string; why: Why }[] =>
  Object.values(cols.journal_entries ?? {}).filter((r) => !r.deletedAt && r.kind === 'why' && typeof r.why === 'string').map((r) => ({ date: String(r.date), why: r.why as Why })).sort((a, b) => a.date.localeCompare(b.date));
/** Cut-down limits used when the person says "too many notifications" (applied to the saved Brain, with their yes). */
export const FEWER_PATCH = { dailyCap: 3, wakeFollowUps: 0 } as const;
