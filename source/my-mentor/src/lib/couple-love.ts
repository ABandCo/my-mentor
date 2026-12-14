// Pure logic for the "romance" parts of Couple Space (no React, no network), unit-tested in tests/couple-love.test.ts.
// Everything is stored in the existing couple_items kinds with a `data.type` field, so no database change is needed:
//   daily question answer  -> kind 'reflection', data.type 'daily_q'      { date, qid, answer }
//   love note              -> kind 'note',       data.type 'love'         { text }
//   appreciation           -> kind 'gratitude'                            { text }   (same kind as the old gratitude notes)
//   date plan              -> kind 'ritual',     data.type 'date_plan'    { title, ideaId?, when?, time?, reward? }
//   date done + memory     -> kind 'ritual',     data.type 'date_done'    { ref, memory, date }
//   ritual done today      -> kind 'ritual',     data.type 'ritual_done'  { ritualId, date }
//   Sunday review          -> kind 'checkin',    data.type 'sunday_review'{ week, best, helped, need, plan, appreciation }
//   reward claimed         -> kind 'milestone',  data.type 'reward'       { n, rewardId }
//   special date           -> kind 'milestone',  data.type 'special'      { title, md: 'MM-DD', year? }
//   memory / milestone     -> kind 'milestone'   (no type, as before)     { title, date }
// Points are counted only from these records. No money, no purchases, no comparison between the two people.
import type { CoupleItem, CoupleKind } from './couple-logic';
import { DATE_IDEAS, type DateIdea, QUESTIONS, UNLOCKS } from './couple-love-content';
import { dateKey } from './metrics';

/** Author id used for things saved on this phone before signing in. */
export const LOCAL_ME = 'me';
export const short = (id: string) => id.slice(0, 8);
const DAY = 86400000;
const dayNum = (date: string) => Math.floor(Date.parse(`${date}T00:00:00Z`) / DAY);
export const addDays = (date: string, n: number) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** India date of a stored timestamp. */
export const istDate = (iso: string) => dateKey(new Date(iso));
const str = (v: unknown) => (typeof v === 'string' ? v : '');
const typeIs = (i: CoupleItem, kind: CoupleKind, type: string) => i.kind === kind && i.data.type === type;

/* ---------------- daily question ---------------- */
/** Same question on both phones for the same India date. Step 7 is co-prime with 60, so all questions come round. */
export function questionFor(date: string) {
  const n = QUESTIONS.length;
  return QUESTIONS[(((dayNum(date) * 7) % n) + n) % n];
}
export const dqId = (me: string, date: string) => `dq:${short(me)}:${date}`;
export const isAnswer = (i: CoupleItem) => typeIs(i, 'reflection', 'daily_q') && !!str(i.data.date) && !!str(i.data.answer).trim();

export type QStatus = 'answer' | 'waiting' | 'reveal';
/**
 * Reveal rule: the partner's answer is handed to the screen only after you have answered the same day's question.
 * (This is a screen rule for fun, not a lock: the database lets a linked partner read shared items.)
 */
export function dailyQ(items: CoupleItem[], me: string, date: string) {
  const all = items.filter((i) => isAnswer(i) && i.data.date === date);
  const mine = all.find((i) => i.author === me);
  const other = all.find((i) => i.author !== me);
  const status: QStatus = !mine ? 'answer' : !other ? 'waiting' : 'reveal';
  return { mine, theirs: mine ? other : undefined, partnerAnswered: !!other, status };
}

/** Days on which both of you answered the daily question (from records). */
export function bothAnsweredDays(items: CoupleItem[]): number {
  const by = new Map<string, Set<string>>();
  for (const i of items) if (isAnswer(i)) by.set(str(i.data.date), (by.get(str(i.data.date)) ?? new Set()).add(i.author));
  return [...by.values()].filter((s) => s.size >= 2).length;
}

