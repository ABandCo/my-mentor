// Time Mentor: screen-time awareness, honestly scoped.
// What the app CAN do: record the minutes you read from your phone's own Digital Wellbeing / each app's activity screen,
// compare them with a limit YOU set, show the weekly trend, turn the excess into hours you could reclaim, and suggest a
// replacement for the moment you usually scroll (an if-then plan).
// What it CANNOT do without extra phone permissions: count individual reels or read other apps. Counting reels would need
// an Android Accessibility service reading other apps' screens, which Google restricts and which is a serious privacy risk,
// so it is deliberately not built. Pure module; rows live in journal_entries (`scr:<date>:<app>`, `scrcfg`).
import { type Collections } from './collections';
import { lastNDates } from './metrics';
import type { L } from './wisdom';

export type AppKey = 'instagram' | 'youtube' | 'facebook' | 'whatsapp' | 'other';
export const APPS: { key: AppKey; label: string; emoji: string; scroll: boolean }[] = [
  { key: 'instagram', label: 'Instagram', emoji: '📸', scroll: true },
  { key: 'youtube', label: 'YouTube', emoji: '▶️', scroll: true },
  { key: 'facebook', label: 'Facebook', emoji: '👍', scroll: true },
  { key: 'whatsapp', label: 'WhatsApp', emoji: '💬', scroll: false },
  { key: 'other', label: 'Other apps', emoji: '📱', scroll: true },
];
const SCROLL = APPS.filter((a) => a.scroll).map((a) => a.key);

export const CANNOT_COUNT_REELS: L = {
  en: 'The app cannot count reels. Phones do not let one app see inside another without special access that Google restricts and that would be a privacy risk. Read your minutes from Digital Wellbeing (search it in Settings) or from Instagram/YouTube\'s own activity screens and type them here: it takes 20 seconds.',
  hi: 'ऐप रील गिन नहीं सकता। फ़ोन एक ऐप को दूसरे ऐप के अंदर देखने नहीं देता; इसके लिए ख़ास अनुमति चाहिए जिस पर Google रोक लगाता है और जो गोपनीयता के लिए जोखिम है। अपने मिनट Digital Wellbeing (Settings में खोजो) या Instagram/YouTube की अपनी एक्टिविटी स्क्रीन से देखकर यहाँ लिखो: 20 सेकंड लगते हैं।',
};

const row = (cols: Collections, id: string) => {
  const r = cols.journal_entries?.[id];
  return r && !r.deletedAt ? r : undefined;
};
export const minutesOn = (cols: Collections, date: string, app: AppKey): number => {
  const m = row(cols, `scr:${date}:${app}`)?.minutes;
  return typeof m === 'number' && m >= 0 ? m : 0;
};
export const loggedOn = (cols: Collections, date: string): boolean => APPS.some((a) => !!row(cols, `scr:${date}:${a.key}`));
/** Set the day's total minutes for one app (what Digital Wellbeing shows). Bounded to 16 hours. */
export const screenRow = (date: string, app: AppKey, minutes: number) => ({ id: `scr:${date}:${app}`, kind: 'screen', date, app, minutes: Math.max(0, Math.min(960, Math.round(minutes))) });
export const dayTotal = (cols: Collections, date: string, group: 'scroll' | 'all' = 'scroll') =>
  APPS.filter((a) => group === 'all' || a.scroll).reduce((s, a) => s + minutesOn(cols, date, a.key), 0);

export type ScreenCfg = { limit: number; trigger?: Trigger };
export const DEFAULT_LIMIT = 60;
export const LIMITS = [30, 45, 60, 90, 120];
export const cfgOf = (cols: Collections): ScreenCfg => {
  const r = row(cols, 'scrcfg');
  return { limit: typeof r?.limit === 'number' && r.limit > 0 ? Math.min(600, r.limit) : DEFAULT_LIMIT, trigger: TRIGGERS.some((t) => t.key === r?.trigger) ? (r?.trigger as Trigger) : undefined };
};
export const cfgRow = (c: Partial<ScreenCfg>) => ({ id: 'scrcfg', kind: 'screencfg', ...c });

export type Week = { days: { date: string; minutes: number; logged: boolean }[]; avg: number | null; loggedDays: number; prevAvg: number | null; trend: 'down' | 'up' | 'flat' | 'unknown'; overDays: number };
/** Last 7 days (oldest first). Days with nothing logged are "not logged", never zero. The trend compares only two weeks that each have 3+ logged days. */
export function weekOf(cols: Collections, limit: number, today: string): Week {
  const all = lastNDates(14, new Date(`${today}T12:00:00+05:30`));
  const mk = (d: string) => ({ date: d, minutes: dayTotal(cols, d), logged: loggedOn(cols, d) });
  const prev = all.slice(0, 7).map(mk);
  const days = all.slice(7).map(mk);
  const avgOf = (x: typeof days) => { const l = x.filter((d) => d.logged); return l.length >= 3 ? Math.round(l.reduce((s, d) => s + d.minutes, 0) / l.length) : null; };
  const logged = days.filter((d) => d.logged);
  const avg = logged.length ? Math.round(logged.reduce((s, d) => s + d.minutes, 0) / logged.length) : null;
  const pa = avgOf(prev);
  const ta = avgOf(days);
  const trend = pa === null || ta === null ? 'unknown' : ta <= pa - 10 ? 'down' : ta >= pa + 10 ? 'up' : 'flat';
  return { days, avg, loggedDays: logged.length, prevAvg: pa, trend, overDays: logged.filter((d) => d.minutes > limit).length };
}

