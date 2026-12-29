/**
 * ISO-8601 week key (Monday-start, week 1 contains the year's first
 * Thursday), e.g. "2026-W07". Must match the SQL in
 * supabase/schema.sql: to_char(now(), 'IYYY') || '-W' || to_char(now(), 'IW').
 */
export const getCurrentWeekKey = (): string => {
  const now = new Date();
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7; // Mon=1 .. Sun=7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum); // Thursday of the same week
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
};

export const getCurrentMonthKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

export const startOfToday = (): Date => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export const endOfToday = (): Date => {
  const d = new Date();
  d.setHours(23, 59, 59, 999);
  return d;
};

/** Sunday 23:59:59.999 of the current ISO week. */
export const endOfCurrentWeek = (): Date => {
  const d = new Date();
  const dayNum = d.getDay() || 7; // Mon=1 .. Sun=7 (local)
  d.setDate(d.getDate() + (7 - dayNum));
  d.setHours(23, 59, 59, 999);
  return d;
};