/** Past days where both answered, newest first (only days you answered, so nothing is revealed early). */
export function answerHistory(items: CoupleItem[], me: string, before: string, limit = 7) {
  const dates = [...new Set(items.filter((i) => isAnswer(i) && i.author === me && str(i.data.date) < before).map((i) => str(i.data.date)))].sort().reverse();
  const out: { date: string; qid: string; mine: string; theirs: string }[] = [];
  for (const d of dates) {
    const q = dailyQ(items, me, d);
    if (q.mine && q.theirs) out.push({ date: d, qid: str(q.mine.data.qid), mine: str(q.mine.data.answer), theirs: str(q.theirs.data.answer) });
    if (out.length >= limit) break;
  }
  return out;
}

/* ---------------- love notes ---------------- */
export const isLoveNote = (i: CoupleItem) => typeIs(i, 'note', 'love') && !!str(i.data.text).trim();
export function unreadNotes(items: CoupleItem[], me: string, seenAt?: string) {
  return items
    .filter((i) => isLoveNote(i) && i.author !== me && (!seenAt || i.createdAt > seenAt))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ---------------- appreciation jar ---------------- */
/** Monday of the India week that contains `date`. */
export function weekStart(date: string) {
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay(); // 0 Sunday
  return addDays(date, -((dow + 6) % 7));
}
export const isAppreciation = (i: CoupleItem) => i.kind === 'gratitude' && !!str(i.data.text).trim();
/** This week's count for each of you. Shown side by side as a jar, never ranked. */
export function appreciationWeek(items: CoupleItem[], me: string, today: string) {
  const from = weekStart(today);
  const inWeek = items.filter((i) => isAppreciation(i)).filter((i) => {
    const d = istDate(i.createdAt);
    return d >= from && d <= today;
  });
  return { mine: inWeek.filter((i) => i.author === me).length, theirs: inWeek.filter((i) => i.author !== me).length };
}

/* ---------------- rituals ---------------- */
export const ritualTickId = (ritualId: string, date: string, me: string) => `rit:${ritualId}:${date}:${short(me)}`;
export const isRitualTick = (i: CoupleItem) => typeIs(i, 'ritual', 'ritual_done') && !!str(i.data.ritualId) && !!str(i.data.date);
/** Last 7 days (oldest first) and, per ritual, whether either of you ticked it that day. */
export function ritualWeek(items: CoupleItem[], ritualIds: string[], today: string, me: string) {
  const days = Array.from({ length: 7 }, (_, k) => addDays(today, k - 6));
  const ticks = items.filter(isRitualTick);
  const grid: Record<string, boolean[]> = {};
  const todayBy: Record<string, { mine?: CoupleItem; theirs?: CoupleItem }> = {};
  for (const r of ritualIds) {
    grid[r] = days.map((d) => ticks.some((t) => t.data.ritualId === r && t.data.date === d));
    todayBy[r] = {
      mine: ticks.find((t) => t.data.ritualId === r && t.data.date === today && t.author === me),
      theirs: ticks.find((t) => t.data.ritualId === r && t.data.date === today && t.author !== me),
    };
  }
  return { days, grid, todayBy };
}

/* ---------------- dates ---------------- */
export const isDatePlan = (i: CoupleItem) => typeIs(i, 'ritual', 'date_plan') && !!str(i.data.title).trim();
export const isDateDone = (i: CoupleItem) => typeIs(i, 'ritual', 'date_done') && !!str(i.data.ref);
export type DatePlan = { item: CoupleItem; title: string; when: string; time: string; ideaId: string; done: boolean; doneOn: string; memories: { author: string; text: string }[] };
/** Plans with their done state. Either of you can mark a plan done; each adds their own one-line memory. */
export function datePlans(items: CoupleItem[]): { upcoming: DatePlan[]; done: DatePlan[] } {
  const doneBy = items.filter(isDateDone);
  const all = items.filter(isDatePlan).map((p): DatePlan => {
    const d = doneBy.filter((x) => x.data.ref === p.id).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return {
      item: p,
      title: str(p.data.title),
      when: str(p.data.when),
      time: str(p.data.time),
      ideaId: str(p.data.ideaId),
      done: d.length > 0,
      doneOn: d.length ? str(d[0].data.date) || istDate(d[0].createdAt) : '',
      memories: d.filter((x) => str(x.data.memory).trim()).map((x) => ({ author: x.author, text: str(x.data.memory) })),
    };
  });
  return {
    upcoming: all.filter((p) => !p.done).sort((a, b) => (a.when || '9999').localeCompare(b.when || '9999')),
    done: all.filter((p) => p.done).sort((a, b) => b.doneOn.localeCompare(a.doneOn)),
  };
}

/** "Pick one for us": a random idea, avoiding ideas already planned or done and the last one shown. */
export function drawDate(items: CoupleItem[], last?: string, rand: () => number = Math.random, ideas: DateIdea[] = DATE_IDEAS): DateIdea {
  const used = new Set(items.filter(isDatePlan).map((p) => str(p.data.ideaId)).filter(Boolean));
  if (last) used.add(last);
  let pool = ideas.filter((d) => !used.has(d.id));
  if (!pool.length) pool = ideas.filter((d) => d.id !== last);
  if (!pool.length) pool = ideas;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
}

/* ---------------- Sunday review ---------------- */
/** The Sunday a review belongs to: Wed-Sun look ahead to that Sunday, Mon-Tue still count for the Sunday just gone. */
export function reviewWeek(date: string) {
  const dow = new Date(`${date}T12:00:00Z`).getUTCDay();
  if (dow === 0) return date;
  return dow <= 2 ? addDays(date, -dow) : addDays(date, 7 - dow);
}
export const isSunday = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() === 0;
export const reviewId = (me: string, week: string) => `rev:${short(me)}:${week}`;
export const isReview = (i: CoupleItem) => typeIs(i, 'checkin', 'sunday_review') && !!str(i.data.week);
export function reviewsFor(items: CoupleItem[], me: string, week: string) {
  const r = items.filter((i) => isReview(i) && i.data.week === week);
  return { mine: r.find((i) => i.author === me), theirs: r.find((i) => i.author !== me) };
}
/** The old weekly check-in key (kept so check-ins shared before this version still show). */
export const legacyWeekKey = (d: string) => {
  const t = new Date(`${d}T12:00:00+05:30`);
  const y = t.getUTCFullYear();
  const wk = Math.floor((t.getTime() - Date.UTC(y, 0, 1)) / (7 * DAY));
  return `${y}-W${String(wk).padStart(2, '0')}`;
};

/* ---------------- our story ---------------- */
export const isSpecialDate = (i: CoupleItem) => typeIs(i, 'milestone', 'special') && /^\d{2}-\d{2}$/.test(str(i.data.md)) && !!str(i.data.title).trim();
export const isMemory = (i: CoupleItem) => i.kind === 'milestone' && !i.data.type && !!str(i.data.title).trim();
/** Days from `today` to the next MM-DD (0 = today). 29 Feb falls back to 28 Feb in other years. */
export function daysUntil(md: string, today: string): number {
  const y = Number(today.slice(0, 4));
  const at = (yr: number) => {
    let d = `${yr}-${md}`;
    if (md === '02-29' && new Date(`${yr}-02-29T00:00:00Z`).getUTCDate() !== 29) d = `${yr}-02-28`;
    return d;
  };
  let next = at(y);
  if (next < today) next = at(y + 1);
  return Math.round((Date.parse(`${next}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
}
/** Special dates, soonest first. */
export function specialDates(items: CoupleItem[], today: string) {
  return items
    .filter(isSpecialDate)
    .map((i) => ({ item: i, title: str(i.data.title), md: str(i.data.md), year: str(i.data.year), inDays: daysUntil(str(i.data.md), today) }))
    .sort((a, b) => a.inDays - b.inDays);
}
/** Our story timeline: memories and finished dates, newest first. */
export function storyTimeline(items: CoupleItem[]) {
  const mem = items.filter(isMemory).map((i) => ({ id: i.id, date: str(i.data.date) || istDate(i.createdAt), title: str(i.data.title), emoji: '⭐', author: i.author, item: i as CoupleItem | undefined }));
  const dates = datePlans(items).done.map((p) => ({ id: p.item.id, date: p.doneOn, title: p.title, emoji: '💞', author: p.item.author, item: undefined as CoupleItem | undefined }));
  return [...mem, ...dates].sort((a, b) => b.date.localeCompare(a.date));
}

/* ---------------- our points and rewards ---------------- */
export const POINTS = { answer: 10, bothAnswered: 5, note: 5, appreciation: 5, ritual: 10, review: 20, date: 30 } as const;
/** Notes and appreciations count up to this many per person per day, so points cannot be farmed by spamming. */
export const DAILY_CAP = 3;
export const UNLOCK_EVERY = 100;

export function ourPoints(items: CoupleItem[]) {
  const capped = (list: CoupleItem[]) => {
    const per = new Map<string, number>();
    let n = 0;
    for (const i of list) {
      const k = `${i.author}|${istDate(i.createdAt)}`;
      const c = per.get(k) ?? 0;
      if (c < DAILY_CAP) n++;
      per.set(k, c + 1);
    }
    return n;
  };
  const answers = new Set(items.filter(isAnswer).map((i) => `${i.author}|${str(i.data.date)}`)).size;
  const both = bothAnsweredDays(items);
  const notes = capped(items.filter(isLoveNote));
  const appr = capped(items.filter(isAppreciation));
  const rituals = new Set(items.filter(isRitualTick).map((i) => `${str(i.data.ritualId)}|${str(i.data.date)}`)).size;
  const reviews = new Set(items.filter(isReview).map((i) => `${i.author}|${str(i.data.week)}`)).size;
  const dates = new Set(items.filter(isDateDone).map((i) => str(i.data.ref))).size;
  const parts = {
    answers: answers * POINTS.answer + both * POINTS.bothAnswered,
    notes: notes * POINTS.note,
    appreciation: appr * POINTS.appreciation,
    rituals: rituals * POINTS.ritual,
    reviews: reviews * POINTS.review,
    dates: dates * POINTS.date,
  };
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts };
}

export const rewardId = (n: number, me: string) => `reward:${n}:${short(me)}`;
export const isRewardClaim = (i: CoupleItem) => typeIs(i, 'milestone', 'reward') && typeof i.data.n === 'number';

/** Who chooses unlock n: the two of you take turns (stable order by account id). Before linking it is always you. */
export function chooserFor(n: number, me: string, partnerId?: string | null) {
  if (!partnerId) return me;
  const ids = [me, partnerId].sort();
  return ids[(n - 1) % 2];
}

/** Every UNLOCK_EVERY points unlocks the next reward in turn. Unlocks stay unlocked; claims are recorded as items. */
export function rewardState(points: number, items: CoupleItem[]) {
  const earned = Math.floor(Math.max(0, points) / UNLOCK_EVERY);
  const claims = items.filter(isRewardClaim);
  const claimedNs = new Set(claims.map((c) => c.data.n as number));
  return {
    earned,
    progress: (Math.max(0, points) % UNLOCK_EVERY) / UNLOCK_EVERY,
    toNext: UNLOCK_EVERY - (Math.max(0, points) % UNLOCK_EVERY),
    next: UNLOCKS[earned % UNLOCKS.length],
    list: Array.from({ length: earned }, (_, k) => ({ n: k + 1, reward: UNLOCKS[k % UNLOCKS.length], claimed: claimedNs.has(k + 1) })),
  };
}

/* ---------------- Home card ---------------- */
/** What the small Home card should show; `show` is false when there is nothing useful to do or read. */
export function homeCardState(items: CoupleItem[], me: string, today: string, seen: { notesSeenAt?: string; revealSeen?: string }) {
  const q = dailyQ(items, me, today);
  const unread = unreadNotes(items, me, seen.notesSeenAt);
  const revealPending = q.status === 'reveal' && seen.revealSeen !== today;
  const show = q.status === 'answer' || q.status === 'waiting' || revealPending || unread.length > 0;
  return { q, unread, revealPending, show };
}

/* ---------------- items saved on this phone ---------------- */
const KINDS: CoupleKind[] = ['note', 'gratitude', 'goal', 'goal_agree', 'habit', 'habit_agree', 'checkin', 'reflection', 'milestone', 'ritual'];
/** A couple item kept on this phone: 'local' = written before linking, 'queue' = written offline, waiting to upload. */
export type LocalRow = { id: string; cid: string; ckind: string; cdata: Record<string, unknown>; mode: 'local' | 'queue'; createdAt: string; updatedAt: string; deletedAt?: string | null };
export const localRowId = (cid: string) => `cpl:${cid}`;
export function isLocalRow(r: Record<string, unknown>): r is LocalRow {
  return r.kind === 'couple_local' && typeof r.cid === 'string' && KINDS.includes(r.ckind as CoupleKind) && !!r.cdata && typeof r.cdata === 'object' && (r.mode === 'local' || r.mode === 'queue');
}
/** Server items plus this phone's own unsent items (unsent versions win, they are newer). Newest first. */
/**
 * Ids written before signing in carry the placeholder "me" (dq:me:DATE, rit:tea:DATE:me, reward:1:me). Once signed in,
 * they are read and shared under the real account's short id, so they never clash with the partner's items.
 */
export function ownId(cid: string, me: string) {
  if (me === LOCAL_ME) return cid;
  return cid.split(':').map((p, k) => (k > 0 && p === LOCAL_ME ? short(me) : p)).join(':');
}
export function mergeItems(remote: CoupleItem[], local: LocalRow[], me: string): CoupleItem[] {
  const map = new Map(remote.map((i) => [i.id, i]));
  // oldest first, so the newest unsent version of the same item wins
  for (const r of [...local].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))) {
    if (r.deletedAt) continue;
    const id = ownId(r.cid, me);
    const prev = map.get(id);
    map.set(id, { id, author: me, kind: r.ckind as CoupleKind, data: r.cdata, createdAt: prev?.createdAt ?? r.createdAt, updatedAt: r.updatedAt, pending: r.mode });
  }
  return [...map.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/* ---------------- small input helpers ---------------- */
/** One-tap day choices for planning: today, tomorrow, and the coming Saturday and Sunday. */
export function quickDays(today: string) {
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay();
  const sat = addDays(today, (6 - dow + 7) % 7);
  const sun = addDays(today, (7 - dow) % 7);
  const out = [
    { label: 'Today', date: today },
    { label: 'Tomorrow', date: addDays(today, 1) },
    { label: 'Saturday', date: sat },
    { label: 'Sunday', date: sun },
  ];
  return out.filter((d, i) => out.findIndex((x) => x.date === d.date) === i);
}
/** "14-02", "14/2" or "14 2" (day first, as written in India) -> "02-14". */
export function parseDayMonth(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})[-/. ](\d{1,2})$/);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  if (mo < 1 || mo > 12 || d < 1 || d > [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mo - 1]) return null;
  return `${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
/** "14-02-2015" or "14/2/2015" -> "2015-02-14" (a real calendar date), else null. */
export function parseDayMonthYear(s: string): string | null {
  const m = s.trim().match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{4})$/);
  if (!m) return null;
  const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const t = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === iso ? iso : null;
}
/** "2026-12-20" -> "Sun 20 Dec". */
export function prettyDate(iso: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const t = new Date(`${iso}T12:00:00Z`);
  return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][t.getUTCDay()]} ${t.getUTCDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][t.getUTCMonth()]}`;
}