/** What the excess could become. Plain arithmetic on minutes, with the unit sizes stated so nothing is hidden. */
export function reclaim(excessPerDay: number) {
  const week = Math.max(0, Math.round(excessPerDay * 7));
  return { weekMinutes: week, weekHours: Math.round((week / 60) * 10) / 10, focus25: Math.floor(week / 25), gym45: Math.floor(week / 45), posts40: Math.floor(week / 40) };
}
export function reclaimLine(excessPerDay: number): L | null {
  if (excessPerDay <= 0) return null;
  const r = reclaim(excessPerDay);
  if (r.weekMinutes < 25) return null;
  return {
    en: `Each day over your limit is about ${r.weekHours} hours a week. That is roughly ${r.focus25} focus sessions of 25 min, or ${r.gym45} workouts of 45 min, or ${r.posts40} posts of 40 min.`,
    hi: `हर दिन सीमा से ऊपर का समय हफ़्ते में लगभग ${r.weekHours} घंटे बनता है। यानी लगभग ${r.focus25} फ़ोकस सेशन (25 मिनट), या ${r.gym45} वर्कआउट (45 मिनट), या ${r.posts40} पोस्ट (40 मिनट)।`,
  };
}

export type Trigger = 'waking' | 'lunch' | 'evening' | 'bed' | 'break';
export const TRIGGERS: { key: Trigger; label: L; plan: L; habit: { name: string; emoji: string; min: string } }[] = [
  { key: 'waking', label: { en: 'Right after waking up', hi: 'उठते ही' }, plan: { en: 'If I reach for my phone after waking, then I will drink a glass of water and tap "I\'m awake" first.', hi: 'अगर उठते ही फ़ोन उठाऊँ, तो पहले एक गिलास पानी पियूँगा/पियूँगी और "मैं जाग गया" दबाऊँगा/दबाऊँगी।' }, habit: { name: 'Water before phone', emoji: '💧', min: 'One sip' } },
  { key: 'lunch', label: { en: 'After lunch', hi: 'खाने के बाद' }, plan: { en: 'If I finish lunch, then I will walk for 10 minutes before picking up the phone.', hi: 'अगर खाना खत्म हो, तो फ़ोन उठाने से पहले 10 मिनट टहलूँगा/टहलूँगी।' }, habit: { name: '10-minute walk after lunch', emoji: '🚶', min: '2-minute walk' } },
  { key: 'evening', label: { en: 'In the evening', hi: 'शाम को' }, plan: { en: 'If it is 7 pm, then I will spend 20 minutes on a post or a family activity before any scrolling.', hi: 'अगर शाम के 7 बजें, तो स्क्रॉलिंग से पहले 20 मिनट पोस्ट या परिवार के साथ दूँगा/दूँगी।' }, habit: { name: '20 minutes before scrolling', emoji: '⏳', min: '5 minutes' } },
  { key: 'bed', label: { en: 'In bed at night', hi: 'रात को बिस्तर में' }, plan: { en: 'If I am in bed, then the phone stays on the charger in another room and I read 1 page.', hi: 'अगर मैं बिस्तर में हूँ, तो फ़ोन दूसरे कमरे में चार्जर पर रहेगा और मैं 1 पन्ना पढ़ूँगा/पढ़ूँगी।' }, habit: { name: 'Phone away by 10:45', emoji: '📵', min: 'Phone in another room' } },
  { key: 'break', label: { en: 'When I feel stuck or bored', hi: 'जब अटका या ऊबा हुआ हूँ' }, plan: { en: 'If I feel stuck, then I will stand up, breathe 5 times, and start a 10-minute focus on the smallest next step.', hi: 'अगर अटका हुआ लगे, तो खड़ा होकर 5 साँसें लूँगा/लूँगी और सबसे छोटे अगले कदम पर 10 मिनट का फ़ोकस शुरू करूँगा/करूँगी।' }, habit: { name: '10-minute focus when stuck', emoji: '🎯', min: 'One focus timer' } },
];

/** The mentor's honest read of today and the week. No shaming; praise only what the numbers show. */
export function mentorLine(todayMin: number | null, limit: number, w: Week): L {
  if (todayMin === null)
    return { en: 'Not logged today. Check Digital Wellbeing and type the minutes: knowing the number is the first step.', hi: 'आज दर्ज नहीं हुआ। Digital Wellbeing देखकर मिनट लिखो: संख्या जानना पहला कदम है।' };
  if (todayMin <= limit) {
    const tail = w.trend === 'down' ? { en: ' And your week is trending down.', hi: ' और आपका हफ़्ता घट रहा है।' } : { en: '', hi: '' };
    return { en: `${todayMin} min today, within your ${limit}-minute limit. Well done.${tail.en}`, hi: `आज ${todayMin} मिनट, आपकी ${limit} मिनट की सीमा के अंदर। शाबाश।${tail.hi}` };
  }
  const over = todayMin - limit;
  return { en: `${todayMin} min today, ${over} over your ${limit}-minute limit. What was the moment you picked it up? Pick one below and set an if-then plan for tomorrow.`, hi: `आज ${todayMin} मिनट, ${limit} मिनट की सीमा से ${over} ज़्यादा। फ़ोन किस पल उठाया था? नीचे एक चुनो और कल के लिए if-then प्लान बनाओ।` };
}
