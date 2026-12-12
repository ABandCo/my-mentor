import type { Collections } from './collections';
/** True when the evening check-in for the date has been saved (journal_entries `eve:DATE`). */
export const evening_has = (cols: Collections, date: string) => {
  const r = cols.journal_entries?.[`eve:${date}`];
  return !!r && !r.deletedAt;
};
